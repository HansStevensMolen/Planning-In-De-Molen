import React, { useMemo, useState } from 'react';
import { X, Clock, Search, Plus, AlertTriangle, CheckCircle2, CircleAlert, ArrowUpDown } from 'lucide-react';
import { Department, Employee, EmployeeStatuut, Shift } from '../types';
import { CURRENT_WEEK_NUMBER } from '../utils/weekUtils';
import {
  VAST_CONTRACT_WEEKLY_HOURS,
  HORECA_LEGAL_MAX_WEEKLY_HOURS,
  HORECA_LEGAL_OVERTIME_YEARLY_QUOTA,
  calculateEmployeeWeeklyHours,
  calculateEmployeeYearlyPlannedOvertime,
  calculateShiftDurationHours,
  checkWeeklyHoursCompliance
} from '../utils/employeeAgeUtils';
import { deduplicateEmployees } from '../utils/employeeSortUtils';
import { useLanguage } from '../contexts/LanguageContext';
import { getShortDayName, getDeptLabel, getStatuutLabel, getLocalizedWeekLabel, formatShiftRangeDisplay } from '../utils/i18n';

interface WeeklyHoursDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  shifts: Shift[];
  selectedWeek: number;
  isKitchenMode?: boolean;
  initialDepartment?: 'all' | Department;
  onQuickAddShift?: (employeeId: string, dayIdx: number) => void;
  onEditShift?: (shift: Shift) => void;
}

type SortOption = 'hours_desc' | 'hours_asc' | 'alerts_first' | 'name_asc';

