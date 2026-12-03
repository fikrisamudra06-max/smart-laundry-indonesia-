export type UserRole = 'customer' | 'partner' | 'admin';

export type AuthSession =
  | {
      role: 'customer';
      name: string;
      phone: string;
    }
  | {
      role: 'partner';
      outletId: string;
      outletName: string;
      ownerName: string;
      phone: string;
    };

export type OrderStatus =
  | 'MENUNGGU_JEMPUT'
  | 'DITIMBANG_MITRA'
  | 'PROSES_CUCI'
  | 'SIAP_ANTAR'
  | 'SELESAI';

export type PaymentStatus = 'UNPAID' | 'PAID_ESCROW' | 'SETTLED_TO_PARTNER';

export type ServiceCategory = 'kiloan' | 'satuan' | 'dry_cleaning';

export interface LaundryService {
  id: string;
  name: string;
  category?: ServiceCategory;
  isExpress?: boolean;
  unit: 'kg' | 'pcs';
  price: number;
  estimatedHours: number;
  description?: string;
  includedItems?: string[];
}

export interface Outlet {
  id: string;
  name: string;
  area: string;
  address: string;
  distanceKm: number;
  rating: number;
  reviewCount: number;
  isOpen: boolean;
  imageUrl: string;
  shippingFee: number;
  walletBalance: number;
  ownerName: string;
  phone: string;
  services: LaundryService[];
}

export interface Order {
  id: string;
  outletId: string;
  outletName: string;
  serviceId: string;
  serviceName: string;
  serviceUnit: 'kg' | 'pcs';
  unitPrice: number;
  customerName: string;
  customerWhatsapp: string;
  pickupAddress: string;
  pickupSchedule: string;
  deliverySchedule?: string;
  notes?: string;
  promoCode?: string;
  baseShippingFee: number;
  actualWeight: number | null;
  weightProofImage: string | null;
  serviceSubtotal: number;
  shippingFee: number;
  discountAmount: number;
  totalAmount: number;
  platformCommission: number;
  partnerShare: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  weighedAt?: string;
  paidAt?: string;
  completedAt?: string;
  settledAt?: string;
}

export interface WithdrawalRecord {
  id: string;
  outletId: string;
  outletName: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  createdAt: string;
}

export interface LaundryAppState {
  outlets: Outlet[];
  orders: Order[];
  withdrawals: WithdrawalRecord[];
  customerLocation: string;
}
