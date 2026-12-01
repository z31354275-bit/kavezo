import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  addStaffActivityLog,
  pushAdminNotification,
  readKavezoDb,
  writeKavezoDb,
} from './server/kavezoStore.ts';
import type {
  CartItem,
  DrinkCategory,
  DrinkSize,
  ExpenseCategory,
  InventoryCategory,
  MenuItem,
  Order,
  OrderItemSummary,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PublicOrderTrackView,
  PublicReservationStatusView,
  Reservation,
  ReservationStatus,
  ReservationType,
  StaffRole,
  SweetnessLevel,
} from './src/types/kavezo.ts';
import {
  AuthRateLimiter,
  isValidEmail,
  validatePasswordStrength,
} from './src/utils/adminAuthLogic.ts';
import {
  canTransitionOrderStatus,
  canTransitionReservationStatus,
  computeRecipeDeductions,
  hasRolePermission,
  hasTableReservationOverlap,
  isItemOrderable,
  sanitizeImageUrl,
  validateCheckoutForm,
  validatePromoEligibility,
  validateReservationForm,
} from './src/utils/cafeLogic.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AUTH_STORE_PATH = path.resolve(__dirname, '.kavezo-admin-auth.json');
const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const TWO_FACTOR_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 15 * 1000; // 15 seconds

const VALID_ROLES: StaffRole[] = ['Super Admin', 'Manager', 'Cashier', 'Kitchen Staff'];
const VALID_CATEGORIES: DrinkCategory[] = [
  'Hot Coffee',
  'Iced Coffee',
  'Freeze Blended',
  'Mojitos',
  'Iced Tea',
  'Milkshakes',
];

