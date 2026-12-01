import { CheckCircle2, Clock, ExternalLink, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { CAFE_IMAGES, CAFE_INFO } from '../data/seedData';
import type {
  PublicReservationStatusView,
  ReservationType,
  StoreSettings,
} from '../types/kavezo';
import { validateReservationForm } from '../utils/cafeLogic';

interface VisitSectionProps {
  settings: StoreSettings;
  onSubmitReservation: (data: {
    type: ReservationType;
    customerName: string;
    email: string;
    phone: string;
    date: string;
    time: string;
    guests: number;
    tablePreference?: string;
    notes: string;
  }) => Promise<PublicReservationStatusView>;
  onLookupStatus: (code: string) => Promise<PublicReservationStatusView | null>;
}

type FormTab = 'Table' | 'Event' | 'Feedback' | 'Status';

export function VisitSection({
  settings,
  onSubmitReservation,
  onLookupStatus,
}: VisitSectionProps) {
  const todayStr = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<FormTab>('Table');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState('18:30');
  const [guests, setGuests] = useState(2);
  const [tablePreference, setTablePreference] = useState('No Preference');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRes, setSubmittedRes] = useState<PublicReservationStatusView | null>(null);

  const [lookupCode, setLookupCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<
    PublicReservationStatusView | null | 'not-found'
  >(null);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const mode: ReservationType = tab === 'Status' ? 'Table' : tab;
    const validation = validateReservationForm({
      mode,
      name,
      email,
      phone,
      date,
      todayDate: todayStr,
      guests,
      notes,
    });

    if (!validation.valid) {
      setError(validation.error);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await onSubmitReservation({
        type: mode,
        customerName: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        date,
        time,
        guests: mode === 'Feedback' ? 1 : guests,
        tablePreference: mode === 'Feedback' ? undefined : tablePreference,
        notes: notes.trim(),
      });

      setSubmittedRes(created);
      setName('');
      setEmail('');
      setPhone('');
      setNotes('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log request right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = lookupCode.trim().toUpperCase();
    if (!code || lookupLoading) return;
    setLookupLoading(true);
    try {
      const found = await onLookupStatus(code);
      setLookupResult(found ?? 'not-found');
    } catch {
      setLookupResult('not-found');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <section id="visit" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-9 sm:px-6 sm:py-12 lg:py-16">
      <div className="mb-6 sm:mb-8 text-center">
        <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-[#B83B14]">
          Come Say Hi
        </p>
        <h2 className="mt-1 font-display text-[1.85rem] font-extrabold tracking-[-0.025em] text-[#361C11] leading-tight sm:text-5xl [text-wrap:balance]">
          Visit KÁVÉZÓ
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12 items-stretch">
        {/* Left Café Info Card */}
        <div className="lg:col-span-6 flex flex-col justify-between rounded-[1.75rem] sm:rounded-[2rem] border border-[#E7DDD0] bg-white p-4 shadow-sm sm:p-7">
          <div>
            <div className="relative overflow-hidden rounded-2xl bg-[#EFE7DA] aspect-[16/10]">
              <img
                src={CAFE_IMAGES.visitLounge}
                alt="KÁVÉZÓ second-floor lounge and espresso bar at A.R Plaza, Pabna"
                referrerPolicy="no-referrer"
                decoding="async"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-3 right-3 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-[#361C11] shadow-sm">
                {settings.hoursSummary || CAFE_INFO.hoursSummary}
              </span>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="space-y-4">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B83B14]" />
                  <div>
                    <p className="font-display text-sm font-bold text-[#361C11]">
                      2nd Floor, A.R Plaza
                    </p>
                    <p className="text-xs text-[#6B584C]">{settings.addressFull}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-[#B83B14]" />
                  <a
                    href={`tel:${settings.phone}`}
                    className="font-display text-sm font-bold text-[#361C11] hover:text-[#B83B14]"
                  >
                    {settings.phone}
                  </a>
                </div>

                <p className="text-xs leading-relaxed text-[#8A7668]">
                  Dine-in · Specialty Coffee · Cozy &amp; Trendy · Group Seating
                </p>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A7668]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Opening Hours</span>
                </p>
                <dl className="mt-3 space-y-2 text-xs tabular-nums">
                  {CAFE_INFO.openingHours.map((row) => (
                    <div key={row.day} className="flex items-center justify-between gap-2">
                      <dt className="text-[#6B584C]">{row.day}</dt>
                      <dd className="font-bold text-[#361C11]">{row.hours}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE7DC] pt-4">
            <p className="text-xs text-[#8A7668]">{CAFE_INFO.addressHint}</p>
            <a
              href={CAFE_INFO.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DFD3C3] bg-[#FAF6F0] px-4 text-xs font-bold text-[#361C11] hover:border-[#B83B14] transition-colors"
            >
              <span>Open in Maps</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Right Terracotta Booking & Contact Card */}
        <div className="lg:col-span-6 rounded-[1.75rem] sm:rounded-[2rem] bg-[#B83B14] p-5 text-white shadow-sm sm:p-8">
          <h3 className="font-display text-2xl font-extrabold tracking-[-0.025em] sm:text-3xl">
            Book a table or say hello
          </h3>
          <p className="mt-1.5 text-sm text-white/90">
            Submit a seating request for A.R Plaza or send feedback directly to our Pabna barista team.
          </p>

          {/* 4 Interactive Mode Tabs */}
          <div className="mt-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {(
              [
                { id: 'Table', label: 'Table for a chat' },
                { id: 'Event', label: 'Group / Meetup' },
                { id: 'Feedback', label: 'Feedback & Contact' },
                { id: 'Status', label: 'Check Status' },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setError(null);
                    setSubmittedRes(null);
                  }}
                  className={`min-h-[40px] rounded-full px-3 sm:px-4 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#B83B14]'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'Status' ? (
            <div className="mt-6 space-y-4">
              <form onSubmit={handleLookup} className="flex gap-2">
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  placeholder="Enter reference (e.g. RES-401)"
                  aria-label="Reservation reference code"
                  className="h-11 flex-1 rounded-2xl bg-white px-4 text-sm text-[#361C11] placeholder:text-[#9D8B7E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="h-11 rounded-2xl bg-[#3D1F12] px-5 text-xs font-bold text-white hover:bg-black transition-colors cursor-pointer disabled:opacity-60"
                >
                  {lookupLoading ? 'Checking...' : 'Check'}
                </button>
              </form>

              {lookupResult === 'not-found' && (
                <div className="rounded-2xl bg-white p-5 text-[#361C11]">
                  <p className="text-sm font-bold">No booking found for “{lookupCode}”.</p>
                  <p className="mt-1 text-xs text-[#6B584C]">
                    Double-check your reference ID (such as RES-401 or your booking code).
                  </p>
                </div>
              )}

              {lookupResult && lookupResult !== 'not-found' && (
                <div className="rounded-2xl bg-white p-5 text-[#361C11]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#B83B14]">
                      {lookupResult.id} · {lookupResult.type}
                    </span>
                    <span className="rounded-full bg-[#FAF6F0] px-3 py-1 text-xs font-bold text-[#361C11]">
                      {lookupResult.status}
                    </span>
                  </div>
                  <p className="mt-2 font-display text-base font-extrabold tabular-nums">
                    {lookupResult.date} at {lookupResult.time} · {lookupResult.guests} guests
                  </p>
                  {lookupResult.assignedTable && (
                    <p className="mt-1 text-xs font-semibold text-[#2E7D32]">
                      Assigned Table: {lookupResult.assignedTable}
                    </p>
                  )}
                  {lookupResult.declineReason && (
                    <p className="mt-1 text-xs text-[#B83B14]">
                      Note from bar: {lookupResult.declineReason}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : submittedRes ? (
            <div className="mt-6 rounded-2xl bg-white p-6 text-[#361C11]">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#B83B14]" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#B83B14]">
                    {submittedRes.type === 'Feedback'
                      ? 'Message Sent'
                      : 'Pending Barista Confirmation'}
                  </p>
                  <h4 className="mt-1 font-display text-xl font-extrabold">
                    Reference {submittedRes.id}
                  </h4>
                  <p className="mt-1.5 text-sm text-[#5A463B]">
                    {submittedRes.type === 'Feedback'
                      ? 'Our Pabna barista team has received your message.'
                      : `Your request for ${submittedRes.guests} guests on ${submittedRes.date} at ${submittedRes.time} is awaiting staff confirmation. Use code ${submittedRes.id} under Check Status anytime.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedRes(null)}
                    className="mt-4 inline-flex h-10 items-center rounded-full bg-[#3D1F12] px-5 text-xs font-bold text-white hover:bg-[#B83B14] transition-colors cursor-pointer"
                  >
                    Submit another request
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleFormSubmit} className="mt-6 space-y-3">
              {error && (
                <p className="rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white">
                  {error}
                </p>
              )}

              <div>
                <label htmlFor="visit-name" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                  Your Name
                </label>
                <input
                  id="visit-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="h-11 w-full rounded-2xl bg-white px-4 text-sm text-[#361C11] placeholder:text-[#9D8B7E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="visit-email" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                    Email (optional)
                  </label>
                  <input
                    id="visit-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-11 w-full rounded-2xl bg-white px-4 text-sm text-[#361C11] placeholder:text-[#9D8B7E] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="visit-phone" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                    Phone Number
                  </label>
                  <input
                    id="visit-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="01712-345678"
                    className="h-11 w-full rounded-2xl bg-white px-4 text-sm text-[#361C11] placeholder:text-[#9D8B7E] focus:outline-none"
                  />
                </div>
              </div>

              {tab !== 'Feedback' && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                  <div className="col-span-2 sm:col-span-1">
                    <label htmlFor="visit-date" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                      Date
                    </label>
                    <input
                      id="visit-date"
                      type="date"
                      min={todayStr}
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="h-11 w-full rounded-2xl bg-white px-3 text-sm text-[#361C11] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="visit-time" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                      Time
                    </label>
                    <select
                      id="visit-time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="h-11 w-full rounded-2xl bg-white px-3 text-sm text-[#361C11] focus:outline-none"
                    >
                      <option value="11:00">11:00 AM</option>
                      <option value="14:30">2:30 PM</option>
                      <option value="16:30">4:30 PM</option>
                      <option value="18:30">6:30 PM</option>
                      <option value="20:00">8:00 PM</option>
                      <option value="21:30">9:30 PM</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="visit-guests" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                      Guests
                    </label>
                    <input
                      id="visit-guests"
                      type="number"
                      min={1}
                      max={40}
                      value={guests}
                      onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))}
                      className="h-11 w-full rounded-2xl bg-white px-3.5 text-sm text-[#361C11] focus:outline-none tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label htmlFor="visit-table-pref" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                      Spot
                    </label>
                    <select
                      id="visit-table-pref"
                      value={tablePreference}
                      onChange={(e) => setTablePreference(e.target.value)}
                      className="h-11 w-full rounded-2xl bg-white px-3 text-xs font-semibold text-[#361C11] focus:outline-none"
                    >
                      <option value="No Preference">Any Cozy Spot</option>
                      <option value="Window Table">Window Table</option>
                      <option value="Lounge Table">Lounge Sofa</option>
                      <option value="Corner Booth">Corner Booth</option>
                      <option value="Group Table">Group Table</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="visit-notes" className="block text-[11px] font-bold uppercase tracking-wider text-white/85 mb-1">
                  {tab === 'Feedback' ? 'Message' : 'Notes (optional)'}
                </label>
                <textarea
                  id="visit-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    tab === 'Feedback'
                      ? 'Share feedback, drink requests, or questions for KÁVÉZÓ...'
                      : 'Anything we should know? (birthday, quiet study, etc.)'
                  }
                  className="w-full rounded-2xl bg-white p-3.5 text-sm text-[#361C11] placeholder:text-[#9D8B7E] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="h-12 w-full rounded-full bg-white text-sm font-bold text-[#B83B14] hover:bg-[#FAF6F0] transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? 'Sending Request...'
                  : tab === 'Feedback'
                    ? 'Send Message to Baristas'
                    : tab === 'Event'
                      ? 'Request Group / Meetup'
                      : 'Request Table Booking'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
