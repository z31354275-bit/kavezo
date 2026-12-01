import { Calendar, List } from 'lucide-react';
import { useState } from 'react';
import type { Reservation, ReservationStatus, StaffRole } from '../../types/kavezo';
import { canTransitionReservationStatus, hasRolePermission } from '../../utils/cafeLogic';
import { reservationStatusBadgeClass } from './AdminShared';

interface AdminReservationsTabProps {
  reservations: Reservation[];
  tables: string[];
  userRole: StaffRole;
  onUpdateReservation: (
    id: string,
    payload: { status?: ReservationStatus; assignedTable?: string; declineReason?: string }
  ) => Promise<void>;
}

export function AdminReservationsTab({
  reservations,
  tables,
  userRole,
  onUpdateReservation,
}: AdminReservationsTabProps) {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [statusFilter, setStatusFilter] = useState<'All' | ReservationStatus>('All');
  const [selectedTables, setSelectedTables] = useState<Record<string, string>>({});
  const [declineTarget, setDeclineTarget] = useState<Reservation | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const canManage = hasRolePermission(userRole, ['Super Admin', 'Manager', 'Cashier']);

  const bookings = reservations.filter((r) => r.type !== 'Feedback');
  const filtered =
    statusFilter === 'All' ? bookings : bookings.filter((r) => r.status === statusFilter);

  const groupedByDate = filtered.reduce<Record<string, Reservation[]>>((acc, item) => {
    const key = item.date || 'Unscheduled';
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});

  const handleAction = async (res: Reservation, nextStatus: ReservationStatus) => {
    setActionError(null);
    const chosenTable =
      selectedTables[res.id] ?? res.assignedTable ?? (tables[0] || 'Window Table 1');
    try {
      await onUpdateReservation(res.id, {
        status: nextStatus,
        assignedTable: nextStatus === 'Confirmed' || nextStatus === 'Seated' ? chosenTable : res.assignedTable,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update reservation.');
    }
  };

  const handleConfirmDecline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineTarget) return;
    if (declineReason.trim().length < 3) {
      setActionError('Please enter a short decline reason (min 3 characters).');
      return;
    }
    setActionError(null);
    try {
      await onUpdateReservation(declineTarget.id, {
        status: 'Declined',
        declineReason: declineReason.trim(),
      });
      setDeclineTarget(null);
      setDeclineReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to decline reservation.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E5DACB] bg-white p-4">
        <div className="flex flex-wrap gap-2">
          {(['All', 'Pending', 'Confirmed', 'Seated', 'Completed', 'Declined'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`h-8 rounded-full px-3.5 text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#3D1F12] text-white'
                  : 'border border-[#DFD3C3] bg-[#FAF6F0] text-[#5A463B]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-full border border-[#DFD3C3] bg-[#FAF6F0] p-1">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold cursor-pointer ${
              viewMode === 'list' ? 'bg-[#361C11] text-white' : 'text-[#5A463B]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold cursor-pointer ${
              viewMode === 'calendar' ? 'bg-[#361C11] text-white' : 'text-[#5A463B]'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>By Date</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#F2C6C2] bg-[#FDECEA] px-4 py-3 text-xs font-semibold text-[#C62828]"
        >
          {actionError}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#E5DACB] bg-white p-10 text-center text-sm text-[#8A7668]">
          No table or event reservations matching this filter.
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="space-y-4">
          {Object.entries(groupedByDate)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([dateKey, items]) => (
              <div key={dateKey} className="rounded-3xl border border-[#E5DACB] bg-white p-5 space-y-3">
                <h3 className="font-display text-base font-extrabold text-[#361C11] tabular-nums">
                  {dateKey} ({items.length})
                </h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {items.map((res) => (
                    <div
                      key={res.id}
                      className="rounded-2xl border border-[#EFE7DC] bg-[#FAF6F0] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#361C11]">
                          {res.time} · {res.customerName}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${reservationStatusBadgeClass(
                            res.status
                          )}`}
                        >
                          {res.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#6B584C] tabular-nums">
                        {res.id} · {res.guests} guests · {res.assignedTable || res.tablePreference || 'No table assigned'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((res) => {
            const currentTable = selectedTables[res.id] ?? res.assignedTable ?? tables[0] ?? '';
            return (
              <div
                key={res.id}
                className="rounded-3xl border border-[#E5DACB] bg-white p-4 sm:p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-extrabold text-[#361C11]">
                      {res.id}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${reservationStatusBadgeClass(
                        res.status
                      )}`}
                    >
                      {res.status}
                    </span>
                    <span className="rounded-full bg-[#FAF6F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#5A463B]">
                      {res.type}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[#361C11] tabular-nums">
                    {res.customerName} · {res.phone} · {res.date} at {res.time} ({res.guests} guests)
                  </p>
                  <p className="text-xs text-[#6B584C]">
                    Spot preference: {res.tablePreference || 'Any'}
                    {res.assignedTable ? ` · Assigned: ${res.assignedTable}` : ''}
                  </p>
                  {res.notes && <p className="text-xs italic text-[#8A7668]">“{res.notes}”</p>}
                  {res.declineReason && (
                    <p className="text-xs font-semibold text-[#C62828]">
                      Declined: {res.declineReason}
                    </p>
                  )}
                </div>

                {canManage && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Assign table for ${res.id}`}
                      value={currentTable}
                      onChange={(e) =>
                        setSelectedTables((prev) => ({ ...prev, [res.id]: e.target.value }))
                      }
                      className="h-9 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-3 text-xs font-semibold text-[#361C11]"
                    >
                      {tables.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>

                    {canTransitionReservationStatus(res.status, 'Confirmed').allowed && (
                      <button
                        type="button"
                        onClick={() => void handleAction(res, 'Confirmed')}
                        className="h-9 rounded-full bg-[#2E7D32] px-4 text-xs font-bold text-white hover:bg-[#256628] cursor-pointer"
                      >
                        Confirm
                      </button>
                    )}

                    {canTransitionReservationStatus(res.status, 'Seated').allowed && (
                      <button
                        type="button"
                        onClick={() => void handleAction(res, 'Seated')}
                        className="h-9 rounded-full bg-[#1967D2] px-4 text-xs font-bold text-white hover:bg-[#1557B0] cursor-pointer"
                      >
                        Mark Seated
                      </button>
                    )}

                    {canTransitionReservationStatus(res.status, 'Completed').allowed && (
                      <button
                        type="button"
                        onClick={() => void handleAction(res, 'Completed')}
                        className="h-9 rounded-full bg-[#361C11] px-4 text-xs font-bold text-white cursor-pointer"
                      >
                        Complete
                      </button>
                    )}

                    {canTransitionReservationStatus(res.status, 'Declined').allowed && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeclineTarget(res);
                          setDeclineReason('');
                          setActionError(null);
                        }}
                        className="h-9 rounded-full border border-[#F2C6C2] bg-[#FFF5F5] px-4 text-xs font-bold text-[#C62828] hover:bg-[#FDECEA] cursor-pointer"
                      >
                        Decline
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {declineTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDeclineTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Decline reservation"
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#E5DACB] bg-white p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-xl font-extrabold text-[#361C11]">
              Decline {declineTarget.id}
            </h3>
            <form onSubmit={handleConfirmDecline} className="space-y-3">
              <input
                type="text"
                required
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="Reason (e.g. All window tables booked at 6:30 PM)"
                className="h-11 w-full rounded-xl border border-[#DFD3C3] bg-[#FAF6F0] px-3.5 text-sm text-[#361C11]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeclineTarget(null)}
                  className="h-10 rounded-full border border-[#DFD3C3] px-4 text-xs font-bold text-[#5A463B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-10 rounded-full bg-[#C62828] px-5 text-xs font-bold text-white cursor-pointer"
                >
                  Confirm Decline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