interface StoredAdminAccount {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  passwordHash: string;
  twoFactorEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AuthStoreData {
  accounts: StoredAdminAccount[];
}

interface ActiveSession {
  sessionId: string;
  accountId: string;
  name: string;
  email: string;
  role: StaffRole;
  isEnvPasscodeSession: boolean;
  expiresAt: number;
}

interface PendingTwoFactorChallenge {
  challengeId: string;
  accountId: string;
  name: string;
  email: string;
  role: StaffRole;
  code: string;
  isEnvPasscodeSession: boolean;
  expiresAt: number;
  lastSentAt: number;
}

interface AuthenticatedRequest extends Request {
  adminSession?: ActiveSession;
}

const activeSessions = new Map<string, ActiveSession>();
const pendingChallenges = new Map<string, PendingTwoFactorChallenge>();
const sseClients = new Set<Response>();

const loginLimiter = new AuthRateLimiter({ maxAttempts: 5, lockoutMs: 60_000 });
const twoFactorLimiter = new AuthRateLimiter({ maxAttempts: 5, lockoutMs: 60_000 });
const signupLimiter = new AuthRateLimiter({ maxAttempts: 5, lockoutMs: 60_000 });
const passwordChangeLimiter = new AuthRateLimiter({ maxAttempts: 5, lockoutMs: 60_000 });

function readAuthStore(): AuthStoreData {
  try {
    if (!fs.existsSync(AUTH_STORE_PATH)) {
      return { accounts: [] };
    }
    const raw = fs.readFileSync(AUTH_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as AuthStoreData;
    if (!Array.isArray(parsed.accounts)) {
      return { accounts: [] };
    }
    // Normalize older accounts seamlessly without losing registered credentials
    return {
      accounts: parsed.accounts.map((acc, idx) => ({
        ...acc,
        role: VALID_ROLES.includes(acc.role) ? acc.role : idx === 0 ? 'Super Admin' : 'Manager',
        active: typeof acc.active === 'boolean' ? acc.active : true,
      })),
    };
  } catch {
    return { accounts: [] };
  }
}

function writeAuthStore(data: AuthStoreData): void {
  fs.writeFileSync(AUTH_STORE_PATH, JSON.stringify(data, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function verifyExactSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('hex');
  return `${sessionId}.${sig}`;
}

function verifyBearerToken(req: Request): ActiveSession | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const rawToken = authHeader.slice(7).trim();
  const dotIdx = rawToken.indexOf('.');
  if (dotIdx <= 0) return null;

  const sessionId = rawToken.slice(0, dotIdx);
  const providedSig = rawToken.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(sessionId)
    .digest('hex');

  if (!verifyExactSecret(providedSig, expectedSig)) {
    return null;
  }

  const session = activeSessions.get(sessionId);
  if (!session) return null;

  if (Date.now() > session.expiresAt) {
    activeSessions.delete(sessionId);
    return null;
  }

  if (!session.isEnvPasscodeSession) {
    const store = readAuthStore();
    const account = store.accounts.find((a) => a.id === session.accountId);
    if (!account || !account.active) {
      activeSessions.delete(sessionId);
      return null;
    }
    session.role = account.role;
    session.name = account.name;
  }

  return session;
}

function createSessionForAccount(params: {
  accountId: string;
  name: string;
  email: string;
  role: StaffRole;
  isEnvPasscodeSession: boolean;
}): { token: string; session: ActiveSession } {
  const sessionId = crypto.randomBytes(24).toString('hex');
  const session: ActiveSession = {
    sessionId,
    accountId: params.accountId,
    name: params.name,
    email: params.email,
    role: params.role,
    isEnvPasscodeSession: params.isEnvPasscodeSession,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  activeSessions.set(sessionId, session);
  return { token: signSessionId(sessionId), session };
}

function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function getClientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function pruneExpiredAuthState(now = Date.now()): void {
  for (const [sid, sess] of activeSessions.entries()) {
    if (now > sess.expiresAt) {
      activeSessions.delete(sid);
    }
  }
  for (const [cid, ch] of pendingChallenges.entries()) {
    if (now > ch.expiresAt) {
      pendingChallenges.delete(cid);
    }
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const session = verifyBearerToken(req);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please log in to the staff console.' });
    return;
  }
  req.adminSession = session;
  next();
}

function requireRole(...allowedRoles: StaffRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const session = req.adminSession;
    if (!session) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!hasRolePermission(session.role, allowedRoles)) {
      res.status(403).json({
        error: `Forbidden: ${session.role} does not have permission for this action.`,
      });
      return;
    }
    next();
  };
}

function toPublicOrderTrackView(order: Order): PublicOrderTrackView {
  const firstName = order.customerName.trim().split(/\s+/)[0] || 'Guest';
  return {
    id: order.id,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    customerFirstName: firstName,
    orderType: order.orderType,
    paymentMethod: order.paymentMethod,
    paymentVerificationStatus: order.paymentVerificationStatus,
    items: order.items,
    subtotal: order.subtotal,
    discount: order.discount,
    promoCode: order.promoCode,
    total: order.total,
    status: order.status,
    cancellationReason: order.cancellationReason,
    estimatedWaitMins: order.estimatedWaitMins,
    activityLog: order.activityLog,
  };
}

function toPublicReservationStatusView(res: Reservation): PublicReservationStatusView {
  return {
    id: res.id,
    type: res.type,
    date: res.date,
    time: res.time,
    guests: res.guests,
    tablePreference: res.tablePreference,
    assignedTable: res.assignedTable,
    status: res.status,
    declineReason: res.declineReason,
    createdAt: res.createdAt,
  };
}

function broadcastOrderEvent(order: Order): void {
  const payload = JSON.stringify({
    type: 'order-status',
    orderId: order.id,
    status: order.status,
    paymentVerificationStatus: order.paymentVerificationStatus,
    estimatedWaitMins: order.estimatedWaitMins,
    updatedAt: order.updatedAt,
  });
  for (const client of sseClients) {
    try {
      client.write(`data: ${payload}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// ==========================================
// PUBLIC STOREFRONT API (PII-ISOLATED)
// ==========================================

app.get('/api/stream/orders', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`data: ${JSON.stringify({ type: 'connected', ts: Date.now() })}\n\n`);
  sseClients.add(res);

  const keepAlive = setInterval(() => {
    try {
      res.write(': heartbeat\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

app.get('/api/bootstrap', (_req: Request, res: Response) => {
  const db = readKavezoDb();
  const visibleReviews = db.reviews.filter((r) => r.moderationStatus !== 'Archived');
  const activePromos = db.promoCodes
    .filter((p) => p.active)
    .map((p) => ({
      code: p.code,
      description: p.description,
      discountType: p.discountType,
      value: p.value,
      minOrder: p.minOrder,
      maxDiscount: p.maxDiscount,
      startsAt: p.startsAt,
      expiresAt: p.expiresAt,
      applicableCategories: p.applicableCategories,
      active: p.active,
    }));

  res.json({
    menuItems: db.menuItems,
    reviews: visibleReviews,
    promoCodes: activePromos,
    settings: db.settings,
    recentOrderIds: db.orders.slice(0, 4).map((o) => o.id),
  });
});

function reconstructCartFromDb(
  rawItems: unknown[],
  menuItems: MenuItem[]
): { items: CartItem[]; error?: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { items: [], error: 'Your bag is empty.' };
  }
  const menuMap = new Map(menuItems.map((m) => [m.id, m]));
  const items: CartItem[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      return { items: [], error: 'Invalid cart item payload.' };
    }
    const row = entry as Record<string, unknown>;
    const itemId = typeof row.itemId === 'string' ? row.itemId.trim() : '';
    const quantity = typeof row.quantity === 'number' ? Math.floor(row.quantity) : 0;
    const size: DrinkSize = row.size === 'Large' ? 'Large' : 'Regular';
    const sweetness: SweetnessLevel =
      row.sweetness === 'Less Sugar' || row.sweetness === 'Extra Sweet'
        ? row.sweetness
        : 'Regular';

    const menuItem = menuMap.get(itemId);
    if (!menuItem) {
      return { items: [], error: 'One or more selected drinks no longer exist on the menu.' };
    }
    if (!isItemOrderable(menuItem)) {
      return {
        items: [],
        error: `${menuItem.name} is currently out of stock or unavailable.`,
      };
    }
    if (quantity < 1 || quantity > 30) {
      return { items: [], error: 'Item quantity must be between 1 and 30.' };
    }

    const customVariant = menuItem.variants?.find((v) => v.label === size);
    const sizeDelta = customVariant ? customVariant.priceDelta : size === 'Large' ? 40 : 0;
    const unitPrice = menuItem.price + sizeDelta;

    items.push({
      cartKey: `${menuItem.id}__${size}__${sweetness}`,
      itemId: menuItem.id,
      name: menuItem.name,
      category: menuItem.category,
      unitPrice,
      quantity,
      size,
      sweetness,
      image: menuItem.image,
      visual: menuItem.visual,
    });
  }

  return { items };
}

app.post('/api/checkout/preview', (req: Request, res: Response) => {
  const db = readKavezoDb();
  const body = (req.body || {}) as Record<string, unknown>;
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const promoCode = typeof body.promoCode === 'string' ? body.promoCode : '';
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone : '';

  const built = reconstructCartFromDb(rawItems, db.menuItems);
  if (built.error) {
    res.status(400).json({ error: built.error });
    return;
  }

  const result = validatePromoEligibility({
    items: built.items,
    rawPromoCode: promoCode,
    promoCodes: db.promoCodes,
    customerPhone,
  });

  res.json({
    subtotal: result.subtotal,
    discount: result.discount,
    total: result.total,
    promoValid: result.promoValid,
    promoMessage: result.promoMessage,
    appliedCode: result.appliedPromo?.code ?? null,
  });
});

app.post('/api/orders', (req: Request, res: Response) => {
  const db = readKavezoDb();
  if (!db.settings.acceptingOrders) {
    res.status(503).json({
      error: 'KÁVÉZÓ is currently paused for new online orders. Please call 01312-337755.',
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const idempotencyKey =
    typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';

  if (idempotencyKey && db.usedIdempotencyKeys[idempotencyKey]) {
    const existingId = db.usedIdempotencyKeys[idempotencyKey];
    const existing = db.orders.find((o) => o.id === existingId);
    if (existing) {
      res.status(200).json({
        deduplicated: true,
        order: toPublicOrderTrackView(existing),
      });
      return;
    }
  }

  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
  const orderType: OrderType =
    body.orderType === 'dine-in' || body.orderType === 'delivery' ? body.orderType : 'pickup';
  const tableOrAddress =
    typeof body.tableOrAddress === 'string' ? body.tableOrAddress.trim() : '';
  const paymentMethod: PaymentMethod =
    body.paymentMethod === 'Nagad' ||
    body.paymentMethod === 'Card' ||
    body.paymentMethod === 'Cash at Counter'
      ? body.paymentMethod
      : 'Bkash';
  const transactionId =
    paymentMethod === 'Cash at Counter'
      ? 'CASH-COUNTER'
      : typeof body.transactionId === 'string'
        ? body.transactionId.trim().toUpperCase()
        : '';
  const promoCode = typeof body.promoCode === 'string' ? body.promoCode : '';

  const validation = validateCheckoutForm({
    customerName,
    customerPhone,
    paymentMethod,
    transactionId,
    orderType,
    tableOrAddress,
  });
  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const built = reconstructCartFromDb(rawItems, db.menuItems);
  if (built.error) {
    res.status(400).json({ error: built.error });
    return;
  }

  const pricing = validatePromoEligibility({
    items: built.items,
    rawPromoCode: promoCode,
    promoCodes: db.promoCodes,
    customerPhone,
  });

  if (promoCode.trim() && !pricing.promoValid) {
    res.status(400).json({ error: pricing.promoMessage || 'Invalid promo code.' });
    return;
  }

  const highestNum = db.orders.reduce((max, o) => {
    const n = Number(o.id.replace(/\D/g, ''));
    return Number.isFinite(n) && n > max ? n : max;
  }, 1042);

  const newId = `KVZ-${highestNum + 1}`;
  const nowIso = new Date().toISOString();

  const orderItems: OrderItemSummary[] = built.items.map((c) => ({
    itemId: c.itemId,
    name: c.name,
    category: c.category,
    quantity: c.quantity,
    unitPrice: c.unitPrice,
    size: c.size,
    sweetness: c.sweetness,
  }));

  const paymentVerificationStatus =
    paymentMethod === 'Cash at Counter' ? 'Pay at Counter' : 'Awaiting Staff Verification';

  const maxPrep = built.items.reduce((m, item) => {
    const found = db.menuItems.find((mi) => mi.id === item.itemId);
    return Math.max(m, found?.prepMinutes ?? db.settings.defaultPrepMinutes);
  }, db.settings.defaultPrepMinutes);

  const newOrder: Order = {
    id: newId,
    idempotencyKey: idempotencyKey || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
    customerName,
    customerPhone,
    orderType,
    tableOrAddress: tableOrAddress || undefined,
    paymentMethod,
    paymentVerificationStatus,
    transactionId,
    items: orderItems,
    subtotal: pricing.subtotal,
    discount: pricing.discount,
    promoCode: pricing.appliedPromo?.code,
    total: pricing.total,
    status: 'Pending',
    estimatedWaitMins: Math.max(6, maxPrep + 2),
    activityLog: [
      {
        timestamp: nowIso,
        actor: 'Guest Checkout',
        action:
          paymentMethod === 'Cash at Counter'
            ? 'Order received (Pay at Counter)'
            : `Order received (${paymentMethod} ref ${transactionId} awaiting staff check)`,
      },
    ],
  };

  if (pricing.appliedPromo) {
    const phoneKey = customerPhone.replace(/\s+/g, '');
    const pIdx = db.promoCodes.findIndex((p) => p.code === pricing.appliedPromo!.code);
    if (pIdx !== -1) {
      const target = db.promoCodes[pIdx];
      target.usedCount = (target.usedCount ?? 0) + 1;
      target.customerUsage = {
        ...(target.customerUsage ?? {}),
        [phoneKey]: ((target.customerUsage?.[phoneKey] ?? 0) + 1),
      };
    }
  }

  db.orders.unshift(newOrder);
  if (idempotencyKey) {
    db.usedIdempotencyKeys[idempotencyKey] = newId;
  }

  pushAdminNotification(db, {
    title: `New Order ${newId}`,
    message: `${customerName} · ${orderItems.reduce((s, i) => s + i.quantity, 0)} item(s) · ৳${pricing.total} (${paymentVerificationStatus})`,
    kind: 'order',
    orderId: newId,
    targetTab: 'orders',
  });

  writeKavezoDb(db);
  broadcastOrderEvent(newOrder);

  res.status(201).json({ order: toPublicOrderTrackView(newOrder) });
});

app.get('/api/orders/track/:id', (req: Request, res: Response) => {
  const db = readKavezoDb();
  const id = String(req.params.id || '').trim().toUpperCase();
  const order = db.orders.find((o) => o.id.toUpperCase() === id);
  if (!order) {
    res.status(404).json({ error: `Order "${id}" not found.` });
    return;
  }
  res.json({ order: toPublicOrderTrackView(order) });
});

app.post('/api/reservations', (req: Request, res: Response) => {
  const db = readKavezoDb();
  const body = (req.body || {}) as Record<string, unknown>;
  const type: ReservationType =
    body.type === 'Event' || body.type === 'Feedback' ? body.type : 'Table';
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const date = typeof body.date === 'string' ? body.date.trim() : new Date().toISOString().slice(0, 10);
  const time = typeof body.time === 'string' ? body.time.trim() : '18:30';
  const guests = typeof body.guests === 'number' ? Math.max(1, Math.min(40, Math.floor(body.guests))) : 2;
  const tablePreference =
    typeof body.tablePreference === 'string' ? body.tablePreference.trim() : undefined;
  const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

  const todayDate = new Date().toISOString().slice(0, 10);
  const validation = validateReservationForm({
    mode: type,
    name: customerName,
    email,
    phone,
    date,
    todayDate,
    guests,
    notes,
  });

  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  const prefix = type === 'Feedback' ? 'MSG' : 'RES';
  const highestNum = db.reservations.reduce((max, r) => {
    const n = Number(r.id.replace(/\D/g, ''));
    return Number.isFinite(n) && n > max ? n : max;
  }, 403);

  const newRes: Reservation = {
    id: `${prefix}-${highestNum + 1}`,
    type,
    customerName,
    email,
    phone,
    date,
    time,
    guests: type === 'Feedback' ? 1 : guests,
    tablePreference: type === 'Feedback' ? undefined : tablePreference,
    notes,
    status: 'Pending',
    feedbackStatus: type === 'Feedback' ? 'Pending' : undefined,
    createdAt: new Date().toISOString(),
  };

  db.reservations.unshift(newRes);
  pushAdminNotification(db, {
    title: type === 'Feedback' ? `New Guest Message ${newRes.id}` : `New Booking Request ${newRes.id}`,
    message:
      type === 'Feedback'
        ? `${customerName}: ${notes.slice(0, 60)}`
        : `${customerName} · ${guests} guests on ${date} at ${time}`,
    kind: type === 'Feedback' ? 'feedback' : 'reservation',
    targetTab: type === 'Feedback' ? 'feedback' : 'reservations',
  });
  writeKavezoDb(db);

  res.status(201).json({ reservation: toPublicReservationStatusView(newRes) });
});

app.get('/api/reservations/status/:id', (req: Request, res: Response) => {
  const db = readKavezoDb();
  const id = String(req.params.id || '').trim().toUpperCase();
  const found = db.reservations.find((r) => r.id.toUpperCase() === id);
  if (!found) {
    res.status(404).json({ error: `No booking or message found for "${id}".` });
    return;
  }
  res.json({ reservation: toPublicReservationStatusView(found) });
});

app.post('/api/reviews', (req: Request, res: Response) => {
  const db = readKavezoDb();
  const body = (req.body || {}) as Record<string, unknown>;
  const author = typeof body.author === 'string' ? body.author.trim() : '';
  const triedItem = typeof body.triedItem === 'string' ? body.triedItem.trim() : 'Hazelnut Latte';
  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
  const rating =
    typeof body.rating === 'number' ? Math.max(1, Math.min(5, Math.round(body.rating))) : 5;

  if (author.length < 2) {
    res.status(400).json({ error: 'Please enter your name.' });
    return;
  }
  if (comment.length < 4) {
    res.status(400).json({ error: 'Please share a short note about your visit.' });
    return;
  }

  const newReview = {
    id: `rev-${Date.now()}`,
    author,
    badge: 'Guest Review',
    triedItem,
    rating,
    foodScore: rating,
    serviceScore: rating,
    atmosphereScore: rating,
    comment,
    isDemoSample: false,
    moderationStatus: 'Published' as const,
    createdAt: new Date().toISOString().slice(0, 10),
  };

  db.reviews.unshift(newReview);
  pushAdminNotification(db, {
    title: 'New Guest Review Posted',
    message: `${author} rated ${triedItem} ${rating}/5`,
    kind: 'feedback',
    targetTab: 'feedback',
  });
  writeKavezoDb(db);

  res.status(201).json({ review: newReview });
});

// ==========================================
// ADMIN AUTHENTICATION & 2FA
// ==========================================

app.get('/api/admin/auth/status', (_req: Request, res: Response) => {
  const store = readAuthStore();
  res.json({
    hasRegisteredAccount: store.accounts.length > 0,
    accountCount: store.accounts.length,
    envPasscodeConfigured: getEnvPasscode().length > 0,
  });
});

app.post('/api/admin/auth/signup', (req: Request, res: Response) => {
  const clientIp = getClientKey(req);
  const limiterKey = `signup:${clientIp}`;
  const rateCheck = signupLimiter.check(limiterKey);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: `Too many sign up attempts. Please wait ${rateCheck.retryAfterSeconds}s.`,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
      remainingAttempts: 0,
      lockedUntil: rateCheck.lockedUntil,
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const enableTwoFactor =
    typeof body.enableTwoFactor === 'boolean' ? body.enableTwoFactor : true;
  const staffInviteCode =
    typeof body.staffInviteCode === 'string' ? body.staffInviteCode.trim() : '';
  const requestedRole =
    typeof body.role === 'string' && VALID_ROLES.includes(body.role as StaffRole)
      ? (body.role as StaffRole)
      : 'Cashier';

  if (name.length < 2) {
    res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid admin email address.' });
    return;
  }

  const strength = validatePasswordStrength(password);
  if (!strength.valid) {
    res.status(400).json({ error: strength.error });
    return;
  }

  const store = readAuthStore();
  const envPasscode = getEnvPasscode();
  const existingSession = verifyBearerToken(req);

  if (store.accounts.length > 0) {
    const hasValidInvite =
      envPasscode.length > 0 &&
      staffInviteCode.length > 0 &&
      verifyExactSecret(staffInviteCode, envPasscode);

    if (!existingSession && !hasValidInvite) {
      const failStatus = signupLimiter.recordFailure(limiterKey);
      res.status(failStatus.allowed ? 403 : 429).json({
        error: failStatus.allowed
          ? 'An admin account is already registered. Please log in or ask a Super Admin to add your staff account.'
          : `Too many sign up attempts. Wait ${failStatus.retryAfterSeconds}s.`,
        remainingAttempts: failStatus.remainingAttempts,
        retryAfterSeconds: failStatus.retryAfterSeconds,
        lockedUntil: failStatus.lockedUntil,
      });
      return;
    }

    if (
      existingSession &&
      !hasRolePermission(existingSession.role, ['Super Admin', 'Manager'])
    ) {
      res.status(403).json({ error: 'Only Super Admin or Manager can create staff accounts.' });
      return;
    }
  }

  if (store.accounts.some((acc) => acc.email === email)) {
    res.status(409).json({ error: 'A staff account with this email already exists.' });
    return;
  }

  const assignedRole: StaffRole =
    store.accounts.length === 0
      ? 'Super Admin'
      : existingSession?.role === 'Manager' && requestedRole === 'Super Admin'
        ? 'Manager'
        : requestedRole;

  const nowIso = new Date().toISOString();
  const newAccount: StoredAdminAccount = {
    id: `adm-${crypto.randomBytes(6).toString('hex')}`,
    name,
    email,
    role: assignedRole,
    active: true,
    passwordHash: hashPassword(password),
    twoFactorEnabled: enableTwoFactor,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  store.accounts.push(newAccount);
  writeAuthStore(store);
  signupLimiter.reset(limiterKey);

  if (existingSession) {
    const db = readKavezoDb();
    addStaffActivityLog(db, {
      actorName: existingSession.name,
      actorEmail: existingSession.email,
      role: existingSession.role,
      action: `Added staff account (${assignedRole})`,
      target: `${newAccount.name} <${newAccount.email}>`,
    });
    writeKavezoDb(db);

    res.status(201).json({
      createdTeammate: true,
      account: {
        id: newAccount.id,
        name: newAccount.name,
        email: newAccount.email,
        role: newAccount.role,
        active: newAccount.active,
        twoFactorEnabled: newAccount.twoFactorEnabled,
        createdAt: newAccount.createdAt,
      },
    });
    return;
  }

  if (newAccount.twoFactorEnabled) {
    const challengeId = crypto.randomBytes(16).toString('hex');
    const code = generateOtpCode();
    pendingChallenges.set(challengeId, {
      challengeId,
      accountId: newAccount.id,
      name: newAccount.name,
      email: newAccount.email,
      role: newAccount.role,
      code,
      isEnvPasscodeSession: false,
      expiresAt: Date.now() + TWO_FACTOR_TTL_MS,
      lastSentAt: Date.now(),
    });

    res.status(201).json({
      requiresTwoFactor: true,
      challengeId,
      email: newAccount.email,
      name: newAccount.name,
      demoVerificationCode: code,
    });
    return;
  }

  const { token } = createSessionForAccount({
    accountId: newAccount.id,
    name: newAccount.name,
    email: newAccount.email,
    role: newAccount.role,
    isEnvPasscodeSession: false,
  });

  res.status(201).json({
    authenticated: true,
    token,
    admin: {
      id: newAccount.id,
      name: newAccount.name,
      email: newAccount.email,
      role: newAccount.role,
      twoFactorEnabled: newAccount.twoFactorEnabled,
    },
  });
});

app.post('/api/admin/auth/login', (req: Request, res: Response) => {
  pruneExpiredAuthState();
  const clientIp = getClientKey(req);
  const body = (req.body || {}) as Record<string, unknown>;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const limiterKey = `login:${clientIp}`;

  const rateCheck = loginLimiter.check(limiterKey);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: `Too many failed login attempts. Try again in ${rateCheck.retryAfterSeconds}s.`,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
      remainingAttempts: 0,
      lockedUntil: rateCheck.lockedUntil,
    });
    return;
  }

  if (!password) {
    res.status(400).json({ error: 'Please enter your password or staff passcode.' });
    return;
  }

  const store = readAuthStore();
  const envPasscode = getEnvPasscode();

  let matchedAccount: StoredAdminAccount | null = null;
  let isEnvPasscodeMatch = false;

  if (email) {
    const account = store.accounts.find((acc) => acc.email === email) ?? null;
    if (account && verifyPassword(password, account.passwordHash)) {
      if (!account.active) {
        res.status(403).json({
          error: 'This staff account has been deactivated. Contact a Super Admin.',
        });
        return;
      }
      matchedAccount = account;
    }
  }

  if (!matchedAccount && envPasscode.length > 0 && verifyExactSecret(password, envPasscode)) {
    isEnvPasscodeMatch = true;
  }

  if (!matchedAccount && !isEnvPasscodeMatch) {
    const failStatus = loginLimiter.recordFailure(limiterKey);
    const noAccountsMessage =
      store.accounts.length === 0 && envPasscode.length === 0
        ? 'No admin account created yet. Switch to Sign Up to create your KÁVÉZÓ Super Admin account.'
        : 'Invalid email or password.';

    if (!failStatus.allowed) {
      res.status(429).json({
        error: `Rate limit triggered: too many failed attempts. Locked for ${failStatus.retryAfterSeconds}s.`,
        retryAfterSeconds: failStatus.retryAfterSeconds,
        remainingAttempts: 0,
        lockedUntil: failStatus.lockedUntil,
      });
      return;
    }

    res.status(401).json({
      error: `${noAccountsMessage} (${failStatus.remainingAttempts} attempt${
        failStatus.remainingAttempts === 1 ? '' : 's'
      } remaining)`,
      remainingAttempts: failStatus.remainingAttempts,
      retryAfterSeconds: 0,
      lockedUntil: null,
    });
    return;
  }

  loginLimiter.reset(limiterKey);

  const accountId = matchedAccount ? matchedAccount.id : 'env-passcode-admin';
  const accountName = matchedAccount ? matchedAccount.name : 'KÁVÉZÓ Store Manager';
  const accountEmail = matchedAccount ? matchedAccount.email : email || 'manager@kavezo.local';
  const accountRole: StaffRole = matchedAccount ? matchedAccount.role : 'Super Admin';
  const twoFactorRequired = matchedAccount ? matchedAccount.twoFactorEnabled : true;

  if (!twoFactorRequired) {
    const { token } = createSessionForAccount({
      accountId,
      name: accountName,
      email: accountEmail,
      role: accountRole,
      isEnvPasscodeSession: isEnvPasscodeMatch,
    });

    res.json({
      authenticated: true,
      token,
      admin: {
        id: accountId,
        name: accountName,
        email: accountEmail,
        role: accountRole,
        twoFactorEnabled: false,
      },
    });
    return;
  }

  const challengeId = crypto.randomBytes(16).toString('hex');
  const code = generateOtpCode();
  pendingChallenges.set(challengeId, {
    challengeId,
    accountId,
    name: accountName,
    email: accountEmail,
    role: accountRole,
    code,
    isEnvPasscodeSession: isEnvPasscodeMatch,
    expiresAt: Date.now() + TWO_FACTOR_TTL_MS,
    lastSentAt: Date.now(),
  });

  res.json({
    requiresTwoFactor: true,
    challengeId,
    email: accountEmail,
    name: accountName,
    demoVerificationCode: code,
  });
});

app.post('/api/admin/auth/verify-2fa', (req: Request, res: Response) => {
  const clientIp = getClientKey(req);
  const body = (req.body || {}) as Record<string, unknown>;
  const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
  const code = typeof body.code === 'string' ? body.code.replace(/\s+/g, '') : '';

  if (!challengeId || !code) {
    res.status(400).json({ error: 'Please enter the 6-digit verification code.' });
    return;
  }

  const limiterKey = `2fa:${clientIp}:${challengeId}`;
  const rateCheck = twoFactorLimiter.check(limiterKey);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: `Too many wrong verification codes. Wait ${rateCheck.retryAfterSeconds}s.`,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
      remainingAttempts: 0,
      lockedUntil: rateCheck.lockedUntil,
    });
    return;
  }

  const challenge = pendingChallenges.get(challengeId);
  if (!challenge || Date.now() > challenge.expiresAt) {
    pendingChallenges.delete(challengeId);
    res.status(400).json({
      error: 'Verification challenge expired. Please log in again.',
      expired: true,
    });
    return;
  }

  if (!verifyExactSecret(code, challenge.code)) {
    const failStatus = twoFactorLimiter.recordFailure(limiterKey);
    if (!failStatus.allowed) {
      res.status(429).json({
        error: `Too many invalid 2FA attempts. Locked for ${failStatus.retryAfterSeconds}s.`,
        retryAfterSeconds: failStatus.retryAfterSeconds,
        remainingAttempts: 0,
        lockedUntil: failStatus.lockedUntil,
      });
      return;
    }

    res.status(401).json({
      error: `Invalid verification code. (${failStatus.remainingAttempts} attempt${
        failStatus.remainingAttempts === 1 ? '' : 's'
      } remaining)`,
      remainingAttempts: failStatus.remainingAttempts,
    });
    return;
  }

  twoFactorLimiter.reset(limiterKey);
  pendingChallenges.delete(challengeId);

  const store = readAuthStore();
  const storedAcc = store.accounts.find((a) => a.id === challenge.accountId);

  const { token } = createSessionForAccount({
    accountId: challenge.accountId,
    name: challenge.name,
    email: challenge.email,
    role: storedAcc ? storedAcc.role : challenge.role,
    isEnvPasscodeSession: challenge.isEnvPasscodeSession,
  });

  res.json({
    authenticated: true,
    token,
    admin: {
      id: challenge.accountId,
      name: challenge.name,
      email: challenge.email,
      role: storedAcc ? storedAcc.role : challenge.role,
      twoFactorEnabled: storedAcc ? storedAcc.twoFactorEnabled : true,
      isEnvPasscodeSession: challenge.isEnvPasscodeSession,
    },
  });
});

app.post('/api/admin/auth/resend-2fa', (req: Request, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const challengeId = typeof body.challengeId === 'string' ? body.challengeId.trim() : '';
  const challenge = pendingChallenges.get(challengeId);

  if (!challenge || Date.now() > challenge.expiresAt) {
    res.status(400).json({ error: 'Verification session expired. Please log in again.' });
    return;
  }

  const elapsed = Date.now() - challenge.lastSentAt;
  if (elapsed < RESEND_COOLDOWN_MS) {
    const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
    res.status(429).json({
      error: `Please wait ${waitSec}s before requesting another code.`,
      retryAfterSeconds: waitSec,
    });
    return;
  }

  const freshCode = generateOtpCode();
  challenge.code = freshCode;
  challenge.lastSentAt = Date.now();
  challenge.expiresAt = Date.now() + TWO_FACTOR_TTL_MS;
  pendingChallenges.set(challengeId, challenge);

  res.json({
    resent: true,
    demoVerificationCode: freshCode,
  });
});

app.get('/api/admin/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const session = req.adminSession!;
  const store = readAuthStore();
  const storedAcc = store.accounts.find((a) => a.id === session.accountId);
  res.json({
    admin: {
      id: session.accountId,
      name: session.name,
      email: session.email,
      role: session.role,
      twoFactorEnabled: storedAcc ? storedAcc.twoFactorEnabled : true,
      isEnvPasscodeSession: session.isEnvPasscodeSession,
    },
  });
});

app.post('/api/admin/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const session = req.adminSession!;
  if (session.isEnvPasscodeSession) {
    res.status(400).json({
      error: 'Environment passcode sessions are managed in Secrets. Sign up with a personal staff account to manage password here.',
    });
    return;
  }

  const limiterKey = `pw:${session.accountId}`;
  const rateCheck = passwordChangeLimiter.check(limiterKey);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: `Too many failed password checks. Try again in ${rateCheck.retryAfterSeconds}s.`,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword) {
    res.status(400).json({ error: 'Please enter your current password.' });
    return;
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    res.status(400).json({ error: strength.error });
    return;
  }

  const store = readAuthStore();
  const idx = store.accounts.findIndex((a) => a.id === session.accountId);
  if (idx === -1) {
    res.status(404).json({ error: 'Admin account not found.' });
    return;
  }

  const account = store.accounts[idx];
  if (!verifyPassword(currentPassword, account.passwordHash)) {
    const failStatus = passwordChangeLimiter.recordFailure(limiterKey);
    res.status(failStatus.allowed ? 401 : 429).json({
      error: failStatus.allowed
        ? `Current password is incorrect. (${failStatus.remainingAttempts} attempt${
            failStatus.remainingAttempts === 1 ? '' : 's'
          } remaining)`
        : `Too many incorrect password attempts. Locked for ${failStatus.retryAfterSeconds}s.`,
      retryAfterSeconds: failStatus.retryAfterSeconds,
      remainingAttempts: failStatus.remainingAttempts,
    });
    return;
  }

  if (verifyPassword(newPassword, account.passwordHash)) {
    res.status(400).json({ error: 'New password must be different from your current password.' });
    return;
  }

  passwordChangeLimiter.reset(limiterKey);
  store.accounts[idx] = {
    ...account,
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  };
  writeAuthStore(store);

  for (const [sid, sess] of activeSessions.entries()) {
    if (sess.accountId === account.id) {
      activeSessions.delete(sid);
    }
  }
  const { token } = createSessionForAccount({
    accountId: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    isEnvPasscodeSession: false,
  });

  res.json({
    updated: true,
    token,
    message: 'Password updated successfully. Previous sessions have been signed out.',
  });
});

app.post('/api/admin/auth/toggle-2fa', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const session = req.adminSession!;
  if (session.isEnvPasscodeSession) {
    res.status(400).json({ error: '2FA is always enforced for environment passcode logins.' });
    return;
  }

  const limiterKey = `pw:${session.accountId}`;
  const rateCheck = passwordChangeLimiter.check(limiterKey);
  if (!rateCheck.allowed) {
    res.status(429).json({
      error: `Too many failed password checks. Try again in ${rateCheck.retryAfterSeconds}s.`,
      retryAfterSeconds: rateCheck.retryAfterSeconds,
    });
    return;
  }

  const body = (req.body || {}) as Record<string, unknown>;
  const enabled = Boolean(body.enabled);
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';

  const store = readAuthStore();
  const idx = store.accounts.findIndex((a) => a.id === session.accountId);
  if (idx === -1) {
    res.status(404).json({ error: 'Admin account not found.' });
    return;
  }

  if (!verifyPassword(currentPassword, store.accounts[idx].passwordHash)) {
    const failStatus = passwordChangeLimiter.recordFailure(limiterKey);
    res.status(failStatus.allowed ? 401 : 429).json({
      error: failStatus.allowed
        ? `Current password is incorrect. (${failStatus.remainingAttempts} attempt${
            failStatus.remainingAttempts === 1 ? '' : 's'
          } remaining)`
        : `Too many incorrect password attempts. Locked for ${failStatus.retryAfterSeconds}s.`,
      retryAfterSeconds: failStatus.retryAfterSeconds,
      remainingAttempts: failStatus.remainingAttempts,
    });
    return;
  }

  passwordChangeLimiter.reset(limiterKey);
  store.accounts[idx] = {
    ...store.accounts[idx],
    twoFactorEnabled: enabled,
    updatedAt: new Date().toISOString(),
  };
  writeAuthStore(store);

  res.json({
    twoFactorEnabled: enabled,
    message: enabled
      ? 'Two-factor verification is now enabled on your account.'
      : 'Two-factor verification has been paused.',
  });
});

app.post('/api/admin/auth/logout', (req: Request, res: Response) => {
  const session = verifyBearerToken(req);
  if (session) {
    activeSessions.delete(session.sessionId);
  }
  res.json({ ok: true });
});

// ==========================================
// RBAC-PROTECTED ADMIN OPERATIONS API
// ==========================================

app.get('/api/admin/dashboard', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
  const db = readKavezoDb();
  const authStore = readAuthStore();
  res.json({
    menuItems: db.menuItems,
    orders: db.orders,
    reservations: db.reservations,
    reviews: db.reviews,
    promoCodes: db.promoCodes,
    inventory: db.inventory,
    stockMovements: db.stockMovements,
    expenses: db.expenses,
    staffLogs: db.staffLogs,
    notifications: db.notifications,
    settings: db.settings,
    staffAccounts: authStore.accounts.map((a) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      role: a.role,
      active: a.active,
      twoFactorEnabled: a.twoFactorEnabled,
      createdAt: a.createdAt,
    })),
  });
});

// Orders: status transitions & recipe inventory deduction
app.patch(
  '/api/admin/orders/:id/status',
  requireAuth,
  requireRole('Super Admin', 'Manager', 'Cashier', 'Kitchen Staff'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const id = String(req.params.id || '').trim().toUpperCase();
    const order = db.orders.find((o) => o.id.toUpperCase() === id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const nextStatus = body.status as OrderStatus;
    const cancellationReason =
      typeof body.cancellationReason === 'string' ? body.cancellationReason.trim() : '';

    const check = canTransitionOrderStatus(order.status, nextStatus);
    if (!check.allowed) {
      res.status(400).json({ error: check.reason });
      return;
    }
    if (nextStatus === 'Cancelled' && cancellationReason.length < 3) {
      res.status(400).json({ error: 'Please provide a brief cancellation reason (min 3 characters).' });
      return;
    }

    const nowIso = new Date().toISOString();
    order.status = nextStatus;
    order.updatedAt = nowIso;
    if (nextStatus === 'Cancelled') {
      order.cancellationReason = cancellationReason;
    }
    if (nextStatus === 'Ready') {
      order.estimatedWaitMins = 0;
    }

    order.activityLog = [
      ...(order.activityLog ?? []),
      {
        timestamp: nowIso,
        actor: `${session.name} (${session.role})`,
        action: `Status updated to ${nextStatus}`,
        note: nextStatus === 'Cancelled' ? cancellationReason : undefined,
      },
    ];

    // Deduct recipe-mapped inventory once when order is Confirmed or Brewing
    if (
      (nextStatus === 'Confirmed' || nextStatus === 'Brewing') &&
      !db.deductedOrderIds.includes(order.id)
    ) {
      const deductions = computeRecipeDeductions(order, db.menuItems, db.inventory);
      for (const d of deductions) {
        const inv = db.inventory.find((i) => i.id === d.inventoryItemId);
        if (!inv) continue;
        inv.quantity = Math.max(0, Number((inv.quantity - d.quantityToDeduct).toFixed(2)));
        inv.updatedAt = nowIso;
        db.stockMovements.unshift({
          id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          inventoryItemId: inv.id,
          itemName: inv.name,
          type: 'order-deduction',
          delta: -d.quantityToDeduct,
          unit: inv.unit,
          note: `Auto-deducted for ${order.id}`,
          actor: session.name,
          createdAt: nowIso,
        });
        if (inv.quantity <= inv.minStockLevel) {
          pushAdminNotification(db, {
            title: `Low Stock: ${inv.name}`,
            message: `Only ${inv.quantity} ${inv.unit} left (min ${inv.minStockLevel} ${inv.unit}).`,
            kind: 'inventory',
            targetTab: 'inventory',
          });
        }
      }
      db.deductedOrderIds.push(order.id);
    }

    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Order -> ${nextStatus}`,
      target: order.id,
    });
    writeKavezoDb(db);
    broadcastOrderEvent(order);

    res.json({ order, inventory: db.inventory, stockMovements: db.stockMovements });
  }
);

app.patch(
  '/api/admin/orders/:id/payment',
  requireAuth,
  requireRole('Super Admin', 'Manager', 'Cashier'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const id = String(req.params.id || '').trim().toUpperCase();
    const order = db.orders.find((o) => o.id.toUpperCase() === id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const nextPaymentStatus = body.paymentVerificationStatus as Order['paymentVerificationStatus'];
    if (nextPaymentStatus !== 'Verified' && nextPaymentStatus !== 'Refunded') {
      res.status(400).json({ error: 'Invalid payment verification status.' });
      return;
    }

    const nowIso = new Date().toISOString();
    order.paymentVerificationStatus = nextPaymentStatus;
    if (nextPaymentStatus === 'Refunded') {
      const requestedRefund =
        typeof body.refundAmount === 'number' ? Math.max(0, Math.min(order.total, body.refundAmount)) : order.total;
      order.refundAmount = requestedRefund;
    }
    order.updatedAt = nowIso;
    order.activityLog = [
      ...(order.activityLog ?? []),
      {
        timestamp: nowIso,
        actor: `${session.name} (${session.role})`,
        action:
          nextPaymentStatus === 'Verified'
            ? `Payment verified (${order.transactionId})`
            : `Refund recorded (৳${order.refundAmount ?? order.total})`,
      },
    ];

    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Payment ${nextPaymentStatus}`,
      target: order.id,
    });
    writeKavezoDb(db);
    broadcastOrderEvent(order);

    res.json({ order });
  }
);

// Reservations
app.patch(
  '/api/admin/reservations/:id',
  requireAuth,
  requireRole('Super Admin', 'Manager', 'Cashier'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const id = String(req.params.id || '').trim().toUpperCase();
    const item = db.reservations.find((r) => r.id.toUpperCase() === id);
    if (!item) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const nextStatus = (body.status as ReservationStatus) ?? item.status;
    const assignedTable =
      typeof body.assignedTable === 'string' ? body.assignedTable.trim() : item.assignedTable;
    const declineReason =
      typeof body.declineReason === 'string' ? body.declineReason.trim() : '';

    if (nextStatus !== item.status) {
      const check = canTransitionReservationStatus(item.status, nextStatus);
      if (!check.allowed) {
        res.status(400).json({ error: check.reason });
        return;
      }
    }

    if (nextStatus === 'Declined' && declineReason.length < 3) {
      res.status(400).json({ error: 'Please enter a reason when declining a booking.' });
      return;
    }

    if ((nextStatus === 'Confirmed' || nextStatus === 'Seated') && assignedTable) {
      const overlap = hasTableReservationOverlap(db.reservations, {
        id: item.id,
        date: item.date,
        time: item.time,
        assignedTable,
      });
      if (overlap) {
        res.status(409).json({
          error: `${assignedTable} is already booked on ${overlap.date} at ${overlap.time} (${overlap.id} · ${overlap.customerName}).`,
        });
        return;
      }
    }

    item.status = nextStatus;
    item.assignedTable = assignedTable || undefined;
    if (nextStatus === 'Declined') {
      item.declineReason = declineReason;
    }

    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Reservation -> ${nextStatus}${assignedTable ? ` (${assignedTable})` : ''}`,
      target: item.id,
    });
    writeKavezoDb(db);
    res.json({ reservation: item });
  }
);

// Menu Management
app.post(
  '/api/admin/menu',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const body = (req.body || {}) as Record<string, unknown>;

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = VALID_CATEGORIES.includes(body.category as DrinkCategory)
      ? (body.category as DrinkCategory)
      : 'Hot Coffee';
    const price = typeof body.price === 'number' ? Math.max(50, Math.round(body.price)) : 200;
    const description =
      typeof body.description === 'string' && body.description.trim()
        ? body.description.trim()
        : `Freshly prepared ${category.toLowerCase()} specialty at KÁVÉZÓ.`;
    const tastingNotes =
      typeof body.tastingNotes === 'string' && body.tastingNotes.trim()
        ? body.tastingNotes.trim()
        : 'House specialty blend';
    const prepMinutes =
      typeof body.prepMinutes === 'number' ? Math.max(1, Math.min(30, Math.round(body.prepMinutes))) : 6;
    const safeImage = sanitizeImageUrl(typeof body.image === 'string' ? body.image : undefined);

    if (name.length < 2) {
      res.status(400).json({ error: 'Drink name must be at least 2 characters.' });
      return;
    }

    const newItem: MenuItem = {
      id: `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      name,
      category,
      price,
      description,
      tastingNotes,
      prepMinutes,
      image: safeImage,
      visual:
        category === 'Hot Coffee'
          ? 'latte'
          : category === 'Iced Coffee'
            ? 'iced-latte'
            : category === 'Freeze Blended'
              ? 'caramel-frappee'
              : category === 'Mojitos'
                ? 'virgin-mojito'
                : category === 'Iced Tea'
                  ? 'peach-tea'
                  : 'mango-shake',
      isSignature: Boolean(body.isSignature),
      isPopular: Boolean(body.isPopular),
      isNew: Boolean(body.isNew),
      available: typeof body.available === 'boolean' ? body.available : true,
      stockStatus: body.stockStatus === 'out-of-stock' ? 'out-of-stock' : 'in-stock',
      variants: Array.isArray(body.variants) ? (body.variants as MenuItem['variants']) : undefined,
      recipe: Array.isArray(body.recipe) ? (body.recipe as MenuItem['recipe']) : undefined,
    };

    db.menuItems.unshift(newItem);
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: 'Added menu item',
      target: newItem.name,
    });
    writeKavezoDb(db);
    res.status(201).json({ item: newItem });
  }
);

app.patch(
  '/api/admin/menu/:id',
  requireAuth,
  requireRole('Super Admin', 'Manager', 'Cashier'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const idx = db.menuItems.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }

    const existing = db.menuItems[idx];
    const body = (req.body || {}) as Record<string, unknown>;
    const isManagerOrSuper = hasRolePermission(session.role, ['Super Admin', 'Manager']);

    // Cashiers can only toggle availability/stockStatus; full edits require Manager/Super Admin
    if (!isManagerOrSuper && (body.name !== undefined || body.price !== undefined || body.category !== undefined)) {
      res.status(403).json({ error: 'Only Super Admin or Manager can edit menu prices and details.' });
      return;
    }

    const updated: MenuItem = {
      ...existing,
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : existing.name,
      category: VALID_CATEGORIES.includes(body.category as DrinkCategory)
        ? (body.category as DrinkCategory)
        : existing.category,
      price:
        typeof body.price === 'number' && Number.isFinite(body.price)
          ? Math.max(50, Math.round(body.price))
          : existing.price,
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim()
          : existing.description,
      tastingNotes:
        typeof body.tastingNotes === 'string' && body.tastingNotes.trim()
          ? body.tastingNotes.trim()
          : existing.tastingNotes,
      prepMinutes:
        typeof body.prepMinutes === 'number'
          ? Math.max(1, Math.min(30, Math.round(body.prepMinutes)))
          : existing.prepMinutes,
      image:
        body.image === null
          ? undefined
          : typeof body.image === 'string'
            ? sanitizeImageUrl(body.image) ?? existing.image
            : existing.image,
      isSignature:
        typeof body.isSignature === 'boolean' ? body.isSignature : existing.isSignature,
      isPopular: typeof body.isPopular === 'boolean' ? body.isPopular : existing.isPopular,
      isNew: typeof body.isNew === 'boolean' ? body.isNew : existing.isNew,
      available: typeof body.available === 'boolean' ? body.available : existing.available,
      stockStatus:
        body.stockStatus === 'out-of-stock' || body.stockStatus === 'in-stock'
          ? body.stockStatus
          : existing.stockStatus,
      variants: Array.isArray(body.variants)
        ? (body.variants as MenuItem['variants'])
        : existing.variants,
      recipe: Array.isArray(body.recipe) ? (body.recipe as MenuItem['recipe']) : existing.recipe,
    };

    db.menuItems[idx] = updated;
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: 'Updated menu item',
      target: updated.name,
    });
    writeKavezoDb(db);
    res.json({ item: updated });
  }
);

app.post(
  '/api/admin/menu/:id/duplicate',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const source = db.menuItems.find((m) => m.id === req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    const copy: MenuItem = {
      ...structuredClone(source),
      id: `${source.id}-copy-${Date.now()}`,
      name: `${source.name} (Copy)`,
      isSignature: false,
    };
    db.menuItems.unshift(copy);
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: 'Duplicated menu item',
      target: copy.name,
    });
    writeKavezoDb(db);
    res.status(201).json({ item: copy });
  }
);

app.delete(
  '/api/admin/menu/:id',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const idx = db.menuItems.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    const [removed] = db.menuItems.splice(idx, 1);
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: 'Deleted menu item',
      target: removed.name,
    });
    writeKavezoDb(db);
    res.json({ deletedId: removed.id });
  }
);

// Inventory Management
app.post(
  '/api/admin/inventory',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const body = (req.body || {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = (body.category as InventoryCategory) || 'Other Ingredients';
    const unit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : 'g';
    const quantity = typeof body.quantity === 'number' ? Math.max(0, body.quantity) : 0;
    const minStockLevel = typeof body.minStockLevel === 'number' ? Math.max(0, body.minStockLevel) : 100;
    const unitCost = typeof body.unitCost === 'number' ? Math.max(0, body.unitCost) : 0;
    const supplier = typeof body.supplier === 'string' ? body.supplier.trim() : 'Local Supplier';

    if (name.length < 2) {
      res.status(400).json({ error: 'Ingredient name is required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const item = {
      id: `inv-${Date.now()}`,
      name,
      category,
      unit,
      quantity,
      minStockLevel,
      unitCost,
      supplier,
      updatedAt: nowIso,
    };

    db.inventory.unshift(item);
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: 'Added inventory item',
      target: item.name,
    });
    writeKavezoDb(db);
    res.status(201).json({ item });
  }
);

app.post(
  '/api/admin/inventory/:id/adjust',
  requireAuth,
  requireRole('Super Admin', 'Manager', 'Kitchen Staff'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const item = db.inventory.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const type = body.type === 'usage' || body.type === 'adjustment' ? body.type : 'purchase';
    const amount = typeof body.amount === 'number' ? Math.abs(body.amount) : 0;
    const note = typeof body.note === 'string' ? body.note.trim() : '';

    if (amount <= 0) {
      res.status(400).json({ error: 'Adjustment quantity must be greater than zero.' });
      return;
    }

    const delta = type === 'usage' ? -amount : amount;
    const nextQty = Math.max(0, Number((item.quantity + delta).toFixed(2)));
    const nowIso = new Date().toISOString();
    item.quantity = nextQty;
    item.updatedAt = nowIso;

    const movement = {
      id: `mov-${Date.now()}`,
      inventoryItemId: item.id,
      itemName: item.name,
      type: type as 'purchase' | 'usage' | 'adjustment',
      delta,
      unit: item.unit,
      note: note || (type === 'purchase' ? 'Stock restocked' : 'Kitchen usage logged'),
      actor: session.name,
      createdAt: nowIso,
    };
    db.stockMovements.unshift(movement);

    if (item.quantity <= item.minStockLevel) {
      pushAdminNotification(db, {
        title: `Low Stock: ${item.name}`,
        message: `${item.quantity} ${item.unit} remaining (threshold ${item.minStockLevel} ${item.unit}).`,
        kind: 'inventory',
        targetTab: 'inventory',
      });
    }

    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Stock ${delta > 0 ? `+${delta}` : delta} ${item.unit}`,
      target: item.name,
    });
    writeKavezoDb(db);
    res.json({ item, movement });
  }
);

