import { Clock, Minus, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { DrinkSize, MenuItem, SweetnessLevel } from '../types/kavezo';
import { formatBDT, isItemOrderable } from '../utils/cafeLogic';
import { DrinkVisual } from './DrinkVisual';

interface DrinkDetailModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAddToCart: (
    item: MenuItem,
    options: { size: DrinkSize; sweetness: SweetnessLevel; quantity: number }
  ) => void;
}

export function DrinkDetailModal({ item, onClose, onAddToCart }: DrinkDetailModalProps) {
  const [size, setSize] = useState<DrinkSize>('Regular');
  const [sweetness, setSweetness] = useState<SweetnessLevel>('Regular');
  const [quantity, setQuantity] = useState(1);

  if (!item) return null;

  const orderable = isItemOrderable(item);
  const customDelta = item.variants?.find((v) => v.label === size)?.priceDelta;
  const sizeDelta = typeof customDelta === 'number' ? customDelta : size === 'Large' ? 40 : 0;
  const unitPrice = item.price + sizeDelta;
  const totalPrice = unitPrice * quantity;

  const handleAdd = () => {
    if (!orderable) return;
    onAddToCart(item, { size, sweetness, quantity });
    setSize('Regular');
    setSweetness('Regular');
    setQuantity(1);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-[2rem] border border-[#E5DACB] bg-[#FAF6F0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close drink details"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#361C11] border border-[#E5DACB] hover:border-[#B83B14] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5 bg-[#EFE7DA] p-3.5 sm:p-4 flex items-center justify-center">
            <DrinkVisual
              name={item.name}
              category={item.category}
              image={item.image}
              visual={item.visual}
              className="aspect-[4/3] md:aspect-square w-full rounded-2xl"
            />
          </div>

          <div className="md:col-span-7 p-4 sm:p-6 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#8A7668]">
                <span className="font-semibold text-[#B83B14]">{item.category}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3.5 w-3.5" />
                  ~{item.prepMinutes} mins
                </span>
                {!orderable && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-[#B83B14]">Out of Stock</span>
                  </>
                )}
              </div>
              <h3 className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-[#361C11]">
                {item.name}
              </h3>
              <p className="mt-1.5 sm:mt-2 text-sm leading-relaxed text-[#5A463B]">{item.description}</p>
              <p className="mt-1.5 sm:mt-2 text-xs text-[#8A7668]">
                <span className="font-semibold text-[#361C11]">Notes:</span> {item.tastingNotes}
              </p>
            </div>

            {/* Size */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-[#8A7668] mb-2">
                Cup Size
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['Regular', 'Large'] as const).map((s) => {
                  const vDelta = item.variants?.find((v) => v.label === s)?.priceDelta;
                  const delta = typeof vDelta === 'number' ? vDelta : s === 'Large' ? 40 : 0;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSize(s)}
                      className={`h-11 sm:h-10 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        size === s
                          ? 'border-[#3D1F12] bg-[#3D1F12] text-white'
                          : 'border-[#DFD3C3] bg-white text-[#361C11] hover:border-[#BBA993]'
                      }`}
                    >
                      {s === 'Regular' ? `Regular (${formatBDT(item.price)})` : `Large (+${formatBDT(delta)})`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sweetness */}
            <div>
              <span className="block text-xs font-bold uppercase tracking-wider text-[#8A7668] mb-2">
                Sweetness
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Less Sugar', 'Regular', 'Extra Sweet'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSweetness(lvl)}
                    className={`h-10 sm:h-9 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                      sweetness === lvl
                        ? 'border-[#B83B14] bg-[#B83B14] text-white'
                        : 'border-[#DFD3C3] bg-white text-[#361C11] hover:border-[#BBA993]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity + Add CTA */}
            <div className="flex items-center gap-2.5 sm:gap-3 pt-1">
              <div className="flex h-11 items-center rounded-full border border-[#DFD3C3] bg-white px-2">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#361C11] hover:bg-[#FAF6F0] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-bold text-[#361C11] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#361C11] hover:bg-[#FAF6F0] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!orderable}
                onClick={handleAdd}
                className="h-11 flex-1 rounded-full bg-[#B83B14] px-5 text-sm font-bold text-white hover:bg-[#9E310F] transition-colors cursor-pointer tabular-nums disabled:bg-[#C6B9AA] disabled:cursor-not-allowed"
              >
                {orderable ? `Add to Bag · ${formatBDT(totalPrice)}` : 'Currently Out of Stock'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
