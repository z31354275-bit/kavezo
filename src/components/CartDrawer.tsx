import { Minus, Plus, ShieldAlert, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  CartItem,
  OrderType,
  PaymentMethod,
  PromoCode,
  PublicOrderTrackView,
} from '../types/kavezo';
import { calculateCartTotals, formatBDT, validateCheckoutForm } from '../utils/cafeLogic';
import { DrinkVisual } from './DrinkVisual';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  promoCodes: PromoCode[];
  acceptingOrders: boolean;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    orderType: OrderType;
    tableOrAddress: string;
    paymentMethod: PaymentMethod;
    transactionId: string;
    promoCode?: string;
    idempotencyKey: string;
  }) => Promise<PublicOrderTrackView>;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  promoCodes,
  acceptingOrders,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onPlaceOrder,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState('');
  const [appliedCode, setAppliedCode] = useState('');
  const [serverPromoFeedback, setServerPromoFeedback] = useState<{
    valid: boolean;
    message: string | null;
    discount: number;
    subtotal: number;
    total: number;
  } | null>(null);

  const [orderType, setOrderType] = useState<OrderType>('pickup');
  const [tableOrAddress, setTableOrAddress] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bkash');
  const [transactionId, setTransactionId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const idempotencyRef = useRef<string>(`ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (items.length === 0) {
      setServerPromoFeedback(null);
      setAppliedCode('');
      setPromoInput('');
    }
  }, [items.length]);

  if (!isOpen) return null;

  const localTotals = calculateCartTotals(items, appliedCode, promoCodes, customerPhone);
  const effectiveSubtotal = serverPromoFeedback ? serverPromoFeedback.subtotal : localTotals.subtotal;
  const effectiveDiscount = serverPromoFeedback ? serverPromoFeedback.discount : localTotals.discount;
  const effectiveTotal = serverPromoFeedback ? serverPromoFeedback.total : localTotals.total;

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    setAppliedCode(cleaned);
    if (!cleaned || items.length === 0) {
      setServerPromoFeedback(null);
      return;
    }

    try {
      const res = await fetch('/api/checkout/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            itemId: i.itemId,
            quantity: i.quantity,
            size: i.size,
            sweetness: i.sweetness,
          })),
          promoCode: cleaned,
          customerPhone: customerPhone.trim(),
        }),
      });
      const data = (await res.json()) as {
        subtotal: number;
        discount: number;
        total: number;
        promoValid: boolean;
        promoMessage: string | null;
      };
      if (res.ok) {
        setServerPromoFeedback({
          valid: data.promoValid,
          message: data.promoMessage,
          discount: data.discount,
          subtotal: data.subtotal,
          total: data.total,
        });
      }
    } catch {
      // Local calculation remains active if preview endpoint temporarily unreachable
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || submitting) return;

    if (!acceptingOrders) {
      setError('Online ordering is temporarily paused. Please order at the A.R Plaza counter.');
      return;
    }

    const validation = validateCheckoutForm({
      customerName,
      customerPhone,
      paymentMethod,
      transactionId,
      orderType,
      tableOrAddress,
    });

    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onPlaceOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        orderType,
        tableOrAddress: tableOrAddress.trim(),
        paymentMethod,
        transactionId:
          paymentMethod === 'Cash at Counter'
            ? 'CASH-COUNTER'
            : transactionId.trim().toUpperCase(),
        promoCode:
          (serverPromoFeedback?.valid && appliedCode) || localTotals.appliedPromo?.code || undefined,
        idempotencyKey: idempotencyRef.current,
      });

      idempotencyRef.current = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setPromoInput('');
      setAppliedCode('');
      setServerPromoFeedback(null);
      setCustomerName('');
      setCustomerPhone('');
      setTableOrAddress('');
      setTransactionId('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Your KÁVÉZÓ Order Bag"
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-[#FAF6F0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5DACB] px-4 sm:px-6 py-4 bg-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#B83B14]" />
            <h2 className="font-display text-lg font-extrabold text-[#361C11]">
              Your KÁVÉZÓ Bag
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearCart();
                  setServerPromoFeedback(null);
                  setAppliedCode('');
                }}
                className="rounded-full border border-[#E5DACB] px-3 py-1.5 text-[11px] font-bold text-[#6B584C] hover:border-[#B83B14] hover:text-[#B83B14] transition-colors cursor-pointer"
              >
                Clear Cart
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bag drawer"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5DACB] text-[#361C11] hover:border-[#B83B14] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
          {!acceptingOrders && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#F0D5C5] bg-[#FFF4EE] p-3.5 text-xs text-[#B83B14]">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <p className="font-semibold">
                Online order requests are temporarily paused right now. Please visit the A.R Plaza bar or call 01312-337755.
              </p>
            </div>
          )}

          {items.length === 0 ? (
            <div className="rounded-3xl border border-[#E5DACB] bg-white p-8 text-center">
              <p className="font-display text-lg font-bold text-[#361C11]">Your bag is empty</p>
              <p className="mt-1 text-sm text-[#6B584C]">
                Add espresso, iced lattes, or chilled mojitos from the menu to start your order.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 inline-flex h-10 items-center rounded-full bg-[#B83B14] px-5 text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <>
              {/* Item List */}
              <ul className="space-y-3">
                {items.map((item) => (
                  <li
                    key={item.cartKey}
                    className="flex items-center gap-3 rounded-2xl border border-[#E7DDD0] bg-white p-3"
                  >
                    <DrinkVisual
                      name={item.name}
                      category={item.category}
                      image={item.image}
                      visual={item.visual}
                      className="h-16 w-16 shrink-0 rounded-xl"
                    />

                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-sm font-bold text-[#361C11]">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-[#8A7668]">
                        {item.size} · {item.sweetness}
                      </p>
                      <p className="mt-1 text-xs font-bold text-[#B83B14] tabular-nums">
                        {formatBDT(item.unitPrice * item.quantity)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateQty(item.cartKey, -1);
                          setServerPromoFeedback(null);
                        }}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DFD3C3] text-[#361C11] hover:bg-[#FAF6F0] cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateQty(item.cartKey, 1);
                          setServerPromoFeedback(null);
                        }}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[#DFD3C3] text-[#361C11] hover:bg-[#FAF6F0] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveItem(item.cartKey);
                          setServerPromoFeedback(null);
                        }}
                        aria-label={`Remove ${item.name}`}
                        className="ml-1 flex h-7 w-7 items-center justify-center rounded-full text-[#8A7668] hover:text-[#B83B14] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Promo Code */}
              <form
                onSubmit={handleApplyPromo}
                className="rounded-2xl border border-[#E7DDD0] bg-white p-4 space-y-2.5"
              >
                <label className="flex items-center gap-1.5 text-xs font-bold text-[#361C11]">
                  <Tag className="h-3.5 w-3.5 text-[#B83B14]" />
                  <span>Promo Code</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="KAVEZ010 or PABNA50"
                    aria-label="Promo code"
                    className="h-10 flex-1 rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs font-semibold uppercase text-[#361C11] placeholder:normal-case focus:border-[#B83B14] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-10 rounded-xl bg-[#3D1F12] px-4 text-xs font-bold text-white hover:bg-[#B83B14] transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {appliedCode && (serverPromoFeedback?.message || localTotals.promoMessage) && (
                  <p
                    className={`text-xs font-semibold ${
                      (serverPromoFeedback ? serverPromoFeedback.valid : localTotals.promoValid)
                        ? 'text-[#2E7D32]'
                        : 'text-[#B83B14]'
                    }`}
                  >
                    {serverPromoFeedback?.message ?? localTotals.promoMessage}
                  </p>
                )}
              </form>

              {/* Checkout Form */}
              <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-4">
                {error && (
                  <p className="rounded-xl bg-[#FDECEA] px-3.5 py-2.5 text-xs font-semibold text-[#B83B14]">
                    {error}
                  </p>
                )}

                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-[#8A7668] mb-2">
                    Order Mode
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'pickup', label: 'Pickup' },
                        { id: 'dine-in', label: 'Dine-in' },
                        { id: 'delivery', label: 'Delivery' },
                      ] as const
                    ).map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setOrderType(mode.id)}
                        className={`h-9 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          orderType === mode.id
                            ? 'border-[#3D1F12] bg-[#3D1F12] text-white'
                            : 'border-[#DFD3C3] bg-white text-[#361C11]'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    aria-label="Customer name"
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3.5 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone (e.g. 01712-345678)"
                    aria-label="Customer phone"
                    className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3.5 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                  />
                  {(orderType === 'dine-in' || orderType === 'delivery') && (
                    <input
                      type="text"
                      value={tableOrAddress}
                      onChange={(e) => setTableOrAddress(e.target.value)}
                      placeholder={
                        orderType === 'dine-in'
                          ? 'Table number or corner (optional)'
                          : 'Delivery address in Pabna'
                      }
                      aria-label={orderType === 'dine-in' ? 'Table number' : 'Delivery address'}
                      className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-white px-3.5 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                    />
                  )}
                </div>

                <div className="rounded-2xl border border-[#E7DDD0] bg-white p-3.5 space-y-2.5">
                  <span className="block text-xs font-bold uppercase tracking-wider text-[#8A7668]">
                    Payment &amp; Staff Verification
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Bkash', 'Nagad', 'Card', 'Cash at Counter'] as const).map((pm) => (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => setPaymentMethod(pm)}
                        className={`h-9 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          paymentMethod === pm
                            ? 'border-[#B83B14] bg-[#B83B14] text-white'
                            : 'border-[#DFD3C3] bg-[#FAF6F0] text-[#361C11]'
                        }`}
                      >
                        {pm}
                      </button>
                    ))}
                  </div>
                  {paymentMethod !== 'Cash at Counter' ? (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value)}
                        placeholder={`${paymentMethod} TXN Reference (e.g. TXN-BK71621)`}
                        aria-label="Transaction reference ID"
                        className="h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs font-mono text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                      />
                      <p className="text-[11px] text-[#6B584C] leading-snug">
                        Your reference is queued as <strong className="text-[#361C11]">Awaiting Staff Verification</strong> until our cashier checks it at the bar.
                      </p>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#6B584C] leading-snug">
                      Settle directly at the 2nd Floor A.R Plaza counter when picking up or seated.
                    </p>
                  )}
                </div>
              </form>
            </>
          )}
        </div>

        {/* Footer Totals */}
        {items.length > 0 && (
          <div className="border-t border-[#E5DACB] bg-white px-6 py-4 space-y-3">
            <div className="space-y-1 text-xs tabular-nums">
              <div className="flex justify-between text-[#6B584C]">
                <span>Subtotal</span>
                <span>{formatBDT(effectiveSubtotal)}</span>
              </div>
              {effectiveDiscount > 0 && (
                <div className="flex justify-between font-semibold text-[#2E7D32]">
                  <span>Discount ({appliedCode || localTotals.appliedPromo?.code})</span>
                  <span>-{formatBDT(effectiveDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-base font-extrabold text-[#361C11]">
                <span>Total</span>
                <span>{formatBDT(effectiveTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="checkout-form"
              disabled={submitting || !acceptingOrders}
              className="h-12 w-full rounded-full bg-[#B83B14] text-sm font-bold text-white hover:bg-[#9E310F] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Submitting Order...' : `Submit Order Request · ${formatBDT(effectiveTotal)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
