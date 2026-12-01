import { X } from 'lucide-react';
import { useState } from 'react';
import { GALLERY_FRAMES } from '../data/seedData';

export function GallerySection() {
  const [selectedFrame, setSelectedFrame] = useState<(typeof GALLERY_FRAMES)[number] | null>(null);

  return (
    <section id="gallery" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:py-16">
      <div className="mb-6 sm:mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#B83B14]">
            Inside KÁVÉZÓ
          </p>
          <h2 className="mt-1 font-display text-[1.85rem] font-extrabold tracking-[-0.025em] text-[#361C11] leading-tight sm:text-4xl [text-wrap:balance]">
            Café Gallery &amp; Daily Pours
          </h2>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-[#6B584C]">
          Warm lighting, steamed espresso milk, and chilled coolers from our A.R Plaza bar. Tap any
          frame to preview.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-5 lg:grid-cols-3 lg:gap-6">
        {GALLERY_FRAMES.map((frame) => (
          <button
            key={frame.id}
            type="button"
            onClick={() => setSelectedFrame(frame)}
            className="group flex flex-col overflow-hidden rounded-[1.15rem] sm:rounded-[1.35rem] border border-[#E7DDD0]/90 bg-[#F6F0E6] text-left shadow-[0_2px_10px_rgba(54,28,17,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md cursor-pointer focus:outline-none"
          >
            <div className="aspect-square sm:aspect-[4/3] w-full overflow-hidden bg-[#EFE7DA]">
              <img
                src={frame.image}
                alt={frame.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4">
              <div>
                <h3 className="font-display text-[14px] sm:text-base font-bold tracking-[-0.015em] leading-[1.25] text-[#361C11] line-clamp-2 group-hover:text-[#B83B14] transition-colors">
                  {frame.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-[11px] sm:text-xs leading-relaxed text-[#6B584C]">
                  {frame.caption}
                </p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox Modal */}
      {selectedFrame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setSelectedFrame(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedFrame.title}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-[#FAF6F0] shadow-2xl border border-[#E5DACB]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedFrame(null)}
              aria-label="Close gallery preview"
              className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="aspect-[4/3] w-full bg-[#EFE7DA]">
              <img
                src={selectedFrame.image}
                alt={selectedFrame.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B83B14]">
                Inside KÁVÉZÓ
              </p>
              <h3 className="mt-1 font-display text-lg sm:text-xl font-extrabold tracking-[-0.02em] text-[#361C11]">
                {selectedFrame.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#6B584C]">{selectedFrame.caption}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
