import React, { useMemo } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  ShieldCheck,
  X
} from 'lucide-react';
import { Department, Employee, EmployeeAvailability, Shift } from '../types';
import {
  HORECA_LEGAL_MAX_WEEKLY_HOURS,
  VAST_CONTRACT_WEEKLY_HOURS,
  calculateShiftDurationHours,
  isMinorStudent,
  isShiftEndingAfter23
} from '../utils/employeeAgeUtils';
import { AppLanguage, getDayName, getDeptLabel } from '../utils/i18n';
import { getEffectiveEmployeeAvailability } from '../utils/weekUtils';

interface PrePublishCheckModalProps {
  weekNumber: number;
  departmentFilter?: Department | null;
  employees: Employee[];
  shifts: Shift[];
  availabilities: EmployeeAvailability[];
  lang: AppLanguage;
  hasDraftsToPublish: boolean;
  onClose: () => void;
  onConfirmPublish: () => void;
}

interface CheckIssue {
  severity: 'error' | 'warning';
  text: string;
}

interface CheckCategory {
  id: string;
  title: string;
  okSummary: string;
  issues: CheckIssue[];
}

function isClosingShift(shift: Shift): boolean {
  const end = (shift.endTime || '').trim().toLowerCase();
  if (!end) return false;
  if (end.includes('sluit') || end.includes('close')) return true;
  const match = end.match(/(\d{1,2})[:u](\d{2})?/);
  if (!match) return false;
  const h = Number(match[1]);
  // Past midnight (00:00 - 04:00) or >= 23:30
  if (h >= 0 && h <= 4) return true;
  if (h >= 23) return true;
  return false;
}

