import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_OUTLET_IMAGES,
  INITIAL_STATE,
  inferServiceCategory,
  isExpressService,
} from '../data/seedData';
import {
  AuthSession,
  LaundryAppState,
  LaundryService,
  Order,
  OrderStatus,
  Outlet,
} from '../types';
import { calculateOrderBilling } from '../utils/formatters';

const STORAGE_KEY = 'smart_laundry_indonesia_state_v1';
const AUTH_STORAGE_KEY = 'smart_laundry_indonesia_auth_v1';

interface CreateOrderInput {
  outletId: string;
  serviceId: string;
  customerName: string;
  customerWhatsapp: string;
  pickupAddress: string;
  pickupSchedule: string;
  deliverySchedule?: string;
  notes?: string;
  promoCode?: string;
}

interface AddOutletInput {
  name: string;
  area: string;
  address: string;
  distanceKm: number;
  ownerName: string;
  phone: string;
  shippingFee: number;
  kiloPrice: number;
  dryPrice: number;
  bedCoverPrice: number;
}

interface LaundryContextValue {
  state: LaundryAppState;
  authSession: AuthSession | null;
  loginAsCustomer: (name: string, phone: string) => void;
  loginAsPartner: (outletId: string) => Outlet | null;
  logout: () => void;
  createOrder: (input: CreateOrderInput) => Order | null;
  weighOrder: (orderId: string, actualWeight: number, proofImage: string) => void;
  payOrderWithQris: (orderId: string) => void;
  updateOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  toggleOutletOpen: (outletId: string) => void;
  withdrawPartnerBalance: (
    outletId: string,
    amount: number,
    bankName: string,
    accountNumber: string
  ) => boolean;
  settleOrderToPartner: (orderId: string) => void;
  addNewOutlet: (input: AddOutletInput) => Outlet;
  setCustomerLocation: (location: string) => void;
  resetDemoData: () => void;
}

const LaundryContext = createContext<LaundryContextValue | undefined>(undefined);

