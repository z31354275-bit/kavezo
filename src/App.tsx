import { X } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { DrinkDetailModal } from './components/DrinkDetailModal';
import { Footer } from './components/Footer';
import { GallerySection } from './components/GallerySection';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { Navbar } from './components/Navbar';
import { ReviewsSection } from './components/ReviewsSection';
import { SignaturesSection } from './components/SignaturesSection';
import { StorySection } from './components/StorySection';
import { TrackOrderModal } from './components/TrackOrderModal';
import { VisitSection } from './components/VisitSection';
import {
  INITIAL_MENU_ITEMS,
  INITIAL_PROMO_CODES,
  INITIAL_REVIEWS,
  INITIAL_SETTINGS,
} from './data/seedData';
import type {
  AppNotification,
  CartItem,
  DrinkSize,
  MenuFilterCategory,
  MenuItem,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PromoCode,
  PublicOrderTrackView,
  PublicReservationStatusView,
  ReservationType,
  Review,
  StoreSettings,
  SweetnessLevel,
} from './types/kavezo';
import { computeReviewStats, isItemOrderable } from './utils/cafeLogic';

const UI_STORAGE_KEYS = {
  cart: 'kavezo_cart_v1',
  sessionOrderIds: 'kavezo_session_order_ids_v1',
};

function loadUiPref<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

interface ToastState {
  id: string;
  title: string;
  message: string;
  actionOrderId?: string;
}

