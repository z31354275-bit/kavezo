export type DrinkCategory =
  | 'Hot Coffee'
  | 'Iced Coffee'
  | 'Freeze Blended'
  | 'Mojitos'
  | 'Iced Tea'
  | 'Milkshakes';

export type MenuFilterCategory = 'Featured' | DrinkCategory | 'All Drinks';

export type MenuSortOption = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

export interface DrinkVisualSpec {
  variant:
    | 'espresso'
    | 'doppio'
    | 'macchiato'
    | 'americano'
    | 'cappuccino'
    | 'latte'
    | 'hazelnut'
    | 'butterscotch'
    | 'vanilla'
    | 'caramel-macchiato'
    | 'dark-mocha'
    | 'white-mocha'
    | 'hot-chocolate'
    | 'iced-americano'
    | 'iced-latte'
    | 'iced-cappuccino'
    | 'iced-hazelnut'
    | 'iced-butterscotch'
    | 'iced-vanilla'
    | 'iced-mocha'
    | 'caramel-frappee'
    | 'choco-crusher'
    | 'hazelnut-mocha-frappee'
    | 'blood-orange-frappee'
    | 'oreo-frappee'
    | 'strawberry-frappee'
    | 'passion-melon-mojito'
    | 'green-apple-mojito'
    | 'bluelagoon-mojito'
    | 'virgin-mojito'
    | 'kiwi-mojito'
    | 'raspberry-tea'
    | 'mango-tea'
    | 'peach-tea'
    | 'strawberry-shake'
    | 'mango-shake'
    | 'green-apple-shake'
    | 'chocolate-shake';
}

export type StockStatus = 'in-stock' | 'out-of-stock';

export interface DrinkSizeVariant {
  label: DrinkSize;
  priceDelta: number;
}

export interface RecipeIngredientUsage {
  inventoryItemId: string;
  quantityPerCup: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: DrinkCategory;
  price: number;
  description: string;
  tastingNotes: string;
  prepMinutes: number;
  image?: string;
  visual: DrinkVisualSpec['variant'];
  isSignature?: boolean;
  isPopular?: boolean;
  isNew?: boolean;
  available: boolean;
  stockStatus?: StockStatus;
  variants?: DrinkSizeVariant[];
  ingredients?: string[];
  recipe?: RecipeIngredientUsage[];
}

export type DrinkSize = 'Regular' | 'Large';
export type SweetnessLevel = 'Less Sugar' | 'Regular' | 'Extra Sweet';

export interface CartItem {
  cartKey: string;
  itemId: string;
  name: string;
  category: DrinkCategory;
  unitPrice: number;
  quantity: number;
  size: DrinkSize;
  sweetness: SweetnessLevel;
  image?: string;
  visual: DrinkVisualSpec['variant'];
}

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Brewing'
  | 'Ready'
  | 'Completed'
  | 'Cancelled';

export type OrderType = 'dine-in' | 'pickup' | 'delivery';
export type PaymentMethod = 'Bkash' | 'Nagad' | 'Card' | 'Cash at Counter';
export type PaymentVerificationStatus =
  | 'Pay at Counter'
  | 'Awaiting Staff Verification'
  | 'Verified'
  | 'Refunded';

export interface OrderItemSummary {
  itemId: string;
  name: string;
  category: DrinkCategory;
  quantity: number;
  unitPrice: number;
  size: DrinkSize;
  sweetness?: SweetnessLevel;
}

