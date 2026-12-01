import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomerDirectory,
  calculateCartTotals,
  canTransitionOrderStatus,
  canTransitionReservationStatus,
  computeRecipeDeductions,
  computeReviewStats,
  computeSalesMetrics,
  filterAndSortMenu,
  formatBDT,
  hasRolePermission,
  hasTableReservationOverlap,
  isItemOrderable,
  sanitizeImageUrl,
  validateCheckoutForm,
  validatePromoEligibility,
  validateReservationForm,
} from './cafeLogic';
import { AuthRateLimiter, validatePasswordStrength } from './adminAuthLogic';
import { INITIAL_INVENTORY, INITIAL_MENU_ITEMS } from '../data/seedData';
import type {
  CartItem,
  ExpenseRecord,
  MenuItem,
  Order,
  PromoCode,
  Reservation,
  Review,
} from '../types/kavezo';

const promos: PromoCode[] = [
  {
    code: 'KAVEZ010',
    description: '10% off orders above ৳200',
    discountType: 'percent',
    value: 10,
    minOrder: 200,
    maxDiscount: 100,
    active: true,
  },
  {
    code: 'PABNA50',
    description: '৳50 off orders above ৳350',
    discountType: 'fixed',
    value: 50,
    minOrder: 350,
    active: true,
  },
  {
    code: 'EXPIRED20',
    description: 'Expired promo',
    discountType: 'percent',
    value: 20,
    minOrder: 100,
    expiresAt: '2026-11-01',
    active: true,
  },
  {
    code: 'HOTONLY15',
    description: '15% off Hot Coffee only',
    discountType: 'percent',
    value: 15,
    minOrder: 100,
    applicableCategories: ['Hot Coffee'],
    maxTotalUses: 2,
    usedCount: 1,
    perCustomerLimit: 1,
    customerUsage: { '01712345678': 1 },
    active: true,
  },
];

const sampleCart: CartItem[] = [
  {
    cartKey: 'hazelnut-latte__Regular__Regular',
    itemId: 'hazelnut-latte',
    name: 'Hazelnut Latte',
    category: 'Hot Coffee',
    unitPrice: 200,
    quantity: 2,
    size: 'Regular',
    sweetness: 'Regular',
    visual: 'hazelnut',
  },
];

test('formatBDT formats currency with Taka symbol', () => {
  assert.equal(formatBDT(1200), '৳1,200');
  assert.equal(formatBDT(200), '৳200');
});

test('calculateCartTotals applies percentage, fixed, max cap, expiry, and category/customer limits', () => {
  const now = new Date('2026-11-30T12:00:00Z');
  const pct = calculateCartTotals(sampleCart, 'kavez010', promos, undefined, now);
  assert.equal(pct.subtotal, 400);
  assert.equal(pct.discount, 40);
  assert.equal(pct.total, 360);
  assert.equal(pct.promoValid, true);

  const fixed = calculateCartTotals(sampleCart, 'PABNA50', promos, undefined, now);
  assert.equal(fixed.discount, 50);
  assert.equal(fixed.total, 350);

  const expired = validatePromoEligibility({
    items: sampleCart,
    rawPromoCode: 'EXPIRED20',
    promoCodes: promos,
    now,
  });
  assert.equal(expired.promoValid, false);
  assert.match(expired.promoMessage || '', /expired/i);

  const perCustomerBlocked = validatePromoEligibility({
    items: sampleCart,
    rawPromoCode: 'HOTONLY15',
    promoCodes: promos,
    customerPhone: '01712345678',
    now,
  });
  assert.equal(perCustomerBlocked.promoValid, false);

  const allowedNewPhone = validatePromoEligibility({
    items: sampleCart,
    rawPromoCode: 'HOTONLY15',
    promoCodes: promos,
    customerPhone: '01799999999',
    now,
  });
  assert.equal(allowedNewPhone.promoValid, true);
  assert.equal(allowedNewPhone.discount, 60);
});

