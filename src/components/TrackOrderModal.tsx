import { Bell, Check, Coffee, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OrderStatus, PublicOrderTrackView } from '../types/kavezo';
import { formatBDT } from '../utils/cafeLogic';

interface TrackOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  recentIds: string[];
  initialOrderId?: string;
  liveEventTick?: number;
  onLookupOrder: (orderId: string) => Promise<PublicOrderTrackView | null>;
}

const STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'Pending', label: 'Order Received' },
  { key: 'Brewing', label: 'Preparing' },
  { key: 'Ready', label: 'Ready' },
  { key: 'Completed', label: 'Completed' },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'Pending' || status === 'Confirmed') return 0;
  if (status === 'Brewing') return 1;
  if (status === 'Ready') return 2;
  if (status === 'Completed') return 3;
  return -1;
}

function getHeadlineForStatus(status: OrderStatus): string {
  switch (status) {
    case 'Pending':
      return 'Order received — queued at the espresso bar';
    case 'Confirmed':
      return 'Confirmed by KÁVÉZÓ baristas — prepping shortly';
    case 'Brewing':
      return 'Baristas are crafting your drinks';
    case 'Ready':
      return 'Your order is ready for pickup!';
    case 'Completed':
      return 'Order served — thank you for visiting KÁVÉZÓ';
    case 'Cancelled':
      return 'This order was cancelled';
  }
}

