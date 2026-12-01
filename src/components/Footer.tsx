import { Coffee, MapPin, Phone } from 'lucide-react';
import { CAFE_INFO } from '../data/seedData';
import type { StoreSettings } from '../types/kavezo';

interface FooterProps {
  settings: StoreSettings;
  onNavigateMenu: () => void;
  onOpenTracker: () => void;
  onBookTable: () => void;
  onOpenAdmin: () => void;
}

export function Footer({
  settings,
  onNavigateMenu,
  onOpenTracker,
  onBookTable,
  onOpenAdmin,
}: FooterProps) {
  return (
    <footer className="mt-10 border-t border-[#E5DACB] bg-[#F5EFE6] print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2">
              <Coffee className="h-5 w-5 text-[#B83B14]" />
              <span className="font-display text-lg font-extrabold tracking-tight text-[#361C11]">
                {settings.cafeName || 'KÁVÉZÓ'}
              </span>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[#6B584C]">
              Cozy second-floor coffee lounge above A. Hamid Road, Pabna — pouring house espresso,
              hazelnut lattes, freeze-blended frappes, mojitos, iced teas, and creamy shakes daily.
            </p>
          </div>

          <div className="md:col-span-4 space-y-2 text-xs text-[#5A463B]">
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#361C11]">
              Visit &amp; Hours
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B83B14] mt-0.5" />
              <span>{settings.addressFull || CAFE_INFO.addressFull}</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[#B83B14]" />
              <a href={`tel:${settings.phone}`} className="font-semibold hover:text-[#B83B14]">
                {settings.phone || CAFE_INFO.phone}
              </a>
            </p>
            <p className="text-[#8A7668]">{settings.hoursSummary || CAFE_INFO.hoursSummary}</p>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="font-display text-xs font-extrabold uppercase tracking-wider text-[#361C11]">
              Quick Links
            </p>
            <nav className="flex flex-col items-start gap-2 text-xs font-semibold text-[#5A463B]">
              <button
                type="button"
                onClick={onNavigateMenu}
                className="hover:text-[#B83B14] transition-colors cursor-pointer"
              >
                Explore Menu
              </button>
              <button
                type="button"
                onClick={onBookTable}
                className="hover:text-[#B83B14] transition-colors cursor-pointer"
              >
                Book a Table
              </button>
              <button
                type="button"
                onClick={onOpenTracker}
                className="hover:text-[#B83B14] transition-colors cursor-pointer"
              >
                Track Order
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="hover:text-[#B83B14] transition-colors cursor-pointer"
              >
                Staff Portal
              </button>
            </nav>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-[#E5DACB] pt-5 text-[11px] text-[#8A7668] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} KÁVÉZÓ Pabna · All rights reserved.</p>
          <p>2nd Floor, A.R Plaza · A. Hamid Road, Pabna 6600</p>
        </div>
      </div>
    </footer>
  );
}
