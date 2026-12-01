import type {
  CartItem,
  CustomerSummary,
  DateRangePreset,
  DrinkCategory,
  ExpenseCategory,
  ExpenseRecord,
  InventoryItem,
  MenuFilterCategory,
  MenuItem,
  MenuSortOption,
  Order,
  OrderStatus,
  PaymentMethod,
  PromoCode,
  Reservation,
  ReservationStatus,
  Review,
  SalesMetrics,
  StaffRole,
} from '../types/kavezo';

export function formatBDT(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

export function sanitizeImageUrl(url: string | undefined): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    if (trimmed.length > 2_000_000) return undefined;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function isItemOrderable(item: MenuItem): boolean {
  return Boolean(item.available) && item.stockStatus !== 'out-of-stock';
}

export function validatePromoEligibility(params: {
  items: CartItem[];
  rawPromoCode: string;
  promoCodes: PromoCode[];
  customerPhone?: string;
  now?: Date;
}): {
  subtotal: number;
  discount: number;
  total: number;
  appliedPromo: PromoCode | null;
  promoMessage: string | null;
  promoValid: boolean;
} {
  const subtotal = params.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const cleaned = params.rawPromoCode.trim().toUpperCase();
  const now = params.now ?? new Date();

  if (!cleaned) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: null,
      promoValid: false,
    };
  }

  const matched = params.promoCodes.find((p) => p.code.toUpperCase() === cleaned && p.active);
  if (!matched) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: 'Promo code not recognized or inactive.',
      promoValid: false,
    };
  }

  const todayIso = now.toISOString().slice(0, 10);
  if (matched.startsAt && todayIso < matched.startsAt) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: `${matched.code} starts on ${matched.startsAt}.`,
      promoValid: false,
    };
  }
  if (matched.expiresAt && todayIso > matched.expiresAt) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: `${matched.code} expired on ${matched.expiresAt}.`,
      promoValid: false,
    };
  }

  if (typeof matched.maxTotalUses === 'number' && (matched.usedCount ?? 0) >= matched.maxTotalUses) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: `${matched.code} has reached its redemption limit.`,
      promoValid: false,
    };
  }

  const normalizedPhone = (params.customerPhone ?? '').replace(/\s+/g, '').trim();
  if (
    normalizedPhone &&
    typeof matched.perCustomerLimit === 'number' &&
    (matched.customerUsage?.[normalizedPhone] ?? 0) >= matched.perCustomerLimit
  ) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: `You have already used ${matched.code} the maximum number of times.`,
      promoValid: false,
    };
  }

  const eligibleItems =
    matched.applicableCategories && matched.applicableCategories.length > 0
      ? params.items.filter((i) => matched.applicableCategories?.includes(i.category))
      : params.items;

  if (eligibleItems.length === 0 && params.items.length > 0) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: `${matched.code} applies only to ${matched.applicableCategories?.join(', ')}.`,
      promoValid: false,
    };
  }

  const eligibleSubtotal = eligibleItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  if (eligibleSubtotal < matched.minOrder) {
    return {
      subtotal,
      discount: 0,
      total: subtotal,
      appliedPromo: null,
      promoMessage: `Minimum eligible order of ${formatBDT(matched.minOrder)} required for ${matched.code}.`,
      promoValid: false,
    };
  }

  let rawDiscount =
    matched.discountType === 'percent'
      ? Math.round((eligibleSubtotal * matched.value) / 100)
      : matched.value;

  if (typeof matched.maxDiscount === 'number' && matched.maxDiscount > 0) {
    rawDiscount = Math.min(rawDiscount, matched.maxDiscount);
  }

  const discount = Math.min(subtotal, Math.max(0, rawDiscount));

  return {
    subtotal,
    discount,
    total: Math.max(0, subtotal - discount),
    appliedPromo: matched,
    promoMessage: `${matched.code} applied (-${formatBDT(discount)})`,
    promoValid: true,
  };
}

export function calculateCartTotals(
  items: CartItem[],
  rawPromoCode: string,
  promoCodes: PromoCode[],
  customerPhone?: string,
  now?: Date
) {
  return validatePromoEligibility({ items, rawPromoCode, promoCodes, customerPhone, now });
}