// Promos
app.post(
  '/api/admin/promos',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const body = (req.body || {}) as Record<string, unknown>;

    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    const discountType = body.discountType === 'fixed' ? 'fixed' : 'percent';
    const value = typeof body.value === 'number' ? Math.max(1, Math.round(body.value)) : 10;
    const minOrder = typeof body.minOrder === 'number' ? Math.max(0, Math.round(body.minOrder)) : 0;
    const maxDiscount =
      typeof body.maxDiscount === 'number' && body.maxDiscount > 0
        ? Math.round(body.maxDiscount)
        : undefined;
    const startsAt = typeof body.startsAt === 'string' && body.startsAt ? body.startsAt : undefined;
    const expiresAt = typeof body.expiresAt === 'string' && body.expiresAt ? body.expiresAt : undefined;
    const maxTotalUses =
      typeof body.maxTotalUses === 'number' && body.maxTotalUses > 0
        ? Math.round(body.maxTotalUses)
        : undefined;
    const perCustomerLimit =
      typeof body.perCustomerLimit === 'number' && body.perCustomerLimit > 0
        ? Math.round(body.perCustomerLimit)
        : undefined;
    const applicableCategories = Array.isArray(body.applicableCategories)
      ? (body.applicableCategories.filter((c) =>
          VALID_CATEGORIES.includes(c as DrinkCategory)
        ) as DrinkCategory[])
      : undefined;

    if (code.length < 3) {
      res.status(400).json({ error: 'Promo code must be at least 3 characters.' });
      return;
    }
    if (db.promoCodes.some((p) => p.code.toUpperCase() === code)) {
      res.status(409).json({ error: `Promo code "${code}" already exists.` });
      return;
    }

    const promo = {
      code,
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim()
          : discountType === 'percent'
            ? `${value}% off orders above ৳${minOrder}`
            : `৳${value} off orders above ৳${minOrder}`,
      discountType: discountType as 'percent' | 'fixed',
      value,
      minOrder,
      maxDiscount,
      startsAt,
      expiresAt,
      maxTotalUses,
      perCustomerLimit,
      applicableCategories:
        applicableCategories && applicableCategories.length > 0 ? applicableCategories : undefined,
      usedCount: 0,
      customerUsage: {},
      active: true,
    };

    db.promoCodes.unshift(promo);
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: 'Created promo code',
      target: promo.code,
    });
    writeKavezoDb(db);
    res.status(201).json({ promo });
  }
);

