import { Calendar, Download, Printer, TrendingDown, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import type {
  DateRangePreset,
  ExpenseRecord,
  InventoryItem,
  MenuItem,
  Order,
  Reservation,
} from '../../types/kavezo';
import { computeSalesMetrics, formatBDT } from '../../utils/cafeLogic';

interface AdminOverviewTabProps {
  orders: Order[];
  reservations: Reservation[];
  menuItems: MenuItem[];
  expenses: ExpenseRecord[];
  inventory: InventoryItem[];
  onDownloadCsv: () => void;
  onJumpTab: (tab: 'orders' | 'reservations' | 'inventory' | 'expenses') => void;
}

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' },
  { id: 'custom', label: 'Custom' },
];

export function AdminOverviewTab({
  orders,
  reservations,
  menuItems,
  expenses,
  inventory,
  onDownloadCsv,
  onJumpTab,
}: AdminOverviewTabProps) {
  const [preset, setPreset] = useState<DateRangePreset>('all');
  const [customStart, setCustomStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));

  const metrics = computeSalesMetrics(orders, {
    preset,
    customStart: preset === 'custom' ? customStart : undefined,
    customEnd: preset === 'custom' ? customEnd : undefined,
    expenses,
    reservations,
    menuItems,
  });

  const maxDailyRevenue = Math.max(...metrics.dailyRevenueSeries.map((d) => d.revenue), 1);
  const lowStockItems = inventory.filter((i) => i.quantity <= i.minStockLevel);

  return (
    <div className="space-y-6">
      {/* Date Range & Export Toolbar */}
      <div className="flex flex-col gap-3 rounded-3xl border border-[#E5DACB] bg-white p-4 sm:p-5 print:border-none print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A7668]">
              <Calendar className="h-3.5 w-3.5 text-[#B83B14]" />
              Period:
            </span>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`h-8 rounded-full px-3 text-xs font-bold transition-colors cursor-pointer ${
                  preset === p.id
                    ? 'bg-[#361C11] text-white'
                    : 'border border-[#DFD3C3] bg-[#FAF6F0] text-[#5A463B] hover:border-[#361C11]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={onDownloadCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs font-bold text-[#361C11] hover:border-[#361C11] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#361C11] px-4 text-xs font-bold text-white hover:bg-[#B83B14] transition-colors cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Report</span>
            </button>
          </div>
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="text-xs font-bold text-[#5A463B]">
              From
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="ml-2 h-9 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs text-[#361C11]"
              />
            </label>
            <label className="text-xs font-bold text-[#5A463B]">
              To
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="ml-2 h-9 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs text-[#361C11]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Operational Alert Strip */}
      {lowStockItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0D5C5] bg-[#FFF4EE] px-4 py-3 text-xs print:hidden">
          <p className="font-semibold text-[#B83B14]">
            Low Stock Alert: {lowStockItems.map((i) => `${i.name} (${i.quantity} ${i.unit})`).join(', ')}
          </p>
          <button
            type="button"
            onClick={() => onJumpTab('inventory')}
            className="rounded-full bg-[#B83B14] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#9E310F] cursor-pointer"
          >
            Restock Inventory
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-[#E5DACB] bg-white p-5">
          <p className="text-xs font-medium text-[#6B584C]">Net Sales (Selected Period)</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#361C11] tabular-nums">
            {formatBDT(metrics.netSales)}
          </p>
          <div className="mt-1.5 flex items-center gap-2 text-xs tabular-nums">
            <span className="text-[#2E7D32] font-semibold">
              {metrics.verifiedOrderCount} valid orders
            </span>
            {metrics.periodDeltaPercent !== null && (
              <span
                className={`inline-flex items-center gap-0.5 font-bold ${
                  metrics.periodDeltaPercent >= 0 ? 'text-[#2E7D32]' : 'text-[#B83B14]'
                }`}
              >
                {metrics.periodDeltaPercent >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {metrics.periodDeltaPercent > 0 ? `+${metrics.periodDeltaPercent}%` : `${metrics.periodDeltaPercent}%`} vs prev
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-[#8A7668] tabular-nums">
            Gross {formatBDT(metrics.grossRevenue)} · Disc {formatBDT(metrics.totalDiscountsGiven)}
            {metrics.totalRefunds > 0 ? ` · Ref ${formatBDT(metrics.totalRefunds)}` : ''}
          </p>
        </div>

        <div className="rounded-3xl border border-[#E5DACB] bg-white p-5">
          <p className="text-xs font-medium text-[#6B584C]">Today&apos;s Revenue &amp; AOV</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#361C11] tabular-nums">
            {formatBDT(metrics.todayRevenue)}
          </p>
          <p className="mt-1 text-xs text-[#6B584C] tabular-nums">
            Period Avg Order: <strong className="text-[#361C11]">{formatBDT(metrics.averageOrderValue)}</strong>
          </p>
          <p className="mt-1 text-[11px] text-[#8A7668] tabular-nums">
            {metrics.uniqueCustomerCount} unique guests served
          </p>
        </div>

        <div className="rounded-3xl border border-[#E5DACB] bg-white p-5">
          <p className="text-xs font-medium text-[#6B584C]">Kitchen Queue &amp; Bookings</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-[#B83B14] tabular-nums">
            {metrics.activeQueueCount}
          </p>
          <p className="mt-1 text-xs text-[#6B584C] tabular-nums">
            {metrics.pendingOrderCount} pending · {metrics.completedOrderCount} completed
          </p>
          <div className="mt-2 flex gap-2 print:hidden">
            <button
              type="button"
              onClick={() => onJumpTab('orders')}
              className="text-[11px] font-bold text-[#B83B14] underline underline-offset-2 cursor-pointer"
            >
              Open Queue
            </button>
            <span className="text-[#DFD3C3]">|</span>
            <button
              type="button"
              onClick={() => onJumpTab('reservations')}
              className="text-[11px] font-bold text-[#361C11] underline underline-offset-2 cursor-pointer tabular-nums"
            >
              {metrics.reservationCount} Reservations
            </button>
          </div>
        </div>

        <div className="rounded-3xl border border-[#E5DACB] bg-white p-5">
          <p className="text-xs font-medium text-[#6B584C]">Expenses &amp; Net Profit</p>
          {metrics.hasExpenseData ? (
            <>
              <p
                className={`mt-2 font-display text-3xl font-extrabold tabular-nums ${
                  (metrics.netProfit ?? 0) >= 0 ? 'text-[#2E7D32]' : 'text-[#B83B14]'
                }`}
              >
                {formatBDT(metrics.netProfit ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[#6B584C] tabular-nums">
                Expenses recorded: <strong className="text-[#361C11]">{formatBDT(metrics.totalExpenses)}</strong>
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 font-display text-xl font-extrabold text-[#8A7668]">
                No expense data
              </p>
              <p className="mt-1 text-xs text-[#6B584C]">
                No expense entries recorded for this period.
              </p>
            </>
          )}
          <button
            type="button"
            onClick={() => onJumpTab('expenses')}
            className="mt-2 text-[11px] font-bold text-[#B83B14] underline underline-offset-2 cursor-pointer print:hidden"
          >
            Manage Expenses
          </button>
        </div>
      </div>

      {/* 7-Day Revenue Bar Chart + Top/Least Selling Drinks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#361C11]">
                7-Day Daily Sales Revenue
              </h2>
              <p className="text-xs text-[#6B584C]">Net revenue in BDT (৳) ending at period anchor</p>
            </div>
            <span className="text-xs font-bold text-[#8A7668] tabular-nums">
              {metrics.verifiedOrderCount} total orders in range
            </span>
          </div>

          <div className="mt-6 grid grid-cols-7 gap-1.5 sm:gap-3 items-end h-52 pt-4">
            {metrics.dailyRevenueSeries.map((day) => {
              const heightPct = day.revenue > 0 ? Math.max(14, Math.round((day.revenue / maxDailyRevenue) * 100)) : 6;
              return (
                <div key={day.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-bold text-[#361C11] tabular-nums truncate max-w-full">
                    {formatBDT(day.revenue)}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end">
                    <div
                      className="w-full rounded-t-xl bg-[#B83B14] transition-all duration-300"
                      style={{ height: `${heightPct}%` }}
                      title={`${day.label}: ${formatBDT(day.revenue)} (${day.orders} orders)`}
                    />
                  </div>
                  <span className="text-[10px] sm:text-[11px] font-medium text-[#8A7668] whitespace-nowrap">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#361C11]">
              Top-Selling Drinks
            </h2>
            <p className="text-xs text-[#6B584C]">Ranked by cups sold in selected period</p>
          </div>

          {metrics.topSellingDrinks.length === 0 ? (
            <p className="text-xs text-[#8A7668]">No drink sales recorded in this period.</p>
          ) : (
            <ul className="space-y-2.5">
              {metrics.topSellingDrinks.map((drink, i) => (
                <li
                  key={drink.name}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF6F0] px-3.5 py-2.5 text-xs tabular-nums"
                >
                  <span className="font-bold text-[#361C11] truncate">
                    {i + 1}. {drink.name}
                  </span>
                  <span className="shrink-0 font-semibold text-[#B83B14]">
                    {drink.cups} cups · {formatBDT(drink.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {metrics.leastSellingDrinks.length > 0 && (
            <div className="border-t border-[#EFE7DC] pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A7668] mb-2">
                Slowest Moving (Among Ordered)
              </h3>
              <ul className="space-y-1.5 text-xs tabular-nums text-[#6B584C]">
                {metrics.leastSellingDrinks.slice(0, 3).map((d) => (
                  <li key={d.name} className="flex justify-between">
                    <span className="truncate">{d.name}</span>
                    <span className="font-semibold text-[#361C11]">{d.cups} cups</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Revenue by Category + Payment & Expense Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6">
          <h2 className="font-display text-lg font-extrabold text-[#361C11]">
            Revenue by Category
          </h2>
          <div className="mt-4 space-y-3">
            {metrics.revenueByCategory.map((row) => (
              <div key={row.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-bold text-[#361C11]">{row.category}</span>
                  <span className="text-[#5A463B]">
                    {formatBDT(row.revenue)} ({row.percent}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3ECE2]">
                  <div
                    className="h-full rounded-full bg-[#B83B14]"
                    style={{ width: `${row.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#361C11]">
              Payment Method Breakdown
            </h2>
            <div className="mt-3 space-y-2">
              {metrics.paymentBreakdown.length === 0 ? (
                <p className="text-xs text-[#8A7668]">No payments recorded in this period.</p>
              ) : (
                metrics.paymentBreakdown.map((pm) => (
                  <div
                    key={pm.method}
                    className="flex items-center justify-between rounded-2xl bg-[#FAF6F0] px-4 py-2.5 text-xs tabular-nums"
                  >
                    <span className="font-bold text-[#361C11]">
                      {pm.method} ({pm.count} orders)
                    </span>
                    <span className="font-extrabold text-[#B83B14]">{formatBDT(pm.total)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {metrics.hasExpenseData && (
            <div className="border-t border-[#EFE7DC] pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#8A7668] mb-2">
                Expense Breakdown
              </h3>
              <div className="space-y-1.5 text-xs tabular-nums">
                {metrics.expenseBreakdown.map((ex) => (
                  <div key={ex.category} className="flex justify-between">
                    <span className="text-[#5A463B]">{ex.category}</span>
                    <span className="font-bold text-[#361C11]">{formatBDT(ex.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