export function filterAndSortMenu(
  items: MenuItem[],
  options: {
    category: MenuFilterCategory;
    search: string;
    sort: MenuSortOption;
    includeUnavailable?: boolean;
  }
): MenuItem[] {
  const query = options.search.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (!options.includeUnavailable && !item.available) return false;

    const matchesCategory =
      options.category === 'All Drinks'
        ? true
        : options.category === 'Featured'
          ? Boolean(item.isSignature || item.isPopular)
          : item.category === options.category;

    if (!matchesCategory) return false;

    if (!query) return true;
    return (
      item.name.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.tastingNotes.toLowerCase().includes(query)
    );
  });

  const sorted = [...filtered];
  if (options.sort === 'price-asc') {
    sorted.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
  } else if (options.sort === 'price-desc') {
    sorted.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
  } else if (options.sort === 'name-asc') {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  } else {
    sorted.sort((a, b) => {
      const scoreA = (a.isSignature ? 2 : 0) + (a.isPopular ? 1 : 0);
      const scoreB = (b.isSignature ? 2 : 0) + (b.isPopular ? 1 : 0);
      return scoreB - scoreA;
    });
  }

  return sorted;
}

const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Pending: ['Confirmed', 'Brewing', 'Cancelled'],
  Confirmed: ['Brewing', 'Cancelled'],
  Brewing: ['Ready', 'Cancelled'],
  Ready: ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): {
  allowed: boolean;
  reason?: string;
} {
  if (from === to) {
    return { allowed: false, reason: `Order is already marked ${to}.` };
  }
  const allowedTargets = VALID_ORDER_TRANSITIONS[from] ?? [];
  if (!allowedTargets.includes(to)) {
    return {
      allowed: false,
      reason: `Cannot move an order from ${from} directly to ${to}.`,
    };
  }
  return { allowed: true };
}

const VALID_RESERVATION_TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  Pending: ['Confirmed', 'Declined', 'Cancelled'],
  Confirmed: ['Seated', 'Completed', 'Declined', 'Cancelled'],
  Seated: ['Completed', 'Cancelled'],
  Completed: [],
  Declined: [],
  Cancelled: [],
};

export function canTransitionReservationStatus(
  from: ReservationStatus,
  to: ReservationStatus
): { allowed: boolean; reason?: string } {
  if (from === to) return { allowed: false, reason: `Reservation is already ${to}.` };
  const allowedTargets = VALID_RESERVATION_TRANSITIONS[from] ?? [];
  if (!allowedTargets.includes(to)) {
    return { allowed: false, reason: `Cannot transition reservation from ${from} to ${to}.` };
  }
  return { allowed: true };
}

function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return -1;
  return h * 60 + m;
}

export function hasTableReservationOverlap(
  reservations: Reservation[],
  candidate: {
    id?: string;
    date: string;
    time: string;
    assignedTable?: string;
  },
  slotDurationMinutes = 90
): Reservation | null {
  if (!candidate.assignedTable || !candidate.date || !candidate.time) return null;
  const targetMins = timeToMinutes(candidate.time);
  if (targetMins < 0) return null;

  for (const res of reservations) {
    if (res.id === candidate.id) continue;
    if (res.type === 'Feedback') continue;
    if (res.status !== 'Confirmed' && res.status !== 'Seated') continue;
    if (res.assignedTable !== candidate.assignedTable) continue;
    if (res.date !== candidate.date) continue;

    const existingMins = timeToMinutes(res.time);
    if (existingMins < 0) continue;
    if (Math.abs(existingMins - targetMins) < slotDurationMinutes) {
      return res;
    }
  }
  return null;
}

