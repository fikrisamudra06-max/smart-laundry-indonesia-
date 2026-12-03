import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Camera,
  CheckCircle2,
  LogIn,
  LogOut,
  Package,
  Scale,
  Send,
  Store,
  Truck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { SAMPLE_SCALE_PROOF_IMAGE } from '../data/seedData';
import { useLaundryStore } from '../store/LaundryContext';
import { Order } from '../types';
import {
  calculateOrderBilling,
  formatDateTime,
  formatRupiah,
  getPaymentStatusLabel,
  getStatusLabel,
} from '../utils/formatters';

export type PartnerTab = 'ringkasan' | 'pesanan' | 'outlet';

interface PartnerModeProps {
  activeTab: PartnerTab;
  onTabChange: (tab: PartnerTab) => void;
  onNotify: (message: string) => void;
  onOpenLogin?: (tab?: 'customer' | 'partner') => void;
  onLogout?: () => void;
}

function createDynamicScaleImage(weight: number, unit: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) return SAMPLE_SCALE_PROOF_IMAGE;

  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, 640, 480);

  // Table surface
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, 320, 640, 160);

  // Laundry bundle
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(145, 70, 350, 155, 24);
  ctx.fill();
  ctx.fillStyle = '#38BDF8';
  ctx.fillRect(175, 105, 290, 28);
  ctx.fillStyle = '#0A3D62';
  ctx.fillRect(175, 145, 290, 28);
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(285, 70, 70, 155);

  // Stainless scale body
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.roundRect(120, 225, 400, 175, 16);
  ctx.fill();
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(130, 220, 380, 18);

  // Backlit LCD screen
  ctx.fillStyle = '#0A3D62';
  ctx.beginPath();
  ctx.roundRect(185, 275, 270, 92, 10);
  ctx.fill();

  ctx.fillStyle = '#7DD3FC';
  ctx.font = 'bold 44px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${weight.toFixed(2)} ${unit}`, 320, 322);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '14px sans-serif';
  ctx.fillText('SMART LAUNDRY DIGITAL SCALE', 320, 255);

  return canvas.toDataURL('image/png');
}