export default function PrePublishCheckModal({
  weekNumber,
  departmentFilter,
  employees,
  shifts,
  availabilities,
  lang,
  hasDraftsToPublish,
  onClose,
  onConfirmPublish
}: PrePublishCheckModalProps) {
  const t = (nl: string, en: string) => (lang === 'en' ? en : nl);

  const weekShifts = useMemo(() => {
    return shifts.filter(s => {
      if ((s.weekNumber || 0) !== weekNumber) return false;
      if (s.isOpenShift || s.employeeId === 'open_shift') return false;
      if (departmentFilter && (s.department || 'zaal') !== departmentFilter) return false;
      return true;
    });
  }, [shifts, weekNumber, departmentFilter]);

  const categories = useMemo<CheckCategory[]>(() => {
    const empById = new Map<string, Employee>();
    employees.forEach(e => empById.set(e.id, e));

    // 1. Overtime & weekly legal max check (niet van toepassing in de keukenplanner)
    const hoursPerEmp = new Map<string, number>();
    weekShifts.forEach(s => {
      const emp = empById.get(s.employeeId);
      const dept = (s.department || emp?.department || 'zaal') as Department;
      if (dept === 'keuken' || emp?.department === 'keuken') return;
      const hrs = calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, weekNumber, dept);
      hoursPerEmp.set(s.employeeId, Math.round(((hoursPerEmp.get(s.employeeId) || 0) + hrs) * 100) / 100);
    });

    const overtimeIssues: CheckIssue[] = [];
    if (departmentFilter !== 'keuken') {
      hoursPerEmp.forEach((totalHrs, empId) => {
        const emp = empById.get(empId);
        if (!emp || emp.department === 'keuken') return;
        if (totalHrs > HORECA_LEGAL_MAX_WEEKLY_HOURS) {
          overtimeIssues.push({
            severity: 'error',
            text: `${emp.name}: ${totalHrs}u ingepland (overschrijdt wettelijk maximum van ${HORECA_LEGAL_MAX_WEEKLY_HOURS}u/week).`
          });
        } else if (emp.statuut === 'Vast' && totalHrs > VAST_CONTRACT_WEEKLY_HOURS) {
          const ot = Math.round((totalHrs - VAST_CONTRACT_WEEKLY_HOURS) * 100) / 100;
          overtimeIssues.push({
            severity: 'warning',
            text: `${emp.name} (Vast): ${totalHrs}u ingepland (${VAST_CONTRACT_WEEKLY_HOURS}u basis + ${ot}u overuren).`
          });
        }
      });
    }

    // 2. Closing staff (sluitkracht) coverage in Zaal per scheduled day
    const closingIssues: CheckIssue[] = [];
    if (!departmentFilter || departmentFilter === 'zaal') {
      const zaalShifts = weekShifts.filter(s => (s.department || 'zaal') === 'zaal');
      for (let d = 0; d < 7; d++) {
        const dayShifts = zaalShifts.filter(s => s.day === d);
        if (dayShifts.length === 0) continue;
        const hasCloser = dayShifts.some(s => {
          const emp = empById.get(s.employeeId);
          return Boolean(emp && (emp.experience === 'Verantwoordelijke' || emp.statuut === 'Vast')) && isClosingShift(s);
        });
        const hasAnyClosingShift = dayShifts.some(s => isClosingShift(s));
        if (!hasCloser) {
          closingIssues.push({
            severity: hasAnyClosingShift ? 'warning' : 'error',
            text: `${getDayName(d, lang)}: ${
              hasAnyClosingShift
                ? t('geen aangeduide sluitkracht op een sluitdienst in de zaal.', 'no designated closing staff on a floor closing shift.')
                : t('geen enkele sluitdienst ingepland in de zaal.', 'no closing shift scheduled for floor.')
            }`
          });
        }
      }
    }

    // 3. Minor students (<18) past 23:00
    const minorIssues: CheckIssue[] = [];
    weekShifts.forEach(s => {
      const emp = empById.get(s.employeeId);
      if (!emp) return;
      if (isMinorStudent(emp) && isShiftEndingAfter23(s.endTime, s.day, s.notes, weekNumber)) {
        minorIssues.push({
          severity: 'error',
          text: `${emp.name} (<18 student) op ${getDayName(s.day, lang)}: einduur ${s.endTime || 'sluit'} gaat voorbij 23:00.`
        });
      }
    });

    // 4. Availability conflicts (scheduled on a day marked unavailable)
    const availIssues: CheckIssue[] = [];
    weekShifts.forEach(s => {
      const emp = empById.get(s.employeeId);
      if (!emp) return;
      const eff = getEffectiveEmployeeAvailability(emp, weekNumber, availabilities);
      const dayAvail = eff?.availability?.days?.find(d => d.day === s.day);
      if (dayAvail && dayAvail.status === 'unavailable') {
        availIssues.push({
          severity: 'warning',
          text: `${emp.name} op ${getDayName(s.day, lang)} (${s.startTime}–${s.endTime || 'sluit'}): stond als 'niet beschikbaar'.`
        });
      }
    });

    const list: CheckCategory[] = [
      {
        id: 'minors',
        title: t('Minderjarige studenten (<18 jaar na 23u)', 'Minor students (<18 past 23:00)'),
        okSummary: t('Geen minderjarige studenten na 23:00 ingepland.', 'No minor students scheduled past 23:00.'),
        issues: minorIssues
      },
      {
        id: 'avail',
        title: t('Beschikbaarheidsconflicten', 'Availability conflicts'),
        okSummary: t('Niemand is ingepland op een niet-beschikbare dag.', 'No one is scheduled on an unavailable day.'),
        issues: availIssues
      }
    ];

    if (departmentFilter !== 'keuken') {
      list.splice(1, 0, {
        id: 'overtime',
        title: t('Weekuren & overuren (38u / max 50u)', 'Weekly hours & overtime (38h / max 50h)'),
        okSummary: t('Alle medewerkers zitten binnen de reguliere weekgrenzen.', 'All staff are within regular weekly limits.'),
        issues: overtimeIssues
      });
    }

    if (!departmentFilter || departmentFilter === 'zaal') {
      list.splice(1, 0, {
        id: 'closing',
        title: t('Sluitkracht-dekking (Zaal)', 'Closing staff coverage (Floor)'),
        okSummary: t('Elke geplande zaaldag heeft een sluitkracht.', 'Every scheduled floor day has closing staff.'),
        issues: closingIssues
      });
    }

    return list;
  }, [weekShifts, employees, weekNumber, departmentFilter, availabilities, lang]);

  const errorCount = categories.reduce((sum, c) => sum + c.issues.filter(i => i.severity === 'error').length, 0);
  const warningCount = categories.reduce((sum, c) => sum + c.issues.filter(i => i.severity === 'warning').length, 0);
  const allClear = errorCount === 0 && warningCount === 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl max-h-[88vh] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                errorCount > 0
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : warningCount > 0
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <ShieldCheck size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 tracking-tight truncate">
                {t(`Week ${weekNumber} controleren vóór publiceren`, `Audit Week ${weekNumber} before publishing`)}
                {departmentFilter ? ` (${getDeptLabel(departmentFilter, lang)})` : ''}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {weekShifts.length} {t('ingeplande diensten gecontroleerd', 'scheduled shifts checked')}
                {' • '}
                {allClear
                  ? t('geen knelpunten gevonden', 'no issues found')
                  : `${errorCount} ${t('kritiek', 'critical')}, ${warningCount} ${t('aandachtspunt(en)', 'warning(s)')}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition cursor-pointer shrink-0"
            aria-label={t('Sluiten', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Checklist */}
        <div className="p-5 overflow-y-auto space-y-3">
          {categories.map(cat => {
            const hasErrors = cat.issues.some(i => i.severity === 'error');
            const hasWarnings = cat.issues.length > 0 && !hasErrors;
            return (
              <div
                key={cat.id}
                className={`rounded-xl border p-3.5 space-y-2 ${
                  hasErrors
                    ? 'bg-rose-50/60 border-rose-200'
                    : hasWarnings
                    ? 'bg-amber-50/60 border-amber-200'
                    : 'bg-emerald-50/40 border-emerald-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-900">
                    {hasErrors ? (
                      <AlertOctagon size={15} className="text-rose-600 shrink-0" />
                    ) : hasWarnings ? (
                      <AlertTriangle size={15} className="text-amber-600 shrink-0" />
                    ) : (
                      <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                    )}
                    <span>{cat.title}</span>
                  </div>
                  <span
                    className={`text-[11px] font-black tabular-nums ${
                      hasErrors ? 'text-rose-700' : hasWarnings ? 'text-amber-800' : 'text-emerald-700'
                    }`}
                  >
                    {cat.issues.length === 0 ? t('OK', 'OK') : `${cat.issues.length}`}
                  </span>
                </div>

                {cat.issues.length === 0 ? (
                  <p className="text-xs text-emerald-900 pl-6">{cat.okSummary}</p>
                ) : (
                  <ul className="space-y-1 pl-6 text-xs">
                    {cat.issues.map((issue, idx) => (
                      <li
                        key={idx}
                        className={issue.severity === 'error' ? 'text-rose-900 font-semibold' : 'text-amber-950'}
                      >
                        • {issue.text}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            {t('Terug naar planning', 'Back to schedule')}
          </button>

          {hasDraftsToPublish ? (
            <button
              type="button"
              onClick={onConfirmPublish}
              className={`px-4 py-2 rounded-xl text-white text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                errorCount > 0
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              <CheckCheck size={15} />
              <span>
                {errorCount > 0
                  ? t(`Toch Week ${weekNumber} publiceren`, `Publish Week ${weekNumber} anyway`)
                  : t(`Publiceer Week ${weekNumber}`, `Publish Week ${weekNumber}`)}
              </span>
            </button>
          ) : (
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 size={15} />
              <span>{t(`Week ${weekNumber} is al gepubliceerd`, `Week ${weekNumber} is already published`)}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