export interface OrderActivityEntry {
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export interface Order {
  id: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  tableOrAddress?: string;
  paymentMethod: PaymentMethod;
  paymentVerificationStatus: PaymentVerificationStatus;
  transactionId: string;
  items: OrderItemSummary[];
  subtotal: number;
  discount: number;
  refundAmount?: number;
  promoCode?: string;
  total: number;
  status: OrderStatus;
  cancellationReason?: string;
  estimatedWaitMins: number;
  activityLog?: OrderActivityEntry[];
}

export interface PublicOrderTrackView {
  id: string;
  createdAt: string;
  updatedAt: string;
  customerFirstName: string;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  paymentVerificationStatus: PaymentVerificationStatus;
  items: OrderItemSummary[];
  subtotal: number;
  discount: number;
  promoCode?: string;
  total: number;
  status: OrderStatus;
  cancellationReason?: string;
  estimatedWaitMins: number;
  activityLog?: OrderActivityEntry[];
}

export type ReservationType = 'Table' | 'Event' | 'Feedback';
export type ReservationStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Seated'
  | 'Completed'
  | 'Declined'
  | 'Cancelled';

export interface Reservation {
  id: string;
  type: ReservationType;
  customerName: string;
  email: string;
  phone: string;
  date: string;
  time: string;
  guests: number;
  tablePreference?: string;
  assignedTable?: string;
  notes: string;
  status: ReservationStatus;
  declineReason?: string;
  feedbackStatus?: 'Pending' | 'Reviewed' | 'Responded' | 'Archived';
  staffReply?: string;
  respondedAt?: string;
  createdAt: string;
}

export interface PublicReservationStatusView {
  id: string;
  type: ReservationType;
  date: string;
  time: string;
  guests: number;
  tablePreference?: string;
  assignedTable?: string;
  status: ReservationStatus;
  declineReason?: string;
  createdAt: string;
}

export type ReviewModerationStatus = 'Published' | 'Reviewed' | 'Archived';

export interface Review {
  id: string;
  author: string;
  badge: string;
  triedItem: string;
  rating: number;
  foodScore: number;
  serviceScore: number;
  atmosphereScore: number;
  comment: string;
  isDemoSample?: boolean;
  moderationStatus?: ReviewModerationStatus;
  staffReply?: string;
  createdAt: string;
}

export interface PromoCode {
  code: string;
  description: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  maxDiscount?: number;
  startsAt?: string;
  expiresAt?: string;
  maxTotalUses?: number;
  perCustomerLimit?: number;
  applicableCategories?: DrinkCategory[];
  usedCount?: number;
  customerUsage?: Record<string, number>;
  active: boolean;
}

export type InventoryCategory =
  | 'Coffee Beans'
  | 'Milk'
  | 'Sugar'
  | 'Chocolate'
  | 'Syrups'
  | 'Cream'
  | 'Tea'
  | 'Packaging Materials'
  | 'Other Ingredients';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  unit: string;
  quantity: number;
  minStockLevel: number;
  unitCost: number;
  supplier: string;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  inventoryItemId: string;
  itemName: string;
  type: 'purchase' | 'usage' | 'order-deduction' | 'adjustment';
  delta: number;
  unit: string;
  note: string;
  actor: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Ingredients'
  | 'Staff Salaries'
  | 'Rent'
  | 'Electricity'
  | 'Water'
  | 'Packaging'
  | 'Maintenance'
  | 'Marketing'
  | 'Other Expenses';

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  paymentDate: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export type StaffRole = 'Super Admin' | 'Manager' | 'Cashier' | 'Kitchen Staff';

export interface StaffAccountSummary {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  active: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export interface StaffActivityLog {
  id: string;
  actorName: string;
  actorEmail: string;
  role: StaffRole;
  action: string;
  target: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  kind?: 'order' | 'reservation' | 'payment' | 'inventory' | 'feedback' | 'system';
  orderId?: string;
  targetTab?: string;
  timestamp: string;
  read: boolean;
}

export interface StoreSettings {
  cafeName: string;
  phone: string;
  addressFull: string;
  hoursSummary: string;
  tables: string[];
  defaultPrepMinutes: number;
  soundAlertsEnabled: boolean;
  acceptingOrders: boolean;
}

export type DateRangePreset =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'month'
  | 'custom'
  | 'all';

export interface CustomerSummary {
  phone: string;
  name: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string;
  isReturning: boolean;
  orders: Order[];
}

export interface SalesMetrics {
  grossRevenue: number;
  totalDiscountsGiven: number;
  totalRefunds: number;
  netSales: number;
  totalExpenses: number;
  hasExpenseData: boolean;
  netProfit: number | null;
  totalRevenue: number;
  todayRevenue: number;
  verifiedOrderCount: number;
  pendingOrderCount: number;
  activeQueueCount: number;
  completedOrderCount: number;
  reservationCount: number;
  uniqueCustomerCount: number;
  averageOrderValue: number;
  previousPeriodNetSales: number;
  periodDeltaPercent: number | null;
  dailyRevenueSeries: Array<{ dateKey: string; label: string; revenue: number; orders: number }>;
  topSellingDrinks: Array<{ name: string; cups: number; revenue: number }>;
  leastSellingDrinks: Array<{ name: string; cups: number; revenue: number }>;
  revenueByCategory: Array<{ category: DrinkCategory; revenue: number; percent: number }>;
  paymentBreakdown: Array<{ method: PaymentMethod; count: number; total: number }>;
  expenseBreakdown: Array<{ category: ExpenseCategory; total: number }>;
}
