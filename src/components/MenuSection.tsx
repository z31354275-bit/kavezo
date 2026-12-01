import { Plus, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { CAFE_INFO } from '../data/seedData';
import type { MenuFilterCategory, MenuItem, MenuSortOption } from '../types/kavezo';
import { filterAndSortMenu, formatBDT, isItemOrderable } from '../utils/cafeLogic';
import { DrinkVisual } from './DrinkVisual';
import { TypewriterText } from './TypewriterText';

interface MenuSectionProps {
  items: MenuItem[];
  activeCategory: MenuFilterCategory;
  onSelectCategory: (category: MenuFilterCategory) => void;
  onViewDetails: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem) => void;
}

const FILTER_TABS: Array<{ label: string; value: MenuFilterCategory }> = [
  { label: 'Featured', value: 'Featured' },
  { label: 'Hot Coffee', value: 'Hot Coffee' },
  { label: 'Iced Coffee', value: 'Iced Coffee' },
  { label: 'Freeze Blended', value: 'Freeze Blended' },
  { label: 'Mojitos', value: 'Mojitos' },
  { label: 'Iced Tea', value: 'Iced Tea' },
  { label: 'Milkshakes', value: 'Milkshakes' },
  { label: 'All Drinks', value: 'All Drinks' },
];

const BREWING_TICKER = [
  'Cappuccino · ৳180',
  'Salted Caramel Macchiato · ৳250',
  'Hazelnut Latte · ৳200',
  'Salted Caramel Frappee · ৳280',
  'Chocolate Oreo Frappee · ৳280',
  'Passion Melon Mojito · ৳250',
  'Mango Milkshake · ৳220',
];

export function MenuSection({
  items,
  activeCategory,
  onSelectCategory,
  onViewDetails,
  onQuickAdd,
}: MenuSectionProps) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<MenuSortOption>('featured');

  const visibleItems = filterAndSortMenu(items, {
    category: activeCategory,
    search,
    sort,
  });

  return (
    <section id="menu" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:py-16">
      {/* Header + Search / Sort */}
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#B83B14]">
            KÁVÉZÓ · FUEL YOUR DAY
          </p>
          <h2 className="mt-1 font-display text-[1.85rem] sm:text-4xl font-extrabold tracking-[-0.025em] text-[#361C11] leading-tight [text-wrap:balance]">
            Our Menu
          </h2>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm text-[#6B584C] min-h-6">
            <span>Brewing fresh:</span>
            <TypewriterText
              phrases={BREWING_TICKER}
              typingSpeedMs={60}
              deletingSpeedMs={35}
              pauseMs={2000}
              className="font-semibold text-[#B83B14] tabular-nums"
            />
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7668]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search espresso, mocha, tea..."
              aria-label="Search menu drinks"
              className="h-11 w-full sm:w-64 rounded-full border border-[#DFD3C3] bg-white pl-10 pr-4 text-sm text-[#361C11] placeholder:text-[#9D8B7E] focus:border-[#B83B14] focus:outline-none"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as MenuSortOption)}
            aria-label="Sort menu drinks"
            className="h-11 rounded-full border border-[#DFD3C3] bg-white px-4 text-sm font-medium text-[#361C11] focus:border-[#B83B14] focus:outline-none cursor-pointer"
          >
            <option value="featured">Featured Order</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name-asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Menu categories"
        className="mt-5 sm:mt-6 flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto sm:overflow-visible scrollbar-none pb-1.5 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0"
      >
        {FILTER_TABS.map((tab) => {
          const isActive = activeCategory === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(tab.value)}
              className={`h-11 sm:h-10 rounded-full px-4 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#3D1F12] text-white'
                  : 'border border-[#361C11]/25 bg-white text-[#361C11] hover:border-[#361C11]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Section Count Banner */}
      <div className="mt-5 sm:mt-8 mb-4 sm:mb-5 flex items-center justify-between border-b border-[#E7DDD0] pb-2.5 sm:pb-3">
        <h3 className="font-display text-lg font-extrabold tracking-tight text-[#361C11]">
          {activeCategory}
        </h3>
        <span className="text-xs font-medium text-[#8A7668] tabular-nums">
          {visibleItems.length} {visibleItems.length === 1 ? 'drink' : 'drinks'}
        </span>
      </div>

      {/* Product Grid */}
      {visibleItems.length === 0 ? (
        <div className="rounded-3xl border border-[#E7DDD0] bg-white p-10 text-center">
          <p className="font-display text-lg font-bold text-[#361C11]">No matching drinks found</p>
          <p className="mt-1 text-sm text-[#6B584C]">
            Try clearing your search or switching back to All Drinks.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              onSelectCategory('All Drinks');
            }}
            className="mt-4 inline-flex h-11 items-center rounded-full bg-[#B83B14] px-5 text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
          >
            Show All Drinks
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-4 lg:gap-6">
          {visibleItems.map((item) => {
            const orderable = isItemOrderable(item);
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 'some' }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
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
                  {!orderable ? (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#361C11]/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                      Out of Stock
                    </span>
                  ) : item.isNew ? (
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-[#B83B14] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      New
                    </span>
                  ) : null}
                </button>

                <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4">
                  <button
                    type="button"
                    onClick={() => onViewDetails(item)}
                    className="text-left cursor-pointer focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="text-[10px] sm:text-[11px] font-semibold text-[#8A7668] truncate">
                        {item.category}
                      </span>
                      {(item.isSignature || item.isPopular) && (
                        <span className="text-[10px] font-bold text-[#B83B14] shrink-0">
                          {item.isSignature ? 'Signature' : 'Popular'}
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-[14px] sm:text-base font-bold tracking-[-0.015em] leading-[1.25] text-[#361C11] line-clamp-2 min-h-[2.5em] group-hover:text-[#B83B14] transition-colors">
                      {item.name}
                    </h4>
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
      )}

      {/* Promo Reminder Strip */}
      <div className="mt-8 sm:mt-10 rounded-3xl border border-[#E7DDD0] bg-white px-5 py-4 sm:px-6 sm:py-5 shadow-sm">
        <p className="text-xs sm:text-sm leading-relaxed text-[#5A463B]">
          Use promo code <span className="font-bold text-[#B83B14]">KAVEZ010</span> at checkout for
          10% off orders above ৳200 · <span className="font-bold text-[#B83B14]">PABNA50</span> for
          ৳50 off orders above ৳350.
        </p>
        <p className="mt-1.5 text-xs font-bold text-[#361C11]">{CAFE_INFO.addressShort}</p>
      </div>
    </section>
  );
}
