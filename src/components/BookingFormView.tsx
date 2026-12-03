import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  MapPin,
  Phone,
  Scale,
  Shirt,
  Sparkles,
  Tag,
  Truck,
  User,
  Zap,
} from 'lucide-react';
import {
  SERVICE_CATEGORY_INFO,
  inferServiceCategory,
  isExpressService,
} from '../data/seedData';
import { useLaundryStore } from '../store/LaundryContext';
import { Order, ServiceCategory } from '../types';
import {
  formatRupiah,
  formatScheduleDate,
  getLocalDateInputValue,
} from '../utils/formatters';
import { IndonesianCalendarPicker } from './IndonesianCalendarPicker';

interface BookingFormViewProps {
  initialOutletId: string | null;
  initialPromoCode?: string;
  onBack: () => void;
  onOrderCreated: (order: Order) => void;
}

const SCHEDULE_SLOTS = [
  '09:00 - 12:00 WIB',
  '14:00 - 17:00 WIB',
];

export const BookingFormView: React.FC<BookingFormViewProps> = ({
  initialOutletId,
  initialPromoCode = '',
  onBack,
  onOrderCreated,
}) => {
  const { state, authSession, createOrder } = useLaundryStore();
  const openOutlets = state.outlets.filter((o) => o.isOpen);

  const [outletId, setOutletId] = useState<string>(() => {
    if (
      initialOutletId &&
      openOutlets.some((o) => o.id === initialOutletId)
    ) {
      return initialOutletId;
    }
    return openOutlets[0]?.id ?? state.outlets[0]?.id ?? '';
  });

  const selectedOutlet =
    state.outlets.find((o) => o.id === outletId) ?? state.outlets[0];

  const [serviceId, setServiceId] = useState<string>(
    selectedOutlet?.services[0]?.id ?? ''
  );
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory>(() =>
    selectedOutlet?.services[0]
      ? inferServiceCategory(selectedOutlet.services[0])
      : 'kiloan'
  );
  const [customerName, setCustomerName] = useState(() =>
    authSession?.role === 'customer' ? authSession.name : 'Raka Pratama'
  );
  const [customerWhatsapp, setCustomerWhatsapp] = useState(() =>
    authSession?.role === 'customer' ? authSession.phone : '6281294501122'
  );
  const [pickupAddress, setPickupAddress] = useState(
    'Jl. Praja Dalam No. 14, Kebayoran Lama, Jakarta Selatan'
  );
  const todayDate = getLocalDateInputValue(0);
  const [pickupDate, setPickupDate] = useState(() => getLocalDateInputValue(0));
  const [pickupTimeSlot, setPickupTimeSlot] = useState(SCHEDULE_SLOTS[0]);
  const [deliveryDate, setDeliveryDate] = useState(() => getLocalDateInputValue(1));
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState(SCHEDULE_SLOTS[0]);
  const [promoCode, setPromoCode] = useState(initialPromoCode);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authSession?.role === 'customer') {
      setCustomerName(authSession.name);
      setCustomerWhatsapp(authSession.phone);
    }
  }, [authSession]);

  useEffect(() => {
    if (selectedOutlet && selectedOutlet.services.length > 0) {
      const currentService = selectedOutlet.services.find(
        (s) => s.id === serviceId
      );
      if (currentService) {
        const inferred = inferServiceCategory(currentService);
        if (inferred !== selectedCategory) {
          setSelectedCategory(inferred);
        }
        return;
      }
      const matchingCatService = selectedOutlet.services.find(
        (s) => inferServiceCategory(s) === selectedCategory
      );
      const fallback = matchingCatService ?? selectedOutlet.services[0];
      setServiceId(fallback.id);
      setSelectedCategory(inferServiceCategory(fallback));
    }
  }, [selectedOutlet, serviceId, selectedCategory]);

  const handleSelectCategory = (category: ServiceCategory) => {
    setSelectedCategory(category);
    const matchingServices =
      selectedOutlet?.services.filter(
        (s) => inferServiceCategory(s) === category
      ) ?? [];
    if (matchingServices.length > 0) {
      setServiceId(matchingServices[0].id);
    }
  };

  const categoryServices =
    selectedOutlet?.services.filter(
      (s) => inferServiceCategory(s) === selectedCategory
    ) ?? [];
  const selectedService =
    selectedOutlet?.services.find((s) => s.id === serviceId) ??
    categoryServices[0];

  useEffect(() => {
    if (initialPromoCode) {
      setPromoCode(initialPromoCode);
    }
  }, [initialPromoCode]);

  const promoApplied = promoCode.trim().toUpperCase() === 'HEMAT50';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!selectedOutlet || !selectedOutlet.isOpen) {
      setErrorMsg('Pilih mitra outlet yang sedang buka.');
      return;
    }
    if (!customerName.trim()) {
      setErrorMsg('Nama pemesan wajib diisi.');
      return;
    }
    if (!/^628[0-9]{7,12}$/.test(customerWhatsapp.trim())) {
      setErrorMsg('Nomor WhatsApp harus diawali 628 dan berisi 10-15 digit angka.');
      return;
    }
    if (pickupAddress.trim().length < 10) {
      setErrorMsg('Mohon masukkan alamat penjemputan secara lengkap.');
      return;
    }

    if (!pickupDate || !deliveryDate) {
      setErrorMsg('Tanggal penjemputan dan pengiriman wajib diisi.');
      return;
    }
    if (pickupDate < todayDate) {
      setErrorMsg('Tanggal penjemputan tidak boleh lebih awal dari hari ini (WIB).');
      return;
    }
    if (deliveryDate < pickupDate) {
      setErrorMsg('Tanggal pengiriman tidak boleh lebih awal dari tanggal penjemputan.');
      return;
    }
    if (
      deliveryDate === pickupDate &&
      pickupTimeSlot === SCHEDULE_SLOTS[1] &&
      deliveryTimeSlot === SCHEDULE_SLOTS[0]
    ) {
      setErrorMsg(
        'Jam pengiriman di hari yang sama tidak boleh lebih awal dari jam penjemputan.'
      );
      return;
    }

    const formattedPickupSchedule = `${formatScheduleDate(pickupDate)}, ${pickupTimeSlot}`;
    const formattedDeliverySchedule = `${formatScheduleDate(deliveryDate)}, ${deliveryTimeSlot}`;

    const created = createOrder({
      outletId: selectedOutlet.id,
      serviceId,
      customerName,
      customerWhatsapp,
      pickupAddress,
      pickupSchedule: formattedPickupSchedule,
      deliverySchedule: formattedDeliverySchedule,
      notes,
      promoCode,
    });

    if (created) {
      onOrderCreated(created);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          aria-label="Kembali ke beranda"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-[#0A3D62]">
            Form Pemesanan Laundry
          </h2>
          <p className="text-sm text-slate-500">
            Berat aktual ditimbang transparan oleh mitra dengan foto bukti.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-6">
          <div>
            <label
              htmlFor="booking-outlet"
              className="block text-sm font-semibold text-slate-800 mb-2"
            >
              Pilih Mitra Outlet
            </label>
            <select
              id="booking-outlet"
              value={outletId}
              onChange={(e) => setOutletId(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00A8E8] focus:border-[#00A8E8]"
            >
              {state.outlets.map((outlet) => (
                <option
                  key={outlet.id}
                  value={outlet.id}
                  disabled={!outlet.isOpen}
                >
                  {outlet.name} — {outlet.distanceKm} km{' '}
                  {outlet.isOpen ? '(Buka)' : '(Tutup)'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-4">
            <div>
              <span className="block text-sm font-semibold text-slate-800">
                Pilih Jenis Layanan
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                Tersedia opsi Laundry Kiloan, Laundry Satuan, dan Dry Cleaning
                beserta rincian perawatan yang didapatkan.
              </p>
            </div>

            <div className="space-y-3">
              {(['kiloan', 'satuan', 'dry_cleaning'] as ServiceCategory[]).map(
                (categoryKey) => {
                  const info = SERVICE_CATEGORY_INFO[categoryKey];
                  const outletCategoryServices =
                    selectedOutlet?.services.filter(
                      (s) => inferServiceCategory(s) === categoryKey
                    ) ?? [];
                  const minPrice =
                    outletCategoryServices.length > 0
                      ? Math.min(...outletCategoryServices.map((s) => s.price))
                      : null;
                  const unitSuffix = categoryKey === 'kiloan' ? 'kg' : 'pcs';
                  const isCategoryActive = selectedCategory === categoryKey;
                  const CategoryIcon =
                    categoryKey === 'kiloan'
                      ? Scale
                      : categoryKey === 'satuan'
                        ? Shirt
                        : Sparkles;

                  return (
                    <div
                      key={categoryKey}
                      className={`rounded-xl border transition-colors ${
                        isCategoryActive
                          ? 'border-[#00A8E8] bg-sky-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectCategory(categoryKey)}
                        className="w-full text-left p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                isCategoryActive
                                  ? 'bg-[#00A8E8] text-white'
                                  : 'bg-slate-100 text-[#0A3D62]'
                              }`}
                            >
                              <CategoryIcon className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-bold text-[#0A3D62]">
                                  {info.label}
                                </p>
                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium">
                                  {info.unitLabel}
                                </span>
                                {outletCategoryServices.some((s) =>
                                  isExpressService(s)
                                ) && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                                    <Zap className="w-3 h-3 text-amber-600" />
                                    <span>Tersedia Ekspres</span>
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">
                                {info.tagline}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {minPrice !== null && (
                              <span className="text-xs sm:text-sm font-bold text-[#0A3D62] tabular-nums">
                                Mulai {formatRupiah(minPrice)}/{unitSuffix}
                              </span>
                            )}
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                                isCategoryActive
                                  ? 'bg-[#00A8E8] border-[#00A8E8] text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isCategoryActive && (
                                <Check className="w-3.5 h-3.5" />
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-lg bg-white/90 border border-slate-200/80 p-3 space-y-2">
                          <p className="text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-700">
                              Cocok untuk:{' '}
                            </span>
                            {info.suitableFor}
                          </p>
                          <div className="space-y-1">
                            <p className="text-[11px] font-semibold text-[#0A3D62]">
                              Layanan yang didapatkan:
                            </p>
                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                              {info.includedServices.map((item) => (
                                <li
                                  key={item}
                                  className="flex items-start gap-1.5 text-[11px] text-slate-600"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{item}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </button>

                      {isCategoryActive && outletCategoryServices.length > 0 && (
                        <div className="px-4 pb-4 pt-1 border-t border-sky-200/70 space-y-2">
                          <p className="text-xs font-semibold text-[#0A3D62] pt-2">
                            Pilih Paket {info.label} — {selectedOutlet?.name}
                          </p>
                          <div className="space-y-2">
                            {outletCategoryServices.map((svc) => {
                              const active = svc.id === serviceId;
                              const express = isExpressService(svc);
                              return (
                                <button
                                  key={svc.id}
                                  type="button"
                                  onClick={() => setServiceId(svc.id)}
                                  className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-3 border transition-colors ${
                                    active
                                      ? 'border-[#0A3D62] bg-white shadow-xs'
                                      : express
                                        ? 'border-amber-200/90 bg-amber-50/40 hover:bg-amber-50/70'
                                        : 'border-slate-200 bg-white/80 hover:bg-white'
                                  }`}
                                >
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-sm font-semibold text-slate-900">
                                        {svc.name}
                                      </p>
                                      {express && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold">
                                          <Zap className="w-3 h-3 text-amber-600" />
                                          <span>Ekspres</span>
                                        </span>
                                      )}
                                    </div>
                                    {svc.description && (
                                      <p className="text-xs text-slate-600 mt-0.5">
                                        {svc.description}
                                      </p>
                                    )}
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      Estimasi selesai {svc.estimatedHours} jam
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-sm font-bold text-[#0A3D62] tabular-nums">
                                      {formatRupiah(svc.price)}/{svc.unit}
                                    </span>
                                    <span
                                      className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                                        active
                                          ? 'bg-[#0A3D62] border-[#0A3D62] text-white'
                                          : 'border-slate-300 bg-white'
                                      }`}
                                    >
                                      {active && (
                                        <Check className="w-3.5 h-3.5" />
                                      )}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="customer-name"
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-1.5"
              >
                <User className="w-4 h-4 text-slate-400" />
                <span>Nama Lengkap</span>
              </label>
              <input
                id="customer-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Contoh: Raka Pratama"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
              />
            </div>

            <div>
              <label
                htmlFor="customer-wa"
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-1.5"
              >
                <Phone className="w-4 h-4 text-slate-400" />
                <span>Nomor WhatsApp</span>
              </label>
              <input
                id="customer-wa"
                type="tel"
                value={customerWhatsapp}
                onChange={(e) => setCustomerWhatsapp(e.target.value)}
                placeholder="6281234567890"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="pickup-address"
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-1.5"
            >
              <MapPin className="w-4 h-4 text-slate-400" />
              <span>Alamat Penjemputan</span>
            </label>
            <textarea
              id="pickup-address"
              rows={2}
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Nama jalan, nomor rumah/apartemen, patokan..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
            />
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <CalendarClock className="w-4 h-4 text-[#00A8E8]" />
                <span>Jadwal Penjemputan</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <IndonesianCalendarPicker
                    id="pickup-date-picker"
                    label="Tanggal, Bulan & Tahun"
                    value={pickupDate}
                    minDate={todayDate}
                    todayDate={todayDate}
                    onChange={(nextDate) => {
                      setPickupDate(nextDate);
                      if (nextDate && deliveryDate && deliveryDate < nextDate) {
                        setDeliveryDate(nextDate);
                      }
                    }}
                  />
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="pickup-schedule"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Jam Penjemputan
                  </label>
                  <select
                    id="pickup-schedule"
                    value={pickupTimeSlot}
                    onChange={(e) => setPickupTimeSlot(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                  >
                    {SCHEDULE_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <Truck className="w-4 h-4 text-[#00A8E8]" />
                <span>Jadwal Pengiriman</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <IndonesianCalendarPicker
                    id="delivery-date-picker"
                    label="Tanggal, Bulan & Tahun"
                    value={deliveryDate}
                    minDate={pickupDate || todayDate}
                    todayDate={todayDate}
                    onChange={setDeliveryDate}
                  />
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="delivery-schedule"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Jam Pengiriman
                  </label>
                  <select
                    id="delivery-schedule"
                    value={deliveryTimeSlot}
                    onChange={(e) => setDeliveryTimeSlot(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                  >
                    {SCHEDULE_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="promo-code"
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-800 mb-1.5"
              >
                <Tag className="w-4 h-4 text-slate-400" />
                <span>Kode Promo (Opsional)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="promo-code"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="HEMAT50"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                />
                {!promoApplied && (
                  <button
                    type="button"
                    onClick={() => setPromoCode('HEMAT50')}
                    className="min-h-[44px] px-3.5 rounded-xl border border-[#00A8E8] text-[#0A3D62] text-xs font-semibold whitespace-nowrap shrink-0 hover:bg-sky-50 transition-colors"
                  >
                    Pakai HEMAT50
                  </button>
                )}
              </div>
              {promoApplied && (
                <p className="text-xs text-emerald-700 mt-1.5 font-medium">
                  Promo HEMAT50 aktif: Diskon Ongkir Rp 10.000 transaksi pertama
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="order-notes"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Catatan untuk Mitra (Opsional)
              </label>
              <input
                id="order-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Misal: Pisahkan pakaian putih atau alergi pewangi kuat"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0A3D62]">
            Ringkasan Penjemputan
          </h3>

          <div className="space-y-3 text-sm border-b border-slate-100 pb-4">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Mitra Laundry</span>
              <span className="font-semibold text-slate-900 text-right">
                {selectedOutlet?.name}
              </span>
            </div>
            {selectedService && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Layanan Dipilih</span>
                <span className="font-semibold text-slate-900 text-right">
                  {SERVICE_CATEGORY_INFO[selectedCategory].label} ·{' '}
                  {selectedService.name} ({formatRupiah(selectedService.price)}/
                  {selectedService.unit})
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Jadwal Jemput</span>
              <span className="font-semibold text-slate-900 text-right tabular-nums">
                {formatScheduleDate(pickupDate)}, {pickupTimeSlot}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Jadwal Pengiriman</span>
              <span className="font-semibold text-slate-900 text-right tabular-nums">
                {formatScheduleDate(deliveryDate)}, {deliveryTimeSlot}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Ongkos Kirim</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatRupiah(selectedOutlet?.shippingFee ?? 8000)}
              </span>
            </div>
            {promoApplied && (
              <div className="flex justify-between gap-2 text-emerald-700">
                <span>Diskon Ongkir (HEMAT50)</span>
                <span className="font-semibold tabular-nums">
                  -{formatRupiah(Math.min(10000, selectedOutlet?.shippingFee ?? 8000))}
                </span>
              </div>
            )}
          </div>

          <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs text-slate-600 leading-relaxed">
            <div className="flex items-center gap-1.5 font-semibold text-[#0A3D62]">
              <Sparkles className="w-4 h-4 text-[#00A8E8]" />
              <span>Cara Kerja Tagihan & Escrow</span>
            </div>
            <p>
              1. Kurir menjemput cucian Anda sesuai jadwal tanpa bayar di muka.
            </p>
            <p>
              2. Mitra menimbang berat aktual & mengirim foto bukti timbangan.
            </p>
            <p>
              3. Anda membayar via QRIS ke rekening Escrow PT Smart Laundry
              Indonesia.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium"
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] active:scale-[0.99] text-white font-semibold text-sm transition-all"
          >
            Konfirmasi Pesanan Penjemputan
          </button>
        </div>
      </form>
    </div>
  );
};
