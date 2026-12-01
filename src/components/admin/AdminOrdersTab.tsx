import { ChevronDown, ChevronUp, Printer, Search, ShieldCheck, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { Order, OrderStatus, PaymentVerificationStatus, StaffRole } from '../../types/kavezo';
import { canTransitionOrderStatus, formatBDT, hasRolePermission } from '../../utils/cafeLogic';
import { orderStatusBadgeClass, paymentStatusBadgeClass } from './AdminShared';

interface AdminOrdersTabProps {
  orders: Order[];
  userRole: StaffRole;
  onUpdateStatus: (orderId: string, status: OrderStatus, cancellationReason?: string) => Promise<void>;
  onUpdatePayment: (
    orderId: string,
    paymentVerificationStatus: PaymentVerificationStatus,
    refundAmount?: number
  ) => Promise<void>;
}

const ALL_STATUSES: Array<'All' | OrderStatus> = [
  'All',
  'Pending',
  'Confirmed',
  'Brewing',
  'Ready',
  'Completed',
  'Cancelled',
];

const WORKFLOW_ACTIONS: OrderStatus[] = ['Confirmed', 'Brewing', 'Ready', 'Completed'];

export function AdminOrdersTab({
  orders,
  userRole,
  onUpdateStatus,
  onUpdatePayment,
}: AdminOrdersTabProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});

  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const canVerifyPayment = hasRolePermission(userRole, ['Super Admin', 'Manager', 'Cashier']);

  const filtered = orders.filter((o) => {
    if (statusFilter !== 'All' && o.status !== statusFilter) return false;
    if (dateFilter && o.createdAt.slice(0, 10) !== dateFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.transactionId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleAdvance = async (orderId: string, nextStatus: OrderStatus) => {
    setBusyId(orderId);
    try {
      await onUpdateStatus(orderId, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingOrder) return;
    if (cancelReason.trim().length < 3) {
      setCancelError('Please enter a short cancellation reason (at least 3 characters).');
      return;
    }
    setBusyId(cancellingOrder.id);
    setCancelError(null);
    try {
      await onUpdateStatus(cancellingOrder.id, 'Cancelled', cancelReason.trim());
      setCancellingOrder(null);
      setCancelReason('');
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Controls */}
      <div className="rounded-3xl border border-[#E5DACB] bg-white p-4 space-y-3 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7668]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order ID, guest name, phone, or TXN ref..."
              aria-label="Search orders"
              className="h-10 w-full rounded-full border border-[#DFD3C3] bg-[#FAF6F0] pl-10 pr-4 text-xs text-[#361C11] focus:border-[#B83B14] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter orders by date"
              className="h-10 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs text-[#361C11]"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs font-bold text-[#B83B14] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-8 rounded-full px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#3D1F12] text-white'
                  : 'border border-[#DFD3C3] bg-[#FAF6F0] text-[#5A463B] hover:border-[#361C11]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#E5DACB] bg-white p-10 text-center text-sm text-[#8A7668]">
          No matching orders found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const logOpen = Boolean(expandedLogs[order.id]);
            const canCancel = canTransitionOrderStatus(order.status, 'Cancelled').allowed;

            return (
              <div
                key={order.id}
                className="rounded-3xl border border-[#E5DACB] bg-white p-4 sm:p-5 space-y-3 print:hidden"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-extrabold text-[#361C11] tabular-nums">
                        {order.id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${orderStatusBadgeClass(
                          order.status
                        )}`}
                      >
                        {order.status}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${paymentStatusBadgeClass(
                          order.paymentVerificationStatus
                        )}`}
                      >
                        {order.paymentVerificationStatus}
                      </span>
                      <span className="rounded-full bg-[#FAF6F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#6B584C]">
                        {order.orderType} · {order.paymentMethod}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs font-semibold text-[#361C11]">
                      {order.customerName} · {order.customerPhone}
                      {order.tableOrAddress ? ` · ${order.tableOrAddress}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B584C]">
                      {order.items.map((i) => `${i.quantity}× ${i.name} (${i.size})`).join(' · ')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#8A7668] font-mono">
                      Ref: {order.transactionId} · Placed {order.createdAt.slice(0, 16).replace('T', ' ')}
                    </p>
                    {order.cancellationReason && (
                      <p className="mt-1 text-xs font-semibold text-[#C62828]">
                        Cancelled: {order.cancellationReason}
                      </p>
                    )}
                  </div>

                  <div className="text-left sm:text-right shrink-0 tabular-nums">
                    <p className="font-display text-xl font-extrabold text-[#361C11]">
                      {formatBDT(order.total)}
                    </p>
                    {order.discount > 0 && (
                      <p className="text-[11px] font-semibold text-[#2E7D32]">
                        Promo {order.promoCode}: -{formatBDT(order.discount)}
                      </p>
                    )}
                    {order.refundAmount ? (
                      <p className="text-[11px] font-semibold text-[#C62828]">
                        Refunded: {formatBDT(order.refundAmount)}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Action Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE7DC] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {WORKFLOW_ACTIONS.map((nextSt) => {
                      const check = canTransitionOrderStatus(order.status, nextSt);
                      if (!check.allowed) return null;
                      return (
                        <button
                          key={nextSt}
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void handleAdvance(order.id, nextSt)}
                          className="h-8 rounded-full bg-[#361C11] px-3.5 text-xs font-bold text-white hover:bg-[#B83B14] transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Mark {nextSt}
                        </button>
                      );
                    })}

                    {canCancel && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => {
                          setCancellingOrder(order);
                          setCancelReason('');
                          setCancelError(null);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#F2C6C2] bg-[#FFF5F5] px-3 text-xs font-bold text-[#C62828] hover:bg-[#FDECEA] cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Cancel</span>
                      </button>
                    )}

                    {canVerifyPayment && order.paymentVerificationStatus === 'Awaiting Staff Verification' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => void onUpdatePayment(order.id, 'Verified')}
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#2E7D32] px-3.5 text-xs font-bold text-white hover:bg-[#256628] cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Verify Payment</span>
                      </button>
                    )}

                    {canVerifyPayment &&
                      order.paymentVerificationStatus !== 'Refunded' &&
                      order.status !== 'Pending' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void onUpdatePayment(order.id, 'Refunded', order.total)}
                          className="h-8 rounded-full border border-[#DFD3C3] bg-white px-3 text-xs font-bold text-[#6B584C] hover:border-[#C62828] hover:text-[#C62828] cursor-pointer"
                        >
                          Record Refund
                        </button>
                      )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setReceiptOrder(order)}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs font-bold text-[#361C11] hover:border-[#361C11] cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Receipt</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedLogs((prev) => ({ ...prev, [order.id]: !prev[order.id] }))
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#DFD3C3] bg-white px-3 text-xs font-semibold text-[#5A463B] cursor-pointer"
                    >
                      <span>Log ({order.activityLog?.length ?? 0})</span>
                      {logOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </button>
                  </div>
                </div>

                {logOpen && (
                  <div className="rounded-2xl bg-[#FAF6F0] p-3 text-xs space-y-1.5">
                    {(order.activityLog ?? []).length === 0 ? (
                      <p className="text-[#8A7668]">No activity entries logged yet.</p>
                    ) : (
                      order.activityLog?.map((entry, idx) => (
                        <div key={idx} className="flex flex-wrap justify-between gap-2 text-[#5A463B]">
                          <span>
                            <strong className="text-[#361C11]">{entry.actor}</strong>: {entry.action}
                            {entry.note ? ` (${entry.note})` : ''}
                          </span>
                          <span className="text-[11px] text-[#8A7668] tabular-nums">
                            {entry.timestamp.slice(0, 19).replace('T', ' ')}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Cancel Order Reason Modal */}
      {cancellingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:hidden"
          onClick={() => setCancellingOrder(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Cancel order"
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E5DACB] bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-extrabold text-[#361C11]">
              Cancel Order {cancellingOrder.id}
            </h3>
            <p className="text-xs text-[#6B584C]">
              Enter a reason so the guest and bar team see why this ticket was cancelled.
            </p>
            <form onSubmit={handleConfirmCancel} className="space-y-3">
              {cancelError && (
                <p className="rounded-xl bg-[#FDECEA] px-3 py-2 text-xs font-semibold text-[#C62828]">
                  {cancelError}
                </p>
              )}
              <input
                type="text"
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Guest requested cancellation before brewing"
                className="h-11 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-sm text-[#361C11]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancellingOrder(null)}
                  className="h-10 rounded-full border border-[#DFD3C3] px-4 text-xs font-bold text-[#5A463B] cursor-pointer"
                >
                  Keep Order
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-full bg-[#C62828] px-5 text-xs font-bold text-white hover:bg-[#A61B1B] cursor-pointer"
                >
                  Confirm Cancellation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable React Receipt Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-transparent print:p-0"
          onClick={() => setReceiptOrder(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Receipt for ${receiptOrder.id}`}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-[#E5DACB] bg-white p-6 space-y-4 shadow-2xl print:border-none print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center border-b border-dashed border-[#DFD3C3] pb-3">
              <p className="font-display text-2xl font-extrabold text-[#361C11]">KÁVÉZÓ</p>
              <p className="text-[11px] text-[#6B584C]">
                2nd Floor, A.R Plaza · A. Hamid Road, Pabna
              </p>
              <p className="mt-1 font-mono text-xs font-bold text-[#361C11]">{receiptOrder.id}</p>
            </div>

            <div className="text-xs space-y-1 text-[#5A463B]">
              <p>
                <strong>Guest:</strong> {receiptOrder.customerName} ({receiptOrder.customerPhone})
              </p>
              <p>
                <strong>Type:</strong> {receiptOrder.orderType.toUpperCase()}
                {receiptOrder.tableOrAddress ? ` · ${receiptOrder.tableOrAddress}` : ''}
              </p>
              <p>
                <strong>Payment:</strong> {receiptOrder.paymentMethod} ({receiptOrder.paymentVerificationStatus})
              </p>
            </div>

            <div className="border-t border-b border-dashed border-[#DFD3C3] py-3 space-y-1.5 text-xs tabular-nums">
              {receiptOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-[#361C11]">
                  <span>
                    {item.quantity}× {item.name} ({item.size})
                  </span>
                  <span>{formatBDT(item.unitPrice * item.quantity)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-[#6B584C]">
                <span>Subtotal</span>
                <span>{formatBDT(receiptOrder.subtotal)}</span>
              </div>
              {receiptOrder.discount > 0 && (
                <div className="flex justify-between text-[#2E7D32]">
                  <span>Promo ({receiptOrder.promoCode})</span>
                  <span>-{formatBDT(receiptOrder.discount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 font-display text-base font-extrabold text-[#361C11]">
                <span>Total</span>
                <span>{formatBDT(receiptOrder.total)}</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 h-10 rounded-full bg-[#B83B14] text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
              >
                Print Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="h-10 rounded-full border border-[#DFD3C3] px-4 text-xs font-bold text-[#361C11] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
