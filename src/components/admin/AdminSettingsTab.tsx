import { KeyRound, ShieldCheck, Store } from 'lucide-react';
import { useState } from 'react';
import type { StaffRole, StoreSettings } from '../../types/kavezo';
import { validatePasswordStrength } from '../../utils/adminAuthLogic';
import { hasRolePermission } from '../../utils/cafeLogic';
import { PasswordInput } from './AdminShared';

interface AdminSettingsTabProps {
  settings: StoreSettings;
  userRole: StaffRole;
  twoFactorEnabled: boolean;
  isEnvPasscodeSession?: boolean;
  onUpdateSettings: (payload: Partial<StoreSettings>) => Promise<void>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<string>;
  onToggle2FA: (enabled: boolean, currentPassword: string) => Promise<string>;
}

export function AdminSettingsTab({
  settings,
  userRole,
  twoFactorEnabled,
  isEnvPasscodeSession,
  onUpdateSettings,
  onChangePassword,
  onToggle2FA,
}: AdminSettingsTabProps) {
  const canEditStore = hasRolePermission(userRole, ['Super Admin', 'Manager']);

  const [cafeName, setCafeName] = useState(settings.cafeName);
  const [phone, setPhone] = useState(settings.phone);
  const [addressFull, setAddressFull] = useState(settings.addressFull);
  const [hoursSummary, setHoursSummary] = useState(settings.hoursSummary);
  const [tablesText, setTablesText] = useState(settings.tables.join(', '));
  const [defaultPrepMinutes, setDefaultPrepMinutes] = useState(settings.defaultPrepMinutes);
  const [acceptingOrders, setAcceptingOrders] = useState(settings.acceptingOrders);
  const [soundAlertsEnabled, setSoundAlertsEnabled] = useState(settings.soundAlertsEnabled);
  const [storeMsg, setStoreMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [twoFaConfirmPassword, setTwoFaConfirmPassword] = useState('');
  const [secError, setSecError] = useState<string | null>(null);
  const [secSuccess, setSecSuccess] = useState<string | null>(null);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoreMsg(null);
    await onUpdateSettings({
      cafeName: cafeName.trim() || settings.cafeName,
      phone: phone.trim() || settings.phone,
      addressFull: addressFull.trim() || settings.addressFull,
      hoursSummary: hoursSummary.trim() || settings.hoursSummary,
      tables: tablesText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      defaultPrepMinutes,
      acceptingOrders,
      soundAlertsEnabled,
    });
    setStoreMsg('Store settings saved.');
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError(null);
    setSecSuccess(null);
    if (newPassword !== confirmNewPassword) {
      setSecError('New password and confirmation do not match.');
      return;
    }
    const strength = validatePasswordStrength(newPassword);
    if (!strength.valid) {
      setSecError(strength.error || 'Password does not meet requirements.');
      return;
    }
    try {
      const msg = await onChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSecSuccess(msg);
    } catch (err) {
      setSecError(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  const handle2FASubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError(null);
    setSecSuccess(null);
    try {
      const msg = await onToggle2FA(!twoFactorEnabled, twoFaConfirmPassword);
      setTwoFaConfirmPassword('');
      setSecSuccess(msg);
    } catch (err) {
      setSecError(err instanceof Error ? err.message : 'Unable to update 2FA preference.');
    }
  };

  return (
    <div className="space-y-6">
      {canEditStore && (
        <form
          onSubmit={handleSaveStore}
          className="rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-[#B83B14]" />
            <h2 className="font-display text-lg font-extrabold text-[#361C11]">
              Store Operations &amp; Table Configuration
            </h2>
          </div>

          {storeMsg && (
            <p className="rounded-xl bg-[#E8F5E9] px-3.5 py-2 text-xs font-semibold text-[#2E7D32]">
              {storeMsg}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-bold text-[#361C11]">
              Café Name
              <input
                type="text"
                value={cafeName}
                onChange={(e) => setCafeName(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
              />
            </label>
            <label className="text-xs font-bold text-[#361C11]">
              Phone Number
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
              />
            </label>
            <label className="text-xs font-bold text-[#361C11]">
              Address
              <input
                type="text"
                value={addressFull}
                onChange={(e) => setAddressFull(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
              />
            </label>
            <label className="text-xs font-bold text-[#361C11]">
              Hours Summary
              <input
                type="text"
                value={hoursSummary}
                onChange={(e) => setHoursSummary(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-bold text-[#361C11] sm:col-span-2">
              Dining Tables (comma-separated)
              <input
                type="text"
                value={tablesText}
                onChange={(e) => setTablesText(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs"
              />
            </label>
            <label className="text-xs font-bold text-[#361C11]">
              Default Prep Time (mins)
              <input
                type="number"
                min={2}
                max={45}
                value={defaultPrepMinutes}
                onChange={(e) => setDefaultPrepMinutes(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-5 pt-1 text-xs font-semibold text-[#361C11]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={acceptingOrders}
                onChange={(e) => setAcceptingOrders(e.target.checked)}
                className="accent-[#B83B14]"
              />
              <span>Accepting New Online Orders</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={soundAlertsEnabled}
                onChange={(e) => setSoundAlertsEnabled(e.target.checked)}
                className="accent-[#B83B14]"
              />
              <span>Play Soft Bar Chime on New Admin Alerts</span>
            </label>
          </div>

          <button
            type="submit"
            className="h-10 rounded-full bg-[#B83B14] px-6 text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
          >
            Save Store Settings
          </button>
        </form>
      )}

      {/* Account Security (Change Password & 2FA) */}
      <div className="space-y-4">
        {secError && (
          <p className="rounded-2xl bg-[#FDECEA] px-4 py-3 text-xs font-semibold text-[#C62828]">
            {secError}
          </p>
        )}
        {secSuccess && (
          <p className="rounded-2xl bg-[#E8F5E9] px-4 py-3 text-xs font-semibold text-[#2E7D32]">
            {secSuccess}
          </p>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-5 w-5 text-[#B83B14]" />
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#361C11]">
                  Change Password
                </h3>
                <p className="text-xs text-[#6B584C]">
                  Updates credentials immediately and signs out older sessions.
                </p>
              </div>
            </div>

            {isEnvPasscodeSession ? (
              <p className="rounded-2xl bg-[#FAF6F0] p-4 text-xs text-[#6B584C]">
                You signed in with an environment passcode. Manage passwords using a personal staff account.
              </p>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                <PasswordInput
                  id="sec-cur-pw"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  placeholder="Current password"
                  autoComplete="current-password"
                />
                <PasswordInput
                  id="sec-new-pw"
                  value={newPassword}
                  onChange={setNewPassword}
                  placeholder="New password (8+ chars, letter + number)"
                  autoComplete="new-password"
                />
                <PasswordInput
                  id="sec-cfm-pw"
                  value={confirmNewPassword}
                  onChange={setConfirmNewPassword}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                />
                <button
                  type="submit"
                  className="h-10 w-full rounded-full bg-[#B83B14] text-xs font-bold text-white hover:bg-[#9E310F] cursor-pointer"
                >
                  Update Password
                </button>
              </form>
            )}
          </div>

          <div className="rounded-3xl border border-[#E5DACB] bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-[#B83B14]" />
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#361C11]">
                  Two-Factor Verification (2FA)
                </h3>
                <p className="text-xs text-[#6B584C]">
                  Status:{' '}
                  <strong className={twoFactorEnabled ? 'text-[#2E7D32]' : 'text-[#8A7668]'}>
                    {twoFactorEnabled ? 'Enabled' : 'Paused'}
                  </strong>
                </p>
              </div>
            </div>

            {!isEnvPasscodeSession && (
              <form onSubmit={handle2FASubmit} className="space-y-3">
                <PasswordInput
                  id="sec-2fa-pw"
                  value={twoFaConfirmPassword}
                  onChange={setTwoFaConfirmPassword}
                  placeholder="Confirm current password to change 2FA"
                  autoComplete="current-password"
                />
                <button
                  type="submit"
                  className="h-10 w-full rounded-full border border-[#361C11] bg-white text-xs font-bold text-[#361C11] hover:bg-[#361C11] hover:text-white transition-colors cursor-pointer"
                >
                  {twoFactorEnabled ? 'Pause 2FA Verification' : 'Enable 2FA Verification'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
