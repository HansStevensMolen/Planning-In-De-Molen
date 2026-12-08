import React, { useMemo } from 'react';
import {
  CalendarPlus,
  Check,
  Clock,
  Sparkles,
  Users
} from 'lucide-react';
import { Department, Employee, EmployeeAvailability, Shift } from '../types';
import {
  CURRENT_WEEK_NUMBER,
  SPECIAL_DAYS_WEEK_NUMBER,
  getAutoActiveWeeks,
  getEffectiveEmployeeAvailability,
  getWeekOrderWeight,
  isWeekAvailabilityLocked
} from '../utils/weekUtils';
import {
  AppLanguage,
  formatShiftRangeDisplay,
  getDayName,
  getDeptLabel,
  getLocalizedDayDateInfo
} from '../utils/i18n';
import { exportEmployeeToGoogleCalendarICS } from '../utils/notificationUtils';
import { AppSettings } from '../types';

interface StaffNextShiftHeroProps {
  currentEmployee: Employee;
  employees: Employee[];
  shifts: Shift[];
  availabilities: EmployeeAvailability[];
  appSettings?: AppSettings;
  lang: AppLanguage;
  onAcknowledgeShift?: (shiftId: string) => void;
  onJumpToAvailability: (weekNumber: number) => void;
  onJumpToWeek: (weekNumber: number) => void;
}