export const PartnerMode: React.FC<PartnerModeProps> = ({
  activeTab,
  onTabChange,
  onNotify,
  onOpenLogin,
  onLogout,
}) => {
  const {
    state,
    authSession,
    weighOrder,
    updateOrderStatus,
    toggleOutletOpen,
    withdrawPartnerBalance,
  } = useLaundryStore();

  const [selectedOutletId, setSelectedOutletId] = useState<string>(() =>
    authSession?.role === 'partner'
      ? authSession.outletId
      : (state.outlets[0]?.id ?? '')
  );

  useEffect(() => {
    if (authSession?.role === 'partner') {
      setSelectedOutletId(authSession.outletId);
    }
  }, [authSession]);

  const currentOutlet =
    state.outlets.find((o) => o.id === selectedOutletId) ?? state.outlets[0];

  const [orderFilter, setOrderFilter] = useState<
    'all' | 'to_weigh' | 'in_progress' | 'done'
  >('all');
  const [weighingOrder, setWeighingOrder] = useState<Order | null>(null);
  const [weightInput, setWeightInput] = useState('4.5');
  const [proofImage, setProofImage] = useState<string>(SAMPLE_SCALE_PROOF_IMAGE);

  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankName, setBankName] = useState('BCA');
  const [accountNumber, setAccountNumber] = useState('5240-8812-39');

  const outletOrders = useMemo(
    () => state.orders.filter((o) => o.outletId === currentOutlet?.id),
    [state.orders, currentOutlet?.id]
  );

  const filteredOrders = useMemo(() => {
    switch (orderFilter) {
      case 'to_weigh':
        return outletOrders.filter((o) => o.status === 'MENUNGGU_JEMPUT');
      case 'in_progress':
        return outletOrders.filter(
          (o) =>
            o.status === 'DITIMBANG_MITRA' ||
            o.status === 'PROSES_CUCI' ||
            o.status === 'SIAP_ANTAR'
        );
      case 'done':
        return outletOrders.filter((o) => o.status === 'SELESAI');
      default:
        return outletOrders;
    }
  }, [outletOrders, orderFilter]);

  const todayRevenue = useMemo(() => {
    return outletOrders
      .filter((o) => o.paymentStatus !== 'UNPAID')
      .reduce((acc, o) => acc + o.partnerShare, 0);
  }, [outletOrders]);

  const pendingWeighCount = useMemo(
    () => outletOrders.filter((o) => o.status === 'MENUNGGU_JEMPUT').length,
    [outletOrders]
  );

  const openWeighModal = (order: Order) => {
    setWeighingOrder(order);
    setWeightInput(order.serviceUnit === 'pcs' ? '2' : '4.5');
    setProofImage(SAMPLE_SCALE_PROOF_IMAGE);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateScaleProof = () => {
    const parsed = parseFloat(weightInput);
    const safeWeight = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    const dataUrl = createDynamicScaleImage(
      safeWeight,
      weighingOrder?.serviceUnit ?? 'kg'
    );
    setProofImage(dataUrl);
  };

  const handleSendBill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!weighingOrder) return;
    const weight = parseFloat(weightInput);
    if (!Number.isFinite(weight) || weight <= 0) return;

    weighOrder(weighingOrder.id, weight, proofImage);
    onNotify(
      `Tagihan ${weighingOrder.id} (${weight} ${weighingOrder.serviceUnit}) dikirim ke ${weighingOrder.customerName}.`
    );
    setWeighingOrder(null);
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOutlet) return;
    const amount = Number(withdrawAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;

    const ok = withdrawPartnerBalance(
      currentOutlet.id,
      amount,
      bankName,
      accountNumber
    );
    if (ok) {
      onNotify(
        `Penarikan dana ${formatRupiah(amount)} ke ${bankName} berhasil diproses.`
      );
      setShowWithdrawModal(false);
      setWithdrawAmount('');
    }
  };

  const previewBilling = useMemo(() => {
    if (!weighingOrder) return null;
    const weight = parseFloat(weightInput);
    if (!Number.isFinite(weight) || weight <= 0) return null;
    return calculateOrderBilling(
      weighingOrder.unitPrice,
      weight,
      weighingOrder.baseShippingFee,
      weighingOrder.promoCode
    );
  }, [weighingOrder, weightInput]);

  if (!currentOutlet) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Belum ada outlet mitra terdaftar.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Partner Context Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0A3D62] text-white flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="partner-outlet-select" className="text-xs text-slate-500">
                Outlet Aktif Mitra
              </label>
              {authSession?.role === 'partner' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                  Login: {authSession.ownerName}
                </span>
              )}
            </div>
            <select
              id="partner-outlet-select"
              value={currentOutlet.id}
              onChange={(e) => setSelectedOutletId(e.target.value)}
              className="text-base font-bold text-[#0A3D62] bg-transparent focus:outline-none cursor-pointer pr-4 mt-0.5"
            >
              {state.outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.isOpen ? 'Buka' : 'Tutup'})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenLogin?.('partner')}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0A3D62] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 text-[#00A8E8]" />
              <span>
                {authSession?.role === 'partner' ? 'Ganti Mitra' : 'Login Mitra'}
              </span>
            </button>
            {authSession?.role === 'partner' && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="text-left sm:text-right">
              <span className="block text-xs text-slate-500">Status Outlet</span>
              <span
                className={`text-sm font-bold ${
                  currentOutlet.isOpen ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {currentOutlet.isOpen ? 'Buka · Menerima Order' : 'Tutup Sementara'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={currentOutlet.isOpen}
              aria-label="Ubah status buka atau tutup outlet"
              onClick={() => {
                toggleOutletOpen(currentOutlet.id);
                onNotify(
                  `${currentOutlet.name} kini berstatus ${
                    currentOutlet.isOpen ? 'Tutup' : 'Buka'
                  }.`
                );
              }}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
                currentOutlet.isOpen ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform ${
                  currentOutlet.isOpen ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Ringkasan Dompet & KPI */}
      {(activeTab === 'ringkasan' || activeTab === 'pesanan') && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Pendapatan Bersih Outlet (90%)
            </p>
            <p className="text-2xl font-bold text-[#0A3D62] tabular-nums">
              {formatRupiah(todayRevenue)}
            </p>
            <p className="text-xs text-slate-500">
              Dari {outletOrders.filter((o) => o.paymentStatus !== 'UNPAID').length}{' '}
              transaksi terbayar
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">
                Saldo Dompet Bisa Ditarik
              </p>
              <p className="text-2xl font-bold text-emerald-700 tabular-nums">
                {formatRupiah(currentOutlet.walletBalance)}
              </p>
              <p className="text-xs text-slate-500">Siap transfer ke rekening</p>
            </div>
            <button
              type="button"
              disabled={currentOutlet.walletBalance <= 0}
              onClick={() => {
                setWithdrawAmount(String(currentOutlet.walletBalance));
                setShowWithdrawModal(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#00A8E8] hover:bg-[#0092CA] disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5"
            >
              <Wallet className="w-4 h-4" />
              <span>Tarik Dana</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1">
            <p className="text-xs font-medium text-slate-500">
              Pesanan Perlu Ditimbang
            </p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {pendingWeighCount}
            </p>
            <p className="text-xs text-slate-500">
              Total {outletOrders.length} pesanan masuk ke outlet ini
            </p>
          </div>
        </div>
      )}

      {/* Outlet Profile & Withdrawal History tab */}
      {activeTab === 'outlet' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0A3D62]">
              Informasi & Tarif Outlet
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Pemilik</span>
                <span className="font-semibold text-slate-900">
                  {currentOutlet.ownerName}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">WhatsApp Outlet</span>
                <span className="font-mono text-slate-900">
                  {currentOutlet.phone}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Alamat</span>
                <span className="text-slate-900 text-right max-w-xs">
                  {currentOutlet.address}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Tarif Ongkir</span>
                <span className="font-semibold text-[#0A3D62] tabular-nums">
                  {formatRupiah(currentOutlet.shippingFee)}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                Daftar Harga Layanan
              </p>
              {currentOutlet.services.map((svc) => (
                <div
                  key={svc.id}
                  className="flex justify-between text-sm py-1.5"
                >
                  <span className="text-slate-600">{svc.name}</span>
                  <span className="font-bold text-[#0A3D62] tabular-nums">
                    {formatRupiah(svc.price)}/{svc.unit}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0A3D62]">
              Riwayat Penarikan Dana Mitra
            </h3>
            {state.withdrawals.filter((w) => w.outletId === currentOutlet.id)
              .length === 0 ? (
              <p className="text-sm text-slate-500">
                Belum ada riwayat penarikan dana untuk outlet ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {state.withdrawals
                  .filter((w) => w.outletId === currentOutlet.id)
                  .map((wd) => (
                    <div
                      key={wd.id}
                      className="py-3 flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          Transfer ke {wd.bankName} ({wd.accountNumber})
                        </p>
                        <p className="text-xs text-slate-500">
                          {wd.id} · {formatDateTime(wd.createdAt)}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-700 tabular-nums">
                        {formatRupiah(wd.amount)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pesanan Masuk & Input Timbangan */}
      {activeTab !== 'outlet' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[#0A3D62]">
                Pesanan Masuk & Manajemen Pengerjaan
              </h3>
              <p className="text-xs text-slate-500">
                Input berat aktual untuk pesanan baru, lalu perbarui status
                cucian.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start overflow-x-auto max-w-full">
              {(
                [
                  { key: 'all', label: 'Semua' },
                  { key: 'to_weigh', label: 'Perlu Ditimbang' },
                  { key: 'in_progress', label: 'Diproses' },
                  { key: 'done', label: 'Selesai' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setOrderFilter(tab.key)}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    orderFilter === tab.key
                      ? 'bg-white text-[#0A3D62] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center text-sm text-slate-500">
              Tidak ada pesanan pada filter ini.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <article
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#0A3D62]">
                        {order.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-800">
                        {getStatusLabel(order.status)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getPaymentStatusLabel(order.paymentStatus)}</span>
                    </div>

                    <h4 className="text-base font-bold text-slate-900">
                      {order.customerName} — {order.serviceName} (
                      {formatRupiah(order.unitPrice)}/{order.serviceUnit})
                    </h4>

                    <p className="text-xs text-slate-600">
                      WA: <span className="font-mono">{order.customerWhatsapp}</span>{' '}
                      · Jemput: {order.pickupSchedule}
                      {order.deliverySchedule ? ` · Antar: ${order.deliverySchedule}` : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      Alamat: {order.pickupAddress}
                    </p>

                    {order.actualWeight !== null && (
                      <p className="text-xs font-medium text-[#0A3D62] tabular-nums pt-1">
                        Berat Aktual: {order.actualWeight} {order.serviceUnit} ·
                        Total Tagihan: {formatRupiah(order.totalAmount)} (Hak
                        Mitra 90%: {formatRupiah(order.partnerShare)})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {order.status === 'MENUNGGU_JEMPUT' && (
                      <button
                        type="button"
                        onClick={() => openWeighModal(order)}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                      >
                        <Scale className="w-4 h-4" />
                        <span>Input Berat & Foto Timbangan</span>
                      </button>
                    )}

                    {order.status === 'DITIMBANG_MITRA' && (
                      <span className="text-xs font-medium text-amber-700 bg-amber-50 px-3.5 py-2.5 rounded-xl">
                        Menunggu Pelanggan Bayar QRIS
                      </span>
                    )}

                    {order.status === 'PROSES_CUCI' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateOrderStatus(order.id, 'SIAP_ANTAR');
                          onNotify(
                            `Pesanan ${order.id} diperbarui menjadi Siap Antar.`
                          );
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#00A8E8] hover:bg-[#0092CA] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                      >
                        <Truck className="w-4 h-4" />
                        <span>Selesai Cuci → Siap Antar</span>
                      </button>
                    )}

                    {order.status === 'SIAP_ANTAR' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateOrderStatus(order.id, 'SELESAI');
                          onNotify(
                            `Pesanan ${order.id} ditandai Selesai. Menunggu pencairan dana Super Admin.`
                          );
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Tandai Selesai Diantar</span>
                      </button>
                    )}

                    {order.status === 'SELESAI' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <Package className="w-4 h-4" />
                        <span>Pesanan Selesai</span>
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Weighing & Billing Modal */}
      {weighingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="weigh-modal-title"
        >
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 sm:hidden" />

            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <div>
                <h3
                  id="weigh-modal-title"
                  className="text-base font-bold text-[#0A3D62]"
                >
                  Input Timbangan · {weighingOrder.id}
                </h3>
                <p className="text-xs text-slate-500">
                  {weighingOrder.customerName} · {weighingOrder.serviceName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWeighingOrder(null)}
                aria-label="Tutup modal timbangan"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendBill} className="p-6 space-y-5">
              <div>
                <label
                  htmlFor="actual-weight-input"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Berat / Jumlah Aktual ({weighingOrder.serviceUnit})
                </label>
                <input
                  id="actual-weight-input"
                  type="number"
                  step={weighingOrder.serviceUnit === 'pcs' ? '1' : '0.1'}
                  min={weighingOrder.serviceUnit === 'pcs' ? '1' : '0.5'}
                  required
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-base font-mono font-bold text-[#0A3D62] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                />
              </div>

              <div className="space-y-2.5">
                <span className="block text-sm font-semibold text-slate-800">
                  Foto Bukti Timbangan
                </span>
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                  <img
                    src={proofImage}
                    alt="Pratinjau foto bukti timbangan"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateScaleProof}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#00A8E8] text-[#0A3D62] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-sky-50 transition-colors"
                  >
                    <Camera className="w-4 h-4 text-[#00A8E8]" />
                    <span>Simulasikan Foto Timbangan ({weightInput || '0'} {weighingOrder.serviceUnit})</span>
                  </button>
                  <label className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-slate-500" />
                    <span>Unggah Foto Sendiri</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {previewBilling && (
                <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Jasa ({formatRupiah(weighingOrder.unitPrice)} ×{' '}
                      {weightInput} {weighingOrder.serviceUnit})
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatRupiah(previewBilling.serviceSubtotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Ongkos Kirim</span>
                    <span className="font-medium tabular-nums">
                      {formatRupiah(previewBilling.shippingFee)}
                    </span>
                  </div>
                  {previewBilling.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Diskon Ongkir (HEMAT50)</span>
                      <span className="font-medium tabular-nums">
                        -{formatRupiah(previewBilling.discountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-[#0A3D62]">
                    <span>Total Tagihan Pelanggan</span>
                    <span className="tabular-nums">
                      {formatRupiah(previewBilling.totalAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 pt-1">
                    <span>Estimasi Hak Mitra (90%)</span>
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      {formatRupiah(previewBilling.partnerShare)}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Kirim Tagihan ke Pelanggan</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      {showWithdrawModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-modal-title"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Banknote className="w-5 h-5 text-[#0A3D62]" />
                <h3
                  id="withdraw-modal-title"
                  className="text-base font-bold text-[#0A3D62]"
                >
                  Tarik Saldo Dompet Mitra
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleWithdrawSubmit} className="p-6 space-y-4">
              <div className="text-sm text-slate-600">
                Saldo tersedia:{' '}
                <strong className="text-emerald-700 tabular-nums">
                  {formatRupiah(currentOutlet.walletBalance)}
                </strong>
              </div>

              <div>
                <label
                  htmlFor="withdraw-amount"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nominal Penarikan (Rp)
                </label>
                <input
                  id="withdraw-amount"
                  type="number"
                  min={10000}
                  max={currentOutlet.walletBalance}
                  required
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="withdraw-bank"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Bank Tujuan
                  </label>
                  <select
                    id="withdraw-bank"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    <option value="BCA">BCA</option>
                    <option value="Mandiri">Mandiri</option>
                    <option value="BRI">BRI</option>
                    <option value="BNI">BNI</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="withdraw-acc"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    No. Rekening
                  </label>
                  <input
                    id="withdraw-acc"
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#00A8E8] hover:bg-[#0092CA] text-white font-semibold text-sm transition-colors"
              >
                Konfirmasi Tarik Dana
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