app.patch(
  '/api/admin/promos/:code/toggle',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const code = String(req.params.code || '').toUpperCase();
    const promo = db.promoCodes.find((p) => p.code.toUpperCase() === code);
    if (!promo) {
      res.status(404).json({ error: 'Promo code not found.' });
      return;
    }
    promo.active = !promo.active;
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: promo.active ? 'Enabled promo' : 'Paused promo',
      target: promo.code,
    });
    writeKavezoDb(db);
    res.json({ promo });
  }
);

// Expenses
app.post(
  '/api/admin/expenses',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const body = (req.body || {}) as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category = (body.category as ExpenseCategory) || 'Other Expenses';
    const amount = typeof body.amount === 'number' ? Math.max(0, Math.round(body.amount)) : 0;
    const paymentDate =
      typeof body.paymentDate === 'string' && body.paymentDate
        ? body.paymentDate
        : new Date().toISOString().slice(0, 10);
    const notes = typeof body.notes === 'string' ? body.notes.trim() : undefined;

    if (title.length < 2 || amount <= 0) {
      res.status(400).json({ error: 'Expense title and positive amount are required.' });
      return;
    }

    const expense = {
      id: `EXP-${Date.now().toString().slice(-5)}`,
      title,
      category,
      amount,
      paymentDate,
      notes,
      createdBy: session.name,
      createdAt: new Date().toISOString(),
    };
    db.expenses.unshift(expense);
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Logged expense ৳${amount}`,
      target: title,
    });
    writeKavezoDb(db);
    res.status(201).json({ expense });
  }
);

app.delete(
  '/api/admin/expenses/:id',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const idx = db.expenses.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Expense record not found.' });
      return;
    }
    const [removed] = db.expenses.splice(idx, 1);
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Deleted expense ৳${removed.amount}`,
      target: removed.title,
    });
    writeKavezoDb(db);
    res.json({ deletedId: removed.id });
  }
);

