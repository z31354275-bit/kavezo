import { Plus } from 'lucide-react';
import { motion } from 'motion/react';
import type { MenuItem } from '../types/kavezo';
import { formatBDT, isItemOrderable } from '../utils/cafeLogic';
import { DrinkVisual } from './DrinkVisual';
import { TypewriterText } from './TypewriterText';

interface SignaturesSectionProps {
  items: MenuItem[];
  totalDrinkCount: number;
  onSeeAllDrinks: () => void;
  onViewDetails: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem) => void;
}

const SPOTLIGHT_PHRASES = [
  'Hazelnut Latte',
  'Iced Latte',
  'Salted Caramel Frappee',
  'Iced Hazelnut Latte',
];

export function SignaturesSection({
  items,
  totalDrinkCount,
  onSeeAllDrinks,
  onViewDetails,
  onQuickAdd,
}: SignaturesSectionProps) {
  const signatures = items.filter((item) => item.isSignature && item.available).slice(0, 4);

  return (
    <section id="signatures" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:py-16">
      <div className="mb-6 sm:mb-8 flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#B83B14]">
            House Favorites · KÁVÉZÓ
          </p>
          <h2 className="mt-1 font-display text-[1.85rem] sm:text-4xl font-extrabold tracking-[-0.025em] text-[#361C11] leading-tight [text-wrap:balance]">
            Signature Drinks
          </h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm text-[#6B584C] min-h-6">
            <span>Guest spotlight:</span>
            <TypewriterText
              phrases={SPOTLIGHT_PHRASES}
              typingSpeedMs={60}
              deletingSpeedMs={34}
              pauseMs={2100}
              className="font-semibold text-[#B83B14]"
            />
          </p>
        </div>

        <button
          type="button"
          onClick={onSeeAllDrinks}
          className="inline-flex h-10 self-start sm:self-auto items-center justify-center rounded-full border border-[#361C11] bg-white px-5 text-xs font-bold tracking-wide text-[#361C11] hover:bg-[#361C11] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
        >
          See all {totalDrinkCount} drinks
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-4 lg:gap-6">
        {signatures.map((item, idx) => {
          const orderable = isItemOrderable(item);
          return (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 'some' }}
              transition={{ duration: 0.35, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
              className="group flex flex-col overflow-hidden rounded-[1.15rem] sm:rounded-[1.35rem] border border-[#E7DDD0]/90 bg-[#F6F0E6] shadow-[0_2px_10px_rgba(54,28,17,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <button
                type="button"
                onClick={() => onViewDetails(item)}
                aria-label={`View details for ${item.name}`}
                className="relative block w-full text-left cursor-pointer focus:outline-none"
              >
                <DrinkVisual
                  name={item.name}
                  category={item.category}
                  image={item.image}
                  visual={item.visual}
                  className={`aspect-square w-full ${!orderable ? 'opacity-65' : ''}`}
                />
                {!orderable && (
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-[#361C11]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                    Out of Stock
                  </span>
                )}
              </button>

              <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4">
                <button
                  type="button"
                  onClick={() => onViewDetails(item)}
                  className="text-left cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center justify-between gap-1.5 mb-0.5">
                    <span className="text-[10px] sm:text-[11px] font-semibold text-[#8A7668] truncate">
                      {item.category}
                    </span>
                    <span className="text-[10px] font-bold text-[#B83B14] shrink-0">
                      Signature
                    </span>
                  </div>
                  <h3 className="font-display text-[14px] sm:text-base font-bold tracking-[-0.015em] leading-[1.25] text-[#361C11] line-clamp-2 min-h-[2.5em] group-hover:text-[#B83B14] transition-colors">
                    {item.name}
                  </h3>
                  <p className="mt-1 hidden sm:line-clamp-2 text-xs leading-relaxed text-[#6B584C] min-h-[2.4em]">
                    {item.description}
                  </p>
                </button>

                <div className="mt-2.5 sm:mt-3.5 flex items-center justify-between gap-1.5 sm:gap-2">
                  <span className="inline-flex h-8 sm:h-9 items-center justify-center rounded-full bg-[#AC6134] px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-bold text-white tabular-nums whitespace-nowrap shrink-0">
                    {formatBDT(item.price)}
                  </span>

                  <button
                    type="button"
                    disabled={!orderable}
                    onClick={() => onQuickAdd(item)}
                    aria-label={orderable ? `Add ${item.name} to bag` : `${item.name} is out of stock`}
                    className="inline-flex h-9 items-center justify-center gap-1 rounded-full bg-[#361C11] px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-bold text-white hover:bg-[#B83B14] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:bg-[#C6B9AA] disabled:cursor-not-allowed"
                  >
                    {orderable ? (
                      <>
                        <Plus className="h-3.5 w-3.5 shrink-0" />
                        <span>Add</span>
                      </>
                    ) : (
                      <span>Sold Out</span>
                    )}
                  </button>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
