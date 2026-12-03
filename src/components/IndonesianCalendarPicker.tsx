import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  INDONESIAN_MONTHS,
  formatScheduleDate,
  getDaysInMonth,
} from '../utils/formatters';

const SHORT_INDONESIAN_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

interface IndonesianCalendarPickerProps {
  id: string;
  label: string;
  value: string; // YYYY-MM-DD
  minDate: string; // YYYY-MM-DD
  todayDate: string; // YYYY-MM-DD (WIB)
  onChange: (nextValue: string) => void;
}

function parseIsoDate(dateStr: string, fallbackYear: number) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : fallbackYear,
    month: Number.isFinite(m) && m >= 1 && m <= 12 ? m : 1,
    day: Number.isFinite(d) && d >= 1 && d <= 31 ? d : 1,
  };
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const IndonesianCalendarPicker: React.FC<IndonesianCalendarPickerProps> = ({
  id,
  label,
  value,
  minDate,
  todayDate,
  onChange,
}) => {
  const todayParts = parseIsoDate(todayDate, 2026);
  const selectedParts = parseIsoDate(value, todayParts.year);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(selectedParts.year);
  const [viewMonth, setViewMonth] = useState(selectedParts.month);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const parsed = parseIsoDate(value, todayParts.year);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }, [value, todayParts.year]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
  const daysInCurrentMonth = getDaysInMonth(viewYear, viewMonth);
  const yearOptions = [todayParts.year, todayParts.year + 1, todayParts.year + 2];

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => Math.max(todayParts.year, y - 1));
      if (viewYear > todayParts.year) setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => Math.min(todayParts.year + 2, y + 1));
      if (viewYear < todayParts.year + 2) setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells: Array<{ day: number | null; iso: string | null; isSunday: boolean }> = [];
  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ day: null, iso: null, isSunday: i % 7 === 0 });
  }
  for (let d = 1; d <= daysInCurrentMonth; d++) {
    const colIndex = (firstWeekday + d - 1) % 7;
    cells.push({
      day: d,
      iso: toIsoDate(viewYear, viewMonth, d),
      isSunday: colIndex === 0,
    });
  }

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-slate-600 mb-1"
      >
        {label}
      </label>

      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#00A8E8] text-left flex items-center justify-between gap-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00A8E8] transition-colors"
      >
        <span className="font-medium text-slate-900 truncate">
          {formatScheduleDate(value, true)}
        </span>
        <Calendar className="w-4 h-4 text-[#00A8E8] shrink-0" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Kalender Indonesia - ${label}`}
          className="absolute left-0 top-full mt-2 z-40 w-[300px] sm:w-[320px] rounded-2xl bg-white border border-slate-200 shadow-xl p-3.5 space-y-3"
        >
          {/* Month / Year Navigation */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 flex-1 justify-center">
              <select
                aria-label="Pilih bulan"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0A3D62] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
              >
                {INDONESIAN_MONTHS.map((name, idx) => (
                  <option key={name} value={idx + 1}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih tahun"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0A3D62] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#00A8E8]"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers (Kalender Indonesia: Min - Sab) */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {SHORT_INDONESIAN_DAYS.map((dayName, idx) => (
              <div
                key={dayName}
                className={`text-[11px] font-bold py-1 ${
                  idx === 0 ? 'text-rose-600' : 'text-slate-500'
                }`}
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* Calendar Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {cells.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="h-9" />;
              }

              const isDisabled = cell.iso < minDate;
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayDate;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(cell.iso!);
                    setOpen(false);
                  }}
                  aria-label={formatScheduleDate(cell.iso, true)}
                  aria-pressed={isSelected}
                  className={`h-9 rounded-lg text-xs font-semibold tabular-nums transition-colors relative flex items-center justify-center ${
                    isSelected
                      ? 'bg-[#0A3D62] text-white'
                      : isDisabled
                        ? 'text-slate-300 cursor-not-allowed'
                        : cell.isSunday
                          ? 'text-rose-600 hover:bg-rose-50'
                          : 'text-slate-800 hover:bg-sky-50'
                  } ${
                    isToday && !isSelected
                      ? 'ring-1 ring-[#00A8E8] bg-sky-50/70'
                      : ''
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-500">Kalender WIB (Indonesia)</span>
            <div className="flex items-center gap-2">
              {todayDate >= minDate && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(todayDate);
                    setOpen(false);
                  }}
                  className="font-semibold text-[#00A8E8] hover:underline"
                >
                  Hari Ini
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="font-semibold text-slate-600 hover:text-slate-900"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