test('filterAndSortMenu filters by category, search, and price order', () => {
  const items: MenuItem[] = [
    {
      id: '1',
      name: 'Single Espresso',
      category: 'Hot Coffee',
      price: 120,
      description: 'Focused extraction',
      tastingNotes: 'Dark cocoa',
      prepMinutes: 4,
      visual: 'espresso',
      available: true,
      stockStatus: 'in-stock',
    },
    {
      id: '2',
      name: 'Hazelnut Latte',
      category: 'Hot Coffee',
      price: 200,
      description: 'Roasted hazelnut latte',
      tastingNotes: 'Nutty creamy',
      prepMinutes: 6,
      visual: 'hazelnut',
      isSignature: true,
      available: true,
      stockStatus: 'in-stock',
    },
    {
      id: '3',
      name: 'Mango Iced Tea',
      category: 'Iced Tea',
      price: 220,
      description: 'Tropical iced tea',
      tastingNotes: 'Bright mango',
      prepMinutes: 5,
      visual: 'mango-tea',
      available: true,
      stockStatus: 'out-of-stock',
    },
  ];

  assert.equal(isItemOrderable(items[1]), true);
  assert.equal(isItemOrderable(items[2]), false);

  const hotOnly = filterAndSortMenu(items, { category: 'Hot Coffee', search: '', sort: 'price-desc' });
  assert.equal(hotOnly.length, 2);
  assert.equal(hotOnly[0].name, 'Hazelnut Latte');

  const searched = filterAndSortMenu(items, { category: 'All Drinks', search: 'mango', sort: 'featured' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, '3');
});

test('canTransitionOrderStatus & canTransitionReservationStatus enforce valid lifecycles', () => {
  assert.equal(canTransitionOrderStatus('Pending', 'Confirmed').allowed, true);
  assert.equal(canTransitionOrderStatus('Pending', 'Brewing').allowed, true);
  assert.equal(canTransitionOrderStatus('Brewing', 'Ready').allowed, true);
  assert.equal(canTransitionOrderStatus('Ready', 'Completed').allowed, true);

  assert.equal(canTransitionOrderStatus('Cancelled', 'Completed').allowed, false);
  assert.equal(canTransitionOrderStatus('Completed', 'Brewing').allowed, false);
  assert.equal(canTransitionOrderStatus('Pending', 'Completed').allowed, false);

  assert.equal(canTransitionReservationStatus('Pending', 'Confirmed').allowed, true);
  assert.equal(canTransitionReservationStatus('Confirmed', 'Seated').allowed, true);
  assert.equal(canTransitionReservationStatus('Seated', 'Completed').allowed, true);
  assert.equal(canTransitionReservationStatus('Declined', 'Confirmed').allowed, false);
});

test('hasTableReservationOverlap prevents double-booking the same table within 90 minutes', () => {
  const existing: Reservation[] = [
    {
      id: 'RES-401',
      type: 'Table',
      customerName: 'Noshin',
      email: '',
      phone: '01715-552233',
      date: '2026-12-01',
      time: '18:30',
      guests: 4,
      assignedTable: 'Window Table 1',
      notes: '',
      status: 'Confirmed',
      createdAt: '2026-11-29T12:00:00Z',
    },
  ];

  const overlap = hasTableReservationOverlap(existing, {
    id: 'RES-402',
    date: '2026-12-01',
    time: '19:00',
    assignedTable: 'Window Table 1',
  });
  assert.ok(overlap);
  assert.equal(overlap?.id, 'RES-401');

  const differentTable = hasTableReservationOverlap(existing, {
    id: 'RES-402',
    date: '2026-12-01',
    time: '19:00',
    assignedTable: 'Lounge Table 3',
  });
  assert.equal(differentTable, null);

  const laterTime = hasTableReservationOverlap(existing, {
    id: 'RES-402',
    date: '2026-12-01',
    time: '20:30',
    assignedTable: 'Window Table 1',
  });
  assert.equal(laterTime, null);
});

test('computeSalesMetrics separates gross revenue, net sales, and net profit only when expenses exist', () => {
  const orders: Order[] = [
    {
      id: 'KVZ-1035',
      createdAt: '2026-11-30T09:00:00Z',
      updatedAt: '2026-11-30T09:15:00Z',
      customerName: 'Farhana',
      customerPhone: '01711-224488',
      orderType: 'dine-in',
      paymentMethod: 'Bkash',
      paymentVerificationStatus: 'Verified',
      transactionId: 'TXN-1',
      items: [{ itemId: 'hazelnut-latte', name: 'Hazelnut Latte', category: 'Hot Coffee', quantity: 2, unitPrice: 200, size: 'Regular' }],
      subtotal: 400,
      discount: 40,
      total: 360,
      status: 'Completed',
      estimatedWaitMins: 10,
    },
    {
      id: 'KVZ-1036',
      createdAt: '2026-11-30T10:00:00Z',
      updatedAt: '2026-11-30T10:05:00Z',
      customerName: 'Cancelled User',
      customerPhone: '01700-000000',
      orderType: 'pickup',
      paymentMethod: 'Cash at Counter',
      paymentVerificationStatus: 'Pay at Counter',
      transactionId: 'CASH',
      items: [{ itemId: 'americano', name: 'Americano', category: 'Hot Coffee', quantity: 1, unitPrice: 140, size: 'Regular' }],
      subtotal: 140,
      discount: 0,
      total: 140,
      status: 'Cancelled',
      estimatedWaitMins: 8,
    },
  ];

  const withoutExpenses = computeSalesMetrics(orders, {
    referenceDate: new Date('2026-11-30T12:00:00Z'),
    preset: '7d',
  });
  assert.equal(withoutExpenses.grossRevenue, 400);
  assert.equal(withoutExpenses.totalDiscountsGiven, 40);
  assert.equal(withoutExpenses.netSales, 360);
  assert.equal(withoutExpenses.hasExpenseData, false);
  assert.equal(withoutExpenses.netProfit, null);
  assert.equal(withoutExpenses.verifiedOrderCount, 1);
  assert.equal(withoutExpenses.dailyRevenueSeries[6].revenue, 360);

  const expenses: ExpenseRecord[] = [
    {
      id: 'EXP-1',
      title: 'Milk & Beans',
      category: 'Ingredients',
      amount: 150,
      paymentDate: '2026-11-30',
      createdBy: 'Admin',
      createdAt: '2026-11-30T08:00:00Z',
    },
  ];

  const withExpenses = computeSalesMetrics(orders, {
    referenceDate: new Date('2026-11-30T12:00:00Z'),
    preset: '7d',
    expenses,
  });
  assert.equal(withExpenses.hasExpenseData, true);
  assert.equal(withExpenses.totalExpenses, 150);
  assert.equal(withExpenses.netProfit, 210);
});

test('buildCustomerDirectory aggregates orders per phone and identifies returning guests', () => {
  const orders: Order[] = [
    {
      id: 'KVZ-1',
      createdAt: '2026-11-28T10:00:00Z',
      updatedAt: '2026-11-28T10:00:00Z',
      customerName: 'Nadia',
      customerPhone: '01712-345678',
      orderType: 'pickup',
      paymentMethod: 'Bkash',
      paymentVerificationStatus: 'Verified',
      transactionId: 'T1',
      items: [],
      subtotal: 200,
      discount: 0,
      total: 200,
      status: 'Completed',
      estimatedWaitMins: 8,
    },
    {
      id: 'KVZ-2',
      createdAt: '2026-11-30T10:00:00Z',
      updatedAt: '2026-11-30T10:00:00Z',
      customerName: 'Nadia Rahman',
      customerPhone: '01712-345678',
      orderType: 'dine-in',
      paymentMethod: 'Cash at Counter',
      paymentVerificationStatus: 'Pay at Counter',
      transactionId: 'CASH',
      items: [],
      subtotal: 300,
      discount: 0,
      total: 300,
      status: 'Completed',
      estimatedWaitMins: 8,
    },
  ];
  const customers = buildCustomerDirectory(orders);
  assert.equal(customers.length, 1);
  assert.equal(customers[0].totalOrders, 2);
  assert.equal(customers[0].totalSpent, 500);
  assert.equal(customers[0].isReturning, true);
});

test('computeRecipeDeductions calculates ingredient quantities only for configured recipes', () => {
  const order: Order = {
    id: 'KVZ-1',
    createdAt: '2026-11-30T10:00:00Z',
    updatedAt: '2026-11-30T10:00:00Z',
    customerName: 'Nadia',
    customerPhone: '01712-345678',
    orderType: 'pickup',
    paymentMethod: 'Bkash',
    paymentVerificationStatus: 'Verified',
    transactionId: 'T1',
    items: [
      { itemId: 'hazelnut-latte', name: 'Hazelnut Latte', category: 'Hot Coffee', quantity: 2, unitPrice: 200, size: 'Regular' },
    ],
    subtotal: 400,
    discount: 0,
    total: 400,
    status: 'Confirmed',
    estimatedWaitMins: 6,
  };
  const deductions = computeRecipeDeductions(order, INITIAL_MENU_ITEMS, INITIAL_INVENTORY);
  const beans = deductions.find((d) => d.inventoryItemId === 'inv-beans');
  const hazelnut = deductions.find((d) => d.inventoryItemId === 'inv-hazelnut');
  assert.equal(beans?.quantityToDeduct, 36);
  assert.equal(hazelnut?.quantityToDeduct, 40);
});

test('sanitizeImageUrl allows safe assets, https URLs, and image data URIs while blocking unsafe scripts', () => {
  assert.equal(sanitizeImageUrl('/src/assets/images/test.jpg'), '/src/assets/images/test.jpg');
  assert.equal(sanitizeImageUrl('https://example.com/coffee.jpg'), 'https://example.com/coffee.jpg');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeImageUrl('data:text/html,<script>alert(1)</script>'), undefined);
});