// Feedback & Review Moderation
app.patch(
  '/api/admin/feedback/:id',
  requireAuth,
  requireRole('Super Admin', 'Manager', 'Cashier'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const item = db.reservations.find((r) => r.id === req.params.id && r.type === 'Feedback');
    if (!item) {
      res.status(404).json({ error: 'Feedback message not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    if (
      body.feedbackStatus === 'Pending' ||
      body.feedbackStatus === 'Reviewed' ||
      body.feedbackStatus === 'Responded' ||
      body.feedbackStatus === 'Archived'
    ) {
      item.feedbackStatus = body.feedbackStatus;
    }
    if (typeof body.staffReply === 'string' && body.staffReply.trim()) {
      item.staffReply = body.staffReply.trim();
      item.feedbackStatus = 'Responded';
      item.respondedAt = new Date().toISOString();
    }

    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Feedback -> ${item.feedbackStatus}`,
      target: item.id,
    });
    writeKavezoDb(db);
    res.json({ reservation: item });
  }
);

app.patch(
  '/api/admin/reviews/:id',
  requireAuth,
  requireRole('Super Admin', 'Manager', 'Cashier'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const rev = db.reviews.find((r) => r.id === req.params.id);
    if (!rev) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    if (
      body.moderationStatus === 'Published' ||
      body.moderationStatus === 'Reviewed' ||
      body.moderationStatus === 'Archived'
    ) {
      rev.moderationStatus = body.moderationStatus;
    }
    if (typeof body.staffReply === 'string') {
      rev.staffReply = body.staffReply.trim() || undefined;
    }
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Review -> ${rev.moderationStatus ?? 'Updated'}`,
      target: rev.author,
    });
    writeKavezoDb(db);
    res.json({ review: rev });
  }
);

