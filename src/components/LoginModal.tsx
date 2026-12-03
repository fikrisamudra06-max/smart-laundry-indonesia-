import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Phone,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { useLaundryStore } from '../store/LaundryContext';

interface LoginModalProps {
  initialTab?: 'customer' | 'partner';
  onClose: () => void;
  onLoginSuccess: (role: 'customer' | 'partner', message: string) => void;
  onLogoutSuccess: () => void;
}

const DEMO_PARTNER_PIN = '123456';

function normalizeIndonesianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  initialTab = 'customer',
  onClose,
  onLoginSuccess,
  onLogoutSuccess,
}) => {
  const { state, authSession, loginAsCustomer, loginAsPartner, logout } =
    useLaundryStore();

  const [activeTab, setActiveTab] = useState<'customer' | 'partner'>(initialTab);

  // Customer form state
  const [customerName, setCustomerName] = useState(
    authSession?.role === 'customer' ? authSession.name : ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    authSession?.role === 'customer' ? authSession.phone : ''
  );

  // Partner form state
  const [selectedOutletId, setSelectedOutletId] = useState<string>(
    authSession?.role === 'partner'
      ? authSession.outletId
      : (state.outlets[0]?.id ?? '')
  );
  const selectedOutlet =
    state.outlets.find((o) => o.id === selectedOutletId) ?? state.outlets[0];
  const [partnerPhone, setPartnerPhone] = useState<string>(
    selectedOutlet?.phone ?? ''
  );
  const [partnerPin, setPartnerPin] = useState<string>('');
  const [showPin, setShowPin] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTabChange = (tab: 'customer' | 'partner') => {
    setActiveTab(tab);
    setErrorMsg(null);
  };

  const handleSelectOutlet = (outletId: string) => {
    setSelectedOutletId(outletId);
    const matched = state.outlets.find((o) => o.id === outletId);
    if (matched) {
      setPartnerPhone(matched.phone);
    }
    setErrorMsg(null);
  };

  const handleQuickFillCustomer = () => {
    setCustomerName('Raka Pratama');
    setCustomerPhone('6281294501122');
    setErrorMsg(null);
  };

  const handleQuickFillPartner = () => {
    const target = selectedOutlet ?? state.outlets[0];
    if (target) {
      setSelectedOutletId(target.id);
      setPartnerPhone(target.phone);
    }
    setPartnerPin(DEMO_PARTNER_PIN);
    setErrorMsg(null);
  };

  const handleCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const normalizedPhone = normalizeIndonesianPhone(customerPhone);

    if (cleanName.length < 2) {
      setErrorMsg('Masukkan nama lengkap Anda (minimal 2 karakter).');
      return;
    }
    if (!/^628[0-9]{7,12}$/.test(normalizedPhone)) {
      setErrorMsg(
        'Nomor WhatsApp tidak valid. Gunakan format 08... atau 628... (minimal 10 digit).'
      );
      return;
    }

    loginAsCustomer(cleanName, normalizedPhone);
    onLoginSuccess(
      'customer',
      `Selamat datang, ${cleanName}! Anda berhasil masuk sebagai Customer.`
    );
  };

  const handlePartnerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedInputPhone = normalizeIndonesianPhone(partnerPhone);

    const matchedOutlet =
      state.outlets.find(
        (o) => normalizeIndonesianPhone(o.phone) === normalizedInputPhone
      ) ?? state.outlets.find((o) => o.id === selectedOutletId);

    if (!matchedOutlet) {
      setErrorMsg('Outlet mitra tidak ditemukan. Pilih outlet dari daftar.');
      return;
    }

    if (
      normalizedInputPhone &&
      normalizeIndonesianPhone(matchedOutlet.phone) !== normalizedInputPhone
    ) {
      setErrorMsg(
        'Nomor WhatsApp mitra tidak cocok dengan outlet yang dipilih.'
      );
      return;
    }

    if (partnerPin.trim() !== DEMO_PARTNER_PIN) {
      setErrorMsg(
        `PIN Mitra salah. Gunakan PIN demo "${DEMO_PARTNER_PIN}" untuk masuk.`
      );
      return;
    }

    const loggedOutlet = loginAsPartner(matchedOutlet.id);
    if (!loggedOutlet) {
      setErrorMsg('Gagal masuk ke portal mitra. Silakan coba lagi.');
      return;
    }

    onLoginSuccess(
      'partner',
      `Berhasil masuk sebagai Mitra ${loggedOutlet.name} (${loggedOutlet.ownerName}).`
    );
  };

  const handleLogout = () => {
    logout();
    onLogoutSuccess();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0A3D62] flex items-center justify-center shrink-0">
              <LogIn className="w-4 h-4 text-[#00A8E8]" />
            </div>
            <div>
              <h2
                id="login-modal-title"
                className="text-base font-bold text-[#0A3D62]"
              >
                Masuk ke Smart Laundry
              </h2>
              <p className="text-xs text-slate-500">
                Pilih akses sebagai Customer atau Mitra Laundry.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal login"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Active Session Banner */}
          {authSession && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-emerald-800">
                    {authSession.role === 'partner'
                      ? 'Sedang Masuk sebagai Mitra'
                      : 'Sedang Masuk sebagai Customer'}
                  </p>
                  <p className="text-xs font-bold text-slate-900 truncate">
                    {authSession.role === 'partner'
                      ? `${authSession.outletName} · ${authSession.ownerName}`
                      : `${authSession.name} · ${authSession.phone}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          )}

          {/* Role Switch Tabs */}
          <div
            role="tablist"
            aria-label="Pilih tipe login"
            className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'customer'}
              onClick={() => handleTabChange('customer')}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'customer'
                  ? 'bg-[#0A3D62] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span>Login Customer</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'partner'}
              onClick={() => handleTabChange('partner')}
              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                activeTab === 'partner'
                  ? 'bg-[#0A3D62] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Store className="w-4 h-4 shrink-0" />
              <span>Login Mitra</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
            >
              {errorMsg}
            </div>
          )}

          {/* Customer Login Form */}
          {activeTab === 'customer' && (
            <form onSubmit={handleCustomerSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-customer-name"
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5 text-[#00A8E8]" />
                  <span>Nama Lengkap Customer</span>
                </label>
                <input
                  id="login-customer-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Contoh: Raka Pratama"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-customer-phone"
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5 text-[#00A8E8]" />
                  <span>Nomor WhatsApp Aktif</span>
                </label>
                <input
                  id="login-customer-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="081294501122 atau 6281294501122"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                />
                <p className="text-[11px] text-slate-500">
                  Digunakan untuk mengisi otomatis data penjemputan & notifikasi timbangan.
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleQuickFillCustomer}
                  className="text-xs font-semibold text-[#00A8E8] hover:text-[#0A3D62] hover:underline"
                >
                  Isi Akun Contoh (Raka Pratama)
                </button>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk sebagai Customer</span>
              </button>
            </form>
          )}

          {/* Partner Login Form */}
          {activeTab === 'partner' && (
            <form onSubmit={handlePartnerSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-partner-outlet"
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                >
                  <Store className="w-3.5 h-3.5 text-[#00A8E8]" />
                  <span>Pilih Outlet Mitra Terdaftar</span>
                </label>
                <select
                  id="login-partner-outlet"
                  value={selectedOutletId}
                  onChange={(e) => handleSelectOutlet(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                >
                  {state.outlets.map((outlet) => (
                    <option key={outlet.id} value={outlet.id}>
                      {outlet.name} · {outlet.area} ({outlet.ownerName})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-partner-phone"
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5 text-[#00A8E8]" />
                  <span>Nomor WhatsApp Mitra</span>
                </label>
                <input
                  id="login-partner-phone"
                  type="tel"
                  required
                  value={partnerPhone}
                  onChange={(e) => {
                    setPartnerPhone(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="6281288001100"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-partner-pin"
                    className="text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#00A8E8]" />
                    <span>PIN Akses Mitra</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleQuickFillPartner}
                    className="text-[11px] font-semibold text-[#00A8E8] hover:text-[#0A3D62] hover:underline"
                  >
                    Isi PIN Demo ({DEMO_PARTNER_PIN})
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-partner-pin"
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    required
                    value={partnerPin}
                    onChange={(e) => {
                      setPartnerPin(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Masukkan 6 digit PIN (Demo: 123456)"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                  >
                    {showPin ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Akses ke manajemen order, timbangan digital, dan dompet outlet.
                  </span>
                </p>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Store className="w-4 h-4" />
                <span>Masuk sebagai Mitra Laundry</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