test('hasRolePermission enforces RBAC tiers cleanly', () => {
  assert.equal(hasRolePermission('Super Admin', ['Super Admin', 'Manager']), true);
  assert.equal(hasRolePermission('Kitchen Staff', ['Super Admin', 'Manager']), false);
});

test('computeReviewStats computes accurate averages and excludes archived reviews', () => {
  const reviews: Review[] = [
    {
      id: 'r1',
      author: 'Guest 1',
      badge: 'Guest',
      triedItem: 'Hazelnut Latte',
      rating: 5,
      foodScore: 5,
      serviceScore: 5,
      atmosphereScore: 5,
      comment: 'Great',
      createdAt: '2026-11-01',
    },
    {
      id: 'r2',
      author: 'Guest 2',
      badge: 'Guest',
      triedItem: 'Iced Latte',
      rating: 4,
      foodScore: 4,
      serviceScore: 5,
      atmosphereScore: 4,
      comment: 'Nice',
      createdAt: '2026-11-02',
    },
    {
      id: 'r3',
      author: 'Archived',
      badge: 'Guest',
      triedItem: 'Iced Latte',
      rating: 1,
      foodScore: 1,
      serviceScore: 1,
      atmosphereScore: 1,
      comment: 'Spam',
      moderationStatus: 'Archived',
      createdAt: '2026-11-02',
    },
  ];
  const stats = computeReviewStats(reviews);
  assert.equal(stats.averageRating, '4.5');
  assert.equal(stats.totalReviews, 2);
});