// Staff Management
app.patch(
  '/api/admin/staff/:id',
  requireAuth,
  requireRole('Super Admin'),
  (req: AuthenticatedRequest, res: Response) => {
    const session = req.adminSession!;
    const authStore = readAuthStore();
    const idx = authStore.accounts.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Staff account not found.' });
      return;
    }
    const target = authStore.accounts[idx];
    const body = (req.body || {}) as Record<string, unknown>;

    if (typeof body.active === 'boolean') {
      if (target.id === session.accountId && !body.active) {
        res.status(400).json({ error: 'You cannot deactivate your own active session.' });
        return;
      }
      target.active = body.active;
      if (!target.active) {
        for (const [sid, sess] of activeSessions.entries()) {
          if (sess.accountId === target.id) activeSessions.delete(sid);
        }
      }
    }
    if (typeof body.role === 'string' && VALID_ROLES.includes(body.role as StaffRole)) {
      if (target.id === session.accountId && body.role !== 'Super Admin') {
        res.status(400).json({ error: 'Cannot downgrade your own Super Admin role.' });
        return;
      }
      target.role = body.role as StaffRole;
    }
    target.updatedAt = new Date().toISOString();
    writeAuthStore(authStore);

    const db = readKavezoDb();
    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: `Staff updated (${target.role}, ${target.active ? 'Active' : 'Inactive'})`,
      target: target.email,
    });
    writeKavezoDb(db);

    res.json({
      account: {
        id: target.id,
        name: target.name,
        email: target.email,
        role: target.role,
        active: target.active,
        twoFactorEnabled: target.twoFactorEnabled,
        createdAt: target.createdAt,
      },
    });
  }
);

