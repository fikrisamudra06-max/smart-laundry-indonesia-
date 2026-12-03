import React, { useMemo, useState } from 'react';
import {
  ArrowRightCircle,
  Building2,
  CheckCircle2,
  Copy,
  ExternalLink,
  Landmark,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import { useLaundryStore } from '../store/LaundryContext';
import {
  formatDateTime,
  formatRupiah,
  getPaymentStatusLabel,
  getStatusLabel,
} from '../utils/formatters';

export type AdminTab = 'keuangan' | 'transaksi' | 'mitra';

interface AdminModeProps {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  onNotify: (message: string) => void;
}

export const AdminMode: React.FC<AdminModeProps> = ({
  activeTab,
  onNotify,
}) => {
  const { state, settleOrderToPartner, addNewOutlet } = useLaundryStore();

  const [txFilter, setTxFilter] = useState<
    'all' | 'ready_settle' | 'escrow' | 'settled'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [showAddOutletModal, setShowAddOutletModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newArea, setNewArea] = useState('Kemang, Jakarta Selatan');
  const [newAddress, setNewAddress] = useState('');
  const [newOwner, setNewOwner] = useState('');
  const [newPhone, setNewPhone] = useState('62812');
  const [newDistance, setNewDistance] = useState('1.5');
  const [newShipping, setNewShipping] = useState('8000');
  const [newKiloPrice, setNewKiloPrice] = useState('7000');
  const [newDryPrice, setNewDryPrice] = useState('5000');
  const [newBedCoverPrice, setNewBedCoverPrice] = useState('25000');

  const metrics = useMemo(() => {
    const paidOrders = state.orders.filter((o) => o.paymentStatus !== 'UNPAID');
    const gmv = paidOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const netCommission = paidOrders.reduce(
      (sum, o) => sum + o.platformCommission,
      0
    );
    const escrowHeld = state.orders
      .filter((o) => o.paymentStatus === 'PAID_ESCROW')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const settledPartner = state.orders
      .filter((o) => o.paymentStatus === 'SETTLED_TO_PARTNER')
      .reduce((sum, o) => sum + o.partnerShare, 0);
    const readyToSettleCount = state.orders.filter(
      (o) => o.status === 'SELESAI' && o.paymentStatus === 'PAID_ESCROW'
    ).length;

    return {
      gmv,
      netCommission,
      escrowHeld,
      settledPartner,
      readyToSettleCount,
    };
  }, [state.orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.orders.filter((order) => {
      if (txFilter === 'ready_settle') {
        if (order.status !== 'SELESAI' || order.paymentStatus !== 'PAID_ESCROW') {
          return false;
        }
      } else if (txFilter === 'escrow') {
        if (order.paymentStatus !== 'PAID_ESCROW') return false;
      } else if (txFilter === 'settled') {
        if (order.paymentStatus !== 'SETTLED_TO_PARTNER') return false;
      }
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.outletName.toLowerCase().includes(q)
      );
    });
  }, [state.orders, txFilter, searchQuery]);

  const handleSettle = (orderId: string, outletName: string, amount: number) => {
    settleOrderToPartner(orderId);
    onNotify(
      `Dana ${formatRupiah(amount)} untuk ${orderId} berhasil dicairkan ke ${outletName}.`
    );
  };

  const handleAddOutletSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newAddress.trim() || !newOwner.trim()) return;

    const created = addNewOutlet({
      name: newName,
      area: newArea,
      address: newAddress,
      distanceKm: parseFloat(newDistance) || 1.5,
      ownerName: newOwner,
      phone: newPhone,
      shippingFee: Number(newShipping) || 8000,
      kiloPrice: Number(newKiloPrice) || 7000,
      dryPrice: Number(newDryPrice) || 5000,
      bedCoverPrice: Number(newBedCoverPrice) || 25000,
    });

    onNotify(`Mitra baru "${created.name}" berhasil ditambahkan ke jaringan.`);
    setShowAddOutletModal(false);
    setNewName('');
    setNewAddress('');
    setNewOwner('');
  };

  const portalLinks = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : '';
    return [
      {
        label: 'Web Customer (Pelanggan)',
        desc: 'Pencarian outlet, pemesanan, lacak cucian & QRIS',
        url: `${origin}/?mode=pelanggan`,
      },
      {
        label: 'Web Mitra Laundry',
        desc: 'Input berat aktual, foto timbangan & tarik saldo',
        url: `${origin}/?mode=mitra`,
      },
      {
        label: 'Web Admin / Owner',
        desc: 'Monitoring GMV, komisi 10%, Escrow & tambah mitra',
        url: `${origin}/?mode=owner`,
      },
    ];
  }, []);

  const handleCopyLink = (label: string, url: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    onNotify(`Tautan ${label} berhasil disalin.`);
  };

  return (
    <div className="space-y-6">
      {/* Separated Portal Links Directory */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Dashboard Pemilik Usaha · PT Smart Laundry Indonesia
          </p>
          <h2 className="text-base font-bold text-[#0A3D62]">
            Tautan Portal Terpisah (Customer · Mitra Laundry · Owner)
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {portalLinks.map((item) => (
            <div
              key={item.label}
              className="py-3 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">{item.label}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
                <p className="text-xs font-mono text-[#0A3D62] truncate mt-0.5">
                  {item.url}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyLink(item.label, item.url)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin Link</span>
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Financial KPI Grid */}
      {(activeTab === 'keuangan' || activeTab === 'transaksi') && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Total Nilai Transaksi (GMV)</span>
              <TrendingUp className="w-4 h-4 text-[#00A8E8]" />
            </div>
            <p className="text-2xl font-bold text-[#0A3D62] tabular-nums">
              {formatRupiah(metrics.gmv)}
            </p>
            <p className="text-xs text-slate-500">
              Akumulasi pembayaran masuk terverifikasi
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Komisi Bersih Platform (10%)</span>
              <Landmark className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-bold text-emerald-700 tabular-nums">
              {formatRupiah(metrics.netCommission)}
            </p>
            <p className="text-xs text-slate-500">
              Pendapatan PT Smart Laundry Indonesia
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Dana Tertahan (Escrow)</span>
              <ShieldCheck className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-bold text-amber-700 tabular-nums">
              {formatRupiah(metrics.escrowHeld)}
            </p>
            <p className="text-xs text-slate-500">
              {metrics.readyToSettleCount} pesanan selesai siap dicairkan
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Sudah Dicairkan ke Mitra (90%)</span>
              <CheckCircle2 className="w-4 h-4 text-[#0A3D62]" />
            </div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {formatRupiah(metrics.settledPartner)}
            </p>
            <p className="text-xs text-slate-500">
              Total settlement lintas {state.outlets.length} mitra aktif
            </p>
          </div>
        </section>
      )}

      {/* Monitoring Transaksi & Settlement Table */}
      {(activeTab === 'keuangan' || activeTab === 'transaksi') && (
        <section className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[#0A3D62]">
                Monitoring Transaksi & Settlement Escrow
              </h3>
              <p className="text-xs text-slate-500">
                Rincian bagi hasil otomatis 10% Komisi Platform dan 90% Hak
                Mitra lintas seluruh outlet.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari ID, pelanggan, mitra..."
                  className="w-full sm:w-56 min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                />
              </div>

              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    {
                      key: 'ready_settle',
                      label: `Siap Cairkan (${metrics.readyToSettleCount})`,
                    },
                    { key: 'escrow', label: 'Escrow' },
                    { key: 'settled', label: 'Cair' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTxFilter(tab.key)}
                    className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                      txFilter === tab.key
                        ? 'bg-white text-[#0A3D62] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">ID & Waktu</th>
                  <th className="py-3 px-4">Pelanggan & Mitra</th>
                  <th className="py-3 px-4">Status Cucian</th>
                  <th className="py-3 px-4 text-right">Total Bayar</th>
                  <th className="py-3 px-4 text-right">Komisi (10%)</th>
                  <th className="py-3 px-4 text-right">Hak Mitra (90%)</th>
                  <th className="py-3 px-4">Status Dana</th>
                  <th className="py-3 px-4 text-right">Settlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-8 text-center text-slate-500 text-sm"
                    >
                      Tidak ada transaksi yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => {
                    const canSettle =
                      order.status === 'SELESAI' &&
                      order.paymentStatus === 'PAID_ESCROW';

                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-4 align-top">
                          <span className="font-mono font-semibold text-[#0A3D62] block">
                            {order.id}
                          </span>
                          <span className="text-slate-400">
                            {formatDateTime(order.createdAt)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <span className="font-semibold text-slate-900 block">
                            {order.customerName}
                          </span>
                          <span className="text-slate-500">
                            {order.outletName} · {order.serviceName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top font-medium text-slate-800">
                          {getStatusLabel(order.status)}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-bold text-slate-900 tabular-nums">
                          {order.totalAmount > 0
                            ? formatRupiah(order.totalAmount)
                            : '-'}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-semibold text-[#0A3D62] tabular-nums">
                          {order.totalAmount > 0
                            ? formatRupiah(order.platformCommission)
                            : '-'}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-semibold text-emerald-700 tabular-nums">
                          {order.totalAmount > 0
                            ? formatRupiah(order.partnerShare)
                            : '-'}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <span
                            className={`font-semibold ${
                              order.paymentStatus === 'SETTLED_TO_PARTNER'
                                ? 'text-emerald-700'
                                : order.paymentStatus === 'PAID_ESCROW'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                            }`}
                          >
                            {getPaymentStatusLabel(order.paymentStatus)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right">
                          {canSettle ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleSettle(
                                  order.id,
                                  order.outletName,
                                  order.partnerShare
                                )
                              }
                              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#00A8E8] hover:bg-[#0092CA] text-white font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors"
                            >
                              <ArrowRightCircle className="w-3.5 h-3.5" />
                              <span>Cairkan Dana ke Mitra</span>
                            </button>
                          ) : order.paymentStatus === 'SETTLED_TO_PARTNER' ? (
                            <span className="text-emerald-700 font-medium">
                              Sudah Cair
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              {order.paymentStatus === 'UNPAID'
                                ? 'Belum Bayar'
                                : 'Menunggu Selesai'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Manajemen Mitra */}
      {(activeTab === 'keuangan' || activeTab === 'mitra') && (
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0A3D62]">
                Manajemen Mitra Outlet Terdaftar ({state.outlets.length})
              </h3>
              <p className="text-xs text-slate-500">
                Kelola jaringan outlet mitra resmi PT Smart Laundry Indonesia.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddOutletModal(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Mitra Baru</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.outlets.map((outlet) => (
              <div
                key={outlet.id}
                className="p-4 rounded-xl border border-slate-200/80 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <img
                    src={outlet.imageUrl}
                    alt={outlet.name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-100"
                  />
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 truncate">
                      {outlet.name}
                    </h4>
                    <p className="text-xs text-slate-500 truncate">
                      {outlet.ownerName} · {outlet.area}
                    </p>
                    <p className="text-xs mt-1">
                      <span
                        className={`font-semibold ${
                          outlet.isOpen ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {outlet.isOpen ? 'Buka' : 'Tutup'}
                      </span>
                      <span className="text-slate-400"> · </span>
                      <span className="text-slate-600 tabular-nums">
                        {outlet.services.length} layanan
                      </span>
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[11px] text-slate-500">Saldo Dompet</p>
                  <p className="text-sm font-bold text-[#0A3D62] tabular-nums">
                    {formatRupiah(outlet.walletBalance)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modal Tambah Mitra Baru */}
      {showAddOutletModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-outlet-title"
        >
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#0A3D62]" />
                <h3
                  id="add-outlet-title"
                  className="text-base font-bold text-[#0A3D62]"
                >
                  Daftarkan Mitra Outlet Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddOutletModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddOutletSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Outlet
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Contoh: Bersih Jaya Laundry"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Wilayah / Area
                  </label>
                  <input
                    type="text"
                    required
                    value={newArea}
                    onChange={(e) => setNewArea(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat Lengkap Outlet
                </label>
                <input
                  type="text"
                  required
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="Jl. Kemang Timur No. 88, Jakarta Selatan"
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Pemilik
                  </label>
                  <input
                    type="text"
                    required
                    value={newOwner}
                    onChange={(e) => setNewOwner(e.target.value)}
                    placeholder="Andi Saputra"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp (628...)
                  </label>
                  <input
                    type="tel"
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jarak (km)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={newDistance}
                    onChange={(e) => setNewDistance(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ongkir (Rp)
                  </label>
                  <input
                    type="number"
                    required
                    value={newShipping}
                    onChange={(e) => setNewShipping(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cuci Komplit/kg
                  </label>
                  <input
                    type="number"
                    required
                    value={newKiloPrice}
                    onChange={(e) => setNewKiloPrice(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cuci Kering/kg
                  </label>
                  <input
                    type="number"
                    required
                    value={newDryPrice}
                    onChange={(e) => setNewDryPrice(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bed Cover/pcs
                  </label>
                  <input
                    type="number"
                    required
                    value={newBedCoverPrice}
                    onChange={(e) => setNewBedCoverPrice(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white font-semibold text-sm transition-colors"
              >
                Simpan & Aktifkan Mitra Baru
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
