import React, { useEffect, useState } from 'react';
import {
  Building2,
  ClipboardList,
  Home,
  Landmark,
  LayoutDashboard,
  LogIn,
  MapPin,
  PackageSearch,
  RotateCcw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  User,
  Wallet,
} from 'lucide-react';
import { AdminMode, AdminTab } from './components/AdminMode';
import { CustomerMode, CustomerTab } from './components/CustomerMode';
import { LoginModal } from './components/LoginModal';
import { PartnerMode, PartnerTab } from './components/PartnerMode';
import { ShareLinkModal } from './components/ShareLinkModal';
import { LaundryProvider, useLaundryStore } from './store/LaundryContext';
import { UserRole } from './types';

const ROLE_OPTIONS: {
  key: UserRole;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    key: 'customer',
    label: 'Mode Pelanggan',
    shortLabel: 'Pelanggan',
    icon: User,
  },
  {
    key: 'partner',
    label: 'Mode Mitra Laundry',
    shortLabel: 'Mitra Laundry',
    icon: Store,
  },
  {
    key: 'admin',
    label: 'Mode Super Admin',
    shortLabel: 'Super Admin',
    icon: ShieldCheck,
  },
];

function resolvePortalConfig(): { initialRole: UserRole; simulationMode: boolean } {
  if (typeof window === 'undefined') {
    return { initialRole: 'customer', simulationMode: false };
  }
  const params = new URLSearchParams(window.location.search);
  const mode = (params.get('mode') || params.get('role') || '').toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const simulationMode =
    params.get('simulasi') === '1' || params.get('demo') === '1';

  let initialRole: UserRole = 'customer';
  if (
    mode === 'owner' ||
    mode === 'admin' ||
    path.startsWith('/owner') ||
    path.startsWith('/admin') ||
    hash === '#owner'
  ) {
    initialRole = 'admin';
  } else if (
    mode === 'mitra' ||
    mode === 'partner' ||
    path.startsWith('/mitra') ||
    hash === '#mitra'
  ) {
    initialRole = 'partner';
  }

  return { initialRole, simulationMode };
}

