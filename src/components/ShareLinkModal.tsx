import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  Share2,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { UserRole } from '../types';

interface ShareLinkModalProps {
  currentRole: UserRole;
  onClose: () => void;
  onNotify: (message: string) => void;
}

interface ShareTarget {
  id: string;
  title: string;
  description: string;
  url: string;
  shareMessage: string;
  icon: React.FC<{ className?: string }>;
}

function copyTextFallback(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  currentRole,
  onClose,
  onNotify,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const shareTargets = useMemo<ShareTarget[]>(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://smartlaundry.id/';

    const makeUrl = (params: Record<string, string>) => {
      const url = new URL(base);
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.set(key, value);
      });
      return url.toString();
    };

    const items: ShareTarget[] = [
      {
        id: 'customer',
        title: 'Link Aplikasi Pelanggan',
        description:
          'Bagikan ke pelanggan untuk pesan Laundry Kiloan, Satuan, Dry Cleaning & cek lokasi outlet.',
        url: makeUrl({ mode: 'pelanggan' }),
        shareMessage:
          'Pesan laundry praktis dengan bukti timbangan transparan & QRIS Escrow di Smart Laundry Indonesia:',
        icon: User,
      },
      {
        id: 'partner',
        title: 'Link Portal Mitra Outlet',
        description:
          'Bagikan ke pemilik/staf mitra laundry untuk menerima order, input timbangan & tarik saldo.',
        url: makeUrl({ mode: 'mitra' }),
        shareMessage:
          'Akses Portal Mitra Outlet Smart Laundry Indonesia untuk kelola pesanan & timbangan:',
        icon: Store,
      },
      {
        id: 'simulasi',
        title: 'Link Mode Simulasi (3 Peran)',
        description:
          'Menampilkan pengalih mode Pelanggan, Mitra, dan Super Admin dalam satu tautan.',
        url: makeUrl({ mode: 'pelanggan', simulasi: '1' }),
        shareMessage:
          'Lihat simulasi lengkap Smart Laundry Indonesia (Pelanggan, Mitra & Admin):',
        icon: Link2,
      },
    ];

    if (currentRole === 'admin') {
      items.push({
        id: 'owner',
        title: 'Link Portal Owner / Super Admin',
        description:
          'Tautan khusus manajemen escrow, settlement mitra, dan pendaftaran outlet baru.',
        url: makeUrl({ mode: 'owner' }),
        shareMessage: 'Akses Portal Owner Smart Laundry Indonesia:',
        icon: ShieldCheck,
      });
    }

    return items;
  }, [currentRole]);

  const primaryTarget =
    shareTargets.find((item) =>
      currentRole === 'partner'
        ? item.id === 'partner'
        : currentRole === 'admin'
          ? item.id === 'owner'
          : item.id === 'customer'
    ) ?? shareTargets[0];

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async (target: ShareTarget) => {
    let success = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(target.url);
        success = true;
      } catch {
        success = copyTextFallback(target.url);
      }
    } else {
      success = copyTextFallback(target.url);
    }

    if (success) {
      setCopiedId(target.id);
      onNotify(`${target.title} berhasil disalin.`);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === target.id ? null : prev));
      }, 2000);
    } else {
      onNotify('Silakan salin tautan langsung dari kotak alamat.');
    }
  };

  const handleNativeShare = async (target: ShareTarget) => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: 'Smart Laundry Indonesia',
        text: target.shareMessage,
        url: target.url,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <Share2 className="w-5 h-5 text-[#0A3D62]" />
            <div>
              <h2
                id="share-modal-title"
                className="text-base font-bold text-[#0A3D62]"
              >
                Bagikan Tautan Aplikasi
              </h2>
              <p className="text-xs text-slate-500">
                Salin atau kirim link langsung ke pelanggan maupun mitra.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal bagikan link"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          {canNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare(primaryTarget)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0A3D62] hover:bg-[#072C47] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Bagikan {primaryTarget.title} Sekarang</span>
            </button>
          )}

          <div className="space-y-3">
            {shareTargets.map((target) => {
              const Icon = target.icon;
              const isCopied = copiedId === target.id;
              const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
                `${target.shareMessage} ${target.url}`
              )}`;

              return (
                <div
                  key={target.id}
                  className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#0A3D62] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0A3D62]">
                        {target.title}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {target.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      readOnly
                      value={target.url}
                      aria-label={target.title}
                      onClick={(e) => e.currentTarget.select()}
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopy(target)}
                        className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                          isCopied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#00A8E8] hover:bg-[#0092CA] text-white'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Salin</span>
                          </>
                        )}
                      </button>

                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 py-2 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WA</span>
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
