import { ChevronDown, ChevronUp, Search, Users } from 'lucide-react';
import { useState } from 'react';
import type { Order } from '../../types/kavezo';
import { buildCustomerDirectory, formatBDT } from '../../utils/cafeLogic';

interface AdminCustomersTabProps {
  orders: Order[];
}

export function AdminCustomersTab({ orders }: AdminCustomersTabProps) {
  const [search, setSearch] = useState('');
  const [expandedPhone, setExpandedPhone] = useState<string | null>(null);

  const directory = buildCustomerDirectory(orders);
  const filtered = search.trim()
    ? directory.filter(
        (c) =>
          c.name.toLowerCase().includes(search.trim().toLowerCase()) ||
          c.phone.toLowerCase().includes(search.trim().toLowerCase())
      )
    : directory;

  const returningCount = directory.filter((c) => c.isReturning).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-3xl border border-[#E5DACB] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF3ED] text-[#B83B14]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-base font-extrabold text-[#361C11] tabular-nums">
              {directory.length} Guests Served ({returningCount} Returning)
            </p>
            <p className="text-xs text-[#6B584C]">
              Staff-only guest directory (isolated from public storefront routes)
            </p>
          </div>
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7668]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest name or phone..."
            aria-label="Search guest directory"
            className="h-10 w-full rounded-full border border-[#DFD3C3] bg-[#FAF6F0] pl-10 pr-4 text-xs text-[#361C11]"
          />
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((customer) => {
          const open = expandedPhone === customer.phone;
          return (
            <div
              key={customer.phone}
              className="rounded-3xl border border-[#E5DACB] bg-white p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-extrabold text-[#361C11]">
                      {customer.name}
                    </h3>
                    {customer.isReturning && (
                      <span className="rounded-full bg-[#E8F5E9] px-2.5 py-0.5 text-[10px] font-bold text-[#2E7D32]">
                        Returning Guest
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#6B584C] tabular-nums">
                    {customer.phone} · Last order {customer.lastOrderDate.slice(0, 10)}
                  </p>
                </div>

                <div className="flex items-center gap-4 tabular-nums">
                  <div className="text-right">
                    <p className="font-display text-lg font-extrabold text-[#B83B14]">
                      {formatBDT(customer.totalSpent)}
                    </p>
                    <p className="text-[11px] text-[#8A7668]">
                      {customer.totalOrders} order{customer.totalOrders === 1 ? '' : 's'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedPhone(open ? null : customer.phone)}
                    className="inline-flex h-9 items-center gap-1 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs font-bold text-[#361C11] cursor-pointer"
                  >
                    <span>History</span>
                    {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {open && (
                <div className="border-t border-[#EFE7DC] pt-3 space-y-2">
                  {customer.orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FAF6F0] px-3.5 py-2 text-xs tabular-nums"
                    >
                      <span className="font-bold text-[#361C11]">
                        {ord.id} · {ord.createdAt.slice(0, 10)} ({ord.status})
                      </span>
                      <span className="text-[#5A463B]">
                        {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </span>
                      <span className="font-extrabold text-[#361C11]">{formatBDT(ord.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