const AppContent: React.FC = () => {
  const { state, authSession, logout, resetDemoData } = useLaundryStore();
  const [portalConfig, setPortalConfig] = useState(resolvePortalConfig);
  const [role, setRole] = useState<UserRole>(() => resolvePortalConfig().initialRole);
  const [customerTab, setCustomerTab] = useState<CustomerTab>('beranda');
  const [partnerTab, setPartnerTab] = useState<PartnerTab>('ringkasan');
  const [adminTab, setAdminTab] = useState<AdminTab>('keuangan');
  const [toast, setToast] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginModalTab, setLoginModalTab] = useState<'customer' | 'partner'>(
    'customer'
  );

  const openLoginModal = (tab: 'customer' | 'partner' = 'customer') => {
    setLoginModalTab(tab);
    setShowLoginModal(true);
  };

  const handleLoginSuccess = (
    loggedRole: 'customer' | 'partner',
    message: string
  ) => {
    setRole(loggedRole);
    if (loggedRole === 'customer' && role !== 'customer') {
      setCustomerTab('beranda');
    } else if (loggedRole === 'partner') {
      setPartnerTab('ringkasan');
    }
    setShowLoginModal(false);
    setToast(message);
  };

  const handleLogoutSuccess = () => {
    logout();
    if (role === 'partner') {
      setRole('customer');
      setCustomerTab('beranda');
    }
    setShowLoginModal(false);
    setToast('Anda telah keluar dari akun.');
  };

  const isSimulationMode = portalConfig.simulationMode;

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () =>
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  useEffect(() => {
    const modeSlug =
      role === 'admin' ? 'owner' : role === 'partner' ? 'mitra' : 'pelanggan';
    const url = new URL(window.location.href);
    url.searchParams.set('mode', modeSlug);
    if (isSimulationMode) {
      url.searchParams.set('simulasi', '1');
    } else {
      url.searchParams.delete('simulasi');
    }
    window.history.replaceState({}, '', url.toString());
  }, [role, isSimulationMode]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeCustomerOrdersCount = state.orders.filter(
    (o) => o.status !== 'SELESAI'
  ).length;
  const pendingWeighCount = state.orders.filter(
    (o) => o.status === 'MENUNGGU_JEMPUT'
  ).length;
  const readySettleCount = state.orders.filter(
    (o) => o.status === 'SELESAI' && o.paymentStatus === 'PAID_ESCROW'
  ).length;

  const handleQuickPrimaryAction = () => {
    if (role === 'customer') {
      setCustomerTab('pesan');
    } else if (role === 'partner') {
      setPartnerTab('pesanan');
    } else {
      setAdminTab('transaksi');
    }
  };

  const toggleSimulationMode = () => {
    setPortalConfig((prev) => ({
      ...prev,
      simulationMode: !prev.simulationMode,
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Compact Top Bar (<= 56px) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (role === 'customer') setCustomerTab('beranda');
              else if (role === 'partner') setPartnerTab('ringkasan');
              else setAdminTab('keuangan');
            }}
            className="text-base sm:text-lg font-extrabold tracking-tight text-[#0A3D62] whitespace-nowrap shrink-0 font-display"
          >
            Smart Laundry Indonesia
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {role === 'customer' && (
              <>
                <button
                  type="button"
                  onClick={() => setCustomerTab('beranda')}
                  className={`inline-flex items-center gap-1.5 hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    customerTab === 'beranda' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 text-[#00A8E8]" />
                  <span>Cari Outlet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('pesan')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    customerTab === 'pesan' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Pesan Jemput
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('lacak')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    customerTab === 'lacak' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Lacak & QRIS
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('profil')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    customerTab === 'profil' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Profil
                </button>
              </>
            )}

            {role === 'partner' && (
              <>
                <button
                  type="button"
                  onClick={() => setPartnerTab('ringkasan')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    partnerTab === 'ringkasan' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Ringkasan Dompet
                </button>
                <button
                  type="button"
                  onClick={() => setPartnerTab('pesanan')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    partnerTab === 'pesanan' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Pesanan Masuk
                </button>
                <button
                  type="button"
                  onClick={() => setPartnerTab('outlet')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    partnerTab === 'outlet' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Info Outlet
                </button>
              </>
            )}

            {role === 'admin' && (
              <>
                <button
                  type="button"
                  onClick={() => setAdminTab('keuangan')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    adminTab === 'keuangan' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Keuangan & Escrow
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('transaksi')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    adminTab === 'transaksi' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Settlement Mitra
                </button>
                <button
                  type="button"
                  onClick={() => setAdminTab('mitra')}
                  className={`hover:text-[#0A3D62] hover:underline whitespace-nowrap shrink-0 ${
                    adminTab === 'mitra' ? 'text-[#0A3D62] font-semibold' : ''
                  }`}
                >
                  Manajemen Mitra
                </button>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                openLoginModal(
                  authSession?.role === 'partner' || role === 'partner'
                    ? 'partner'
                    : 'customer'
                )
              }
              aria-label={authSession ? 'Kelola akun login' : 'Masuk akun Customer atau Mitra'}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                authSession
                  ? 'border-sky-200 bg-sky-50/80 hover:bg-sky-100 text-[#0A3D62]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-[#0A3D62]'
              }`}
            >
              {authSession ? (
                <>
                  {authSession.role === 'partner' ? (
                    <Store className="w-3.5 h-3.5 text-[#00A8E8] shrink-0" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-[#00A8E8] shrink-0" />
                  )}
                  <span className="max-w-[90px] sm:max-w-[140px] truncate">
                    {authSession.role === 'partner'
                      ? authSession.outletName
                      : authSession.name.split(' ')[0]}
                  </span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5 text-[#00A8E8] shrink-0" />
                  <span>Masuk</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              aria-label="Bagikan link aplikasi"
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0A3D62] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[#00A8E8]" />
              <span className="hidden sm:inline">Bagikan</span>
            </button>
            <button
              type="button"
              onClick={handleQuickPrimaryAction}
              className="hidden sm:inline-flex items-center justify-center min-h-[38px] px-4 py-1.5 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              {role === 'customer'
                ? 'Pesan Laundry'
                : role === 'partner'
                  ? 'Kelola Order'
                  : 'Cek Settlement'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main id="top" className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-24">
        {/* Simulation Switcher shown ONLY when ?simulasi=1 is active, otherwise isolated portal context */}
        {isSimulationMode ? (
          <section
            aria-label="Simulasi Peran Pengguna"
            className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div
              role="tablist"
              aria-label="Pilih Peran Simulasi"
              className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-2xl w-full sm:w-auto"
            >
              {ROLE_OPTIONS.map((item) => {
                const Icon = item.icon;
                const active = role === item.key;
                return (
                  <button
                    key={item.key}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setRole(item.key)}
                    className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all ${
                      active
                        ? 'bg-[#0A3D62] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-4 text-xs text-slate-500">
              <button
                type="button"
                onClick={toggleSimulationMode}
                className="text-[#0A3D62] hover:underline font-semibold whitespace-nowrap"
              >
                Kunci ke Portal Ini
              </button>
              <button
                type="button"
                onClick={() => {
                  resetDemoData();
                  setToast('Data simulasi dikembalikan ke kondisi awal.');
                }}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0A3D62] font-medium whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo</span>
              </button>
            </div>
          </section>
        ) : (
          role !== 'customer' && (
            <div className="mb-5 flex items-center justify-between gap-4 text-xs text-slate-500 pb-3 border-b border-slate-200/80">
              <span>
                {role === 'partner'
                  ? 'Portal Resmi Mitra Outlet · Smart Laundry Indonesia'
                  : 'Portal Owner & Super Admin · PT Smart Laundry Indonesia'}
              </span>
              <div className="flex items-center gap-4 shrink-0">
                {role === 'admin' && (
                  <button
                    type="button"
                    onClick={toggleSimulationMode}
                    className="text-[#00A8E8] hover:underline font-semibold whitespace-nowrap"
                  >
                    Buka Mode Simulasi 3 Peran
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    resetDemoData();
                    setToast('Data dikembalikan ke kondisi awal.');
                  }}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0A3D62] font-medium whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Data</span>
                </button>
              </div>
            </div>
          )
        )}

        {/* Active Role Content */}
        {role === 'customer' && (
          <CustomerMode
            activeTab={customerTab}
            onTabChange={setCustomerTab}
            onNotify={setToast}
            onOpenLogin={openLoginModal}
          />
        )}

        {role === 'partner' && (
          <PartnerMode
            activeTab={partnerTab}
            onTabChange={setPartnerTab}
            onNotify={setToast}
            onOpenLogin={openLoginModal}
            onLogout={handleLogoutSuccess}
          />
        )}

        {role === 'admin' && (
          <AdminMode
            activeTab={adminTab}
            onTabChange={setAdminTab}
            onNotify={setToast}
          />
        )}

        {/* Quiet Footer */}
        <footer className="mt-12 pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            © 2026 PT Smart Laundry Indonesia. Seluruh hak cipta dilindungi.
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => openLoginModal('customer')}
              className="inline-flex items-center gap-1.5 text-[#0A3D62] hover:underline font-semibold"
            >
              <LogIn className="w-3.5 h-3.5 text-[#00A8E8]" />
              <span>Masuk Customer / Mitra</span>
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="inline-flex items-center gap-1.5 text-[#0A3D62] hover:underline font-semibold"
            >
              <Share2 className="w-3.5 h-3.5 text-[#00A8E8]" />
              <span>Bagikan Link Aplikasi</span>
            </button>
            <span>
              Sinkronisasi real-time antar peran aktif melalui penyimpanan lokal.
            </span>
          </div>
        </footer>
      </main>

      {showLoginModal && (
        <LoginModal
          initialTab={loginModalTab}
          onClose={() => setShowLoginModal(false)}
          onLoginSuccess={handleLoginSuccess}
          onLogoutSuccess={handleLogoutSuccess}
        />
      )}

      {showShareModal && (
        <ShareLinkModal
          currentRole={role}
          onClose={() => setShowShareModal(false)}
          onNotify={setToast}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] bg-[#0A3D62] text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-xl flex items-center justify-between gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-sky-200 hover:text-white text-xs font-bold shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar (Mobile-First Thumb Zone) */}
      <nav
        aria-label="Navigasi Bawah"
        className="fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="max-w-3xl mx-auto h-full">
          {role === 'customer' && (
            <div className="grid grid-cols-4 h-full">
              <BottomNavItem
                icon={Home}
                label="Beranda"
                active={customerTab === 'beranda'}
                onClick={() => setCustomerTab('beranda')}
              />
              <BottomNavItem
                icon={ShoppingBag}
                label="Pesan"
                active={customerTab === 'pesan'}
                onClick={() => setCustomerTab('pesan')}
              />
              <BottomNavItem
                icon={PackageSearch}
                label="Lacak"
                count={activeCustomerOrdersCount}
                active={customerTab === 'lacak'}
                onClick={() => setCustomerTab('lacak')}
              />
              <BottomNavItem
                icon={User}
                label="Profil"
                active={customerTab === 'profil'}
                onClick={() => setCustomerTab('profil')}
              />
            </div>
          )}

          {role === 'partner' && (
            <div className="grid grid-cols-3 h-full">
              <BottomNavItem
                icon={LayoutDashboard}
                label="Ringkasan"
                active={partnerTab === 'ringkasan'}
                onClick={() => setPartnerTab('ringkasan')}
              />
              <BottomNavItem
                icon={ClipboardList}
                label="Pesanan"
                count={pendingWeighCount}
                active={partnerTab === 'pesanan'}
                onClick={() => setPartnerTab('pesanan')}
              />
              <BottomNavItem
                icon={MapPin}
                label="Info Outlet"
                active={partnerTab === 'outlet'}
                onClick={() => setPartnerTab('outlet')}
              />
            </div>
          )}

          {role === 'admin' && (
            <div className="grid grid-cols-3 h-full">
              <BottomNavItem
                icon={Landmark}
                label="Keuangan"
                active={adminTab === 'keuangan'}
                onClick={() => setAdminTab('keuangan')}
              />
              <BottomNavItem
                icon={Wallet}
                label="Settlement"
                count={readySettleCount}
                active={adminTab === 'transaksi'}
                onClick={() => setAdminTab('transaksi')}
              />
              <BottomNavItem
                icon={Building2}
                label="Mitra"
                active={adminTab === 'mitra'}
                onClick={() => setAdminTab('mitra')}
              />
            </div>
          )}
        </div>
      </nav>
    </div>
  );
};

interface BottomNavItemProps {
  icon: React.FC<{ className?: string }>;
  label: string;
  active: boolean;
  count?: number;
  onClick: () => void;
}

const BottomNavItem: React.FC<BottomNavItemProps> = ({
  icon: Icon,
  label,
  active,
  count,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-2 transition-colors relative ${
        active ? 'text-[#0A3D62]' : 'text-slate-500 hover:text-slate-800'
      }`}
    >
      <div className="relative">
        <Icon
          className={`w-5 h-5 ${active ? 'text-[#00A8E8]' : 'text-current'}`}
        />
        {typeof count === 'number' && count > 0 && (
          <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#0A3D62] text-white text-[10px] font-bold leading-4 text-center tabular-nums">
            {count}
          </span>
        )}
      </div>
      <span
        className={`text-[11px] leading-tight whitespace-nowrap ${
          active ? 'font-bold text-[#0A3D62]' : 'font-medium'
        }`}
      >
        {label}
      </span>
    </button>
  );
};

export const App: React.FC = () => {
  return (
    <LaundryProvider>
      <AppContent />
    </LaundryProvider>
  );
};

export default App;
