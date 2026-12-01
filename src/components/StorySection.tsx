import { Clock, Coffee, MapPin } from 'lucide-react';
import { CAFE_IMAGES } from '../data/seedData';

interface StorySectionProps {
  totalDrinkCount: number;
  onReserveClick: () => void;
}

export function StorySection({ totalDrinkCount, onReserveClick }: StorySectionProps) {
  return (
    <section id="story" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:py-16">
      <div className="rounded-[1.75rem] sm:rounded-[2rem] border border-[#E7DDD0] bg-white p-4 shadow-sm sm:p-10 lg:p-12">
        <div className="grid grid-cols-1 items-center gap-7 sm:gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Bento Collage */}
          <div className="lg:col-span-5 grid grid-cols-12 gap-2.5 sm:gap-3.5 items-stretch">
            <div className="col-span-7 overflow-hidden rounded-2xl bg-[#EFE7DA] min-h-[200px] sm:min-h-[260px]">
              <img
                src={CAFE_IMAGES.cafeDoorway}
                alt="KÁVÉZÓ wooden storefront doorway and espresso counter in Pabna"
                referrerPolicy="no-referrer"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </div>

            <div className="col-span-5 flex flex-col gap-2.5 sm:gap-3.5">
              <div className="overflow-hidden rounded-2xl bg-[#EFE7DA] flex-1 min-h-[115px] sm:min-h-[145px]">
                <img
                  src={CAFE_IMAGES.hazelnutLatte}
                  alt="Artisanal hazelnut latte art at KÁVÉZÓ"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="rounded-2xl bg-[#3D1F12] p-3 sm:p-4 text-white">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#E5B89B]">
                  Pabna Lounge
                </p>
                <p className="mt-1 font-display text-xs sm:text-sm font-bold leading-snug">
                  Small, warm &amp; unhurried
                </p>
              </div>
            </div>
          </div>

          {/* Right Story Content */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#B83B14]">
              Our Story · KÁVÉZÓ Pabna
            </p>
            <h2 className="font-display text-[1.85rem] font-extrabold tracking-[-0.025em] text-[#361C11] leading-tight sm:text-4xl [text-wrap:balance]">
              A Cozy Second-Floor Escape Above A. Hamid Road
            </h2>
            <p className="text-[14px] sm:text-base leading-[1.65] text-[#5A463B]">
              Tucked upstairs on the second floor of A.R Plaza, KÁVÉZÓ was created as an inviting
              spot in Pabna for genuine espresso craft and unhurried conversation. Behind our warm
              wooden doorway, guests gather for roasted hazelnut lattes, chilled summer coolers,
              quiet study afternoons, and late-evening catch-ups.
            </p>

            {/* 3-stat horizontal strip */}
            <div className="grid grid-cols-1 gap-3 sm:gap-4 border-y border-[#ECE2D5] py-4 sm:grid-cols-3">
              <div className="flex items-start gap-2.5">
                <Coffee className="mt-0.5 h-4 w-4 shrink-0 text-[#B83B14]" />
                <div>
                  <p className="font-display text-sm font-bold text-[#361C11] tabular-nums">
                    {totalDrinkCount} Fresh Drinks
                  </p>
                  <p className="text-xs text-[#8A7668]">Espresso to mojitos</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B83B14]" />
                <div>
                  <p className="font-display text-sm font-bold text-[#361C11]">
                    2nd Floor, A.R Plaza
                  </p>
                  <p className="text-xs text-[#8A7668]">A. Hamid Road, Pabna</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#B83B14]" />
                <div>
                  <p className="font-display text-sm font-bold text-[#361C11]">Open Until 11 PM</p>
                  <p className="text-xs text-[#8A7668]">Cozy daily seating</p>
                </div>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={onReserveClick}
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#3D1F12] px-6 text-sm font-semibold text-white hover:bg-[#B83B14] transition-colors cursor-pointer"
              >
                Reserve a Cozy Table
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
