import { Bell, Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { AppNotification } from '../types/kavezo';

interface NavbarProps {
  activeView: 'storefront' | 'admin';
  onSwitchView: (view: 'storefront' | 'admin') => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenTracker: () => void;
  onBookTable: () => void;
  notifications: AppNotification[];
  onMarkAllNotificationsRead: () => void;
  onSelectNotificationOrder: (orderId: string) => void;
}

export function Navbar({
  activeView,
  onSwitchView,
  cartCount,
  onOpenCart,
  onOpenTracker,
  onBookTable,
  notifications,
  onMarkAllNotificationsRead,
  onSelectNotificationOrder,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navigateToSection = (sectionId: string) => {
    setMobileOpen(false);
    if (activeView !== 'storefront') {
      onSwitchView('storefront');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7DDD0] bg-[#F8F4EE]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => {
            onSwitchView('storefront');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-display text-xl font-extrabold tracking-tight text-[#361C11] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#B83B14] transition-colors"
        >
          KÁVÉZÓ
        </button>

        {/* Zone 2: Concise single-line desktop nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5A463B]">
          <button
            type="button"
            onClick={() => navigateToSection('signatures')}
            className="hover:text-[#361C11] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Signatures
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('menu')}
            className="hover:text-[#361C11] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Menu
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('story')}
            className="hover:text-[#361C11] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Our Story
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('reviews')}
            className="hover:text-[#361C11] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reviews
          </button>
          <button
            type="button"
            onClick={() => onOpenTracker()}
            className="hover:text-[#361C11] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => onSwitchView(activeView === 'admin' ? 'storefront' : 'admin')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'admin'
                ? 'text-[#B83B14] underline underline-offset-4 font-semibold'
                : 'hover:text-[#361C11]'
            }`}
          >
            {activeView === 'admin' ? 'Storefront' : 'Admin'}
          </button>
        </nav>

        {/* Zone 3: Actions (Bell, Bag, Book Table / Mobile Menu) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#E5DACB] bg-white text-[#361C11] hover:border-[#CBBBA6] transition-colors cursor-pointer"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B83B14] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-[4.25rem] sm:top-auto sm:mt-2 sm:w-80 rounded-2xl border border-[#E6DACB] bg-white p-4 shadow-xl z-50">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8A7668]">
                    Live Barista Alerts
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllNotificationsRead}
                      className="text-xs font-semibold text-[#B83B14] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#8A7668]">
                    No order alerts yet. Place an order to receive live brew updates.
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            onMarkAllNotificationsRead();
                            if (n.orderId) onSelectNotificationOrder(n.orderId);
                          }}
                          className={`w-full rounded-xl p-2.5 text-left transition-colors cursor-pointer ${
                            n.read ? 'bg-[#FAF6F0] hover:bg-[#F3ECE2]' : 'bg-[#FFF5F0] hover:bg-[#FDECE4]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#361C11]">{n.title}</span>
                            <span className="text-[10px] text-[#8A7668]">{n.timestamp}</span>
                          </div>
                          <p className="mt-1 text-xs text-[#6B584C]">{n.message}</p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Shopping bag with ${cartCount} items`}
            className="flex h-10 items-center gap-2 rounded-full border border-[#E5DACB] bg-white px-3.5 text-sm font-semibold text-[#361C11] hover:border-[#CBBBA6] transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onBookTable();
            }}
            className="hidden md:inline-flex h-10 items-center justify-center rounded-full bg-[#B83B14] px-5 text-sm font-semibold text-white hover:bg-[#9E310F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book Table
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="flex md:hidden h-10 w-10 items-center justify-center rounded-full border border-[#E5DACB] bg-white text-[#361C11] cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E7DDD0] bg-[#FAF6F0] px-5 py-4 space-y-1">
          <button
            type="button"
            onClick={() => navigateToSection('signatures')}
            className="flex min-h-[44px] w-full items-center text-left text-base font-medium text-[#361C11]"
          >
            Signature Drinks
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('menu')}
            className="flex min-h-[44px] w-full items-center text-left text-base font-medium text-[#361C11]"
          >
            Our Menu
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('story')}
            className="flex min-h-[44px] w-full items-center text-left text-base font-medium text-[#361C11]"
          >
            Our Story
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('gallery')}
            className="flex min-h-[44px] w-full items-center text-left text-base font-medium text-[#361C11]"
          >
            Café Gallery
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('reviews')}
            className="flex min-h-[44px] w-full items-center text-left text-base font-medium text-[#361C11]"
          >
            Guest Reviews
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenTracker();
            }}
            className="flex min-h-[44px] w-full items-center text-left text-base font-medium text-[#361C11]"
          >
            Track Order
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onSwitchView(activeView === 'admin' ? 'storefront' : 'admin');
            }}
            className="flex min-h-[44px] w-full items-center text-left text-base font-medium text-[#B83B14]"
          >
            {activeView === 'admin' ? 'Back to Storefront' : 'Admin Dashboard'}
          </button>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onBookTable();
              }}
              className="w-full rounded-full bg-[#B83B14] py-3 text-center text-sm font-semibold text-white"
            >
              Book a Table
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
