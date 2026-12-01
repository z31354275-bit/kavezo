import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import type { StaffAccountSummary, StaffActivityLog, StaffRole } from '../../types/kavezo';
import { hasRolePermission } from '../../utils/cafeLogic';
import { PasswordInput } from './AdminShared';

interface AdminStaffTabProps {
  staffAccounts: StaffAccountSummary[];
  staffLogs: StaffActivityLog[];
  currentAdminId: string;
  userRole: StaffRole;
  onAddStaff: (payload: {
    name: string;
    email: string;
    password: string;
    role: StaffRole;
    enableTwoFactor: boolean;
  }) => Promise<void>;
  onUpdateStaff: (id: string, payload: { role?: StaffRole; active?: boolean }) => Promise<void>;
}

const ROLES: StaffRole[] = ['Super Admin', 'Manager', 'Cashier', 'Kitchen Staff'];

export function AdminStaffTab({
  staffAccounts,
  staffLogs,
  currentAdminId,
  userRole,
  onAddStaff,
  onUpdateStaff,
}: AdminStaffTabProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<StaffRole>('Cashier');
  const [enable2FA, setEnable2FA] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const canAddStaff = hasRolePermission(userRole, ['Super Admin', 'Manager']);
  const isSuperAdmin = userRole === 'Super Admin';

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await onAddStaff({
        name: name.trim(),
        email: email.trim(),
        password,
        role,
        enableTwoFactor: enable2FA,
      });
      setName('');
      setEmail('');
      setPassword('');
      setSuccess('Staff account added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add staff account.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Staff Roster */}
        <div className="lg:col-span-7 rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3">
          <h3 className="font-display text-lg font-extrabold text-[#361C11]">
            Team Roster &amp; Role Permissions
          </h3>
          <div className="space-y-2.5">
            {staffAccounts.map((acc) => {
              const isSelf = acc.id === currentAdminId;
              return (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF6F0] p-3.5"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-extrabold text-[#361C11]">
                        {acc.name}
                      </span>
                      {isSelf && (
                        <span className="rounded-full bg-[#361C11] px-2 py-0.5 text-[10px] font-bold text-white">
                          You
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          acc.active ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-[#FDECEA] text-[#C62828]'
                        }`}
                      >
                        {acc.active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B584C]">
                      {acc.email} · 2FA {acc.twoFactorEnabled ? 'On' : 'Off'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {isSuperAdmin ? (
                      <>
                        <select
                          aria-label={`Role for ${acc.name}`}
                          disabled={isSelf}
                          value={acc.role}
                          onChange={(e) =>
                            void onUpdateStaff(acc.id, { role: e.target.value as StaffRole })
                          }
                          className="h-9 rounded-full border border-[#DFD3C3] bg-white px-3 text-xs font-bold text-[#361C11] disabled:opacity-60"
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => void onUpdateStaff(acc.id, { active: !acc.active })}
                            className="h-9 rounded-full border border-[#DFD3C3] bg-white px-3 text-xs font-bold text-[#361C11] hover:border-[#B83B14] cursor-pointer"
                          >
                            {acc.active ? 'Deactivate' : 'Reactivate'}
                          </button>
                        )}
                      </>
                    ) : (
                      <span className="rounded-full bg-white border border-[#DFD3C3] px-3 py-1 text-xs font-bold text-[#361C11]">
                        {acc.role}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Add Staff Member */}
        {canAddStaff && (
          <div className="lg:col-span-5 rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#B83B14]" />
              <h3 className="font-display text-lg font-extrabold text-[#361C11]">
                Add Staff Account
              </h3>
            </div>
            {error && (
              <p className="rounded-xl bg-[#FDECEA] px-3 py-2 text-xs font-semibold text-[#C62828]">
                {error}
              </p>
            )}
            {success && (
              <p className="rounded-xl bg-[#E8F5E9] px-3 py-2 text-xs font-semibold text-[#2E7D32]">
                {success}
              </p>
            )}
            <form onSubmit={handleAdd} className="space-y-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Staff full name"
                className="h-10 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@kavezo.com"
                className="h-10 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-sm"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                aria-label="New staff role"
                className="h-10 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-xs font-bold text-[#361C11]"
              >
                {ROLES.filter((r) => isSuperAdmin || r !== 'Super Admin').map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <PasswordInput
                id="new-staff-pw"
                value={password}
                onChange={setPassword}
                placeholder="Temporary password (8+ chars)"
                autoComplete="new-password"
              />
              <label className="flex items-center gap-2 text-xs text-[#5A463B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={enable2FA}
                  onChange={(e) => setEnable2FA(e.target.checked)}
                  className="accent-[#B83B14]"
                />
                <span>Require 2FA on login</span>
              </label>
              <button
                type="submit"
                className="h-10 w-full rounded-full bg-[#3D1F12] text-xs font-bold text-white hover:bg-[#B83B14] transition-colors cursor-pointer"
              >
                Create Staff Login
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Staff Activity Audit Log */}
      <div className="rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3">
        <h3 className="font-display text-lg font-extrabold text-[#361C11]">
          Staff Activity Log
        </h3>
        {staffLogs.length === 0 ? (
          <p className="text-xs text-[#8A7668]">No staff activity recorded yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {staffLogs.slice(0, 30).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FAF6F0] px-3.5 py-2 text-xs"
              >
                <span>
                  <strong className="text-[#361C11]">{log.actorName}</strong> ({log.role}) ·{' '}
                  {log.action} → <strong>{log.target}</strong>
                </span>
                <span className="text-[11px] text-[#8A7668] tabular-nums">
                  {log.createdAt.slice(0, 19).replace('T', ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