export default function StaffNextShiftHero({
  currentEmployee,
  employees,
  shifts,
  availabilities,
  appSettings,
  lang,
  onAcknowledgeShift,
  onJumpToAvailability,
  onJumpToWeek
}: StaffNextShiftHeroProps) {
  const t = (nl: string, en: string) => (lang === 'en' ? en : nl);

  const todayDayIdx = (new Date().getDay() + 6) % 7; // Mon=0..Sun=6

  // Find the employee's next upcoming published shift (starting from today in CURRENT_WEEK_NUMBER)
  const nextShiftInfo = useMemo(() => {
    const myPublished = shifts.filter(
      s =>
        s.employeeId === currentEmployee.id &&
        s.status === 'published' &&
        !s.isOpenShift &&
        (s.weekNumber || CURRENT_WEEK_NUMBER) !== SPECIAL_DAYS_WEEK_NUMBER
    );

    const currentWeight = getWeekOrderWeight(CURRENT_WEEK_NUMBER);

    const upcoming = myPublished
      .filter(s => {
        const w = s.weekNumber || CURRENT_WEEK_NUMBER;
        const ww = getWeekOrderWeight(w);
        if (ww > currentWeight) return true;
        if (ww === currentWeight && s.day >= todayDayIdx) return true;
        return false;
      })
      .sort((a, b) => {
        const wA = getWeekOrderWeight(a.weekNumber || CURRENT_WEEK_NUMBER);
        const wB = getWeekOrderWeight(b.weekNumber || CURRENT_WEEK_NUMBER);
        if (wA !== wB) return wA - wB;
        return a.day - b.day;
      });

    const next = upcoming[0];
    if (!next) return null;

    const shiftWeek = next.weekNumber || CURRENT_WEEK_NUMBER;
    const dept = (next.department || currentEmployee.department || 'zaal') as Department;
    const colleagues = shifts
      .filter(
        s =>
          (s.weekNumber || CURRENT_WEEK_NUMBER) === shiftWeek &&
          s.day === next.day &&
          s.status === 'published' &&
          !s.isOpenShift &&
          s.employeeId !== 'open_shift' &&
          s.employeeId !== currentEmployee.id &&
          (s.department || 'zaal') === dept
      )
      .map(s => employees.find(e => e.id === s.employeeId)?.name)
      .filter((name): name is string => Boolean(name));

    const uniqueColleagues = Array.from(new Set(colleagues));
    return {
      shift: next,
      weekNumber: shiftWeek,
      department: dept,
      colleagues: uniqueColleagues,
      isToday: shiftWeek === CURRENT_WEEK_NUMBER && next.day === todayDayIdx,
      isTomorrow: shiftWeek === CURRENT_WEEK_NUMBER && next.day === todayDayIdx + 1
    };
  }, [shifts, currentEmployee, employees, todayDayIdx]);

  // Check if the employee still needs to submit availability for the next open week
  const missingOpenAvailWeek = useMemo(() => {
    if (appSettings?.availabilitySubmissionEnabled === false) return null;
    const activeWeeks = getAutoActiveWeeks();
    for (const w of activeWeeks) {
      if (w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER) continue;
      if (isWeekAvailabilityLocked(w.weekNumber, CURRENT_WEEK_NUMBER, appSettings)) continue;
      const eff = getEffectiveEmployeeAvailability(currentEmployee, w.weekNumber, availabilities);
      if (!eff.availability) {
        return w.weekNumber;
      }
    }
    return null;
  }, [currentEmployee, availabilities, appSettings]);

  if (!nextShiftInfo && missingOpenAvailWeek === null) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      {/* Jouw eerstvolgende shift */}
      {nextShiftInfo && (() => {
        const { shift, weekNumber, department, colleagues, isToday, isTomorrow } = nextShiftInfo;
        const dayInfo = getLocalizedDayDateInfo(weekNumber, shift.day, lang);
        const timeText = formatShiftRangeDisplay(shift.startTime, shift.endTime, lang, department);

        return (
          <div
            className={`${
              missingOpenAvailWeek !== null ? 'lg:col-span-2' : 'lg:col-span-3'
            } bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
          >
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-black uppercase tracking-wider text-orange-700">
                  {t('Jouw eerstvolgende shift', 'Your next shift')}
                </span>
                {isToday && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-orange-100 text-orange-900">
                    {t('Vandaag', 'Today')}
                  </span>
                )}
                {!isToday && isTomorrow && (
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                    {t('Morgen', 'Tomorrow')}
                  </span>
                )}
                <span className="text-[11px] font-bold text-slate-500">
                  • Week {weekNumber} • {getDeptLabel(department, lang, true)}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <button
                  type="button"
                  onClick={() => onJumpToWeek(weekNumber)}
                  className="text-base sm:text-lg font-black text-slate-900 hover:text-orange-700 transition cursor-pointer text-left"
                >
                  {getDayName(shift.day, lang)} {dayInfo.shortDate}
                </button>
                <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-800 tabular-nums">
                  <Clock size={14} className="text-orange-600 shrink-0" />
                  <span>{timeText}</span>
                </span>
              </div>

              {shift.notes && (
                <div className="text-xs font-medium text-slate-600 italic truncate">
                  &ldquo;{shift.notes}&rdquo;
                </div>
              )}

              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <Users size={13} className="text-slate-400 shrink-0" />
                <span className="truncate">
                  {colleagues.length > 0
                    ? `${t('Samen met', 'Working with')}: ${colleagues.slice(0, 4).join(', ')}${colleagues.length > 4 ? ` +${colleagues.length - 4}` : ''}`
                    : t('Bekijk het volledige teamrooster hieronder.', 'See the full team schedule below.')}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
              {!shift.acknowledged && onAcknowledgeShift && (
                <button
                  type="button"
                  onClick={() => onAcknowledgeShift(shift.id)}
                  className="min-h-[40px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Check size={14} className="stroke-[3]" />
                  <span>{t('Bevestig gezien', 'Confirm seen')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  exportEmployeeToGoogleCalendarICS(currentEmployee, [shift], weekNumber, lang)
                }
                className="min-h-[40px] px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title={t('Download .ics voor Apple, Google of Outlook Agenda', 'Download .ics for Apple, Google or Outlook Calendar')}
              >
                <CalendarPlus size={14} className="text-orange-400 shrink-0" />
                <span>{t('Zet in agenda (.ics)', 'Add to calendar (.ics)')}</span>
              </button>
            </div>
          </div>
        );
      })()}

      {/* Beschikbaarheid herinnering */}
      {missingOpenAvailWeek !== null && (
        <div
          className={`${
            nextShiftInfo ? 'lg:col-span-1' : 'lg:col-span-3'
          } bg-amber-50/80 rounded-2xl border border-amber-200 p-4 flex flex-col justify-between gap-3`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-900">
              <Sparkles size={13} className="text-amber-600 shrink-0" />
              <span>{t('Beschikbaarheid invullen', 'Submit availability')}</span>
            </div>
            <p className="text-xs text-amber-950 font-semibold leading-relaxed">
              {t(
                `Je hebt je beschikbaarheid voor Week ${missingOpenAvailWeek} nog niet doorgegeven.`,
                `You haven't submitted your availability for Week ${missingOpenAvailWeek} yet.`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onJumpToAvailability(missingOpenAvailWeek)}
            className="w-full min-h-[40px] px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap"
          >
            {t(`Vul Week ${missingOpenAvailWeek} in (10 sec)`, `Fill Week ${missingOpenAvailWeek} (10 sec)`)}
          </button>
        </div>
      )}
    </div>
  );
}