function normalizeOutlets(outlets: Outlet[]): Outlet[] {
  return outlets.map((outlet) => {
    const seedMatch = INITIAL_STATE.outlets.find((o) => o.id === outlet.id);
    const enrichedServices: LaundryService[] = outlet.services.map((svc) => {
      const seedSvc = seedMatch?.services.find((s) => s.id === svc.id);
      return {
        ...svc,
        category: svc.category ?? seedSvc?.category ?? inferServiceCategory(svc),
        isExpress: svc.isExpress ?? seedSvc?.isExpress ?? isExpressService(svc),
        description: svc.description ?? seedSvc?.description,
      };
    });

    const hasKiloan = enrichedServices.some(
      (s) => inferServiceCategory(s) === 'kiloan'
    );
    const hasSatuan = enrichedServices.some(
      (s) => inferServiceCategory(s) === 'satuan'
    );
    const hasDryCleaning = enrichedServices.some(
      (s) => inferServiceCategory(s) === 'dry_cleaning'
    );

    if (!hasKiloan) {
      enrichedServices.push({
        id: `${outlet.id}-kiloan-default`,
        name: 'Cuci Komplit Kiloan',
        category: 'kiloan',
        unit: 'kg',
        price: 7000,
        estimatedHours: 24,
        description: 'Cuci, kering, setrika uap, dan lipat rapi wangi tahan lama.',
      });
    }
    if (!hasSatuan) {
      enrichedServices.push({
        id: `${outlet.id}-satuan-default`,
        name: 'Bed Cover & Selimut Satuan',
        category: 'satuan',
        unit: 'pcs',
        price: 25000,
        estimatedHours: 36,
        description: 'Pencucian terpisah mesin besar, bebas tungau & wangi segar.',
      });
    }
    if (!hasDryCleaning) {
      const seedDry = seedMatch?.services.find(
        (s) => s.category === 'dry_cleaning' && !isExpressService(s)
      );
      enrichedServices.push(
        seedDry ?? {
          id: `${outlet.id}-dry-clean-default`,
          name: 'Dry Cleaning Jas / Blazer / Gaun',
          category: 'dry_cleaning',
          unit: 'pcs',
          price: 35000,
          estimatedHours: 48,
          description:
            'Solvent non-air, steam press rapi, gratis hanger & garment cover.',
        }
      );
    }

    const hasKiloanExpress = enrichedServices.some(
      (s) => inferServiceCategory(s) === 'kiloan' && isExpressService(s)
    );
    const hasSatuanExpress = enrichedServices.some(
      (s) => inferServiceCategory(s) === 'satuan' && isExpressService(s)
    );
    const hasDryExpress = enrichedServices.some(
      (s) => inferServiceCategory(s) === 'dry_cleaning' && isExpressService(s)
    );

    if (!hasKiloanExpress) {
      const seedExpress = seedMatch?.services.find(
        (s) => s.category === 'kiloan' && isExpressService(s)
      );
      enrichedServices.push(
        seedExpress ?? {
          id: `${outlet.id}-kiloan-express`,
          name: 'Cuci Komplit Ekspres 6 Jam Kiloan',
          category: 'kiloan',
          isExpress: true,
          unit: 'kg',
          price: 12000,
          estimatedHours: 6,
          description:
            'Layanan prioritas cuci, kering, dan setrika uap selesai dalam 6 jam.',
        }
      );
    }
    if (!hasSatuanExpress) {
      const seedExpress = seedMatch?.services.find(
        (s) => s.category === 'satuan' && isExpressService(s)
      );
      enrichedServices.push(
        seedExpress ?? {
          id: `${outlet.id}-satuan-express`,
          name: 'Laundry Satuan Ekspres 12 Jam',
          category: 'satuan',
          isExpress: true,
          unit: 'pcs',
          price: 33000,
          estimatedHours: 12,
          description:
            'Pencucian terpisah prioritas untuk bed cover, selimut, atau jaket.',
        }
      );
    }
    if (!hasDryExpress) {
      const seedExpress = seedMatch?.services.find(
        (s) => s.category === 'dry_cleaning' && isExpressService(s)
      );
      enrichedServices.push(
        seedExpress ?? {
          id: `${outlet.id}-dry-clean-express`,
          name: 'Dry Cleaning Ekspres 24 Jam',
          category: 'dry_cleaning',
          isExpress: true,
          unit: 'pcs',
          price: 50000,
          estimatedHours: 24,
          description:
            'Prioritas pelarut non-air + steam press + garment cover dalam 24 jam.',
        }
      );
    }

    return { ...outlet, services: enrichedServices };
  });
}

function loadInitialState(): LaundryAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as LaundryAppState;
    if (!parsed || !Array.isArray(parsed.outlets) || !Array.isArray(parsed.orders)) {
      return INITIAL_STATE;
    }
    return {
      ...parsed,
      outlets: normalizeOutlets(parsed.outlets),
    };
  } catch {
    return INITIAL_STATE;
  }
}

function loadInitialAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed || (parsed.role !== 'customer' && parsed.role !== 'partner')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const LaundryProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<LaundryAppState>(loadInitialState);
  const [authSession, setAuthSession] = useState<AuthSession | null>(
    loadInitialAuthSession
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  useEffect(() => {
    try {
      if (authSession) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authSession));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [authSession]);

  const loginAsCustomer = (name: string, phone: string) => {
    setAuthSession({
      role: 'customer',
      name: name.trim(),
      phone: phone.trim(),
    });
  };

  const loginAsPartner = (outletId: string): Outlet | null => {
    const outlet = state.outlets.find((o) => o.id === outletId);
    if (!outlet) return null;
    setAuthSession({
      role: 'partner',
      outletId: outlet.id,
      outletName: outlet.name,
      ownerName: outlet.ownerName,
      phone: outlet.phone,
    });
    return outlet;
  };

  const logout = () => {
    setAuthSession(null);
  };

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as LaundryAppState;
          if (parsed && Array.isArray(parsed.outlets) && Array.isArray(parsed.orders)) {
            setState(parsed);
          }
        } catch {
          // Ignore malformed external updates
        }
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const createOrder = (input: CreateOrderInput): Order | null => {
    const outlet = state.outlets.find((o) => o.id === input.outletId);
    const service = outlet?.services.find((s) => s.id === input.serviceId);
    if (!outlet || !service) return null;

    const orderNumber = String(state.orders.length + 1).padStart(3, '0');
    const cleanPromo = input.promoCode?.trim().toUpperCase() || undefined;
    const hasPromo = cleanPromo === 'HEMAT50';

    const newOrder: Order = {
      id: `SLI-2612-${orderNumber}`,
      outletId: outlet.id,
      outletName: outlet.name,
      serviceId: service.id,
      serviceName: service.name,
      serviceUnit: service.unit,
      unitPrice: service.price,
      customerName: input.customerName.trim(),
      customerWhatsapp: input.customerWhatsapp.trim(),
      pickupAddress: input.pickupAddress.trim(),
      pickupSchedule: input.pickupSchedule,
      deliverySchedule: input.deliverySchedule,
      notes: input.notes?.trim() || undefined,
      promoCode: hasPromo ? 'HEMAT50' : undefined,
      baseShippingFee: outlet.shippingFee,
      actualWeight: null,
      weightProofImage: null,
      serviceSubtotal: 0,
      shippingFee: outlet.shippingFee,
      discountAmount: hasPromo ? Math.min(10000, outlet.shippingFee) : 0,
      totalAmount: 0,
      platformCommission: 0,
      partnerShare: 0,
      status: 'MENUNGGU_JEMPUT',
      paymentStatus: 'UNPAID',
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      orders: [newOrder, ...prev.orders],
    }));

    return newOrder;
  };

  const weighOrder = (orderId: string, actualWeight: number, proofImage: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((order) => {
        if (order.id !== orderId) return order;
        const billing = calculateOrderBilling(
          order.unitPrice,
          actualWeight,
          order.baseShippingFee,
          order.promoCode
        );
        return {
          ...order,
          actualWeight,
          weightProofImage: proofImage,
          ...billing,
          status: 'DITIMBANG_MITRA',
          weighedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const payOrderWithQris = (orderId: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((order) => {
        if (order.id !== orderId) return order;
        return {
          ...order,
          paymentStatus: 'PAID_ESCROW',
          status: 'PROSES_CUCI',
          paidAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const updateOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((order) => {
        if (order.id !== orderId) return order;
        return {
          ...order,
          status: nextStatus,
          completedAt:
            nextStatus === 'SELESAI'
              ? new Date().toISOString()
              : order.completedAt,
        };
      }),
    }));
  };

  const toggleOutletOpen = (outletId: string) => {
    setState((prev) => ({
      ...prev,
      outlets: prev.outlets.map((outlet) =>
        outlet.id === outletId ? { ...outlet, isOpen: !outlet.isOpen } : outlet
      ),
    }));
  };

  const withdrawPartnerBalance = (
    outletId: string,
    amount: number,
    bankName: string,
    accountNumber: string
  ): boolean => {
    const outlet = state.outlets.find((o) => o.id === outletId);
    if (!outlet || amount <= 0 || amount > outlet.walletBalance) return false;

    const record = {
      id: `WD-${Date.now().toString().slice(-6)}`,
      outletId: outlet.id,
      outletName: outlet.name,
      amount,
      bankName,
      accountNumber,
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      outlets: prev.outlets.map((o) =>
        o.id === outletId ? { ...o, walletBalance: o.walletBalance - amount } : o
      ),
      withdrawals: [record, ...prev.withdrawals],
    }));
    return true;
  };

  const settleOrderToPartner = (orderId: string) => {
    setState((prev) => {
      const targetOrder = prev.orders.find((o) => o.id === orderId);
      if (
        !targetOrder ||
        targetOrder.status !== 'SELESAI' ||
        targetOrder.paymentStatus !== 'PAID_ESCROW'
      ) {
        return prev;
      }

      return {
        ...prev,
        orders: prev.orders.map((order) =>
          order.id === orderId
            ? {
                ...order,
                paymentStatus: 'SETTLED_TO_PARTNER',
                settledAt: new Date().toISOString(),
              }
            : order
        ),
        outlets: prev.outlets.map((outlet) =>
          outlet.id === targetOrder.outletId
            ? {
                ...outlet,
                walletBalance: outlet.walletBalance + targetOrder.partnerShare,
              }
            : outlet
        ),
      };
    });
  };

  const addNewOutlet = (input: AddOutletInput): Outlet => {
    const id = `outlet-${Date.now().toString().slice(-5)}`;
    const imageIndex = state.outlets.length % DEFAULT_OUTLET_IMAGES.length;
    const services: LaundryService[] = [
      {
        id: `${id}-1`,
        name: 'Cuci Komplit Kiloan',
        category: 'kiloan',
        unit: 'kg',
        price: input.kiloPrice,
        estimatedHours: 24,
        description: 'Cuci, kering, setrika uap, dan lipat rapi wangi tahan lama.',
      },
      {
        id: `${id}-2`,
        name: 'Cuci Kering Lipat Kiloan',
        category: 'kiloan',
        unit: 'kg',
        price: input.dryPrice,
        estimatedHours: 18,
        description: 'Cuci bersih, pengeringan penuh, dan lipat rapi tanpa setrika.',
      },
      {
        id: `${id}-2e`,
        name: 'Cuci Komplit Ekspres 6 Jam Kiloan',
        category: 'kiloan',
        isExpress: true,
        unit: 'kg',
        price: Math.max(12000, input.kiloPrice + 5000),
        estimatedHours: 6,
        description:
          'Layanan prioritas cuci, kering, dan setrika uap selesai dalam 6 jam.',
      },
      {
        id: `${id}-3`,
        name: 'Bed Cover & Selimut Satuan',
        category: 'satuan',
        unit: 'pcs',
        price: input.bedCoverPrice,
        estimatedHours: 36,
        description: 'Pencucian terpisah mesin besar, bebas tungau & wangi segar.',
      },
      {
        id: `${id}-3e`,
        name: 'Laundry Satuan Ekspres 12 Jam',
        category: 'satuan',
        isExpress: true,
        unit: 'pcs',
        price: Math.max(32000, input.bedCoverPrice + 8000),
        estimatedHours: 12,
        description:
          'Pencucian terpisah prioritas untuk bed cover, selimut, atau jaket.',
      },
      {
        id: `${id}-4`,
        name: 'Dry Cleaning Jas / Blazer / Gaun',
        category: 'dry_cleaning',
        unit: 'pcs',
        price: Math.max(35000, input.bedCoverPrice + 10000),
        estimatedHours: 48,
        description:
          'Solvent non-air, steam press rapi, gratis hanger & garment cover.',
      },
      {
        id: `${id}-4e`,
        name: 'Dry Cleaning Ekspres 24 Jam',
        category: 'dry_cleaning',
        isExpress: true,
        unit: 'pcs',
        price: Math.max(50000, input.bedCoverPrice + 25000),
        estimatedHours: 24,
        description:
          'Prioritas pelarut non-air + steam press + garment cover dalam 24 jam.',
      },
    ];

    const newOutlet: Outlet = {
      id,
      name: input.name.trim(),
      area: input.area.trim(),
      address: input.address.trim(),
      distanceKm: input.distanceKm,
      rating: 4.8,
      reviewCount: 1,
      isOpen: true,
      imageUrl: DEFAULT_OUTLET_IMAGES[imageIndex],
      shippingFee: input.shippingFee,
      walletBalance: 0,
      ownerName: input.ownerName.trim(),
      phone: input.phone.trim(),
      services,
    };

    setState((prev) => ({
      ...prev,
      outlets: [newOutlet, ...prev.outlets],
    }));

    return newOutlet;
  };

  const setCustomerLocation = (customerLocation: string) => {
    setState((prev) => ({ ...prev, customerLocation }));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(INITIAL_STATE);
  };

  return (
    <LaundryContext.Provider
      value={{
        state,
        authSession,
        loginAsCustomer,
        loginAsPartner,
        logout,
        createOrder,
        weighOrder,
        payOrderWithQris,
        updateOrderStatus,
        toggleOutletOpen,
        withdrawPartnerBalance,
        settleOrderToPartner,
        addNewOutlet,
        setCustomerLocation,
        resetDemoData,
      }}
    >
      {children}
    </LaundryContext.Provider>
  );
};

export function useLaundryStore(): LaundryContextValue {
  const ctx = useContext(LaundryContext);
  if (!ctx) {
    throw new Error('useLaundryStore must be used within LaundryProvider');
  }
  return ctx;
}
