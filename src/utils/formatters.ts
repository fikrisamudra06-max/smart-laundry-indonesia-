import { OrderStatus, PaymentStatus } from '../types';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  return `${formatted} WIB`;
}

export function getLocalDateInputValue(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  const utcDate = new Date(Date.UTC(year, month - 1, day + offsetDays));
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatScheduleDate(dateValue: string, withWeekday = false): string {
  const parts = dateValue.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return dateValue;
  }
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return dateValue;
  const monthName = INDONESIAN_MONTHS[month - 1] ?? String(month);
  const dayPadded = String(day).padStart(2, '0');
  if (withWeekday) {
    const weekday = INDONESIAN_DAYS[date.getUTCDay()];
    return `${weekday}, ${dayPadded} ${monthName} ${year}`;
  }
  return `${dayPadded} ${monthName} ${year}`;
}

export function calculateOrderBilling(
  unitPrice: number,
  weight: number,
  baseShippingFee: number,
  promoCode?: string
) {
  const safeWeight = Math.max(0, weight);
  const serviceSubtotal = Math.round(unitPrice * safeWeight);
  const hasPromo = promoCode?.trim().toUpperCase() === 'HEMAT50';
  const shippingFee = baseShippingFee;
  const discountAmount = hasPromo ? Math.min(10000, baseShippingFee) : 0;
  const totalAmount = Math.max(0, serviceSubtotal + shippingFee - discountAmount);
  const platformCommission = Math.round(totalAmount * 0.1);
  const partnerShare = totalAmount - platformCommission;

  return {
    serviceSubtotal,
    shippingFee,
    discountAmount,
    totalAmount,
    platformCommission,
    partnerShare,
  };
}

export const ORDER_STATUS_STEPS: {
  step: number;
  key: OrderStatus;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    step: 1,
    key: 'MENUNGGU_JEMPUT',
    label: 'Menunggu Jemput',
    shortLabel: 'Jemput',
    description: 'Kurir mitra sedang menuju lokasi penjemputan Anda.',
  },
  {
    step: 2,
    key: 'DITIMBANG_MITRA',
    label: 'Ditimbang Mitra',
    shortLabel: 'Timbang',
    description: 'Berat aktual tercatat. Silakan cek bukti timbangan & bayar QRIS.',
  },
  {
    step: 3,
    key: 'PROSES_CUCI',
    label: 'Proses Cuci',
    shortLabel: 'Cuci',
    description: 'Pembayaran aman di Escrow. Cucian sedang diproses mitra.',
  },
  {
    step: 4,
    key: 'SIAP_ANTAR',
    label: 'Siap Antar',
    shortLabel: 'Antar',
    description: 'Cucian bersih & wangi siap diantar ke alamat Anda.',
  },
  {
    step: 5,
    key: 'SELESAI',
    label: 'Selesai',
    shortLabel: 'Selesai',
    description: 'Pesanan selesai dan dikonfirmasi oleh pelanggan.',
  },
];

export function getStatusStepIndex(status: OrderStatus): number {
  return ORDER_STATUS_STEPS.findIndex((item) => item.key === status);
}

export function getStatusLabel(status: OrderStatus): string {
  return ORDER_STATUS_STEPS.find((item) => item.key === status)?.label ?? status;
}

export function getPaymentStatusLabel(paymentStatus: PaymentStatus): string {
  switch (paymentStatus) {
    case 'UNPAID':
      return 'Belum Dibayar';
    case 'PAID_ESCROW':
      return 'Tertahan di Escrow';
    case 'SETTLED_TO_PARTNER':
      return 'Dicairkan ke Mitra';
  }
}