export default function WeeklyHoursDrawer({
  isOpen,
  onClose,
  employees: rawEmployees,
  shifts,
  selectedWeek,
  isKitchenMode = false,
  initialDepartment = 'all',
  onQuickAddShift,
  onEditShift
}: WeeklyHoursDrawerProps) {
  const { lang, t } = useLanguage();
  const hoursUnit = lang === 'en' ? 'h' : 'u';

  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>(isKitchenMode ? 'keuken' : initialDepartment);
  const [statuutFilter, setStatuutFilter] = useState<'all' | EmployeeStatuut>('all');
  const [sortBy, setSortBy] = useState<SortOption>('hours_desc');

  const weekLabel = useMemo(() => getLocalizedWeekLabel(selectedWeek, lang), [selectedWeek, lang]);

  const effectiveDeptFilter: 'all' | Department = isKitchenMode ? 'keuken' : deptFilter;

  const employees = useMemo(() => {
    return deduplicateEmployees(rawEmployees).filter(e => {
      if (!e || e.id === 'emp1' || e.id === 'open_shift') return false;
      if (isKitchenMode && e.department !== 'keuken') return false;
      return true;
    });
  }, [rawEmployees, isKitchenMode]);

  const weekShifts = useMemo(() => {
    return shifts.filter(s => {
      if ((s.weekNumber || CURRENT_WEEK_NUMBER) !== selectedWeek) return false;
      if (s.isOpenShift || s.employeeId === 'open_shift') return false;
      return true;
    });
  }, [shifts, selectedWeek]);

  const rows = useMemo(() => {
    return employees.map(emp => {
      const empDept: Department = emp.department === 'keuken' ? 'keuken' : 'zaal';
      const empWeekShifts = weekShifts
        .filter(s => s.employeeId === emp.id)
        .sort((a, b) => a.day - b.day || (a.startTime || '').localeCompare(b.startTime || ''));

      const totalHours = calculateEmployeeWeeklyHours(emp.id, selectedWeek, shifts, empDept);
      const zaalHours = Math.round(
        empWeekShifts
          .filter(s => (s.department || empDept) === 'zaal')
          .reduce((sum, s) => sum + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, selectedWeek, 'zaal'), 0) * 10
      ) / 10;
      const keukenHours = Math.round(
        empWeekShifts
          .filter(s => (s.department || empDept) === 'keuken')
          .reduce((sum, s) => sum + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, selectedWeek, 'keuken'), 0) * 10
      ) / 10;

      const compliance = checkWeeklyHoursCompliance(emp, totalHours, lang, {
        ignoreMaxWeeklyLimit: isKitchenMode || empDept === 'keuken',
        department: empDept
      });
      const yearlyOT = emp.statuut === 'Vast' && !compliance.ignoreMaxWeeklyLimit
        ? calculateEmployeeYearlyPlannedOvertime(emp.id, shifts, empDept)
        : null;

      return {
        emp,
        empDept,
        empWeekShifts,
        totalHours,
        zaalHours,
        keukenHours,
        compliance,
        yearlyOT
      };
    });
  }, [employees, weekShifts, selectedWeek, shifts, lang]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = rows.filter(r => {
      if (effectiveDeptFilter !== 'all' && r.empDept !== effectiveDeptFilter) return false;
      if (statuutFilter !== 'all' && r.emp.statuut !== statuutFilter) return false;
      if (q && !(r.emp.name || '').toLowerCase().includes(q)) return false;
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'hours_desc') {
        if (b.totalHours !== a.totalHours) return b.totalHours - a.totalHours;
        return (a.emp.name || '').localeCompare(b.emp.name || '', 'nl');
      }
      if (sortBy === 'hours_asc') {
        if (a.totalHours !== b.totalHours) return a.totalHours - b.totalHours;
        return (a.emp.name || '').localeCompare(b.emp.name || '', 'nl');
      }
      if (sortBy === 'alerts_first') {
        const score = (r: typeof a) =>
          r.compliance.isOvertime ? 3 : r.compliance.isVastUnderhours ? 2 : r.totalHours === 0 ? 1 : 0;
        const diff = score(b) - score(a);
        if (diff !== 0) return diff;
        return b.totalHours - a.totalHours;
      }
      return (a.emp.name || '').localeCompare(b.emp.name || '', 'nl');
    });
  }, [rows, effectiveDeptFilter, statuutFilter, searchQuery, sortBy]);

  const summary = useMemo(() => {
    const totalHours = Math.round(filteredRows.reduce((s, r) => s + r.totalHours, 0) * 10) / 10;
    const scheduledCount = filteredRows.filter(r => r.totalHours > 0).length;
    const alertCount = filteredRows.filter(r => r.compliance.isOvertime || r.compliance.isVastUnderhours).length;
    return { totalHours, scheduledCount, totalCount: filteredRows.length, alertCount };
  }, [filteredRows]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t(`Geplande weekuren Week ${selectedWeek}`, `Scheduled weekly hours Week ${selectedWeek}`)}
    >
      <div
        className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/80 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-orange-600 shrink-0" />
              <h2 className="text-base font-black text-slate-900 tracking-tight truncate">
                {t('Geplande uren per medewerker', 'Planned hours per staff member')}
              </h2>
            </div>
            <p className="text-xs text-slate-600 font-medium mt-0.5 tabular-nums">
              Week {selectedWeek} · {weekLabel.dateRange}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[38px] min-h-[38px] rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer transition shrink-0"
            aria-label={t('Sluiten', 'Close')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Summary strip */}
        <div className="px-5 py-3 border-b border-slate-200 bg-white grid grid-cols-3 gap-3 shrink-0">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{t('Totaal gepland', 'Total planned')}</div>
            <div className="text-lg font-black text-slate-900 tabular-nums leading-tight mt-0.5">
              {summary.totalHours}{hoursUnit}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">{t('Ingepland', 'Scheduled')}</div>
            <div className="text-lg font-black text-slate-900 tabular-nums leading-tight mt-0.5">
              {summary.scheduledCount} <span className="text-xs font-semibold text-slate-400">/ {summary.totalCount}</span>
            </div>
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-500">{t('Aandachtspunten', 'Alerts')}</div>
            <div className={`text-lg font-black tabular-nums leading-tight mt-0.5 ${summary.alertCount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
              {summary.alertCount === 0 ? t('Geen', 'None') : summary.alertCount}
            </div>
          </div>
        </div>

        {/* Filter & Sort Controls */}
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Zoek medewerker...', 'Search staff...')}
                className="w-full pl-8 pr-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <ArrowUpDown size={13} className="text-slate-400 shrink-0" />
              <select
                aria-label={t('Sorteer op', 'Sort by')}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="py-1.5 px-2.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
              >
                <option value="hours_desc">{t('Meeste uren eerst', 'Most hours first')}</option>
                <option value="hours_asc">{t('Minste uren eerst', 'Fewest hours first')}</option>
                <option value="alerts_first">{t('Waarschuwingen eerst', 'Alerts first')}</option>
                <option value="name_asc">{t('Naam A–Z', 'Name A–Z')}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {!isKitchenMode && (
              <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
                {(['all', 'zaal', 'keuken'] as const).map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDeptFilter(d)}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition cursor-pointer whitespace-nowrap ${
                      deptFilter === d
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {d === 'all' ? t('Alle afdelingen', 'All depts') : getDeptLabel(d, lang)}
                  </button>
                ))}
              </div>
            )}

            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-lg">
              {(['all', 'Vast', 'Flexi', 'Student', 'Extra'] as const).map(st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatuutFilter(st)}
                  className={`px-2 py-1 text-[11px] font-bold rounded-md transition cursor-pointer whitespace-nowrap ${
                    statuutFilter === st
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'all' ? t('Alle', 'All') : getStatuutLabel(st, lang)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Employee List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredRows.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {t('Geen medewerkers gevonden voor de gekozen filters.', 'No staff found for the selected filters.')}
            </div>
          ) : (
            filteredRows.map(({ emp, empDept, empWeekShifts, totalHours, zaalHours, keukenHours, compliance, yearlyOT }) => {
              const isVast = emp.statuut === 'Vast';
              const barMax = isVast ? HORECA_LEGAL_MAX_WEEKLY_HOURS : compliance.maxWeeklyLimit;
              const fillPct = Math.min(100, Math.round((totalHours / barMax) * 100));
              const vastNormMarkerPct = Math.round((VAST_CONTRACT_WEEKLY_HOURS / HORECA_LEGAL_MAX_WEEKLY_HOURS) * 100);

              const hoursColorClass = compliance.isOvertime
                ? 'text-rose-700'
                : compliance.isVastUnderhours
                  ? 'text-amber-700'
                  : compliance.isWithinOvertimeQuota
                    ? 'text-sky-700'
                    : compliance.isVastOptimal
                      ? 'text-emerald-700'
                      : totalHours > 0
                        ? 'text-slate-900'
                        : 'text-slate-400';

              const barColorClass = compliance.isOvertime
                ? 'bg-rose-500'
                : compliance.isVastUnderhours
                  ? 'bg-amber-500'
                  : compliance.isWithinOvertimeQuota
                    ? 'bg-sky-500'
                    : compliance.isVastOptimal
                      ? 'bg-emerald-500'
                      : totalHours > 0
                        ? 'bg-orange-500'
                        : 'bg-slate-200';

              const statusText = compliance.isOvertime
                ? t(`Over limiet (+${compliance.excessHours}${hoursUnit})`, `Over limit (+${compliance.excessHours}${hoursUnit})`)
                : compliance.isVastUnderhours
                  ? t(`Tekort ${compliance.shortageHours}${hoursUnit} onder 38${hoursUnit}`, `Short ${compliance.shortageHours}${hoursUnit} below 38${hoursUnit}`)
                  : compliance.isWithinOvertimeQuota
                    ? (compliance.ignoreMaxWeeklyLimit
                        ? t(`38${hoursUnit} + ${compliance.overtimeQuotaHours}${hoursUnit} extra`, `38${hoursUnit} + ${compliance.overtimeQuotaHours}${hoursUnit} extra`)
                        : t(`38${hoursUnit} + ${compliance.overtimeQuotaHours}${hoursUnit} overuren`, `38${hoursUnit} + ${compliance.overtimeQuotaHours}${hoursUnit} OT`))
                    : compliance.isVastOptimal
                      ? t(`Op norm (38${hoursUnit})`, `On target (38${hoursUnit})`)
                      : totalHours > 0
                        ? (compliance.ignoreMaxWeeklyLimit
                            ? t(
                                `${empWeekShifts.length} ${empWeekShifts.length === 1 ? 'dienst' : 'diensten'}`,
                                `${empWeekShifts.length} ${empWeekShifts.length === 1 ? 'shift' : 'shifts'}`
                              )
                            : t(`Max ${compliance.maxWeeklyLimit}${hoursUnit}/wk`, `Max ${compliance.maxWeeklyLimit}${hoursUnit}/wk`))
                        : t('Nog niet ingepland', 'Not yet scheduled');

              return (
                <div key={emp.id} className="px-5 py-3.5 hover:bg-slate-50/70 transition-colors space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs text-white uppercase shrink-0"
                        style={{ backgroundColor: emp.color || (empDept === 'keuken' ? '#d97706' : '#ea580c') }}
                      >
                        {emp.avatarUrl ? (
                          <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                        ) : (
                          (emp.name || '').split(' ').filter(Boolean).map(n => n[0]).slice(0, 2).join('')
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">{emp.name}</div>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
                          <span>{getDeptLabel(empDept, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{getStatuutLabel(emp.statuut, lang)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {empWeekShifts.length} {empWeekShifts.length === 1 ? t('shift', 'shift') : t('shiften', 'shifts')}
                          </span>
                          {!isKitchenMode && zaalHours > 0 && keukenHours > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-slate-600 font-medium tabular-nums">
                                {t('Zaal', 'Floor')} {zaalHours}{hoursUnit} + {t('Keuken', 'Kitchen')} {keukenHours}{hoursUnit}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className={`text-base font-black tabular-nums leading-none ${hoursColorClass}`}>
                        {totalHours}{hoursUnit}
                        {isVast && (
                          <span className="text-[11px] font-semibold text-slate-400"> / {VAST_CONTRACT_WEEKLY_HOURS}{hoursUnit}</span>
                        )}
                      </div>
                      <div className={`text-[11px] font-semibold mt-1 flex items-center justify-end gap-1 ${hoursColorClass}`}>
                        {compliance.isOvertime && <AlertTriangle size={11} className="shrink-0" />}
                        {compliance.isVastUnderhours && <CircleAlert size={11} className="shrink-0" />}
                        {compliance.isVastOptimal && <CheckCircle2 size={11} className="shrink-0" />}
                        <span>{statusText}</span>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="relative h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${barColorClass}`}
                      style={{ width: `${fillPct}%` }}
                    />
                    {isVast && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-slate-700/70"
                        style={{ left: `${vastNormMarkerPct}%` }}
                        title={t('Contractnorm 38u/week', 'Contract norm 38h/week')}
                      />
                    )}
                  </div>

                  {/* Day breakdown & quick actions */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-slate-600 min-w-0">
                      {empWeekShifts.length > 0 ? (
                        empWeekShifts.map(sh => {
                          const dur = calculateShiftDurationHours(
                            sh.startTime,
                            sh.endTime,
                            sh.day,
                            sh.notes,
                            selectedWeek,
                            sh.department || empDept
                          );
                          const range = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || empDept);
                          return (
                            <button
                              key={sh.id}
                              type="button"
                              onClick={() => {
                                if (onEditShift) {
                                  onClose();
                                  onEditShift(sh);
                                }
                              }}
                              className="text-left hover:text-orange-700 hover:underline cursor-pointer tabular-nums font-medium"
                              title={`${getShortDayName(sh.day, lang)}: ${range} (${dur}${hoursUnit})`}
                            >
                              <span className="font-bold text-slate-800">{getShortDayName(sh.day, lang)}</span>{' '}
                              <span>{dur}{hoursUnit}</span>
                              {sh.status === 'draft' && <span className="text-amber-700"> ({t('concept', 'draft')})</span>}
                            </button>
                          );
                        })
                      ) : (
                        <span className="text-slate-400 italic">
                          {t('Geen diensten in deze week', 'No shifts in this week')}
                        </span>
                      )}
                      {isVast && yearlyOT && yearlyOT.usedHours > 0 && (
                        <span className="text-[10.5px] text-sky-700 font-medium tabular-nums">
                          · {t('Contingent:', 'Quota:')} {yearlyOT.usedHours}/{HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}{hoursUnit}
                        </span>
                      )}
                    </div>

                    {onQuickAddShift && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onQuickAddShift(emp.id, 4);
                        }}
                        className="px-2.5 py-1 text-[11px] font-bold text-orange-700 hover:text-orange-900 bg-orange-50 hover:bg-orange-100 rounded-lg transition flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        <Plus size={12} />
                        <span>{t('Plan in', 'Schedule')}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
