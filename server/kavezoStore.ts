import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  INITIAL_EXPENSES,
  INITIAL_INVENTORY,
  INITIAL_MENU_ITEMS,
  INITIAL_ORDERS,
  INITIAL_PROMO_CODES,
  INITIAL_RESERVATIONS,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
  INITIAL_STOCK_MOVEMENTS,
} from '../src/data/seedData.ts';
import type {
  AppNotification,
  ExpenseRecord,
  InventoryItem,
  MenuItem,
  Order,
  PromoCode,
  Reservation,
  Review,
  StaffActivityLog,
  StockMovement,
  StoreSettings,
} from '../src/types/kavezo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_PATH = path.resolve(__dirname, '..', '.kavezo-store.json');

export interface KavezoDatabase {
  menuItems: MenuItem[];
  orders: Order[];
  reservations: Reservation[];
  reviews: Review[];
  promoCodes: PromoCode[];
  inventory: InventoryItem[];
  stockMovements: StockMovement[];
  expenses: ExpenseRecord[];
  staffLogs: StaffActivityLog[];
  notifications: AppNotification[];
  settings: StoreSettings;
  deductedOrderIds: string[];
  usedIdempotencyKeys: Record<string, string>;
}

function createInitialDatabase(): KavezoDatabase {
  return {
    menuItems: structuredClone(INITIAL_MENU_ITEMS),
    orders: structuredClone(INITIAL_ORDERS),
    reservations: structuredClone(INITIAL_RESERVATIONS),
    reviews: structuredClone(INITIAL_REVIEWS),
    promoCodes: structuredClone(INITIAL_PROMO_CODES),
    inventory: structuredClone(INITIAL_INVENTORY),
    stockMovements: structuredClone(INITIAL_STOCK_MOVEMENTS),
    expenses: structuredClone(INITIAL_EXPENSES),
    staffLogs: [],
    notifications: [],
    settings: structuredClone(INITIAL_SETTINGS),
    deductedOrderIds: ['KVZ-1041', 'KVZ-1040', 'KVZ-1039', 'KVZ-1038', 'KVZ-1037', 'KVZ-1036', 'KVZ-1035'],
    usedIdempotencyKeys: {},
  };
}

let cachedDb: KavezoDatabase | null = null;

export function readKavezoDb(): KavezoDatabase {
  if (cachedDb) return cachedDb;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<KavezoDatabase>;
      const base = createInitialDatabase();
      cachedDb = {
        ...base,
        ...parsed,
        settings: { ...base.settings, ...(parsed.settings || {}) },
        menuItems: Array.isArray(parsed.menuItems) ? parsed.menuItems : base.menuItems,
        orders: Array.isArray(parsed.orders) ? parsed.orders : base.orders,
        reservations: Array.isArray(parsed.reservations) ? parsed.reservations : base.reservations,
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : base.reviews,
        promoCodes: Array.isArray(parsed.promoCodes) ? parsed.promoCodes : base.promoCodes,
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : base.inventory,
        stockMovements: Array.isArray(parsed.stockMovements)
          ? parsed.stockMovements
          : base.stockMovements,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : base.expenses,
        staffLogs: Array.isArray(parsed.staffLogs) ? parsed.staffLogs : base.staffLogs,
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : base.notifications,
        deductedOrderIds: Array.isArray(parsed.deductedOrderIds)
          ? parsed.deductedOrderIds
          : base.deductedOrderIds,
        usedIdempotencyKeys:
          parsed.usedIdempotencyKeys && typeof parsed.usedIdempotencyKeys === 'object'
            ? parsed.usedIdempotencyKeys
            : base.usedIdempotencyKeys,
      };
      return cachedDb;
    }
  } catch {
    // Fall back to fresh seeded database if corrupt
  }

  cachedDb = createInitialDatabase();
  writeKavezoDb(cachedDb);
  return cachedDb;
}

export function writeKavezoDb(db: KavezoDatabase): void {
  cachedDb = db;
  fs.writeFileSync(STORE_PATH, JSON.stringify(db, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

export function addStaffActivityLog(
  db: KavezoDatabase,
  entry: Omit<StaffActivityLog, 'id' | 'createdAt'>
): void {
  db.staffLogs.unshift({
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  });
  if (db.staffLogs.length > 200) {
    db.staffLogs = db.staffLogs.slice(0, 200);
  }
}

export function pushAdminNotification(
  db: KavezoDatabase,
  notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>
): void {
  db.notifications.unshift({
    ...notif,
    id: `adm-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    read: false,
  });
  if (db.notifications.length > 50) {
    db.notifications = db.notifications.slice(0, 50);
  }
}