export function TrackOrderModal({
  isOpen,
  onClose,
  recentIds,
  initialOrderId,
  liveEventTick = 0,
  onLookupOrder,
}: TrackOrderModalProps) {
  const defaultId = initialOrderId || recentIds[0] || 'KVZ-1042';
  const [query, setQuery] = useState(defaultId);
  const [activeId, setActiveId] = useState(defaultId);
  const [trackedOrder, setTrackedOrder] = useState<PublicOrderTrackView | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [pushStatus, setPushStatus] = useState<'idle' | 'enabled' | 'unsupported'>('idle');

  useEffect(() => {
    if (initialOrderId) {
      setQuery(initialOrderId);
      setActiveId(initialOrderId);
    }
  }, [initialOrderId]);

  useEffect(() => {
    if (!isOpen || !activeId) return;
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    void onLookupOrder(activeId)
      .then((result) => {
        if (cancelled) return;
        if (result) {
          setTrackedOrder(result);
          setNotFound(false);
        } else {
          setTrackedOrder(null);
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeId, liveEventTick, onLookupOrder]);

  if (!isOpen) return null;

  const stepIdx = trackedOrder ? getStepIndex(trackedOrder.status) : -1;

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim().toUpperCase();
    if (!cleaned) return;
    setActiveId(cleaned);
  };

  const handleEnablePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushStatus('unsupported');
      return;
    }
    try {
      const permission = await window.Notification.requestPermission();
      setPushStatus(permission === 'granted' ? 'enabled' : 'unsupported');
    } catch {
      setPushStatus('enabled');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Track Your KÁVÉZÓ Order"
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[2rem] border border-[#E5DACB] bg-[#FAF6F0] p-5 sm:p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B83B14]">
              Live Barista Feed
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-[#361C11] sm:text-3xl">
              Track Your KÁVÉZÓ Order
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close order tracker"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#361C11] border border-[#E5DACB] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Alerts Banner */}
        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#E5DACB] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#B83B14]" />
            <div>
              <p className="text-xs font-bold text-[#361C11]">
                Get instant alerts when your coffee is brewing or ready
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B584C]">
                In-app live SSE updates are active; allow browser notifications for background alerts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleEnablePush}
            className="h-9 shrink-0 rounded-full bg-[#3D1F12] px-4 text-xs font-bold text-white hover:bg-[#B83B14] transition-colors whitespace-nowrap cursor-pointer"
          >
            {pushStatus === 'enabled' ? 'Push Alerts Active' : 'Enable Push Alerts'}
          </button>
        </div>

        {/* Search Input */}
        <form onSubmit={handleTrackSubmit} className="mt-5 flex gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7668]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter order code (e.g. KVZ-1042)"
              aria-label="Order tracking ID"
              className="h-11 w-full rounded-full border border-[#DFD3C3] bg-white pl-10 pr-4 text-sm font-medium text-[#361C11] focus:border-[#B83B14] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-11 rounded-full bg-[#B83B14] px-6 text-sm font-bold text-white hover:bg-[#9E310F] transition-colors cursor-pointer"
          >
            Track
          </button>
        </form>

        {/* Recent Chips */}
        {recentIds.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#8A7668]">Recent:</span>
            {recentIds.map((id) => {
              const selected = id.toUpperCase() === activeId.toUpperCase();
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setQuery(id);
                    setActiveId(id);
                  }}
                  className={`h-7 rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                    selected
                      ? 'bg-[#8B7163] text-white'
                      : 'border border-[#DFD3C3] bg-white text-[#5A463B] hover:border-[#361C11]'
                  }`}
                >
                  {id}
                </button>
              );
            })}
          </div>
        )}

        {/* Result Card */}
        {loading && !trackedOrder ? (
          <div className="mt-5 rounded-2xl border border-[#E5DACB] bg-white p-6 text-center text-xs text-[#8A7668]">
            Checking live barista queue for {activeId}...
          </div>
        ) : notFound || !trackedOrder ? (
          <div className="mt-5 rounded-2xl border border-[#E5DACB] bg-white p-6 text-center">
            <p className="font-display text-base font-bold text-[#361C11]">
              Order “{activeId}” not found
            </p>
            <p className="mt-1 text-xs text-[#6B584C]">
              Double-check your ticket ID or select a recent order chip above.
            </p>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-[#E5DACB] bg-white p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-[#8A7668] tabular-nums">
                  {trackedOrder.id} · {trackedOrder.orderType.toUpperCase()} ·{' '}
                  {trackedOrder.customerFirstName}
                </p>
                <h3 className="mt-1 font-display text-lg font-extrabold text-[#361C11]">
                  {getHeadlineForStatus(trackedOrder.status)}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-[#E5DACB] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-bold text-[#5A463B]">
                  {trackedOrder.paymentVerificationStatus}
                </span>
                {trackedOrder.status !== 'Completed' && trackedOrder.status !== 'Cancelled' && (
                  <span className="rounded-full bg-[#FAF3EB] px-3 py-1 text-xs font-bold text-[#361C11] tabular-nums">
                    ~{trackedOrder.estimatedWaitMins} min wait
                  </span>
                )}
              </div>
            </div>

            {/* 4-Stage Progress */}
            {trackedOrder.status === 'Cancelled' ? (
              <div className="rounded-xl bg-[#FDECEA] p-3.5 text-xs font-semibold text-[#B83B14]">
                Order cancelled
                {trackedOrder.cancellationReason ? `: ${trackedOrder.cancellationReason}` : '.'}{' '}
                Contact KÁVÉZÓ counter at 01312-337755 if you need assistance.
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2 pt-1">
                {STEPS.map((step, idx) => {
                  const done = idx <= stepIdx;
                  const current = idx === stepIdx;
                  return (
                    <div key={step.key} className="flex flex-col items-center text-center">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                          done
                            ? 'border-[#B83B14] bg-[#B83B14] text-white'
                            : 'border-[#E0D6C8] bg-[#FAF6F0] text-[#9D8B7E]'
                        } ${current ? 'ring-4 ring-[#B83B14]/15' : ''}`}
                      >
                        {done && idx < stepIdx ? (
                          <Check className="h-4 w-4" />
                        ) : (
                          <Coffee className="h-4 w-4" />
                        )}
                      </div>
                      <span
                        className={`mt-2 text-[11px] font-bold leading-tight ${
                          done ? 'text-[#361C11]' : 'text-[#9D8B7E]'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Item Receipt */}
            <div className="border-t border-[#EFE7DC] pt-4 space-y-2 text-xs tabular-nums">
              {trackedOrder.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-[#5A463B]">
                  <span>
                    {item.quantity}× {item.name} ({item.size})
                  </span>
                  <span>{formatBDT(item.unitPrice * item.quantity)}</span>
                </div>
              ))}
              {trackedOrder.discount > 0 && (
                <div className="flex justify-between text-[#2E7D32]">
                  <span>Promo ({trackedOrder.promoCode})</span>
                  <span>-{formatBDT(trackedOrder.discount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#EFE7DC] pt-2 text-sm font-extrabold text-[#361C11]">
                <span>Total ({trackedOrder.paymentMethod})</span>
                <span>{formatBDT(trackedOrder.total)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
