import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import type { OrderStatus, PaymentVerificationStatus, ReservationStatus } from '../../types/kavezo';

export function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
  disabled,
}: {
  id: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  autoComplete?: string;
  disabled?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        className="h-11 w-full rounded-2xl border border-[#DFD3C3] bg-[#FAF6F0] pl-4 pr-11 text-sm text-[#361C11] focus:border-[#B83B14] focus:outline-none disabled:opacity-60"
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-[#6B584C] hover:bg-[#EFE7DC] hover:text-[#361C11] transition-colors cursor-pointer"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function orderStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'Pending':
      return 'bg-[#FFF3E0] text-[#B85C00]';
    case 'Confirmed':
      return 'bg-[#E8F0FE] text-[#1967D2]';
    case 'Brewing':
      return 'bg-[#FFF3ED] text-[#B83B14]';
    case 'Ready':
      return 'bg-[#E8F5E9] text-[#2E7D32]';
    case 'Completed':
      return 'bg-[#F0EAE1] text-[#361C11]';
    case 'Cancelled':
      return 'bg-[#FDECEA] text-[#C62828]';
  }
}

export function paymentStatusBadgeClass(status: PaymentVerificationStatus): string {
  switch (status) {
    case 'Verified':
      return 'bg-[#E8F5E9] text-[#2E7D32]';
    case 'Awaiting Staff Verification':
      return 'bg-[#FFF3E0] text-[#B85C00]';
    case 'Pay at Counter':
      return 'bg-[#FAF3EB] text-[#5A463B]';
    case 'Refunded':
      return 'bg-[#FDECEA] text-[#C62828]';
  }
}

export function reservationStatusBadgeClass(status: ReservationStatus): string {
  switch (status) {
    case 'Confirmed':
      return 'bg-[#E8F5E9] text-[#2E7D32]';
    case 'Seated':
      return 'bg-[#E8F0FE] text-[#1967D2]';
    case 'Completed':
      return 'bg-[#F0EAE1] text-[#361C11]';
    case 'Declined':
    case 'Cancelled':
      return 'bg-[#FDECEA] text-[#C62828]';
    case 'Pending':
    default:
      return 'bg-[#FFF3E0] text-[#B85C00]';
  }
}