// Notifications & Store Settings
app.post('/api/admin/notifications/read-all', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
  const db = readKavezoDb();
  db.notifications = db.notifications.map((n) => ({ ...n, read: true }));
  writeKavezoDb(db);
  res.json({ notifications: db.notifications });
});

app.patch(
  '/api/admin/settings',
  requireAuth,
  requireRole('Super Admin', 'Manager'),
  (req: AuthenticatedRequest, res: Response) => {
    const db = readKavezoDb();
    const session = req.adminSession!;
    const body = (req.body || {}) as Record<string, unknown>;

    db.settings = {
      ...db.settings,
      cafeName:
        typeof body.cafeName === 'string' && body.cafeName.trim()
          ? body.cafeName.trim()
          : db.settings.cafeName,
      phone:
        typeof body.phone === 'string' && body.phone.trim()
          ? body.phone.trim()
          : db.settings.phone,
      addressFull:
        typeof body.addressFull === 'string' && body.addressFull.trim()
          ? body.addressFull.trim()
          : db.settings.addressFull,
      hoursSummary:
        typeof body.hoursSummary === 'string' && body.hoursSummary.trim()
          ? body.hoursSummary.trim()
          : db.settings.hoursSummary,
      tables: Array.isArray(body.tables)
        ? body.tables.map((t) => String(t).trim()).filter(Boolean)
        : db.settings.tables,
      defaultPrepMinutes:
        typeof body.defaultPrepMinutes === 'number'
          ? Math.max(2, Math.min(45, Math.round(body.defaultPrepMinutes)))
          : db.settings.defaultPrepMinutes,
      soundAlertsEnabled:
        typeof body.soundAlertsEnabled === 'boolean'
          ? body.soundAlertsEnabled
          : db.settings.soundAlertsEnabled,
      acceptingOrders:
        typeof body.acceptingOrders === 'boolean'
          ? body.acceptingOrders
          : db.settings.acceptingOrders,
    };

    addStaffActivityLog(db, {
      actorName: session.name,
      actorEmail: session.email,
      role: session.role,
      action: 'Updated store settings',
      target: db.settings.cafeName,
    });
    writeKavezoDb(db);
    res.json({ settings: db.settings });
  }
);

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KÁVÉZÓ server listening on http://localhost:${PORT}`);
  });
}

void startServer();
