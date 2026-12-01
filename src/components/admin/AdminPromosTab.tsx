import { useState } from 'react';
import type { DrinkCategory, PromoCode, StaffRole } from '../../types/kavezo';
import { formatBDT, hasRolePermission } from '../../utils/cafeLogic';

interface AdminPromosTabProps {
  promoCodes: PromoCode[];
  userRole: StaffRole;
  onCreatePromo: (payload: Partial<PromoCode>) => Promise<void>;
  onTogglePromo: (code: string) => Promise<void>;
}

const CATEGORIES: DrinkCategory[] = [
  'Hot Coffee',
  'Iced Coffee',
  'Freeze Blended',
  'Mojitos',
  'Iced Tea',
  'Milkshakes',
];

export function AdminPromosTab({
  promoCodes,
  userRole,
  onCreatePromo,
  onTogglePromo,
}: AdminPromosTabProps) {
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState(10);
  const [minOrder, setMinOrder] = useState(200);
  const [maxDiscount, setMaxDiscount] = useState<string>('150');
  const [expiresAt, setExpiresAt] = useState('');
  const [maxTotalUses, setMaxTotalUses] = useState<string>('');
  const [perCustomerLimit, setPerCustomerLimit] = useState<string>('');
  const [selectedCats, setSelectedCats] = useState<DrinkCategory[]>([]);
  const [error, setError] = useState<string | null>(null);

  const canManage = hasRolePermission(userRole, ['Super Admin', 'Manager']);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = code.trim().toUpperCase();
    if (cleaned.length < 3) {
      setError('Promo code must be at least 3 characters.');
      return;
    }
    try {
      await onCreatePromo({
        code: cleaned,
        discountType,
        value,
        minOrder,
        maxDiscount: maxDiscount ? Number(maxDiscount) : undefined,
        expiresAt: expiresAt || undefined,
        maxTotalUses: maxTotalUses ? Number(maxTotalUses) : undefined,
        perCustomerLimit: perCustomerLimit ? Number(perCustomerLimit) : undefined,
        applicableCategories: selectedCats.length > 0 ? selectedCats : undefined,
      });
      setCode('');
      setSelectedCats([]);
      setExpiresAt('');
      setMaxTotalUses('');
      setPerCustomerLimit('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create promo code.');
    }
  };

  const toggleCat = (cat: DrinkCategory) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  return (
    <div className="space-y-6">
      {canManage && (
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#361C11]">
              Create Campaign Promo Code
            </h2>
            <p className="text-xs text-[#6B584C]">
              Configure discount caps, expiry dates, usage limits, and eligible drink categories.
            </p>
          </div>

          {error && (
            <p className="rounded-xl bg-[#FDECEA] px-3.5 py-2.5 text-xs font-semibold text-[#C62828]">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-bold text-[#361C11]">
              Promo Code
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="COZY20"
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 uppercase"
              />
            </label>

            <label className="text-xs font-bold text-[#361C11]">
              Discount Type
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3"
              >
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed Amount (৳)</option>
              </select>
            </label>

            <label className="text-xs font-bold text-[#361C11]">
              Value ({discountType === 'percent' ? '%' : '৳'})
              <input
                type="number"
                min={1}
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 tabular-nums"
              />
            </label>

            <label className="text-xs font-bold text-[#361C11]">
              Min Order (৳)
              <input
                type="number"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <label className="text-xs font-bold text-[#361C11]">
              Max Discount Cap (৳)
              <input
                type="number"
                min={0}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                placeholder="Optional"
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 tabular-nums"
              />
            </label>
            <label className="text-xs font-bold text-[#361C11]">
              Expires On
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3"
              />
            </label>
            <label className="text-xs font-bold text-[#361C11]">
              Max Total Uses
              <input
                type="number"
                min={1}
                value={maxTotalUses}
                onChange={(e) => setMaxTotalUses(e.target.value)}
                placeholder="Unlimited"
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 tabular-nums"
              />
            </label>
            <label className="text-xs font-bold text-[#361C11]">
              Per-Customer Limit
              <input
                type="number"
                min={1}
                value={perCustomerLimit}
                onChange={(e) => setPerCustomerLimit(e.target.value)}
                placeholder="Unlimited"
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 tabular-nums"
              />
            </label>
          </div>

          <div>
            <span className="block text-xs font-bold text-[#361C11] mb-2">
              Restrict to Categories (optional — leave unchecked for all drinks)
            </span>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCat(cat)}
                  className={`h-8 rounded-full px-3 text-xs font-semibold cursor-pointer ${
                    selectedCats.includes(cat)
                      ? 'bg-[#361C11] text-white'
                      : 'border border-[#DFD3C3] bg-[#FAF6F0] text-[#5A463B]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="h-10 rounded-full bg-[#B83B14] px-6 text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
          >
            Create Promo Code
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {promoCodes.map((promo) => (
          <div
            key={promo.code}
            className="flex flex-col justify-between gap-3 rounded-3xl border border-[#E5DACB] bg-white p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-base font-extrabold text-[#361C11]">
                  {promo.code}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    promo.active ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-[#F0EAE1] text-[#6B584C]'
                  }`}
                >
                  {promo.active ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#5A463B]">{promo.description}</p>
              <p className="mt-1.5 text-[11px] text-[#8A7668] tabular-nums">
                Used {promo.usedCount ?? 0}
                {promo.maxTotalUses ? ` / ${promo.maxTotalUses}` : ''} times
                {promo.maxDiscount ? ` · Cap ${formatBDT(promo.maxDiscount)}` : ''}
                {promo.expiresAt ? ` · Expires ${promo.expiresAt}` : ''}
                {promo.applicableCategories?.length
                  ? ` · ${promo.applicableCategories.join(', ')}`
                  : ''}
              </p>
            </div>

            {canManage && (
              <div className="border-t border-[#EFE7DC] pt-3">
                <button
                  type="button"
                  onClick={() => void onTogglePromo(promo.code)}
                  className="h-8 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-4 text-xs font-bold text-[#361C11] hover:border-[#B83B14] cursor-pointer"
                >
                  {promo.active ? 'Pause Campaign' : 'Activate Campaign'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
