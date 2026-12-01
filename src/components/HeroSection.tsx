import { ArrowDownRight, Star } from 'lucide-react';
import { motion } from 'motion/react';
import { CAFE_IMAGES, CAFE_INFO } from '../data/seedData';
import { TypewriterText } from './TypewriterText';

interface HeroSectionProps {
  reviewRating: string;
  reviewCount: number;
  onExploreMenu: () => void;
  onBookTable: () => void;
}

const POURING_ITEMS = [
  'Salted Caramel Frappee',
  'Dark Mocha',
  'Hazelnut Latte',
  'Iced Hazelnut Latte',
  'Passion Melon Mojito',
  'Mango Milkshake',
];

export function HeroSection({
  reviewRating,
  reviewCount,
  onExploreMenu,
  onBookTable,
}: HeroSectionProps) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-4 pb-8 sm:px-6 sm:pt-10 lg:pt-14 lg:pb-16">
      <div className="grid grid-cols-1 items-center gap-7 sm:gap-9 lg:grid-cols-12 lg:gap-12">
        {/* Left copy column */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-3.5 sm:space-y-5"
        >
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] leading-snug text-[#B83B14]">
            KÁVÉZÓ · 2nd Floor, A.R Plaza, Pabna
          </p>

          <h1 className="font-display text-[2.25rem] font-extrabold tracking-[-0.03em] text-[#361C11] leading-[1.04] sm:text-5xl lg:text-[3.75rem] [text-wrap:balance]">
            Fuel Your Day at KÁVÉZÓ
          </h1>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] sm:text-base font-medium text-[#6B584C] min-h-6 sm:min-h-7">
            <span className="shrink-0">Now pouring:</span>
            <TypewriterText
              phrases={POURING_ITEMS}
              typingSpeedMs={65}
              deletingSpeedMs={36}
              pauseMs={1800}
              className="font-semibold text-[#B83B14]"
            />
          </div>

          <div className="space-y-1 pt-0.5">
            <p className="text-[14px] sm:text-[15px] font-bold tracking-tight text-[#361C11]">
              Coffee &amp; Coolers · A. Hamid Road, Pabna 6600
            </p>
            <p className="max-w-xl text-[14px] sm:text-base leading-[1.6] text-[#5A463B]">
              Hot espresso, iced coffee, freeze-blended frappes, mojitos, iced teas &amp;
              milkshakes. Cozy dine-in space open daily until 11 PM · Call{' '}
              <a
                href={`tel:${CAFE_INFO.phone}`}
                className="font-semibold underline underline-offset-4 hover:text-[#361C11] whitespace-nowrap"
              >
                {CAFE_INFO.phone}
              </a>
              .
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={onExploreMenu}
              className="inline-flex h-11 sm:h-12 items-center justify-center gap-1.5 sm:gap-2 rounded-full bg-[#B83B14] px-3.5 sm:px-7 text-[14px] sm:text-[15px] font-semibold text-white shadow-sm hover:bg-[#9E310F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Explore menu</span>
              <ArrowDownRight className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onBookTable}
              className="inline-flex h-11 sm:h-12 items-center justify-center rounded-full border border-[#DED2C2] bg-white px-3.5 sm:px-7 text-[14px] sm:text-[15px] font-semibold text-[#361C11] hover:border-[#BBA993] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Book a table
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-[12px] sm:text-sm text-[#6B584C] tabular-nums">
            <span className="inline-flex items-center gap-1 font-bold text-[#361C11] whitespace-nowrap">
              <Star className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-[#F2A922] text-[#F2A922]" />
              {reviewRating}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{reviewCount} Google guest reviews</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Open · Closes 11 PM</span>
          </div>
        </motion.div>

        {/* Right hero media column */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 flex justify-center lg:justify-end"
        >
          <div className="relative w-full max-w-[340px] sm:max-w-[440px] lg:max-w-[460px]">
            <div className="overflow-hidden rounded-[1.75rem] sm:rounded-[2rem] border border-[#E8DED0] bg-[#EFE6D8] shadow-[0_20px_50px_rgba(54,28,17,0.08)] aspect-[4/3.6] sm:aspect-[4/4.4]">
              <img
                src={CAFE_IMAGES.heroIcedLatte}
                alt="Iced Espresso Latte splash at KÁVÉZÓ Pabna"
                referrerPolicy="no-referrer"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>

            {/* Scalloped Terracotta Order Now Seal */}
            <motion.button
              type="button"
              onClick={onExploreMenu}
              aria-label="Order now — jump to menu"
              whileHover={{ scale: 1.06, rotate: 4 }}
              whileTap={{ scale: 0.97 }}
              className="group absolute -bottom-3 left-2 sm:-bottom-4 sm:-left-5 flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center cursor-pointer"
            >
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full drop-shadow-md">
                <path
                  d="M50 2 L59 10 L71 7 L76 18 L88 20 L89 32 L98 39 L93 50 L98 61 L89 68 L88 80 L76 82 L71 93 L59 90 L50 98 L41 90 L29 93 L24 82 L12 80 L11 68 L2 61 L7 50 L2 39 L11 32 L12 20 L24 18 L29 7 L41 10 Z"
                  fill="#B83B14"
                />
              </svg>
              <span className="relative z-10 text-center font-display text-[11px] sm:text-xs font-bold leading-tight text-white">
                Order
                <br />
                now
              </span>
            </motion.button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
