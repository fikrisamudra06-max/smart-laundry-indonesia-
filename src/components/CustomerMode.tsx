import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  LogIn,
  LogOut,
  MapPin,
  PackageCheck,
  QrCode,
  Search,
  ShieldCheck,
  Star,
  Store,
  Truck,
  UserCheck,
} from 'lucide-react';
import { useLaundryStore } from '../store/LaundryContext';
import { Order, Outlet } from '../types';
import {
  ORDER_STATUS_STEPS,
  formatDateTime,
  formatRupiah,
  getStatusStepIndex,
} from '../utils/formatters';
import { BookingFormView } from './BookingFormView';
import { OutletMapSection } from './OutletMapSection';
import { QrisPaymentModal } from './QrisPaymentModal';

export type CustomerTab = 'beranda' | 'pesan' | 'lacak' | 'profil';

interface CustomerModeProps {
  activeTab: CustomerTab;
  onTabChange: (tab: CustomerTab) => void;
  onNotify: (message: string) => void;
  onOpenLogin?: (tab?: 'customer' | 'partner') => void;
}

const JAKARTA_LOCATIONS = [
  'Kebayoran Lama, Jakarta Selatan',
  'Gandaria, Jakarta Selatan',
  'Pondok Indah, Jakarta Selatan',
  'Cipete, Jakarta Selatan',
  'Kemang, Jakarta Selatan',
];

