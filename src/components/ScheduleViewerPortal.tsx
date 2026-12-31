import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Calendar,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  LogOut,
  UtensilsCrossed,
  X
} from 'lucide-react';
import { Department, Employee, Notice, Shift } from '../types';
import InDeMolenLogo from './InDeMolenLogo';
import {
  CURRENT_WEEK_INFO,
  CURRENT_WEEK_NUMBER,
  MONTHS_NL,
  addISOWeeks,
  getDateOfISOWeek,
  getDayDateInfo,
  getISOYearForWeek,
  getWeekMeta
} from '../utils/weekUtils';
import { getShiftDepartment } from '../utils/accessControl';
import { formatShiftRangeDisplay } from '../utils/i18n';
import { getPlanningSwapNoticesForViewer } from '../utils/scheduleViewerNoticeUtils';

interface ScheduleViewerPortalProps {
  viewer: Employee;
  employees: Employee[];
  shifts: Shift[];
  notices: Notice[];
  onDismissNotice: (noticeId: string, employeeId: string) => void;
  onDismissMultipleNotices: (noticeIds: string[], employeeId: string) => void;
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

function cleanNoticeTitle(title: string): string {
  return title.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, '').trim() || title;
}

function formatNoticeDateNl(isoDate?: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const day = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${day} ${MONTHS_NL[monthIdx]}`;
}

export default function ScheduleViewerPortal({
  viewer,
  employees,
  shifts,
  notices,
  onDismissNotice,
  onDismissMultipleNotices,
  onLogout
}: ScheduleViewerPortalProps) {
  const [showZaal, setShowZaal] = useState<boolean>(true);
  const [showKeuken, setShowKeuken] = useState<boolean>(true);
  const [selectedWeek, setSelectedWeek] = useState<number>(CURRENT_WEEK_NUMBER);
  const [showSwapHistory, setShowSwapHistory] = useState<boolean>(false);

  const todayIso = useMemo(() => getLocalTodayIso(), []);

  const employeeNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const emp of employees) {
      map.set(emp.id, emp.name);
    }
    return map;
  }, [employees]);

  const weekMeta = useMemo(() => getWeekMeta(selectedWeek), [selectedWeek]);

  // Strictly filtered: ONLY planning swaps ("wissels in de planning") — NEVER open shifts or reminders
  const allSwapNotices = useMemo(
    () => getPlanningSwapNoticesForViewer(notices, viewer.id),
    [notices, viewer.id]
  );

  const unreadSwapNotices = useMemo(
    () =>
      allSwapNotices.filter(
        (n) => !n.dismissedBy?.includes(viewer.id) && !n.readBy?.includes(viewer.id)
      ),
    [allSwapNotices, viewer.id]
  );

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
        const nameA = !a.employeeId || a.employeeId === 'open_shift' ? 'zzz' : (employeeNameById.get(a.employeeId) || '');
        const nameB = !b.employeeId || b.employeeId === 'open_shift' ? 'zzz' : (employeeNameById.get(b.employeeId) || '');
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

  const handleJumpToSwapWeek = (notice: Notice) => {
    if (notice.weekNumber) {
      setSelectedWeek(notice.weekNumber);
    }
    if (notice.department === 'keuken' && !showKeuken) {
      setShowKeuken(true);
    } else if (notice.department === 'zaal' && !showZaal) {
      setShowZaal(true);
    }
    onDismissNotice(notice.id, viewer.id);
    setShowSwapHistory(false);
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
              const isUnassigned = !shift.employeeId || shift.employeeId === 'open_shift';
              const personName = isUnassigned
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
                      isUnassigned ? 'italic text-stone-400 font-medium' : 'font-semibold text-stone-900'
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

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              id="btn-viewer-swap-notices"
              onClick={() => setShowSwapHistory((prev) => !prev)}
              aria-label="Wissels in de planning"
              title="Wissels in de planning"
              className={`relative min-h-[44px] min-w-[44px] px-3 rounded-xl border text-sm font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] ${
                showSwapHistory
                  ? 'bg-orange-50 border-orange-300 text-orange-800'
                  : 'bg-white border-stone-300 hover:bg-stone-100 text-stone-700'
              }`}
            >
              <Bell size={17} />
              <span className="hidden sm:inline">Wissels</span>
              {unreadSwapNotices.length > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-orange-600 text-white text-[11px] font-bold tabular-nums flex items-center justify-center">
                  {unreadSwapNotices.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onLogout}
              id="btn-viewer-logout"
              className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 active:scale-[0.98] text-stone-800 text-sm font-semibold transition flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <LogOut size={16} />
              <span>Uitloggen</span>
            </button>
          </div>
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

        {/* Unread Swap Notifications Banner (ONLY planning swaps — never open shifts) */}
        {unreadSwapNotices.length > 0 && !showSwapHistory && (
          <section
            aria-label="Nieuwe wissels in de planning"
            className="bg-white border border-orange-300 rounded-2xl overflow-hidden"
          >
            <div className="px-4 py-2.5 bg-orange-50/80 border-b border-orange-200/80 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-orange-950">
                <ArrowLeftRight size={15} className="text-orange-700 shrink-0" />
                <span>
                  {unreadSwapNotices.length === 1
                    ? '1 nieuwe wissel in de planning'
                    : `${unreadSwapNotices.length} nieuwe wissels in de planning`}
                </span>
              </div>
              {unreadSwapNotices.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    onDismissMultipleNotices(
                      unreadSwapNotices.map((n) => n.id),
                      viewer.id
                    )
                  }
                  className="text-xs font-bold text-orange-800 hover:text-orange-950 underline underline-offset-2 cursor-pointer"
                >
                  Alles gezien
                </button>
              )}
            </div>

            <ul className="divide-y divide-stone-100">
              {unreadSwapNotices.slice(0, 5).map((notice) => {
                const deptText =
                  notice.department === 'keuken'
                    ? 'Keuken'
                    : notice.department === 'zaal'
                    ? 'Zaal'
                    : 'Planning';
                return (
                  <li
                    key={notice.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs font-semibold text-stone-500">
                        <span className={notice.department === 'keuken' ? 'text-amber-800' : 'text-orange-800'}>
                          {deptText}
                        </span>
                        {notice.date && (
                          <>
                            <span aria-hidden="true">•</span>
                            <span className="tabular-nums">{formatNoticeDateNl(notice.date)}</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-bold text-stone-900 leading-snug">
                        {cleanNoticeTitle(notice.title)}
                      </p>
                      <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                        {notice.content}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {notice.weekNumber && (
                        <button
                          type="button"
                          onClick={() => handleJumpToSwapWeek(notice)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-900 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                        >
                          Bekijk week {notice.weekNumber}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDismissNotice(notice.id, viewer.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                      >
                        Gezien
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Toggleable Recent Swaps Panel */}
        {showSwapHistory && (
          <section
            aria-label="Recente wissels in de planning"
            className="bg-white border border-[#E7E0D6] rounded-2xl overflow-hidden"
          >
            <div className="px-4 py-3 bg-[#FDFBF8] border-b border-[#EFE9E0] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <ArrowLeftRight size={15} className="text-orange-700 shrink-0" />
                <span>Wissels in de planning</span>
              </div>
              <div className="flex items-center gap-3">
                {unreadSwapNotices.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onDismissMultipleNotices(
                        unreadSwapNotices.map((n) => n.id),
                        viewer.id
                      )
                    }
                    className="text-xs font-bold text-orange-700 hover:text-orange-900 underline underline-offset-2 cursor-pointer"
                  >
                    Alles gezien
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowSwapHistory(false)}
                  aria-label="Sluiten"
                  className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {allSwapNotices.length === 0 ? (
              <p className="px-4 py-6 text-sm text-stone-500 text-center">
                Er zijn momenteel geen recente wissels in de planning.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100 max-h-80 overflow-y-auto">
                {allSwapNotices.slice(0, 15).map((notice) => {
                  const isUnread =
                    !notice.dismissedBy?.includes(viewer.id) && !notice.readBy?.includes(viewer.id);
                  const deptText =
                    notice.department === 'keuken'
                      ? 'Keuken'
                      : notice.department === 'zaal'
                      ? 'Zaal'
                      : 'Planning';
                  return (
                    <li
                      key={notice.id}
                      className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        isUnread ? 'bg-orange-50/40' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-stone-500">
                          <span className={notice.department === 'keuken' ? 'text-amber-800' : 'text-orange-800'}>
                            {deptText}
                          </span>
                          {notice.date && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="tabular-nums">{formatNoticeDateNl(notice.date)}</span>
                            </>
                          )}
                          {isUnread && (
                            <>
                              <span aria-hidden="true">•</span>
                              <span className="text-orange-700 font-bold">Nieuw</span>
                            </>
                          )}
                        </div>
                        <p className="text-sm font-bold text-stone-900 leading-snug">
                          {cleanNoticeTitle(notice.title)}
                        </p>
                        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                          {notice.content}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {notice.weekNumber && (
                          <button
                            type="button"
                            onClick={() => handleJumpToSwapWeek(notice)}
                            className="min-h-[36px] px-3 py-1 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            Week {notice.weekNumber}
                          </button>
                        )}
                        {isUnread && (
                          <button
                            type="button"
                            onClick={() => onDismissNotice(notice.id, viewer.id)}
                            className="min-h-[36px] px-3 py-1 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                          >
                            Gezien
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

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