export function resolveDateRangeBounds(
  preset: DateRangePreset,
  options?: { customStart?: string; customEnd?: string; referenceDate?: Date }
): {
  startKey: string | null;
  endKey: string | null;
  prevStartKey: string | null;
  prevEndKey: string | null;
} {
  const ref = options?.referenceDate ?? new Date();
  const todayKey = ref.toISOString().slice(0, 10);

  if (preset === 'all') {
    return { startKey: null, endKey: null, prevStartKey: null, prevEndKey: null };
  }

  const addDays = (dateStr: string, delta: number): string => {
    const d = new Date(`${dateStr}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + delta);
    return d.toISOString().slice(0, 10);
  };

  if (preset === 'today') {
    const prev = addDays(todayKey, -1);
    return { startKey: todayKey, endKey: todayKey, prevStartKey: prev, prevEndKey: prev };
  }

  if (preset === 'yesterday') {
    const yest = addDays(todayKey, -1);
    const prev = addDays(todayKey, -2);
    return { startKey: yest, endKey: yest, prevStartKey: prev, prevEndKey: prev };
  }

  if (preset === '7d') {
    const startKey = addDays(todayKey, -6);
    const prevEndKey = addDays(startKey, -1);
    const prevStartKey = addDays(prevEndKey, -6);
    return { startKey, endKey: todayKey, prevStartKey, prevEndKey };
  }

  if (preset === '30d') {
    const startKey = addDays(todayKey, -29);
    const prevEndKey = addDays(startKey, -1);
    const prevStartKey = addDays(prevEndKey, -29);
    return { startKey, endKey: todayKey, prevStartKey, prevEndKey };
  }

  if (preset === 'month') {
    const startKey = `${todayKey.slice(0, 7)}-01`;
    const prevMonthEnd = addDays(startKey, -1);
    const prevMonthStart = `${prevMonthEnd.slice(0, 7)}-01`;
    return { startKey, endKey: todayKey, prevStartKey: prevMonthStart, prevEndKey: prevMonthEnd };
  }

  const startKey = options?.customStart || todayKey;
  const endKey = options?.customEnd || startKey;
  const diffDays = Math.max(
    1,
    Math.round(
      (new Date(`${endKey}T00:00:00Z`).getTime() - new Date(`${startKey}T00:00:00Z`).getTime()) /
        86_400_000
    ) + 1
  );
  const prevEndKey = addDays(startKey, -1);
  const prevStartKey = addDays(prevEndKey, -(diffDays - 1));
  return { startKey, endKey, prevStartKey, prevEndKey };
}

function isDateKeyInRange(dateKey: string, startKey: string | null, endKey: string | null): boolean {
  if (startKey && dateKey < startKey) return false;
  if (endKey && dateKey > endKey) return false;
  return true;
}

export function computeSalesMetrics(
  orders: Order[],
  options?: {
    referenceDate?: Date;
    preset?: DateRangePreset;
    customStart?: string;
    customEnd?: string;
    expenses?: ExpenseRecord[];
    reservations?: Reservation[];
    menuItems?: MenuItem[];
  }
): SalesMetrics {
  const ref = options?.referenceDate ?? new Date();
  const preset = options?.preset ?? '7d';
  const expenses = options?.expenses ?? [];
  const reservations = options?.reservations ?? [];

  const bounds = resolveDateRangeBounds(preset, {
    customStart: options?.customStart,
    customEnd: options?.customEnd,
    referenceDate: ref,
  });

  const nonCancelledAll = orders.filter((o) => o.status !== 'Cancelled');
  const todayKey = ref.toISOString().slice(0, 10);
  const todayRevenue = nonCancelledAll
    .filter((o) => o.createdAt.slice(0, 10) === todayKey)
    .reduce((sum, o) => sum + o.total - (o.refundAmount ?? 0), 0);

  const periodOrders = nonCancelledAll.filter((o) =>
    isDateKeyInRange(o.createdAt.slice(0, 10), bounds.startKey, bounds.endKey)
  );
  const previousPeriodOrders =
    bounds.prevStartKey && bounds.prevEndKey
      ? nonCancelledAll.filter((o) =>
          isDateKeyInRange(o.createdAt.slice(0, 10), bounds.prevStartKey, bounds.prevEndKey)
        )
      : [];

  const grossRevenue = periodOrders.reduce((sum, o) => sum + o.subtotal, 0);
  const totalDiscountsGiven = periodOrders.reduce((sum, o) => sum + o.discount, 0);
  const totalRefunds = periodOrders.reduce((sum, o) => sum + (o.refundAmount ?? 0), 0);
  const netSales = Math.max(0, grossRevenue - totalDiscountsGiven - totalRefunds);

  const previousPeriodNetSales = Math.max(
    0,
    previousPeriodOrders.reduce((sum, o) => sum + (o.subtotal - o.discount - (o.refundAmount ?? 0)), 0)
  );
  const periodDeltaPercent =
    previousPeriodOrders.length > 0 && previousPeriodNetSales > 0
      ? Math.round(((netSales - previousPeriodNetSales) / previousPeriodNetSales) * 100)
      : null;

  const periodExpenses = expenses.filter((ex) =>
    isDateKeyInRange(ex.paymentDate.slice(0, 10), bounds.startKey, bounds.endKey)
  );
  const totalExpenses = periodExpenses.reduce((sum, ex) => sum + ex.amount, 0);
  const hasExpenseData = periodExpenses.length > 0;
  const netProfit = hasExpenseData ? netSales - totalExpenses : null;

  const pendingOrderCount = periodOrders.filter((o) => o.status === 'Pending').length;
  const activeQueueCount = periodOrders.filter(
    (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Brewing' || o.status === 'Ready'
  ).length;
  const completedOrderCount = periodOrders.filter((o) => o.status === 'Completed').length;
  const averageOrderValue =
    periodOrders.length > 0 ? Math.round(netSales / periodOrders.length) : 0;

  const reservationCount = reservations.filter(
    (r) =>
      r.type !== 'Feedback' &&
      r.status !== 'Declined' &&
      r.status !== 'Cancelled' &&
      isDateKeyInRange(r.date.slice(0, 10), bounds.startKey, bounds.endKey)
  ).length;

  const uniqueCustomerCount = new Set(
    periodOrders.map((o) => o.customerPhone.replace(/\s+/g, '').trim()).filter(Boolean)
  ).size;

  // Daily series: show 7 days up to endKey (or anchor)
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let chartAnchor = bounds.endKey ? new Date(`${bounds.endKey}T00:00:00Z`) : new Date(ref);
  if (preset === 'all' && nonCancelledAll.length > 0) {
    const latestMs = Math.max(
      chartAnchor.getTime(),
      ...nonCancelledAll.map((o) => new Date(o.createdAt).getTime())
    );
    chartAnchor = new Date(latestMs);
  }

  const days: Array<{ dateKey: string; label: string; revenue: number; orders: number }> = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(chartAnchor);
    d.setUTCDate(chartAnchor.getUTCDate() - i);
    const dateKey = d.toISOString().slice(0, 10);
    const label = `${monthNames[d.getUTCMonth()]} ${d.getUTCDate()}`;
    days.push({ dateKey, label, revenue: 0, orders: 0 });
  }
  const dayMap = new Map(days.map((d) => [d.dateKey, d]));

  const drinkMap = new Map<string, { name: string; cups: number; revenue: number }>();
  const categories: DrinkCategory[] = [
    'Hot Coffee',
    'Freeze Blended',
    'Iced Coffee',
    'Mojitos',
    'Iced Tea',
    'Milkshakes',
  ];
  const categoryRevenueMap = new Map<DrinkCategory, number>(categories.map((c) => [c, 0]));
  const paymentMap = new Map<PaymentMethod, { method: PaymentMethod; count: number; total: number }>();

  for (const order of periodOrders) {
    const dayKey = order.createdAt.slice(0, 10);
    const targetDay = dayMap.get(dayKey);
    const orderNet = Math.max(0, order.total - (order.refundAmount ?? 0));
    if (targetDay) {
      targetDay.revenue += orderNet;
      targetDay.orders += 1;
    }

    const pmEntry = paymentMap.get(order.paymentMethod);
    if (pmEntry) {
      pmEntry.count += 1;
      pmEntry.total += orderNet;
    } else {
      paymentMap.set(order.paymentMethod, {
        method: order.paymentMethod,
        count: 1,
        total: orderNet,
      });
    }

    for (const item of order.items) {
      const lineRevenue = item.unitPrice * item.quantity;
      const existing = drinkMap.get(item.name);
      if (existing) {
        existing.cups += item.quantity;
        existing.revenue += lineRevenue;
      } else {
        drinkMap.set(item.name, { name: item.name, cups: item.quantity, revenue: lineRevenue });
      }
      categoryRevenueMap.set(item.category, (categoryRevenueMap.get(item.category) ?? 0) + lineRevenue);
    }
  }

  const allDrinkStats = Array.from(drinkMap.values());
  const topSellingDrinks = [...allDrinkStats]
    .sort((a, b) => b.cups - a.cups || b.revenue - a.revenue)
    .slice(0, 5);

  const leastSellingDrinks = [...allDrinkStats]
    .sort((a, b) => a.cups - b.cups || a.revenue - b.revenue)
    .slice(0, 5);

  const grossItemRevenue = Array.from(categoryRevenueMap.values()).reduce((a, b) => a + b, 0);
  const revenueByCategory = categories
    .map((category) => {
      const rev = categoryRevenueMap.get(category) ?? 0;
      const percent = grossItemRevenue > 0 ? Math.round((rev / grossItemRevenue) * 100) : 0;
      return { category, revenue: rev, percent };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const expenseMap = new Map<ExpenseCategory, number>();
  for (const ex of periodExpenses) {
    expenseMap.set(ex.category, (expenseMap.get(ex.category) ?? 0) + ex.amount);
  }
  const expenseBreakdown = Array.from(expenseMap.entries())
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);

  return {
    grossRevenue,
    totalDiscountsGiven,
    totalRefunds,
    netSales,
    totalExpenses,
    hasExpenseData,
    netProfit,
    totalRevenue: netSales,
    todayRevenue,
    verifiedOrderCount: periodOrders.length,
    pendingOrderCount,
    activeQueueCount,
    completedOrderCount,
    reservationCount,
    uniqueCustomerCount,
    averageOrderValue,
    previousPeriodNetSales,
    periodDeltaPercent,
    dailyRevenueSeries: days,
    topSellingDrinks,
    leastSellingDrinks,
    revenueByCategory,
    paymentBreakdown: Array.from(paymentMap.values()).sort((a, b) => b.total - a.total),
    expenseBreakdown,
  };
}

export function buildCustomerDirectory(orders: Order[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  for (const order of orders) {
    const phoneKey = order.customerPhone.replace(/\s+/g, '').trim() || order.customerName;
    const netOrderValue =
      order.status === 'Cancelled' ? 0 : Math.max(0, order.total - (order.refundAmount ?? 0));

    const existing = map.get(phoneKey);
    if (!existing) {
      map.set(phoneKey, {
        phone: order.customerPhone,
        name: order.customerName,
        totalOrders: 1,
        totalSpent: netOrderValue,
        lastOrderDate: order.createdAt,
        isReturning: false,
        orders: [order],
      });
    } else {
      existing.totalOrders += 1;
      existing.totalSpent += netOrderValue;
      if (order.createdAt > existing.lastOrderDate) {
        existing.lastOrderDate = order.createdAt;
        existing.name = order.customerName;
      }
      existing.isReturning = existing.totalOrders > 1;
      existing.orders.push(order);
    }
  }

  return Array.from(map.values())
    .map((c) => ({
      ...c,
      orders: [...c.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    }))
    .sort((a, b) => b.totalSpent - a.totalSpent || b.lastOrderDate.localeCompare(a.lastOrderDate));
}

export function computeRecipeDeductions(
  order: Order,
  menuItems: MenuItem[],
  inventory: InventoryItem[]
): Array<{ inventoryItemId: string; quantityToDeduct: number; itemName: string; unit: string }> {
  const menuMap = new Map(menuItems.map((m) => [m.id, m]));
  const invMap = new Map(inventory.map((i) => [i.id, i]));
  const totals = new Map<string, number>();

  for (const line of order.items) {
    const menuItem = menuMap.get(line.itemId);
    if (!menuItem?.recipe || menuItem.recipe.length === 0) continue;

    for (const usage of menuItem.recipe) {
      if (!invMap.has(usage.inventoryItemId) || usage.quantityPerCup <= 0) continue;
      totals.set(
        usage.inventoryItemId,
        (totals.get(usage.inventoryItemId) ?? 0) + usage.quantityPerCup * line.quantity
      );
    }
  }

  return Array.from(totals.entries()).map(([inventoryItemId, quantityToDeduct]) => {
    const inv = invMap.get(inventoryItemId)!;
    return {
      inventoryItemId,
      quantityToDeduct,
      itemName: inv.name,
      unit: inv.unit,
    };
  });
}

export function hasRolePermission(role: StaffRole, requiredRoles: StaffRole[]): boolean {
  return requiredRoles.includes(role);
}

export function computeReviewStats(reviews: Review[]): {
  averageRating: string;
  totalReviews: number;
  foodAvg: string;
  serviceAvg: string;
  atmosphereAvg: string;
} {
  const visible = reviews.filter((r) => r.moderationStatus !== 'Archived');
  if (visible.length === 0) {
    return {
      averageRating: '5.0',
      totalReviews: 0,
      foodAvg: '5.0',
      serviceAvg: '5.0',
      atmosphereAvg: '5.0',
    };
  }
  const n = visible.length;
  const ratingSum = visible.reduce((s, r) => s + r.rating, 0);
  const foodSum = visible.reduce((s, r) => s + r.foodScore, 0);
  const serviceSum = visible.reduce((s, r) => s + r.serviceScore, 0);
  const atmosphereSum = visible.reduce((s, r) => s + r.atmosphereScore, 0);

  return {
    averageRating: (ratingSum / n).toFixed(1),
    totalReviews: n,
    foodAvg: (foodSum / n).toFixed(1),
    serviceAvg: (serviceSum / n).toFixed(1),
    atmosphereAvg: (atmosphereSum / n).toFixed(1),
  };
}

export function validateReservationForm(input: {
  mode: 'Table' | 'Event' | 'Feedback';
  name: string;
  email: string;
  phone: string;
  date?: string;
  todayDate?: string;
  guests: number;
  notes: string;
}): { valid: boolean; error: string | null } {
  if (!input.name.trim()) {
    return { valid: false, error: 'Please enter your full name.' };
  }
  if (!input.phone.trim() || input.phone.trim().length < 6) {
    return { valid: false, error: 'Please enter a valid contact phone number.' };
  }
  if (input.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (input.mode !== 'Feedback') {
    if (input.date && input.todayDate && input.date < input.todayDate) {
      return { valid: false, error: 'Please choose today or a future booking date.' };
    }
    if (input.guests < 1 || input.guests > 40) {
      return { valid: false, error: 'Guest count must be between 1 and 40.' };
    }
  }
  if (input.mode === 'Feedback' && !input.notes.trim()) {
    return { valid: false, error: 'Please write your message or feedback before sending.' };
  }
  return { valid: true, error: null };
}

export function validateCheckoutForm(input: {
  customerName: string;
  customerPhone: string;
  paymentMethod: string;
  transactionId: string;
  orderType: string;
  tableOrAddress: string;
}): { valid: boolean; error: string | null } {
  if (!input.customerName.trim()) {
    return { valid: false, error: 'Please enter your name for the order.' };
  }
  if (!input.customerPhone.trim() || input.customerPhone.trim().length < 6) {
    return { valid: false, error: 'Please enter a valid phone number.' };
  }
  if (input.orderType === 'delivery' && !input.tableOrAddress.trim()) {
    return { valid: false, error: 'Please enter your delivery address in Pabna.' };
  }
  if (input.paymentMethod !== 'Cash at Counter' && input.transactionId.trim().length < 4) {
    return {
      valid: false,
      error: `Please enter your ${input.paymentMethod} transaction reference (min 4 chars).`,
    };
  }
  return { valid: true, error: null };
}
