export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export interface ViewingAppointment {
  id: string;
  room_id: string;
  landlord_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  scheduled_date: string;
  scheduled_time: string;
  note: string | null;
  status: AppointmentStatus;
  landlord_note: string | null;
  created_at: string;
}

export const APPOINTMENT_TIME_SLOTS = [
  '09:00',
  '10:30',
  '14:00',
  '16:00',
  '18:30',
  '20:00',
];

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateVN(dateStr: string): string {
  if (!dateStr) return '';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getUpcomingDateOptions(): {
  value: string;
  label: string;
  subLabel: string;
}[] {
  const today = new Date();
  const labels = ['Hôm nay', 'Ngày mai', 'Ngày kia'];
  return Array.from({ length: 4 }, (_, idx) => {
    const d = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + idx,
    );
    const value = formatLocalIsoDate(d);
    const subLabel = `${String(d.getDate()).padStart(2, '0')}/${String(
      d.getMonth() + 1,
    ).padStart(2, '0')}`;
    return {
      value,
      label: labels[idx] || subLabel,
      subLabel,
    };
  });
}

export function isValidFutureOrTodayDate(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return false;
  }
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return parsed.getTime() >= todayStart.getTime();
}

export function isValidTimeText(timeStr: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr.trim());
}

export function getAppointmentStatusMeta(status: AppointmentStatus): {
  label: string;
  bg: string;
  color: string;
} {
  switch (status) {
    case 'confirmed':
      return { label: 'Đã xác nhận', bg: '#DCFCE7', color: '#15803D' };
    case 'rejected':
      return { label: 'Chủ trọ từ chối', bg: '#FEE2E2', color: '#DC2626' };
    case 'cancelled':
      return { label: 'Đã hủy', bg: '#F1F5F9', color: '#64748B' };
    case 'completed':
      return { label: 'Đã thuê phòng', bg: '#DBEAFE', color: '#1D4ED8' };
    default:
      return { label: 'Chờ xác nhận', bg: '#FEF3C7', color: '#D97706' };
  }
}