export default function App() {
  const [activeView, setActiveView] = useState<'storefront' | 'admin'>('storefront');
  const [menuCategory, setMenuCategory] = useState<MenuFilterCategory>('Hot Coffee');

  // Public storefront catalog & config from server (/api/bootstrap), with seed fallbacks on initial paint
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_MENU_ITEMS);
  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>(INITIAL_PROMO_CODES);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [recentOrderIds, setRecentOrderIds] = useState<string[]>(['KVZ-1042', 'KVZ-1041']);

  // Strictly non-PII UI preferences kept in browser localStorage
  const [cart, setCart] = useState<CartItem[]>(() => loadUiPref(UI_STORAGE_KEYS.cart, []));
  const [sessionOrderIds, setSessionOrderIds] = useState<string[]>(() =>
    loadUiPref(UI_STORAGE_KEYS.sessionOrderIds, [])
  );

  // Real session notifications only (starts empty — never pre-seeded)
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [selectedDrink, setSelectedDrink] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [trackedOrderId, setTrackedOrderId] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [liveEventTick, setLiveEventTick] = useState(0);

  const sessionIdsRef = useRef<string[]>(sessionOrderIds);
  const trackedIdRef = useRef<string | undefined>(trackedOrderId);
  useEffect(() => {
    sessionIdsRef.current = sessionOrderIds;
  }, [sessionOrderIds]);
  useEffect(() => {
    trackedIdRef.current = trackedOrderId;
  }, [trackedOrderId]);

  useEffect(() => {
    window.localStorage.setItem(UI_STORAGE_KEYS.cart, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    window.localStorage.setItem(UI_STORAGE_KEYS.sessionOrderIds, JSON.stringify(sessionOrderIds));
  }, [sessionOrderIds]);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) return;
      const data = (await res.json()) as {
        menuItems: MenuItem[];
        reviews: Review[];
        promoCodes: PromoCode[];
        settings: StoreSettings;
        recentOrderIds: string[];
      };
      setMenuItems(data.menuItems);
      setReviews(data.reviews);
      setPromoCodes(data.promoCodes);
      setSettings(data.settings);
      setRecentOrderIds(data.recentOrderIds);
    } catch {
      // Initial seed fallback remains visible if network is briefly offline
    }
  }, []);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  const showToast = useCallback((title: string, message: string, actionOrderId?: string) => {
    setToast({ id: String(Date.now()), title, message, actionOrderId });
  }, []);

  const addNotification = useCallback((title: string, message: string, orderId?: string) => {
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title,
        message,
        orderId,
        timestamp: 'Just now',
        read: false,
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  // Real-Time Server-Sent Events (SSE) for live barista order updates
  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    const es = new EventSource('/api/stream/orders');

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as {
          type?: string;
          orderId?: string;
          status?: OrderStatus;
          estimatedWaitMins?: number;
        };
        if (data.type !== 'order-status' || !data.orderId || !data.status) return;

        setLiveEventTick((t) => t + 1);

        const isFollowedOrder =
          sessionIdsRef.current.includes(data.orderId) || trackedIdRef.current === data.orderId;

        if (!isFollowedOrder) return;

        const msg =
          data.status === 'Confirmed'
            ? `Order ${data.orderId} confirmed by KÁVÉZÓ baristas.`
            : data.status === 'Brewing'
              ? `Baristas started crafting ${data.orderId}. Est. ~${data.estimatedWaitMins ?? 7} min.`
              : data.status === 'Ready'
                ? `Order ${data.orderId} is ready at the A.R Plaza counter!`
                : data.status === 'Completed'
                  ? `Order ${data.orderId} completed — enjoy your cup!`
                  : data.status === 'Cancelled'
                    ? `Order ${data.orderId} was cancelled.`
                    : `Order ${data.orderId} updated to ${data.status}.`;

        const title = `Order ${data.orderId} · ${data.status.toUpperCase()}`;
        showToast(title, msg, data.orderId);
        addNotification(title, msg, data.orderId);

        if ('Notification' in window && window.Notification.permission === 'granted') {
          try {
            new window.Notification(title, { body: msg });
          } catch {
            // Ignore browser notification context restrictions
          }
        }
      } catch {
        // Ignore malformed heartbeat
      }
    };

    return () => {
      es.close();
    };
  }, [addNotification, showToast]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const handleAddToCart = (
    item: MenuItem,
    options: { size: DrinkSize; sweetness: SweetnessLevel; quantity: number } = {
      size: 'Regular',
      sweetness: 'Regular',
      quantity: 1,
    }
  ) => {
    if (!isItemOrderable(item)) {
      showToast('Out of Stock', `${item.name} is currently unavailable.`);
      return;
    }

    const customDelta = item.variants?.find((v) => v.label === options.size)?.priceDelta;
    const sizeDelta =
      typeof customDelta === 'number' ? customDelta : options.size === 'Large' ? 40 : 0;
    const unitPrice = item.price + sizeDelta;
    const cartKey = `${item.id}__${options.size}__${options.sweetness}`;

    setCart((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) =>
          c.cartKey === cartKey ? { ...c, quantity: c.quantity + options.quantity } : c
        );
      }
      return [
        ...prev,
        {
          cartKey,
          itemId: item.id,
          name: item.name,
          category: item.category,
          unitPrice,
          quantity: options.quantity,
          size: options.size,
          sweetness: options.sweetness,
          image: item.image,
          visual: item.visual,
        },
      ];
    });

    showToast(
      'Added to Bag',
      `${options.quantity > 1 ? `${options.quantity}× ` : ''}${item.name} added to your KÁVÉZÓ order.`
    );
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCart((prev) => prev.filter((c) => c.cartKey !== cartKey));
  };

  const handlePlaceOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    orderType: OrderType;
    tableOrAddress: string;
    paymentMethod: PaymentMethod;
    transactionId: string;
    promoCode?: string;
    idempotencyKey: string;
  }): Promise<PublicOrderTrackView> => {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        items: cart.map((c) => ({
          itemId: c.itemId,
          quantity: c.quantity,
          size: c.size,
          sweetness: c.sweetness,
        })),
      }),
    });
    const data = (await res.json()) as { error?: string; order?: PublicOrderTrackView };
    if (!res.ok || !data.order) {
      throw new Error(data.error || 'Could not place your order.');
    }

    const placed = data.order;
    setCart([]);
    setTrackedOrderId(placed.id);
    setSessionOrderIds((prev) => [placed.id, ...prev.filter((id) => id !== placed.id)].slice(0, 6));
    setRecentOrderIds((prev) => [placed.id, ...prev.filter((id) => id !== placed.id)].slice(0, 5));

    const msg =
      placed.paymentMethod === 'Cash at Counter'
        ? `Queued at A.R Plaza bar (${placed.paymentVerificationStatus}). Est. ~${placed.estimatedWaitMins} min.`
        : `Order received (${placed.paymentVerificationStatus}). Est. ~${placed.estimatedWaitMins} min.`;

    showToast(`Order ${placed.id} Received`, msg, placed.id);
    addNotification(`Order ${placed.id} Received`, msg, placed.id);
    setTrackerOpen(true);
    return placed;
  };

  const handleLookupOrder = useCallback(async (orderId: string): Promise<PublicOrderTrackView | null> => {
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(orderId)}`);
      if (!res.ok) return null;
      const data = (await res.json()) as { order: PublicOrderTrackView };
      return data.order;
    } catch {
      return null;
    }
  }, []);

  const handleSubmitReservation = async (data: {
    type: ReservationType;
    customerName: string;
    email: string;
    phone: string;
    date: string;
    time: string;
    guests: number;
    tablePreference?: string;
    notes: string;
  }): Promise<PublicReservationStatusView> => {
    const res = await fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = (await res.json()) as {
      error?: string;
      reservation?: PublicReservationStatusView;
    };
    if (!res.ok || !json.reservation) {
      throw new Error(json.error || 'Unable to submit booking request.');
    }
    showToast(
      data.type === 'Feedback' ? 'Message Sent' : `Request ${json.reservation.id} Logged`,
      data.type === 'Feedback'
        ? 'Our baristas received your note.'
        : 'Pending barista confirmation at A.R Plaza.'
    );
    return json.reservation;
  };

  const handleLookupReservationStatus = useCallback(
    async (code: string): Promise<PublicReservationStatusView | null> => {
      try {
        const res = await fetch(`/api/reservations/status/${encodeURIComponent(code)}`);
        if (!res.ok) return null;
        const json = (await res.json()) as { reservation: PublicReservationStatusView };
        return json.reservation;
      } catch {
        return null;
      }
    },
    []
  );

  const handleAddReview = async (review: {
    author: string;
    triedItem: string;
    rating: number;
    comment: string;
  }) => {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(review),
    });
    const json = (await res.json()) as { error?: string; review?: Review };
    if (!res.ok || !json.review) {
      throw new Error(json.error || 'Unable to post your review.');
    }
    setReviews((prev) => [json.review!, ...prev]);
    showToast('Review Posted', 'Thank you for sharing your KÁVÉZÓ experience!');
  };

  const scrollToSection = (id: string) => {
    if (activeView !== 'storefront') {
      setActiveView('storefront');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const cartCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const reviewStats = computeReviewStats(reviews);
  const combinedRecentOrderIds = Array.from(new Set([...sessionOrderIds, ...recentOrderIds])).slice(
    0,
    5
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col">
        <Navbar
          activeView={activeView}
          onSwitchView={(view) => {
            setActiveView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          cartCount={cartCount}
          onOpenCart={() => setCartOpen(true)}
          onOpenTracker={() => {
            setTrackedOrderId(combinedRecentOrderIds[0]);
            setTrackerOpen(true);
          }}
          onBookTable={() => scrollToSection('visit')}
          notifications={notifications}
          onMarkAllNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          onSelectNotificationOrder={(orderId) => {
            setTrackedOrderId(orderId);
            setTrackerOpen(true);
          }}
        />

        <main className="flex-1">
          {activeView === 'admin' ? (
            <AdminDashboard liveEventTick={liveEventTick} onSyncStorefront={fetchBootstrap} />
          ) : (
            <>
              <HeroSection
                reviewRating={reviewStats.averageRating}
                reviewCount={reviewStats.totalReviews}
                onExploreMenu={() => scrollToSection('menu')}
                onBookTable={() => scrollToSection('visit')}
              />

              <SignaturesSection
                items={menuItems}
                totalDrinkCount={menuItems.filter((m) => m.available).length}
                onSeeAllDrinks={() => {
                  setMenuCategory('All Drinks');
                  scrollToSection('menu');
                }}
                onViewDetails={(item) => setSelectedDrink(item)}
                onQuickAdd={(item) => handleAddToCart(item)}
              />

              <MenuSection
                items={menuItems}
                activeCategory={menuCategory}
                onSelectCategory={setMenuCategory}
                onViewDetails={(item) => setSelectedDrink(item)}
                onQuickAdd={(item) => handleAddToCart(item)}
              />

              <StorySection
                totalDrinkCount={menuItems.filter((m) => m.available).length}
                onReserveClick={() => scrollToSection('visit')}
              />

              <GallerySection />

              <ReviewsSection
                reviews={reviews}
                drinkNames={menuItems.map((m) => m.name)}
                onAddReview={handleAddReview}
              />

              <VisitSection
                settings={settings}
                onSubmitReservation={handleSubmitReservation}
                onLookupStatus={handleLookupReservationStatus}
              />
            </>
          )}
        </main>

        <Footer
          settings={settings}
          onNavigateMenu={() => scrollToSection('menu')}
          onOpenTracker={() => {
            setTrackedOrderId(combinedRecentOrderIds[0]);
            setTrackerOpen(true);
          }}
          onBookTable={() => scrollToSection('visit')}
          onOpenAdmin={() => {
            setActiveView('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <DrinkDetailModal
          item={selectedDrink}
          onClose={() => setSelectedDrink(null)}
          onAddToCart={handleAddToCart}
        />

        <CartDrawer
          isOpen={cartOpen}
          onClose={() => setCartOpen(false)}
          items={cart}
          promoCodes={promoCodes}
          acceptingOrders={settings.acceptingOrders}
          onUpdateQty={handleUpdateCartQty}
          onRemoveItem={handleRemoveCartItem}
          onClearCart={() => setCart([])}
          onPlaceOrder={handlePlaceOrder}
        />

        <TrackOrderModal
          isOpen={trackerOpen}
          onClose={() => setTrackerOpen(false)}
          recentIds={combinedRecentOrderIds}
          initialOrderId={trackedOrderId}
          liveEventTick={liveEventTick}
          onLookupOrder={handleLookupOrder}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-50 sm:w-full sm:max-w-sm rounded-2xl bg-[#361C11] p-4 text-white shadow-2xl border border-white/10 print:hidden"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-sm font-bold">{toast.title}</p>
                <p className="mt-0.5 text-xs text-[#E8DDD0]">{toast.message}</p>
                {toast.actionOrderId && (
                  <button
                    type="button"
                    onClick={() => {
                      setTrackedOrderId(toast.actionOrderId);
                      setTrackerOpen(true);
                      setToast(null);
                    }}
                    className="mt-2 text-xs font-bold text-[#F08A65] underline underline-offset-4 hover:text-white cursor-pointer"
                  >
                    Track {toast.actionOrderId}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="rounded-full p-1 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}