test('form validators reject empty required fields and past reservation dates', () => {
  assert.equal(
    validateReservationForm({
      mode: 'Table',
      name: '',
      email: '',
      phone: '017123456',
      guests: 2,
      notes: '',
    }).valid,
    false
  );
  assert.equal(
    validateReservationForm({
      mode: 'Table',
      name: 'Nadia',
      email: '',
      phone: '01712345678',
      date: '2026-11-29',
      todayDate: '2026-12-01',
      guests: 2,
      notes: '',
    }).valid,
    false
  );
  assert.equal(
    validateCheckoutForm({
      customerName: 'Nadia',
      customerPhone: '01712345678',
      paymentMethod: 'Bkash',
      transactionId: '',
      orderType: 'pickup',
      tableOrAddress: '',
    }).valid,
    false
  );
});

test('all menu items have distinct visual identities and unique photos', () => {
  assert.equal(INITIAL_MENU_ITEMS.length, 38);
  const visuals = INITIAL_MENU_ITEMS.map((item) => item.visual);
  assert.equal(new Set(visuals).size, INITIAL_MENU_ITEMS.length);

  const images = INITIAL_MENU_ITEMS.map((item) => item.image).filter(Boolean);
  assert.equal(images.length, 22);
  assert.equal(new Set(images).size, images.length);
});

test('AuthRateLimiter locks after max failures and resets cleanly after lockout expires', () => {
  const limiter = new AuthRateLimiter({ maxAttempts: 5, lockoutMs: 60_000 });
  const t0 = 1_000_000;

  for (let i = 1; i <= 4; i++) {
    const res = limiter.recordFailure('login:ip:user', t0 + i * 100);
    assert.equal(res.allowed, true);
    assert.equal(res.remainingAttempts, 5 - i);
  }

  const locked = limiter.recordFailure('login:ip:user', t0 + 500);
  assert.equal(locked.allowed, false);
  assert.equal(locked.remainingAttempts, 0);
  assert.ok(locked.retryAfterSeconds >= 59);

  const duringLock = limiter.check('login:ip:user', t0 + 30_000);
  assert.equal(duringLock.allowed, false);

  const afterCooldown = limiter.check('login:ip:user', t0 + 61_000);
  assert.equal(afterCooldown.allowed, true);
  assert.equal(afterCooldown.remainingAttempts, 5);
});

test('validatePasswordStrength enforces minimum length and character variety', () => {
  assert.equal(validatePasswordStrength('short1').valid, false);
  assert.equal(validatePasswordStrength('onlyletters').valid, false);
  assert.equal(validatePasswordStrength('Kavezo2026!').valid, true);
});