export const CustomerMode: React.FC<CustomerModeProps> = ({
  activeTab,
  onTabChange,
  onNotify,
  onOpenLogin,
}) => {
  const {
    state,
    authSession,
    logout,
    payOrderWithQris,
    updateOrderStatus,
    setCustomerLocation,
  } = useLaundryStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [outletFilter, setOutletFilter] = useState<'all' | 'open' | 'nearest'>(
    'all'
  );
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<string>('');
  const [trackingFilter, setTrackingFilter] = useState<'active' | 'all'>(
    'active'
  );
  const [qrisOrder, setQrisOrder] = useState<Order | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [focusedOutletId, setFocusedOutletId] = useState<string | null>(null);

  const filteredOutlets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = state.outlets.filter((outlet) => {
      if (outletFilter === 'open' && !outlet.isOpen) return false;
      if (!q) return true;
      return (
        outlet.name.toLowerCase().includes(q) ||
        outlet.area.toLowerCase().includes(q) ||
        outlet.services.some((s) => s.name.toLowerCase().includes(q))
      );
    });
    if (outletFilter === 'nearest') {
      list = [...list].sort((a, b) => a.distanceKm - b.distanceKm);
    }
    return list;
  }, [state.outlets, searchQuery, outletFilter]);

  const displayedOrders = useMemo(() => {
    if (trackingFilter === 'active') {
      return state.orders.filter((o) => o.status !== 'SELESAI');
    }
    return state.orders;
  }, [state.orders, trackingFilter]);

  const completedOrders = useMemo(
    () => state.orders.filter((o) => o.status === 'SELESAI'),
    [state.orders]
  );

  const handleStartBooking = (outlet: Outlet) => {
    if (!outlet.isOpen) return;
    setSelectedOutletId(outlet.id);
    onTabChange('pesan');
  };

  const handleApplyPromoBanner = () => {
    setAppliedPromo('HEMAT50');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText('HEMAT50').catch(() => {});
    }
    onNotify('Kode promo HEMAT50 siap dipakai di form pemesanan.');
  };

  const handleOrderCreated = (order: Order) => {
    onNotify(`Pesanan ${order.id} dibuat! Kurir akan menjemput cucian Anda.`);
    setTrackingFilter('active');
    onTabChange('lacak');
  };

  const handleConfirmQris = (orderId: string) => {
    payOrderWithQris(orderId);
    setQrisOrder(null);
    onNotify(
      `Pembayaran QRIS untuk ${orderId} berhasil diamankan di Escrow. Mitra mulai mencuci.`
    );
  };

  const handleCustomerConfirmComplete = (orderId: string) => {
    updateOrderStatus(orderId, 'SELESAI');
    onNotify(
      `Pesanan ${orderId} selesai! Dana siap dicairkan ke Mitra oleh Super Admin.`
    );
  };

  if (activeTab === 'pesan') {
    return (
      <BookingFormView
        initialOutletId={selectedOutletId}
        initialPromoCode={appliedPromo}
        onBack={() => onTabChange('beranda')}
        onOrderCreated={handleOrderCreated}
      />
    );
  }

  if (activeTab === 'lacak') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0A3D62]">
              Lacak Pesanan & Escrow
            </h2>
            <p className="text-sm text-slate-500">
              Pantau progres cucian, cek foto timbangan, dan bayar aman via QRIS.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setTrackingFilter('active')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                trackingFilter === 'active'
                  ? 'bg-white text-[#0A3D62] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Berlangsung ({state.orders.filter((o) => o.status !== 'SELESAI').length})
            </button>
            <button
              type="button"
              onClick={() => setTrackingFilter('all')}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                trackingFilter === 'all'
                  ? 'bg-white text-[#0A3D62] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({state.orders.length})
            </button>
          </div>
        </div>

        {displayedOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-3">
            <PackageCheck className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-base font-semibold text-slate-800">
              Belum ada pesanan berlangsung
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Pilih mitra laundry terdekat dari Beranda untuk menjadwalkan
              penjemputan cucian Anda.
            </p>
            <button
              type="button"
              onClick={() => onTabChange('beranda')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0A3D62] text-white text-sm font-semibold hover:bg-[#072C47] transition-colors"
            >
              Cari Mitra Terdekat
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {displayedOrders.map((order) => {
              const currentStepIdx = getStatusStepIndex(order.status);
              const needsPayment =
                order.status === 'DITIMBANG_MITRA' &&
                order.paymentStatus === 'UNPAID';
              const readyToConfirmDelivery = order.status === 'SIAP_ANTAR';

              return (
                <article
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0A3D62]">
                          {order.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(order.createdAt)}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">
                        {order.outletName} — {order.serviceName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pemesan: {order.customerName} · Jemput: {order.pickupSchedule}
                        {order.deliverySchedule ? ` · Antar: ${order.deliverySchedule}` : ''}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-xs text-slate-500">Status Saat Ini</p>
                      <p className="text-sm font-bold text-[#00A8E8]">
                        {ORDER_STATUS_STEPS[currentStepIdx]?.step}.{' '}
                        {ORDER_STATUS_STEPS[currentStepIdx]?.label}
                      </p>
                    </div>
                  </div>

                  {/* 5-step progress tracker */}
                  <div className="overflow-x-auto pb-1">
                    <div className="grid grid-cols-5 min-w-[520px] gap-2">
                      {ORDER_STATUS_STEPS.map((step, idx) => {
                        const isDone = idx < currentStepIdx || order.status === 'SELESAI';
                        const isCurrent = idx === currentStepIdx && order.status !== 'SELESAI';
                        return (
                          <div key={step.key} className="flex flex-col items-start gap-1.5">
                            <div className="flex items-center w-full gap-1.5">
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                  isDone
                                    ? 'bg-emerald-600 text-white'
                                    : isCurrent
                                      ? 'bg-[#00A8E8] text-white'
                                      : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                  step.step
                                )}
                              </div>
                              {idx < ORDER_STATUS_STEPS.length - 1 && (
                                <div
                                  className={`h-0.5 flex-1 rounded-full ${
                                    idx < currentStepIdx
                                      ? 'bg-emerald-500'
                                      : 'bg-slate-200'
                                  }`}
                                />
                              )}
                            </div>
                            <span
                              className={`text-xs leading-tight ${
                                isCurrent
                                  ? 'font-bold text-[#0A3D62]'
                                  : isDone
                                    ? 'font-medium text-emerald-700'
                                    : 'text-slate-400'
                              }`}
                            >
                              {step.step}. {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3.5 py-2.5">
                    {ORDER_STATUS_STEPS[currentStepIdx]?.description}
                  </p>

                  {/* Weight Proof & Bill Details when weighed */}
                  {order.actualWeight !== null && (
                    <div className="pt-2 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                      <div className="md:col-span-5">
                        <p className="text-xs font-semibold text-slate-700 mb-2">
                          Foto Bukti Timbangan Mitra ({order.actualWeight}{' '}
                          {order.serviceUnit})
                        </p>
                        <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                          {order.weightProofImage ? (
                            <img
                              src={order.weightProofImage}
                              alt={`Bukti timbangan pesanan ${order.id}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                              Foto timbangan terlampir
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="md:col-span-7 space-y-3">
                        <p className="text-xs font-semibold text-slate-700">
                          Rincian Tagihan Otomatis
                        </p>
                        <div className="bg-slate-50/80 rounded-xl p-4 space-y-2.5 text-sm">
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-600">
                              {order.serviceName} ({formatRupiah(order.unitPrice)} ×{' '}
                              <span className="tabular-nums">
                                {order.actualWeight} {order.serviceUnit}
                              </span>
                              )
                            </span>
                            <span className="font-medium text-slate-900 tabular-nums">
                              {formatRupiah(order.serviceSubtotal)}
                            </span>
                          </div>

                          <div className="flex justify-between gap-2">
                            <span className="text-slate-600">
                              Ongkos Kirim Jemput-Antar
                            </span>
                            <span className="font-medium text-slate-900 tabular-nums">
                              {formatRupiah(order.shippingFee)}
                            </span>
                          </div>

                          {order.discountAmount > 0 && (
                            <div className="flex justify-between gap-2 text-emerald-700">
                              <span>Diskon Ongkir ({order.promoCode})</span>
                              <span className="font-medium tabular-nums">
                                -{formatRupiah(order.discountAmount)}
                              </span>
                            </div>
                          )}

                          <div className="pt-2.5 border-t border-slate-200 flex justify-between items-baseline">
                            <span className="font-bold text-[#0A3D62]">
                              Total Tagihan
                            </span>
                            <span className="text-lg font-bold text-[#0A3D62] tabular-nums">
                              {formatRupiah(order.totalAmount)}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex items-center gap-1.5 text-xs">
                            <ShieldCheck
                              className={`w-4 h-4 ${
                                order.paymentStatus === 'UNPAID'
                                  ? 'text-amber-600'
                                  : 'text-emerald-600'
                              }`}
                            />
                            <span className="font-medium text-slate-700">
                              {order.paymentStatus === 'UNPAID'
                                ? 'Menunggu pembayaran QRIS ke Escrow'
                                : order.paymentStatus === 'PAID_ESCROW'
                                  ? 'Dana aman ditahan di Rekening Escrow'
                                  : 'Pembayaran selesai & dicairkan ke mitra'}
                            </span>
                          </div>

                          {needsPayment && (
                            <button
                              type="button"
                              onClick={() => setQrisOrder(order)}
                              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00A8E8] hover:bg-[#0092CA] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                            >
                              <QrCode className="w-4 h-4" />
                              <span>Bayar Sekarang (QRIS)</span>
                            </button>
                          )}

                          {readyToConfirmDelivery && (
                            <button
                              type="button"
                              onClick={() =>
                                handleCustomerConfirmComplete(order.id)
                              }
                              className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                            >
                              <UserCheck className="w-4 h-4" />
                              <span>Konfirmasi Cucian Diterima</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {qrisOrder && (
          <QrisPaymentModal
            order={qrisOrder}
            onClose={() => setQrisOrder(null)}
            onConfirmPayment={handleConfirmQris}
          />
        )}
      </div>
    );
  }

  if (activeTab === 'profil') {
    const isCustomerLoggedIn = authSession?.role === 'customer';
    const displayName = isCustomerLoggedIn ? authSession.name : 'Mode Tamu';
    const displayPhone = isCustomerLoggedIn
      ? authSession.phone
      : 'Belum login sebagai Customer';

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                  isCustomerLoggedIn
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isCustomerLoggedIn
                  ? 'Akun Customer Terverifikasi'
                  : 'Belum Masuk Akun'}
              </span>
              <h2 className="text-xl font-bold text-[#0A3D62] mt-2">
                {displayName}
              </h2>
              <p className="text-sm text-slate-600 font-mono mt-1">
                {displayPhone} · {state.customerLocation}
              </p>
            </div>
            <div className="flex items-center gap-6 text-sm">
              <div>
                <p className="text-xs text-slate-500">Total Pesanan</p>
                <p className="text-lg font-bold text-[#0A3D62] tabular-nums">
                  {state.orders.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Selesai</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums">
                  {completedOrders.length}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenLogin?.('customer')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>
                {isCustomerLoggedIn ? 'Ganti Akun Customer' : 'Login sebagai Customer'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenLogin?.('partner')}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0A3D62] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Store className="w-3.5 h-3.5 text-[#00A8E8]" />
              <span>Login sebagai Mitra</span>
            </button>
            {authSession && (
              <button
                type="button"
                onClick={() => {
                  logout();
                  onNotify('Anda telah keluar dari akun.');
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0A3D62]">
              Riwayat Pesanan Selesai
            </h3>
            <button
              type="button"
              onClick={() => {
                setAppliedPromo('HEMAT50');
                onTabChange('pesan');
              }}
              className="text-xs font-semibold text-[#00A8E8] hover:underline"
            >
              Pesan Lagi dengan HEMAT50
            </button>
          </div>

          {completedOrders.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada pesanan yang selesai.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {completedOrders.map((order) => (
                <div
                  key={order.id}
                  className="py-3.5 flex items-center justify-between gap-4 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {order.outletName} · {order.serviceName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.id} · {order.actualWeight} {order.serviceUnit} ·{' '}
                      {formatDateTime(order.completedAt ?? order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-[#0A3D62] tabular-nums">
                      {formatRupiah(order.totalAmount)}
                    </p>
                    <p className="text-xs text-emerald-700 font-medium">
                      Selesai
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Default: 'beranda'
  return (
    <div className="space-y-6">
      {/* Location & Search Header */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowLocationPicker((v) => !v)}
              className="min-h-[44px] inline-flex items-center gap-2 text-left group"
            >
              <MapPin className="w-5 h-5 text-[#00A8E8] shrink-0" />
              <div>
                <span className="block text-xs text-slate-500">
                  Lokasi Penjemputan
                </span>
                <span className="text-sm font-bold text-[#0A3D62] group-hover:text-[#00A8E8] transition-colors">
                  {state.customerLocation}
                </span>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>

            {showLocationPicker && (
              <div className="absolute left-0 top-full mt-2 w-72 bg-white rounded-2xl border border-slate-200 shadow-lg p-2 z-30">
                {JAKARTA_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => {
                      setCustomerLocation(loc);
                      setShowLocationPicker(false);
                      onNotify(`Lokasi diubah ke ${loc}`);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                      state.customerLocation === loc
                        ? 'bg-sky-50 text-[#0A3D62] font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari outlet atau layanan..."
              aria-label="Cari outlet laundry"
              className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
            />
          </div>
        </div>

        {/* Promo Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-[#0A3D62] to-[#0E5A8A] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-semibold tracking-wide text-[#7DD3FC]">
              PT Smart Laundry Indonesia
            </p>
            <h2 className="text-lg sm:text-xl font-bold leading-snug text-balance">
              Diskon Ongkir Rp 10.000 Transaksi Pertama
            </h2>
          </div>
          <button
            type="button"
            onClick={handleApplyPromoBanner}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00A8E8] hover:bg-[#0092CA] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Copy className="w-4 h-4" />
            <span>
              {appliedPromo === 'HEMAT50'
                ? 'Kode HEMAT50 Aktif'
                : 'Pakai Kode HEMAT50'}
            </span>
          </button>
        </div>
      </section>

      {/* Google Maps Outlet Locator */}
      <div id="outlet-google-map">
        <OutletMapSection
          outlets={filteredOutlets}
          customerLocation={state.customerLocation}
          focusedOutletId={focusedOutletId}
          onSelectOutletForBooking={handleStartBooking}
          onLocationChange={(label) => setCustomerLocation(label)}
          onNotify={onNotify}
        />
      </div>

      {/* Outlet List Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#0A3D62]">
              Mitra Laundry Terdekat
            </h3>
            <p className="text-xs text-slate-500">
              {filteredOutlets.length} outlet tersedia di sekitar{' '}
              {state.customerLocation}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'open', label: 'Sedang Buka' },
                { key: 'nearest', label: 'Terdekat' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setOutletFilter(tab.key)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                  outletFilter === tab.key
                    ? 'bg-white text-[#0A3D62] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredOutlets.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-sm text-slate-500">
            Tidak ada outlet yang cocok dengan pencarian &ldquo;{searchQuery}
            &rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredOutlets.map((outlet) => (
              <article
                key={outlet.id}
                className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col justify-between transition-colors hover:border-slate-300"
              >
                <div>
                  <div className="aspect-[16/10] bg-slate-100 relative overflow-hidden">
                    <img
                      src={outlet.imageUrl}
                      alt={`Outlet ${outlet.name}`}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover ${
                        outlet.isOpen ? '' : 'grayscale opacity-75'
                      }`}
                    />
                  </div>

                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-base font-bold text-slate-900">
                          {outlet.name}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-1">
                          <span
                            className={`font-semibold ${
                              outlet.isOpen
                                ? 'text-emerald-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {outlet.isOpen ? 'Buka' : 'Tutup'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {outlet.distanceKm.toFixed(1)} km
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-700 font-medium tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            {outlet.rating.toFixed(1)} ({outlet.reviewCount})
                          </span>
                        </div>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0 tabular-nums inline-flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-[#00A8E8]" />
                        Ongkir {formatRupiah(outlet.shippingFee)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 truncate">
                      {outlet.address}
                    </p>

                    <div className="pt-2 border-t border-slate-100 space-y-1.5">
                      {outlet.services.slice(0, 3).map((svc) => (
                        <div
                          key={svc.id}
                          className="flex items-center justify-between text-xs"
                        >
                          <span className="text-slate-600">{svc.name}</span>
                          <span className="font-semibold text-[#0A3D62] tabular-nums">
                            {formatRupiah(svc.price)}/{svc.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedOutletId(outlet.id);
                      document
                        .getElementById('outlet-google-map')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#0A3D62] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    title="Lihat lokasi outlet di Google Maps"
                  >
                    <MapPin className="w-4 h-4 text-[#00A8E8]" />
                    <span>Peta</span>
                  </button>
                  <button
                    type="button"
                    disabled={!outlet.isOpen}
                    onClick={() => handleStartBooking(outlet)}
                    className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                      outlet.isOpen
                        ? 'bg-[#0A3D62] hover:bg-[#072C47] text-white'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {outlet.isOpen ? (
                      <>
                        <span>Pesan Penjemputan</span>
                        <ChevronRight className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4" />
                        <span>Outlet Sedang Tutup</span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
