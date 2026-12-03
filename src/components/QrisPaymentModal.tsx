import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, QrCode, ShieldCheck, X } from 'lucide-react';
import { Order } from '../types';
import { formatRupiah } from '../utils/formatters';

interface QrisPaymentModalProps {
  order: Order;
  onClose: () => void;
  onConfirmPayment: (orderId: string) => void;
}

function buildQrMatrix(seedText: string, size = 21): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const drawFinder = (startR: number, startC: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[startR + r][startC + c] = isBorder || isCore;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (hash >>> 24) % 2 === 0;
    }
  }

  return matrix;
}

export const QrisPaymentModal: React.FC<QrisPaymentModalProps> = ({
  order,
  onClose,
  onConfirmPayment,
}) => {
  const [processing, setProcessing] = useState(false);
  const qrMatrix = useMemo(
    () => buildQrMatrix(`${order.id}-${order.totalAmount}-SMARTLAUNDRY`),
    [order.id, order.totalAmount]
  );

  const handleConfirm = () => {
    setProcessing(true);
    window.setTimeout(() => {
      onConfirmPayment(order.id);
      setProcessing(false);
    }, 350);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qris-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#0A3D62]" />
            <h2
              id="qris-modal-title"
              className="text-base font-bold text-[#0A3D62]"
            >
              Pembayaran QRIS Escrow
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal QRIS"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between text-sm">
            <div>
              <p className="font-semibold text-slate-900">
                PT Smart Laundry Indonesia
              </p>
              <p className="text-xs text-slate-500 font-mono">
                NMID: ID1026009841223 · {order.id}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Total Tagihan</p>
              <p className="text-lg font-bold text-[#0A3D62] tabular-nums">
                {formatRupiah(order.totalAmount)}
              </p>
            </div>
          </div>

          <div className="bg-[#F8FAFC] rounded-2xl p-5 flex flex-col items-center border border-slate-200/80">
            <div className="flex items-center justify-between w-full max-w-[208px] mb-3 text-xs font-semibold text-[#0A3D62]">
              <span>QRIS</span>
              <span className="text-slate-500 font-normal">
                GPN · Bank & E-Wallet
              </span>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
              <svg
                viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                className="w-44 h-44"
                role="img"
                aria-label={`Kode QRIS untuk tagihan ${formatRupiah(order.totalAmount)}`}
              >
                <rect
                  width={qrMatrix.length}
                  height={qrMatrix.length}
                  fill="#FFFFFF"
                />
                {qrMatrix.map((row, rIdx) =>
                  row.map((filled, cIdx) =>
                    filled ? (
                      <rect
                        key={`${rIdx}-${cIdx}`}
                        x={cIdx}
                        y={rIdx}
                        width={1}
                        height={1}
                        fill="#0A3D62"
                      />
                    ) : null
                  )
                )}
              </svg>
            </div>

            <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600 text-center">
              <Lock className="w-3.5 h-3.5 text-[#00A8E8] shrink-0" />
              <span>
                Dana ditahan aman di rekening Escrow hingga cucian selesai
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-sky-50/70 rounded-xl p-3.5">
            <ShieldCheck className="w-4 h-4 text-[#0A3D62] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Dana sebesar{' '}
              <strong className="text-slate-900 tabular-nums">
                {formatRupiah(order.totalAmount)}
              </strong>{' '}
              tidak langsung masuk ke mitra, melainkan diamankan oleh PT Smart
              Laundry Indonesia sampai Anda mengonfirmasi cucian diterima.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              disabled={processing}
              onClick={handleConfirm}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#00A8E8] hover:bg-[#0092CA] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {processing
                  ? 'Memverifikasi Pembayaran...'
                  : 'Konfirmasi Pembayaran QRIS'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium text-sm transition-colors"
            >
              Bayar Nanti
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
