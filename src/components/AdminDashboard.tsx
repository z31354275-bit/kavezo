import {
  BarChart3,
  Bell,
  Boxes,
  CalendarClock,
  Check,
  DollarSign,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  Settings,
  ShieldCheck,
  Tag,
  UserCog,
  Users,
  Utensils,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppNotification,
  ExpenseCategory,
  ExpenseRecord,
  InventoryCategory,
  InventoryItem,
  MenuItem,
  Order,
  OrderStatus,
  PaymentVerificationStatus,
  PromoCode,
  Reservation,
  ReservationStatus,
  Review,
  ReviewModerationStatus,
  StaffAccountSummary,
  StaffActivityLog,
  StaffRole,
  StockMovement,
  StoreSettings,
} from '../types/kavezo';
import { INITIAL_SETTINGS } from '../data/seedData';
import { validatePasswordStrength } from '../utils/adminAuthLogic';
import { hasRolePermission } from '../utils/cafeLogic';
import { AdminCustomersTab } from './admin/AdminCustomersTab';
import { AdminExpensesTab } from './admin/AdminExpensesTab';
import { AdminFeedbackTab } from './admin/AdminFeedbackTab';
import { AdminInventoryTab } from './admin/AdminInventoryTab';
import { AdminMenuTab } from './admin/AdminMenuTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminOverviewTab } from './admin/AdminOverviewTab';
import { AdminPromosTab } from './admin/AdminPromosTab';
import { AdminReservationsTab } from './admin/AdminReservationsTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { PasswordInput } from './admin/AdminShared';
import { AdminStaffTab } from './admin/AdminStaffTab';

interface AdminDashboardProps {
  liveEventTick?: number;
  onSyncStorefront: () => Promise<void>;
}

type AdminTab =
  | 'overview'
  | 'orders'
  | 'reservations'
  | 'menu'
  | 'inventory'
  | 'customers'
  | 'promos'
  | 'expenses'
  | 'feedback'
  | 'staff'
  | 'settings';

type AuthMode = 'login' | 'signup';

interface AuthenticatedAdmin {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  twoFactorEnabled: boolean;
  isEnvPasscodeSession?: boolean;
}

interface PendingTwoFactorState {
  challengeId: string;
  email: string;
  name: string;
  demoVerificationCode: string;
}

interface DashboardPayload {
  menuItems: MenuItem[];
  orders: Order[];
  reservations: Reservation[];
  reviews: Review[];
  promoCodes: PromoCode[];
  inventory: InventoryItem[];
  stockMovements: StockMovement[];
  expenses: ExpenseRecord[];
  staffLogs: StaffActivityLog[];
  notifications: AppNotification[];
  settings: StoreSettings;
  staffAccounts: StaffAccountSummary[];
}

function playSoftBarChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function AdminDashboard({ liveEventTick = 0, onSyncStorefront }: AdminDashboardProps) {
  // Server-verified session token held strictly in React JS memory (never localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AuthenticatedAdmin | null>(null);

  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [hasRegisteredAccount, setHasRegisteredAccount] = useState<boolean>(true);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = useState<boolean>(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirmPassword, setSignupConfirmPassword] = useState('');
  const [signupEnable2FA, setSignupEnable2FA] = useState(true);
  const [signupInviteCode, setSignupInviteCode] = useState('');

  const [pending2FA, setPending2FA] = useState<PendingTwoFactorState | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState<number>(0);

  // Dashboard Operations State (server-backed)
  const [tab, setTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<DashboardPayload>({
    menuItems: [],
    orders: [],
    reservations: [],
    reviews: [],
    promoCodes: [],
    inventory: [],
    stockMovements: [],
    expenses: [],
    staffLogs: [],
    notifications: [],
    settings: INITIAL_SETTINGS,
    staffAccounts: [],
  });
  const [loadingDash, setLoadingDash] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const prevUnreadRef = useRef<number>(0);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status');
      if (!res.ok) return;
      const data = (await res.json()) as {
        hasRegisteredAccount: boolean;
        envPasscodeConfigured: boolean;
      };
      setHasRegisteredAccount(data.hasRegisteredAccount);
      setEnvPasscodeConfigured(data.envPasscodeConfigured);
      if (!data.hasRegisteredAccount && !data.envPasscodeConfigured) {
        setAuthMode('signup');
      }
    } catch {
      // Ignore network hiccup on initial check
    }
  }, []);

  const fetchDashboard = useCallback(
    async (tokenOverride?: string) => {
      const tk = tokenOverride || authToken;
      if (!tk) return;
      setLoadingDash(true);
      try {
        const res = await fetch('/api/admin/dashboard', {
          headers: { Authorization: `Bearer ${tk}` },
        });
        if (res.status === 401) {
          setAuthToken(null);
          setAdminUser(null);
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as DashboardPayload;
        setDashboard(data);

        const nextUnread = data.notifications.filter((n) => !n.read).length;
        if (
          prevUnreadRef.current > 0 &&
          nextUnread > prevUnreadRef.current &&
          data.settings.soundAlertsEnabled
        ) {
          playSoftBarChime();
        }
        prevUnreadRef.current = nextUnread;
      } finally {
        setLoadingDash(false);
      }
    },
    [authToken]
  );

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (authToken) {
      void fetchDashboard(authToken);
    }
  }, [authToken, liveEventTick, fetchDashboard]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => {
        if (prev <= 1) {
          setAuthError(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  const adminRequest = async <T,>(
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown
  ): Promise<T> => {
    if (!authToken) throw new Error('Session expired. Please sign in again.');
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Operation failed.');
    }
    return data;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0 || authLoading) return;
    setAuthError(null);
    if (!loginPassword.trim()) {
      setAuthError('Please enter your password or staff passcode.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        retryAfterSeconds?: number;
        remainingAttempts?: number;
        requiresTwoFactor?: boolean;
        challengeId?: string;
        email?: string;
        name?: string;
        demoVerificationCode?: string;
        authenticated?: boolean;
        token?: string;
        admin?: AuthenticatedAdmin;
      };

      if (!res.ok) {
        setAuthError(data.error || 'Unable to log in.');
        if (typeof data.remainingAttempts === 'number') setRemainingAttempts(data.remainingAttempts);
        if (data.retryAfterSeconds && data.retryAfterSeconds > 0) {
          setLockoutSeconds(data.retryAfterSeconds);
        }
        return;
      }

      setRemainingAttempts(null);
      setLockoutSeconds(0);
      setLoginPassword('');

      if (data.requiresTwoFactor && data.challengeId) {
        setPending2FA({
          challengeId: data.challengeId,
          email: data.email || loginEmail.trim(),
          name: data.name || 'KÁVÉZÓ Staff',
          demoVerificationCode: data.demoVerificationCode || '',
        });
        setTwoFactorCode('');
        return;
      }

      if (data.authenticated && data.token && data.admin) {
        setAuthToken(data.token);
        setAdminUser(data.admin);
      }
    } catch {
      setAuthError('Network error reaching admin authentication server.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0 || authLoading) return;
    setAuthError(null);

    if (signupPassword !== signupConfirmPassword) {
      setAuthError('Password and Confirm Password do not match.');
      return;
    }
    const strength = validatePasswordStrength(signupPassword);
    if (!strength.valid) {
      setAuthError(strength.error || 'Please choose a stronger password.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: signupName.trim(),
          email: signupEmail.trim(),
          password: signupPassword,
          enableTwoFactor: signupEnable2FA,
          staffInviteCode: signupInviteCode.trim(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        retryAfterSeconds?: number;
        remainingAttempts?: number;
        requiresTwoFactor?: boolean;
        challengeId?: string;
        email?: string;
        name?: string;
        demoVerificationCode?: string;
        authenticated?: boolean;
        token?: string;
        admin?: AuthenticatedAdmin;
      };

      if (!res.ok) {
        setAuthError(data.error || 'Could not create admin account.');
        if (typeof data.remainingAttempts === 'number') setRemainingAttempts(data.remainingAttempts);
        if (data.retryAfterSeconds && data.retryAfterSeconds > 0) {
          setLockoutSeconds(data.retryAfterSeconds);
        }
        return;
      }

      setHasRegisteredAccount(true);
      setRemainingAttempts(null);
      setLockoutSeconds(0);
      setSignupPassword('');
      setSignupConfirmPassword('');

      if (data.requiresTwoFactor && data.challengeId) {
        setPending2FA({
          challengeId: data.challengeId,
          email: data.email || signupEmail.trim(),
          name: data.name || signupName.trim(),
          demoVerificationCode: data.demoVerificationCode || '',
        });
        setTwoFactorCode('');
        return;
      }

      if (data.authenticated && data.token && data.admin) {
        setAuthToken(data.token);
        setAdminUser(data.admin);
      }
    } catch {
      setAuthError('Network error creating admin account.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2FA || lockoutSeconds > 0 || authLoading) return;
    setAuthError(null);

    if (twoFactorCode.replace(/\s+/g, '').length !== 6) {
      setAuthError('Enter the 6-digit verification code.');
      return;
    }

    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: pending2FA.challengeId,
          code: twoFactorCode,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        expired?: boolean;
        retryAfterSeconds?: number;
        remainingAttempts?: number;
        authenticated?: boolean;
        token?: string;
        admin?: AuthenticatedAdmin;
      };

      if (!res.ok) {
        setAuthError(data.error || 'Verification failed.');
        if (typeof data.remainingAttempts === 'number') setRemainingAttempts(data.remainingAttempts);
        if (data.retryAfterSeconds && data.retryAfterSeconds > 0) {
          setLockoutSeconds(data.retryAfterSeconds);
        }
        if (data.expired) setPending2FA(null);
        return;
      }

      if (data.authenticated && data.token && data.admin) {
        setPending2FA(null);
        setTwoFactorCode('');
        setRemainingAttempts(null);
        setLockoutSeconds(0);
        setAuthToken(data.token);
        setAdminUser(data.admin);
      }
    } catch {
      setAuthError('Network error verifying 2FA code.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResend2FA = async () => {
    if (!pending2FA || authLoading) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/auth/resend-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId: pending2FA.challengeId }),
      });
      const data = (await res.json()) as { error?: string; demoVerificationCode?: string };
      if (!res.ok) {
        setAuthError(data.error || 'Could not resend code yet.');
        return;
      }
      if (data.demoVerificationCode) {
        setPending2FA({ ...pending2FA, demoVerificationCode: data.demoVerificationCode });
      }
    } catch {
      setAuthError('Network error resending verification code.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (authToken) {
      try {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } catch {
        // Ignore
      }
    }
    setAuthToken(null);
    setAdminUser(null);
    setPending2FA(null);
    setTab('overview');
    setAuthMode('login');
    void fetchAuthStatus();
  };

  const handleDownloadCsv = () => {
    const header =
      'OrderID,Date,Customer,Phone,Type,Payment,Verification,Status,Subtotal,Discount,Refund,Total\n';
    const rows = dashboard.orders
      .map(
        (o) =>
          `${o.id},${o.createdAt},"${o.customerName}",${o.customerPhone},${o.orderType},${o.paymentMethod},${o.paymentVerificationStatus},${o.status},${o.subtotal},${o.discount},${o.refundAmount ?? 0},${o.total}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kavezo-sales-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
    setBannerMessage('Downloaded kavezo-sales-orders.csv');
  };

  if (!authToken || !adminUser) {
    const signupStrength = validatePasswordStrength(signupPassword);

    return (
      <section className="mx-auto max-w-md px-4 py-12 sm:py-16">
        <div className="rounded-[2rem] border border-[#E5DACB] bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF3ED] text-[#B83B14]">
              {pending2FA ? <ShieldCheck className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF6F0] border border-[#E5DACB] px-3 py-1 text-[11px] font-bold text-[#6B584C]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#B83B14]" />
              <span>2FA &amp; Rate-Limit Protected</span>
            </span>
          </div>

          <h1 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.025em] text-[#361C11] leading-tight">
            {pending2FA ? 'Two-Factor Verification' : 'KÁVÉZÓ Admin Console'}
          </h1>
          <p className="mt-2 text-sm text-[#6B584C] leading-relaxed">
            {pending2FA
              ? `Enter the 6-digit verification code for ${pending2FA.email} to unlock the dashboard.`
              : 'Log in with your staff account or sign up to manage KÁVÉZÓ orders, menu pricing, inventory, and sales.'}
          </p>

          {pending2FA ? (
            <form onSubmit={handleVerify2FA} className="mt-6 space-y-4">
              {authError && (
                <div className="rounded-xl bg-[#FDECEA] px-4 py-3 text-xs font-semibold text-[#B83B14] tabular-nums">
                  {authError}
                  {lockoutSeconds > 0 && (
                    <span className="block mt-1 font-bold">Cooldown remaining: {lockoutSeconds}s</span>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-[#F0D5C5] bg-[#FFF8F3] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#B83B14]">
                    Authenticator / Verification Code
                  </p>
                  <button
                    type="button"
                    onClick={() => setTwoFactorCode(pending2FA.demoVerificationCode)}
                    className="text-[11px] font-bold text-[#361C11] underline underline-offset-4 hover:text-[#B83B14] cursor-pointer"
                  >
                    Fill code
                  </button>
                </div>
                <p className="font-mono text-2xl font-extrabold tracking-[0.28em] text-[#361C11] tabular-nums">
                  {pending2FA.demoVerificationCode}
                </p>
                <p className="text-[11px] text-[#6B584C]">
                  Generated server-side with 5-minute expiry &amp; brute-force protection.
                </p>
              </div>

              <div>
                <label htmlFor="admin-2fa-code" className="block text-xs font-bold text-[#361C11] mb-1.5">
                  6-Digit Verification Code
                </label>
                <input
                  id="admin-2fa-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  disabled={lockoutSeconds > 0}
                  className="h-12 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] px-4 text-center font-mono text-lg font-bold tracking-[0.3em] text-[#361C11] focus:border-[#B83B14] focus:outline-none tabular-nums"
                />
              </div>

              <button
                type="submit"
                disabled={lockoutSeconds > 0 || authLoading}
                className="h-12 w-full rounded-full bg-[#B83B14] text-sm font-bold text-white hover:bg-[#9E310F] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {lockoutSeconds > 0
                  ? `Locked (${lockoutSeconds}s)`
                  : authLoading
                    ? 'Verifying...'
                    : 'Verify & Open Dashboard'}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={handleResend2FA}
                  disabled={authLoading}
                  className="font-semibold text-[#B83B14] hover:underline cursor-pointer"
                >
                  Resend code
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPending2FA(null);
                    setTwoFactorCode('');
                    setAuthError(null);
                  }}
                  className="font-semibold text-[#6B584C] hover:text-[#361C11] cursor-pointer"
                >
                  Back to Log In
                </button>
              </div>
            </form>
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Admin authentication mode"
                className="mt-6 grid grid-cols-2 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`h-10 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    authMode === 'login' ? 'bg-[#361C11] text-white' : 'text-[#5A463B] hover:text-[#361C11]'
                  }`}
                >
                  Log In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'signup'}
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`h-10 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    authMode === 'signup' ? 'bg-[#B83B14] text-white' : 'text-[#5A463B] hover:text-[#361C11]'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              {authError && (
                <div className="mt-4 rounded-xl bg-[#FDECEA] px-4 py-3 text-xs font-semibold text-[#B83B14] tabular-nums">
                  {authError}
                  {lockoutSeconds > 0 && (
                    <span className="block mt-1 font-bold">
                      Rate limit active — retry in {lockoutSeconds}s
                    </span>
                  )}
                </div>
              )}

              {remainingAttempts !== null && remainingAttempts < 5 && lockoutSeconds === 0 && !authError && (
                <p className="mt-3 text-xs font-semibold text-[#B85C00] tabular-nums">
                  {remainingAttempts} login attempt{remainingAttempts === 1 ? '' : 's'} remaining before temporary lockout.
                </p>
              )}

              {authMode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                  {!hasRegisteredAccount && !envPasscodeConfigured && (
                    <div className="rounded-2xl border border-[#E7DDD0] bg-[#FAF6F0] p-3.5 text-xs text-[#5A463B]">
                      No admin account has been created yet.{' '}
                      <button
                        type="button"
                        onClick={() => setAuthMode('signup')}
                        className="font-bold text-[#B83B14] underline underline-offset-2 cursor-pointer"
                      >
                        Switch to Sign Up
                      </button>{' '}
                      to create your first Super Admin account.
                    </div>
                  )}

                  <div>
                    <label htmlFor="admin-login-email" className="block text-xs font-bold text-[#361C11] mb-1.5">
                      Admin Email
                    </label>
                    <input
                      id="admin-login-email"
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder={
                        envPasscodeConfigured
                          ? 'admin@kavezo.com (or blank for passcode)'
                          : 'admin@kavezo.com'
                      }
                      autoComplete="email"
                      disabled={lockoutSeconds > 0}
                      className="h-11 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] px-4 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-login-password" className="block text-xs font-bold text-[#361C11] mb-1.5">
                      Password
                    </label>
                    <PasswordInput
                      id="admin-login-password"
                      value={loginPassword}
                      onChange={setLoginPassword}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      disabled={lockoutSeconds > 0}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={lockoutSeconds > 0 || authLoading}
                    className="h-12 w-full rounded-full bg-[#B83B14] text-sm font-bold text-white hover:bg-[#9E310F] transition-colors disabled:opacity-50 cursor-pointer tabular-nums"
                  >
                    {lockoutSeconds > 0
                      ? `Locked for ${lockoutSeconds}s`
                      : authLoading
                        ? 'Signing In...'
                        : 'Log In to Admin Dashboard'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignupSubmit} className="mt-5 space-y-3.5">
                  <div>
                    <label htmlFor="admin-signup-name" className="block text-xs font-bold text-[#361C11] mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="admin-signup-name"
                      type="text"
                      required
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      placeholder="e.g. Tariqul Islam"
                      autoComplete="name"
                      disabled={lockoutSeconds > 0}
                      className="h-11 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] px-4 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-signup-email" className="block text-xs font-bold text-[#361C11] mb-1.5">
                      Admin Email
                    </label>
                    <input
                      id="admin-signup-email"
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="owner@kavezo.com"
                      autoComplete="email"
                      disabled={lockoutSeconds > 0}
                      className="h-11 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] px-4 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-signup-password" className="block text-xs font-bold text-[#361C11] mb-1.5">
                      Password
                    </label>
                    <PasswordInput
                      id="admin-signup-password"
                      value={signupPassword}
                      onChange={setSignupPassword}
                      placeholder="Min 8 chars, letters & numbers"
                      autoComplete="new-password"
                      disabled={lockoutSeconds > 0}
                    />
                    {signupPassword.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                        <span className={signupStrength.checks.minLength ? 'text-[#2E7D32] font-semibold' : 'text-[#8A7668]'}>
                          {signupStrength.checks.minLength ? '✓' : '•'} 8+ chars
                        </span>
                        <span className={signupStrength.checks.hasLetter ? 'text-[#2E7D32] font-semibold' : 'text-[#8A7668]'}>
                          {signupStrength.checks.hasLetter ? '✓' : '•'} Letters
                        </span>
                        <span className={signupStrength.checks.hasNumberOrSymbol ? 'text-[#2E7D32] font-semibold' : 'text-[#8A7668]'}>
                          {signupStrength.checks.hasNumberOrSymbol ? '✓' : '•'} Number/symbol
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="admin-signup-confirm" className="block text-xs font-bold text-[#361C11] mb-1.5">
                      Confirm Password
                    </label>
                    <PasswordInput
                      id="admin-signup-confirm"
                      value={signupConfirmPassword}
                      onChange={setSignupConfirmPassword}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      disabled={lockoutSeconds > 0}
                    />
                  </div>

                  {hasRegisteredAccount && envPasscodeConfigured && (
                    <div>
                      <label htmlFor="admin-signup-invite" className="block text-xs font-bold text-[#361C11] mb-1.5">
                        Staff Invite Passcode
                      </label>
                      <PasswordInput
                        id="admin-signup-invite"
                        value={signupInviteCode}
                        onChange={setSignupInviteCode}
                        placeholder="Required for additional staff accounts"
                        disabled={lockoutSeconds > 0}
                      />
                    </div>
                  )}

                  <label className="flex items-center gap-2.5 pt-1 text-xs text-[#5A463B] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={signupEnable2FA}
                      onChange={(e) => setSignupEnable2FA(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#B83B14]"
                    />
                    <span>Require Two-Factor Verification (2FA) on sign in</span>
                  </label>

                  <button
                    type="submit"
                    disabled={lockoutSeconds > 0 || authLoading}
                    className="h-12 w-full rounded-full bg-[#B83B14] text-sm font-bold text-white hover:bg-[#9E310F] transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {lockoutSeconds > 0
                      ? `Locked for ${lockoutSeconds}s`
                      : authLoading
                        ? 'Creating Account...'
                        : 'Create Admin Account'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    );
  }

  const unreadAlerts = dashboard.notifications.filter((n) => !n.read).length;

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof BarChart3; roles: StaffRole[] }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3, roles: ['Super Admin', 'Manager', 'Cashier', 'Kitchen Staff'] },
    { id: 'orders', label: `Orders (${dashboard.orders.length})`, icon: Check, roles: ['Super Admin', 'Manager', 'Cashier', 'Kitchen Staff'] },
    { id: 'reservations', label: 'Reservations', icon: CalendarClock, roles: ['Super Admin', 'Manager', 'Cashier'] },
    { id: 'menu', label: `Menu (${dashboard.menuItems.length})`, icon: Utensils, roles: ['Super Admin', 'Manager', 'Cashier'] },
    { id: 'inventory', label: 'Inventory', icon: Boxes, roles: ['Super Admin', 'Manager', 'Kitchen Staff'] },
    { id: 'customers', label: 'Customers', icon: Users, roles: ['Super Admin', 'Manager', 'Cashier'] },
    { id: 'promos', label: 'Promos', icon: Tag, roles: ['Super Admin', 'Manager'] },
    { id: 'expenses', label: 'Expenses', icon: DollarSign, roles: ['Super Admin', 'Manager'] },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare, roles: ['Super Admin', 'Manager', 'Cashier'] },
    { id: 'staff', label: 'Staff & Logs', icon: UserCog, roles: ['Super Admin', 'Manager'] },
    { id: 'settings', label: 'Settings', icon: Settings, roles: ['Super Admin', 'Manager', 'Cashier', 'Kitchen Staff'] },
  ];

  const allowedTabs = tabs.filter((t) => hasRolePermission(adminUser.role, t.roles));

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#B83B14]">
            KÁVÉZÓ Pabna · Operations Console
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.025em] text-[#361C11] sm:text-4xl">
            Admin &amp; Sales Dashboard
          </h1>
          <p className="mt-1 text-xs text-[#6B584C]">
            Signed in as <strong className="text-[#361C11]">{adminUser.name}</strong> · Role:{' '}
            <span className="rounded-full bg-[#FFF3ED] px-2 py-0.5 text-[11px] font-bold text-[#B83B14]">
              {adminUser.role}
            </span>{' '}
            · 2FA{' '}
            <span className={adminUser.twoFactorEnabled ? 'font-bold text-[#2E7D32]' : 'font-semibold text-[#8A7668]'}>
              {adminUser.twoFactorEnabled ? 'Enabled' : 'Paused'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Admin Notification Center */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label={`Admin alerts (${unreadAlerts} unread)`}
              className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DFD3C3] bg-white px-3.5 text-xs font-bold text-[#361C11] hover:border-[#361C11] cursor-pointer"
            >
              <Bell className="h-3.5 w-3.5 text-[#B83B14]" />
              <span>Alerts</span>
              {unreadAlerts > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B83B14] px-1 text-[10px] text-white tabular-nums">
                  {unreadAlerts}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-24 sm:top-auto sm:mt-2 sm:w-80 rounded-2xl border border-[#E6DACB] bg-white p-4 shadow-xl z-50">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8A7668]">
                    Admin Notification Center
                  </span>
                  {unreadAlerts > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        void adminRequest<{ notifications: AppNotification[] }>(
                          '/api/admin/notifications/read-all',
                          'POST'
                        ).then((res) =>
                          setDashboard((prev) => ({ ...prev, notifications: res.notifications }))
                        );
                      }}
                      className="text-xs font-bold text-[#B83B14] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {dashboard.notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#8A7668]">No admin alerts yet.</p>
                ) : (
                  <ul className="space-y-2 max-h-64 overflow-y-auto">
                    {dashboard.notifications.slice(0, 12).map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            if (n.targetTab && allowedTabs.some((t) => t.id === n.targetTab)) {
                              setTab(n.targetTab as AdminTab);
                            }
                          }}
                          className={`w-full rounded-xl p-2.5 text-left text-xs transition-colors cursor-pointer ${
                            n.read ? 'bg-[#FAF6F0]' : 'bg-[#FFF5F0]'
                          }`}
                        >
                          <div className="flex justify-between gap-2 font-bold text-[#361C11]">
                            <span>{n.title}</span>
                            <span className="text-[10px] text-[#8A7668] font-normal">
                              {n.timestamp.slice(11, 16) || n.timestamp}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[#6B584C]">{n.message}</p>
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
            disabled={loadingDash}
            onClick={() => {
              void fetchDashboard();
              setBannerMessage('Synced live café data from server.');
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DFD3C3] bg-white px-3.5 text-xs font-bold text-[#361C11] hover:border-[#361C11] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingDash ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#3D1F12] px-4 text-xs font-bold text-white hover:bg-[#B83B14] transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Role-Filtered Tab Strip */}
      <div className="flex flex-wrap items-center gap-2 print:hidden" role="tablist" aria-label="Admin sections">
        {allowedTabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setBannerMessage(null);
              }}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                active
                  ? 'bg-[#B83B14] text-white'
                  : 'border border-[#DFD3C3] bg-white text-[#361C11] hover:border-[#361C11]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {bannerMessage && (
        <div className="rounded-2xl bg-[#3D1F12] px-4 py-3 text-xs font-semibold text-white print:hidden">
          {bannerMessage}
        </div>
      )}

      {tab === 'overview' && (
        <AdminOverviewTab
          orders={dashboard.orders}
          reservations={dashboard.reservations}
          menuItems={dashboard.menuItems}
          expenses={dashboard.expenses}
          inventory={dashboard.inventory}
          onDownloadCsv={handleDownloadCsv}
          onJumpTab={(t) => setTab(t)}
        />
      )}

      {tab === 'orders' && (
        <AdminOrdersTab
          orders={dashboard.orders}
          userRole={adminUser.role}
          onUpdateStatus={async (orderId, status, cancellationReason) => {
            const res = await adminRequest<{
              order: Order;
              inventory: InventoryItem[];
              stockMovements: StockMovement[];
            }>(`/api/admin/orders/${orderId}/status`, 'PATCH', { status, cancellationReason });
            setDashboard((prev) => ({
              ...prev,
              orders: prev.orders.map((o) => (o.id === res.order.id ? res.order : o)),
              inventory: res.inventory,
              stockMovements: res.stockMovements,
            }));
            setBannerMessage(`Order ${orderId} updated to ${status}.`);
            await onSyncStorefront();
          }}
          onUpdatePayment={async (orderId, paymentVerificationStatus, refundAmount) => {
            const res = await adminRequest<{ order: Order }>(
              `/api/admin/orders/${orderId}/payment`,
              'PATCH',
              { paymentVerificationStatus, refundAmount }
            );
            setDashboard((prev) => ({
              ...prev,
              orders: prev.orders.map((o) => (o.id === res.order.id ? res.order : o)),
            }));
            setBannerMessage(`Order ${orderId} payment marked ${paymentVerificationStatus}.`);
          }}
        />
      )}

      {tab === 'reservations' && (
        <AdminReservationsTab
          reservations={dashboard.reservations}
          tables={dashboard.settings.tables}
          userRole={adminUser.role}
          onUpdateReservation={async (id, payload) => {
            const res = await adminRequest<{ reservation: Reservation }>(
              `/api/admin/reservations/${id}`,
              'PATCH',
              payload
            );
            setDashboard((prev) => ({
              ...prev,
              reservations: prev.reservations.map((r) => (r.id === id ? res.reservation : r)),
            }));
            setBannerMessage(`Reservation ${id} updated (${res.reservation.status}).`);
          }}
        />
      )}

      {tab === 'menu' && (
        <AdminMenuTab
          menuItems={dashboard.menuItems}
          inventory={dashboard.inventory}
          userRole={adminUser.role}
          onAddMenuItem={async (payload) => {
            const res = await adminRequest<{ item: MenuItem }>('/api/admin/menu', 'POST', payload);
            setDashboard((prev) => ({ ...prev, menuItems: [res.item, ...prev.menuItems] }));
            setBannerMessage(`Added "${res.item.name}" to the menu.`);
            await onSyncStorefront();
          }}
          onUpdateMenuItem={async (id, payload) => {
            const res = await adminRequest<{ item: MenuItem }>(
              `/api/admin/menu/${id}`,
              'PATCH',
              payload
            );
            setDashboard((prev) => ({
              ...prev,
              menuItems: prev.menuItems.map((m) => (m.id === id ? res.item : m)),
            }));
            await onSyncStorefront();
          }}
          onDuplicateMenuItem={async (id) => {
            const res = await adminRequest<{ item: MenuItem }>(
              `/api/admin/menu/${id}/duplicate`,
              'POST'
            );
            setDashboard((prev) => ({ ...prev, menuItems: [res.item, ...prev.menuItems] }));
            setBannerMessage(`Duplicated "${res.item.name}".`);
            await onSyncStorefront();
          }}
          onDeleteMenuItem={async (id) => {
            await adminRequest<{ deletedId: string }>(`/api/admin/menu/${id}`, 'DELETE');
            setDashboard((prev) => ({
              ...prev,
              menuItems: prev.menuItems.filter((m) => m.id !== id),
            }));
            setBannerMessage('Removed item from menu.');
            await onSyncStorefront();
          }}
        />
      )}

      {tab === 'inventory' && (
        <AdminInventoryTab
          inventory={dashboard.inventory}
          stockMovements={dashboard.stockMovements}
          userRole={adminUser.role}
          onAddIngredient={async (payload) => {
            const res = await adminRequest<{ item: InventoryItem }>(
              '/api/admin/inventory',
              'POST',
              payload
            );
            setDashboard((prev) => ({ ...prev, inventory: [res.item, ...prev.inventory] }));
            setBannerMessage(`Added ingredient "${res.item.name}".`);
          }}
          onAdjustStock={async (id, payload) => {
            const res = await adminRequest<{ item: InventoryItem; movement: StockMovement }>(
              `/api/admin/inventory/${id}/adjust`,
              'POST',
              payload
            );
            setDashboard((prev) => ({
              ...prev,
              inventory: prev.inventory.map((i) => (i.id === id ? res.item : i)),
              stockMovements: [res.movement, ...prev.stockMovements],
            }));
            setBannerMessage(`Updated stock for "${res.item.name}".`);
          }}
        />
      )}

      {tab === 'customers' && <AdminCustomersTab orders={dashboard.orders} />}

      {tab === 'promos' && (
        <AdminPromosTab
          promoCodes={dashboard.promoCodes}
          userRole={adminUser.role}
          onCreatePromo={async (payload) => {
            const res = await adminRequest<{ promo: PromoCode }>(
              '/api/admin/promos',
              'POST',
              payload
            );
            setDashboard((prev) => ({ ...prev, promoCodes: [res.promo, ...prev.promoCodes] }));
            setBannerMessage(`Promo code ${res.promo.code} created.`);
            await onSyncStorefront();
          }}
          onTogglePromo={async (code) => {
            const res = await adminRequest<{ promo: PromoCode }>(
              `/api/admin/promos/${code}/toggle`,
              'PATCH'
            );
            setDashboard((prev) => ({
              ...prev,
              promoCodes: prev.promoCodes.map((p) => (p.code === code ? res.promo : p)),
            }));
            await onSyncStorefront();
          }}
        />
      )}

      {tab === 'expenses' && (
        <AdminExpensesTab
          expenses={dashboard.expenses}
          orders={dashboard.orders}
          userRole={adminUser.role}
          onAddExpense={async (payload: {
            title: string;
            category: ExpenseCategory;
            amount: number;
            paymentDate: string;
            notes?: string;
          }) => {
            const res = await adminRequest<{ expense: ExpenseRecord }>(
              '/api/admin/expenses',
              'POST',
              payload
            );
            setDashboard((prev) => ({ ...prev, expenses: [res.expense, ...prev.expenses] }));
            setBannerMessage(`Logged expense "${res.expense.title}".`);
          }}
          onDeleteExpense={async (id) => {
            await adminRequest<{ deletedId: string }>(`/api/admin/expenses/${id}`, 'DELETE');
            setDashboard((prev) => ({
              ...prev,
              expenses: prev.expenses.filter((e) => e.id !== id),
            }));
          }}
        />
      )}

      {tab === 'feedback' && (
        <AdminFeedbackTab
          reservations={dashboard.reservations}
          reviews={dashboard.reviews}
          userRole={adminUser.role}
          onUpdateFeedback={async (id, payload) => {
            const res = await adminRequest<{ reservation: Reservation }>(
              `/api/admin/feedback/${id}`,
              'PATCH',
              payload
            );
            setDashboard((prev) => ({
              ...prev,
              reservations: prev.reservations.map((r) => (r.id === id ? res.reservation : r)),
            }));
          }}
          onModerateReview={async (id, payload: { moderationStatus?: ReviewModerationStatus; staffReply?: string }) => {
            const res = await adminRequest<{ review: Review }>(
              `/api/admin/reviews/${id}`,
              'PATCH',
              payload
            );
            setDashboard((prev) => ({
              ...prev,
              reviews: prev.reviews.map((r) => (r.id === id ? res.review : r)),
            }));
            await onSyncStorefront();
          }}
        />
      )}

      {tab === 'staff' && (
        <AdminStaffTab
          staffAccounts={dashboard.staffAccounts}
          staffLogs={dashboard.staffLogs}
          currentAdminId={adminUser.id}
          userRole={adminUser.role}
          onAddStaff={async (payload) => {
            const res = await adminRequest<{ account: StaffAccountSummary }>(
              '/api/admin/auth/signup',
              'POST',
              payload
            );
            setDashboard((prev) => ({
              ...prev,
              staffAccounts: [...prev.staffAccounts, res.account],
            }));
            void fetchDashboard();
          }}
          onUpdateStaff={async (id, payload) => {
            const res = await adminRequest<{ account: StaffAccountSummary }>(
              `/api/admin/staff/${id}`,
              'PATCH',
              payload
            );
            setDashboard((prev) => ({
              ...prev,
              staffAccounts: prev.staffAccounts.map((a) => (a.id === id ? res.account : a)),
            }));
          }}
        />
      )}

      {tab === 'settings' && (
        <AdminSettingsTab
          settings={dashboard.settings}
          userRole={adminUser.role}
          twoFactorEnabled={adminUser.twoFactorEnabled}
          isEnvPasscodeSession={adminUser.isEnvPasscodeSession}
          onUpdateSettings={async (payload) => {
            const res = await adminRequest<{ settings: StoreSettings }>(
              '/api/admin/settings',
              'PATCH',
              payload
            );
            setDashboard((prev) => ({ ...prev, settings: res.settings }));
            setBannerMessage('Store settings updated.');
            await onSyncStorefront();
          }}
          onChangePassword={async (currentPassword, newPassword) => {
            const res = await adminRequest<{ token?: string; message?: string }>(
              '/api/admin/auth/change-password',
              'POST',
              { currentPassword, newPassword }
            );
            if (res.token) setAuthToken(res.token);
            return res.message || 'Password updated successfully.';
          }}
          onToggle2FA={async (enabled, currentPassword) => {
            const res = await adminRequest<{ twoFactorEnabled: boolean; message?: string }>(
              '/api/admin/auth/toggle-2fa',
              'POST',
              { enabled, currentPassword }
            );
            setAdminUser((prev) =>
              prev ? { ...prev, twoFactorEnabled: Boolean(res.twoFactorEnabled) } : prev
            );
            return res.message || '2FA preferences updated.';
          }}
        />
      )}
    </section>
  );
}
