import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, LogOut, UtensilsCrossed, ChefHat, Calendar } from 'lucide-react';
import { Department, Employee, Shift } from '../types';
import InDeMolenLogo from './InDeMolenLogo';
import {
  CURRENT_WEEK_INFO,
  CURRENT_WEEK_NUMBER,
  addISOWeeks,
  getDateOfISOWeek,
  getDayDateInfo,
  getISOYearForWeek,
  getWeekMeta,
  MONTHS_NL
} from '../utils/weekUtils';
import { getShiftDepartment } from '../utils/accessControl';
import { formatShiftRangeDisplay } from '../utils/i18n';

interface ScheduleViewerPortalProps {
  viewer: Employee;
  employees: Employee[];
  shifts: Shift[];
  onLogout: () => void;
}

function parseStartTimeToMinutes(startTime?: string): number {
  if (!startTime) return 9999;
  const raw = startTime.trim().toLowerCase();
  if (raw === 'de hele dag' || raw === 'hele dag' || raw === 'the whole day' || raw === 'whole day') {
    return 9 * 60;
  }
  const match = raw.match(/(\d{1,2})\s*[u:]\s*(\d{2})?/i);
  if (match) {
    const h = parseInt(match[1], 10);
    const m = match[2] ? parseInt(match[2], 10) : 0;
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      return h * 60 + m;
    }
  }
  if (raw.startsWith('open')) return 10 * 60;
  return 9999;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getIsoDateForWeekDay(weekNumber: number, dayIndex: number): string {
  const year = getISOYearForWeek(weekNumber, CURRENT_WEEK_INFO.year, CURRENT_WEEK_NUMBER);
  const mon = getDateOfISOWeek(weekNumber, year);
  const target = new Date(mon.getTime() + dayIndex * 86400000);
  const y = target.getUTCFullYear();
  const m = String(target.getUTCMonth() + 1).padStart(2, '0');
  const d = String(target.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function ScheduleViewerPortal({
  viewer,
  employees,
  shifts,
  onLogout
}: ScheduleViewerPortalProps) {
  const [showZaal, setShowZaal] = useState<boolean>(true);
  const [showKeuken, setShowKeuken] = useState<boolean>(true);
  const [selectedWeek, setSelectedWeek] = useState<number>(CURRENT_WEEK_NUMBER);

  const todayIso = useMemo(() => getLocalTodayIso(), []);

  const employeeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const emp of employees) {
      map.set(emp.id, emp.name);
    }
    return map;
  }, [employees]);

  const weekMeta = useMemo(() => getWeekMeta(selectedWeek), [selectedWeek]);

  // Strictly read-only: only published shifts for the selected week are ever shown
  const weekShiftsByDay = useMemo(() => {
    const byDay: Array<{ zaal: Shift[]; keuken: Shift[] }> = Array.from({ length: 7 }, () => ({
      zaal: [],
      keuken: []
    }));

    const publishedForWeek = shifts.filter(
      (s) => s.status === 'published' && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedWeek
    );

    for (const shift of publishedForWeek) {
      if (shift.day < 0 || shift.day > 6) continue;
      const dept: Department = getShiftDepartment(shift, employees);
      if (dept === 'keuken') {
        byDay[shift.day].keuken.push(shift);
      } else {
        byDay[shift.day].zaal.push(shift);
      }
    }

    const sortShifts = (list: Shift[]) =>
      list.sort((a, b) => {
        const diff = parseStartTimeToMinutes(a.startTime) - parseStartTimeToMinutes(b.startTime);
        if (diff !== 0) return diff;
        const nameA = a.isOpenShift || a.employeeId === 'open_shift' ? 'zzz' : (employeeNameById.get(a.employeeId) || '');
        const nameB = b.isOpenShift || b.employeeId === 'open_shift' ? 'zzz' : (employeeNameById.get(b.employeeId) || '');
        return nameA.localeCompare(nameB, 'nl');
      });

    for (let i = 0; i < 7; i++) {
      sortShifts(byDay[i].zaal);
      sortShifts(byDay[i].keuken);
    }

    return byDay;
  }, [shifts, selectedWeek, employees, employeeNameById]);

  const handleToggleZaal = () => {
    if (showZaal && !showKeuken) return;
    setShowZaal((prev) => !prev);
  };

  const handleToggleKeuken = () => {
    if (showKeuken && !showZaal) return;
    setShowKeuken((prev) => !prev);
  };

  const handlePrevWeek = () => {
    setSelectedWeek((prev) => addISOWeeks(prev, -1));
  };

  const handleNextWeek = () => {
    setSelectedWeek((prev) => addISOWeeks(prev, 1));
  };

  const bothActive = showZaal && showKeuken;

  const renderDepartmentSection = (dept: Department, list: Shift[]) => {
    const isKitchen = dept === 'keuken';
    const title = isKitchen ? 'Keuken' : 'Zaal';
    const countLabel = list.length === 1 ? '1 dienst' : `${list.length} diensten`;

    return (
      <div className="flex flex-col">
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-stone-200/80">
          <div className="flex items-center gap-2">
            {isKitchen ? (
              <ChefHat size={16} className="text-amber-700 shrink-0" />
            ) : (
              <UtensilsCrossed size={16} className="text-orange-700 shrink-0" />
            )}
            <h3 className={`text-sm font-bold tracking-tight ${isKitchen ? 'text-amber-900' : 'text-orange-900'}`}>
              {title}
            </h3>
          </div>
          <span className="text-xs font-medium text-stone-500 tabular-nums">
            {countLabel}
          </span>
        </div>

        {list.length === 0 ? (
          <p className="py-3 text-sm text-stone-400">
            Geen diensten ingepland
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {list.map((shift) => {
              const isOpen = Boolean(shift.isOpenShift || shift.employeeId === 'open_shift');
              const personName = isOpen
                ? 'Open dienst'
                : employeeNameById.get(shift.employeeId) || 'Onbekend';
              const timeLabel = formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', dept);

              return (
                <li
                  key={shift.id}
                  className="py-2.5 flex items-baseline justify-between gap-3"
                >
                  <span
                    className={`text-sm sm:text-[15px] leading-snug ${
                      isOpen ? 'italic text-stone-500 font-medium' : 'font-semibold text-stone-900'
                    }`}
                  >
                    {personName}
                  </span>
                  <span className="text-sm font-semibold text-stone-700 tabular-nums shrink-0 text-right">
                    {timeLabel}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 flex flex-col antialiased font-sans">
      {/* Minimal, distraction-free header */}
      <header className="bg-white border-b border-[#E7E0D6] sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 bg-white p-1 rounded-xl border border-[#E7E0D6]">
              <InDeMolenLogo className="w-14 h-8 sm:w-16 sm:h-9" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight leading-tight">
                Planning
              </h1>
              <p className="text-xs font-medium text-stone-500 truncate">
                {viewer.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            id="btn-viewer-logout"
            className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 active:scale-[0.98] text-stone-800 text-sm font-semibold transition flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <LogOut size={16} />
            <span>Uitloggen</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Two Primary Department Buttons: Zaal & Keuken */}
        <section aria-label="Afdeling kiezen" className="grid grid-cols-2 gap-3">
          <button
            type="button"
            id="btn-viewer-toggle-zaal"
            aria-pressed={showZaal}
            onClick={handleToggleZaal}
            className={`min-h-[60px] px-4 py-3.5 rounded-2xl border-2 text-base sm:text-lg font-bold tracking-tight transition flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.98] ${
              showZaal
                ? 'bg-orange-600 border-orange-600 text-white shadow-sm'
                : 'bg-white border-[#E7E0D6] text-stone-600 hover:border-orange-300 hover:text-stone-900'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                showZaal
                  ? 'bg-white/20 border-white/60 text-white'
                  : 'border-stone-300 bg-stone-50 text-transparent'
              }`}
              aria-hidden="true"
            >
              <Check size={14} strokeWidth={3} />
            </span>
            <UtensilsCrossed size={18} className="shrink-0" />
            <span>Zaal</span>
          </button>

          <button
            type="button"
            id="btn-viewer-toggle-keuken"
            aria-pressed={showKeuken}
            onClick={handleToggleKeuken}
            className={`min-h-[60px] px-4 py-3.5 rounded-2xl border-2 text-base sm:text-lg font-bold tracking-tight transition flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.98] ${
              showKeuken
                ? 'bg-amber-700 border-amber-700 text-white shadow-sm'
                : 'bg-white border-[#E7E0D6] text-stone-600 hover:border-amber-400 hover:text-stone-900'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                showKeuken
                  ? 'bg-white/20 border-white/60 text-white'
                  : 'border-stone-300 bg-stone-50 text-transparent'
              }`}
              aria-hidden="true"
            >
              <Check size={14} strokeWidth={3} />
            </span>
            <ChefHat size={18} className="shrink-0" />
            <span>Keuken</span>
          </button>
        </section>

        {/* Simple Week Selector */}
        <section
          aria-label="Week kiezen"
          className="bg-white border border-[#E7E0D6] rounded-2xl p-2.5 sm:p-3 flex items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={handlePrevWeek}
            id="btn-viewer-prev-week"
            aria-label="Vorige week"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl hover:bg-stone-100 active:scale-95 text-stone-700 font-semibold text-sm flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <ChevronLeft size={20} />
            <span className="hidden sm:inline">Vorige</span>
          </button>

          <div className="text-center min-w-0 flex-1 px-1">
            <div className="flex items-center justify-center gap-1.5 text-sm sm:text-base font-extrabold text-stone-900 tabular-nums">
              <Calendar size={15} className="text-orange-600 shrink-0" />
              <span>Week {selectedWeek}</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 font-medium truncate">
              {weekMeta.dateRange}
            </p>
            {selectedWeek !== CURRENT_WEEK_NUMBER && (
              <button
                type="button"
                onClick={() => setSelectedWeek(CURRENT_WEEK_NUMBER)}
                className="mt-1 text-xs font-bold text-orange-700 hover:text-orange-800 underline underline-offset-2 cursor-pointer"
              >
                Terug naar deze week
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleNextWeek}
            id="btn-viewer-next-week"
            aria-label="Volgende week"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl hover:bg-stone-100 active:scale-95 text-stone-700 font-semibold text-sm flex items-center justify-center gap-1 transition cursor-pointer"
          >
            <span className="hidden sm:inline">Volgende</span>
            <ChevronRight size={20} />
          </button>
        </section>

        {/* Day-by-Day Schedule */}
        <section aria-label="Planning per dag" className="space-y-3.5 pb-6">
          {Array.from({ length: 7 }, (_, dayIndex) => {
            const info = getDayDateInfo(selectedWeek, dayIndex);
            const dayIso = getIsoDateForWeekDay(selectedWeek, dayIndex);
            const isToday = dayIso === todayIso;
            const year = getISOYearForWeek(selectedWeek, CURRENT_WEEK_INFO.year, CURRENT_WEEK_NUMBER);
            const mon = getDateOfISOWeek(selectedWeek, year);
            const dObj = new Date(mon.getTime() + dayIndex * 86400000);
            const readableDate = `${dObj.getUTCDate()} ${MONTHS_NL[dObj.getUTCMonth()]}`;
            const dayData = weekShiftsByDay[dayIndex];

            return (
              <article
                key={dayIndex}
                className={`bg-white rounded-2xl border overflow-hidden ${
                  isToday ? 'border-orange-400 ring-1 ring-orange-200' : 'border-[#E7E0D6]'
                }`}
              >
                {/* Day Header */}
                <div
                  className={`px-4 sm:px-5 py-3 border-b flex items-baseline justify-between gap-2 ${
                    isToday ? 'bg-orange-50/70 border-orange-200/80' : 'bg-[#FDFBF8] border-[#EFE9E0]'
                  }`}
                >
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <h2 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight">
                      {info.dayNameFull}
                    </h2>
                    <span className="text-sm font-medium text-stone-500 tabular-nums">
                      {readableDate}
                    </span>
                  </div>
                  {isToday && (
                    <span className="text-xs font-extrabold uppercase tracking-wider text-orange-700">
                      Vandaag
                    </span>
                  )}
                </div>

                {/* Day Body */}
                <div
                  className={`p-4 sm:p-5 ${
                    bothActive
                      ? 'grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-7'
                      : 'block'
                  }`}
                >
                  {showZaal && renderDepartmentSection('zaal', dayData.zaal)}
                  {showKeuken && renderDepartmentSection('keuken', dayData.keuken)}
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
