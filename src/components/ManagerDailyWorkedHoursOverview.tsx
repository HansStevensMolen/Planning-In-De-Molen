import React, { useMemo, useState } from 'react';
import { Department, Employee, Shift, WorkedHoursEntry } from '../types';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  RotateCcw,
  TrendingUp,
  Users,
  CheckCircle2,
  Upload,
  X
} from 'lucide-react';
import {
  AVAILABLE_WEEKS,
  CURRENT_WEEK_NUMBER,
  DAYS_FULL_NL,
  DAYS_SHORT_NL,
  SPECIAL_DAYS_WEEK_NUMBER,
  getDayDateInfo,
  getWeekMeta,
  getWeekOrderWeight
} from '../utils/weekUtils';
import {
  FORECAST_WEEK_NUMBERS,
  getComparable2025HoursForDepartment,
  getComparable2025RevenuePerHourForDepartment,
  getComparable2025ScopeSummary,
  getCustomForecastWeekNumbers,
  getDecember2026DayForecast,
  getDecember2026WeekComparable2025Summary,
  getForecastHoursForDepartment,
  getHoursStatusBadgeMeta,
  getReferenceShortTag,
  getWeekDayBelgianHolidayInfo,
  getWeekDayComparablePreviousYear
} from '../utils/december2026Forecast';
import {
  buildWorkedHoursEntryId,
  calculateNetWorkedHours,
  getManagerDailyWorkedHoursSummary,
  resolveShiftClockTimes
} from '../utils/workedHoursUtils';
import { getStoredCustomHistoricalMonths } from '../utils/customHistoricalForecast';
import HistoricalMonthlyImportModal from './HistoricalMonthlyImportModal';

interface ManagerDailyWorkedHoursOverviewProps {
  employees: Employee[];
  shifts: Shift[];
  workedHours: WorkedHoursEntry[];
  initialWeekNumber?: number;
  onSaveWorkedHours?: (entry: WorkedHoursEntry) => void;
  onDeleteWorkedHours?: (entryId: string) => void;
}

interface ManagerEditCellState {
  employee: Employee;
  day: number;
  department: Department;
  actualStartTime: string;
  actualEndTime: string;
  breakMinutes: number;
  manualHoursOverride: string;
  notes: string;
  existingEntryId?: string;
  shiftId?: string;
}

export default function ManagerDailyWorkedHoursOverview({
  employees,
  shifts,
  workedHours,
  initialWeekNumber = CURRENT_WEEK_NUMBER,
  onSaveWorkedHours,
  onDeleteWorkedHours
}: ManagerDailyWorkedHoursOverviewProps) {
  const [selectedWeek, setSelectedWeek] = useState<number>(initialWeekNumber);
  const [departmentFilter, setDepartmentFilter] = useState<'all' | Department>('all');
  const [includeDrafts, setIncludeDrafts] = useState<boolean>(false);
  const [selectedDayDetail, setSelectedDayDetail] = useState<number | null>(null);
  const [mobileDayIdx, setMobileDayIdx] = useState<number>(() => (new Date().getDay() + 6) % 7);
  const [editCell, setEditCell] = useState<ManagerEditCellState | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [customForecastVersion, setCustomForecastVersion] = useState(0);

  const customMonthsCount = useMemo(
    () => getStoredCustomHistoricalMonths().length,
    [customForecastVersion]
  );

  const availableWeeks = useMemo(() => {
    const weekSet = new Set<number>();
    AVAILABLE_WEEKS.forEach(w => weekSet.add(w.weekNumber));
    FORECAST_WEEK_NUMBERS.forEach(w => weekSet.add(w));
    getCustomForecastWeekNumbers().forEach(w => weekSet.add(w));
    shifts.forEach(s => {
      if (typeof s.weekNumber === 'number' && s.weekNumber > 0) weekSet.add(s.weekNumber);
    });
    workedHours.forEach(w => {
      if (typeof w.weekNumber === 'number' && w.weekNumber > 0) weekSet.add(w.weekNumber);
    });
    weekSet.add(CURRENT_WEEK_NUMBER);
    return Array.from(weekSet).sort((a, b) => getWeekOrderWeight(a) - getWeekOrderWeight(b));
  }, [shifts, workedHours, customForecastVersion]);

  const weekMeta = getWeekMeta(selectedWeek);

  const dayForecasts = useMemo(
    () => Array.from({ length: 7 }, (_, dayIdx) => getDecember2026DayForecast(selectedWeek, dayIdx)),
    [selectedWeek, customForecastVersion]
  );

  const dayHolidayInfos = useMemo(
    () => Array.from({ length: 7 }, (_, dayIdx) => getWeekDayBelgianHolidayInfo(selectedWeek, dayIdx)),
    [selectedWeek]
  );

  const dayComparablePrev = useMemo(
    () => Array.from({ length: 7 }, (_, dayIdx) => getWeekDayComparablePreviousYear(selectedWeek, dayIdx)),
    [selectedWeek, customForecastVersion]
  );

  const week2025Ref = useMemo(
    () => getDecember2026WeekComparable2025Summary(selectedWeek, departmentFilter),
    [selectedWeek, departmentFilter, customForecastVersion]
  );

  const summary = useMemo(() => {
    return getManagerDailyWorkedHoursSummary(
      selectedWeek,
      employees,
      shifts,
      workedHours,
      departmentFilter,
      includeDrafts
    );
  }, [selectedWeek, employees, shifts, workedHours, departmentFilter, includeDrafts]);

  const sortedRows = useMemo(() => {
    return [...summary.employeeRows].sort((a, b) => {
      if (departmentFilter === 'all') {
        const deptOrderA = a.employee.department === 'keuken' ? 1 : 0;
        const deptOrderB = b.employee.department === 'keuken' ? 1 : 0;
        if (deptOrderA !== deptOrderB) return deptOrderA - deptOrderB;
      }
      // Show employees with hours in this week first, then alphabetically
      if ((b.totalEffectiveHours > 0 ? 1 : 0) !== (a.totalEffectiveHours > 0 ? 1 : 0)) {
        return b.totalEffectiveHours > 0 ? 1 : -1;
      }
      return (a.employee?.name || '').localeCompare(b.employee?.name || '');
    });
  }, [summary.employeeRows, departmentFilter]);

  const currentWeekIdx = availableWeeks.indexOf(selectedWeek);
  const canPrev = currentWeekIdx > 0;
  const canNext = currentWeekIdx < availableWeeks.length - 1;

  const openCellEditor = (emp: Employee, dayIdx: number) => {
    if (!onSaveWorkedHours) return;
    const row = sortedRows.find(r => r.employee.id === emp.id);
    const dayRes = row?.days[dayIdx];
    const existing = dayRes?.entries[0];
    const firstShift = dayRes?.scheduledShifts[0];

    if (existing) {
      setEditCell({
        employee: emp,
        day: dayIdx,
        department: existing.department || emp.department || 'zaal',
        actualStartTime: existing.actualStartTime || '16:00',
        actualEndTime: existing.actualEndTime || '23:00',
        breakMinutes: existing.breakMinutes ?? 0,
        manualHoursOverride: String(existing.hours),
        notes: existing.notes || '',
        existingEntryId: existing.id,
        shiftId: existing.shiftId || firstShift?.id
      });
      return;
    }

    if (firstShift) {
      const resolved = resolveShiftClockTimes(firstShift);
      const calc = calculateNetWorkedHours(resolved.startTime, resolved.endTime, 0, dayIdx, firstShift.notes);
      setEditCell({
        employee: emp,
        day: dayIdx,
        department: firstShift.department || emp.department || 'zaal',
        actualStartTime: resolved.startTime,
        actualEndTime: resolved.endTime,
        breakMinutes: 0,
        manualHoursOverride: String(calc),
        notes: firstShift.notes || '',
        shiftId: firstShift.id
      });
      return;
    }

    const start = dayIdx === 6 ? '11:00' : '17:00';
    const end = '23:00';
    setEditCell({
      employee: emp,
      day: dayIdx,
      department: emp.department || 'zaal',
      actualStartTime: start,
      actualEndTime: end,
      breakMinutes: 0,
      manualHoursOverride: String(calculateNetWorkedHours(start, end, 0, dayIdx)),
      notes: ''
    });
  };

  const handleSaveEditCell = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCell || !onSaveWorkedHours) return;

    const parsed = parseFloat(editCell.manualHoursOverride.replace(',', '.'));
    const fallbackCalc = calculateNetWorkedHours(
      editCell.actualStartTime,
      editCell.actualEndTime,
      editCell.breakMinutes,
      editCell.day
    );
    const finalHours = !isNaN(parsed) && parsed >= 0 ? Math.round(parsed * 10) / 10 : fallbackCalc;

    onSaveWorkedHours({
      id: editCell.existingEntryId || buildWorkedHoursEntryId(selectedWeek, editCell.day, editCell.employee.id),
      employeeId: editCell.employee.id,
      employeeName: editCell.employee.name,
      department: editCell.department,
      weekNumber: selectedWeek,
      day: editCell.day,
      shiftId: editCell.shiftId,
      actualStartTime: editCell.actualStartTime,
      actualEndTime: editCell.actualEndTime,
      breakMinutes: editCell.breakMinutes,
      hours: finalHours,
      notes: editCell.notes.trim() || undefined,
      updatedAt: Date.now(),
      updatedBy: 'Beheerder'
    });
    setEditCell(null);
  };

  const handleExportCSV = () => {
    const headers = [
      'Medewerker',
      'Afdeling',
      'Statuut',
      ...DAYS_SHORT_NL.map((d, i) => `${d} (${getDayDateInfo(selectedWeek, i).shortDate})`),
      'Totaal Effectief (u)',
      'Totaal Ingepland (u)',
      'Verschil (u)'
    ];

    const rows = sortedRows.map(r => [
      `"${r.employee.name}"`,
      `"${r.employee.department}"`,
      `"${r.employee.statuut}"`,
      ...r.days.map(d => (d.hours > 0 ? `${d.hours} (${d.source === 'actual' ? 'opgegeven' : 'planning'})` : '0')),
      r.totalEffectiveHours,
      r.totalScheduledHours,
      r.differenceHours
    ]);

    const footerRow = [
      '"TOTAAL PER DAG"',
      '""',
      '""',
      ...summary.dailyTotals.map(d => d.totalEffectiveHours),
      summary.totalEffectiveHours,
      summary.totalScheduledHours,
      summary.differenceHours
    ];

    const ref2025Rows: string[][] = [];
    if (week2025Ref.daysCovered > 0) {
      const refPeriodUpper = week2025Ref.referencePeriodLabel.toUpperCase();
      ref2025Rows.push([
        `"VERGELIJKBARE DAG (${refPeriodUpper})"`,
        '""',
        '""',
        ...dayForecasts.map(f => (f ? `"${f.comparable2025LabelFull}"` : '""')),
        '""',
        '""',
        '""'
      ]);
      ref2025Rows.push([
        `"REF. GEWERKT ${refPeriodUpper} (${departmentFilter === 'all' ? 'TOTAAL' : departmentFilter.toUpperCase()}) (U)"`,
        '""',
        '""',
        ...dayForecasts.map(f => (f ? String(getComparable2025HoursForDepartment(f, departmentFilter)) : '-')),
        String(week2025Ref.filteredHours),
        '""',
        '""'
      ]);
      if (week2025Ref.hasMultiYearJanReference || week2025Ref.referenceShortTag === "'26") {
        ref2025Rows.push([
          `"NORM-RICHTUREN (${departmentFilter === 'all' ? 'TOTAAL' : departmentFilter.toUpperCase()}) (U)"`,
          '""',
          '""',
          ...dayForecasts.map(f => (f ? String(getForecastHoursForDepartment(f, departmentFilter)) : '-')),
          String(week2025Ref.predictedFilteredHours),
          '""',
          '""'
        ]);
      }
      if (departmentFilter === 'all') {
        ref2025Rows.push([
          `"REF. GEWERKT ZAAL (${refPeriodUpper}) (U)"`,
          '""',
          '""',
          ...dayForecasts.map(f => (f ? String(f.comparable2025ZaalHours) : '-')),
          String(week2025Ref.zaalHours),
          '""',
          '""'
        ]);
        ref2025Rows.push([
          `"REF. GEWERKT KEUKEN (${refPeriodUpper}) (U)"`,
          '""',
          '""',
          ...dayForecasts.map(f => (f ? String(f.comparable2025KeukenHours) : '-')),
          String(week2025Ref.keukenHours),
          '""',
          '""'
        ]);
      }
      ref2025Rows.push([
        `"BEOORDELING ${refPeriodUpper} (ZAAL/KEUKEN/BEIDEN)"`,
        '""',
        '""',
        ...dayForecasts.map(f => (f ? `"${getComparable2025ScopeSummary(f, departmentFilter).fullText}"` : '""')),
        '""',
        '""',
        '""'
      ]);
    }

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(';'), ...rows.map(r => r.join(';')), footerRow.join(';'), ...ref2025Rows.map(r => r.join(';'))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `effectieve_uren_per_dag_week_${selectedWeek}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-3xl border-2 border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-6 font-sans">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shrink-0">
            <Clock size={20} className="stroke-[2.5]" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-tight">
              Dagoverzicht Effectief Gewerkte Uren
            </h3>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Per dag berekend: opgegeven uren van personeel tellen mee; waar niets opgegeven is gelden de ingeplande uren.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => canPrev && setSelectedWeek(availableWeeks[currentWeekIdx - 1])}
              disabled={!canPrev}
              className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30 text-slate-700 cursor-pointer"
              title="Vorige week"
            >
              <ChevronLeft size={16} />
            </button>
            <select
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(parseInt(e.target.value, 10))}
              className="bg-transparent text-xs font-black text-slate-900 px-1.5 py-1 focus:outline-none cursor-pointer"
            >
              {availableWeeks.map(wk => (
                <option key={wk} value={wk}>
                  {wk === SPECIAL_DAYS_WEEK_NUMBER ? 'Speciale dagen' : `Week ${wk}`} ({getWeekMeta(wk).dateRange})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => canNext && setSelectedWeek(availableWeeks[currentWeekIdx + 1])}
              disabled={!canNext}
              className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30 text-slate-700 cursor-pointer"
              title="Volgende week"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setDepartmentFilter('all')}
              className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                departmentFilter === 'all' ? 'bg-slate-900 text-white shadow-2xs' : 'text-slate-600 hover:bg-white'
              }`}
            >
              🌐 Alle
            </button>
            <button
              type="button"
              onClick={() => setDepartmentFilter('zaal')}
              className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                departmentFilter === 'zaal' ? 'bg-orange-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-white'
              }`}
            >
              🍽️ Zaal
            </button>
            <button
              type="button"
              onClick={() => setDepartmentFilter('keuken')}
              className={`px-2.5 py-1.5 rounded-lg transition cursor-pointer ${
                departmentFilter === 'keuken' ? 'bg-amber-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-white'
              }`}
            >
              🍳 Keuken
            </button>
          </div>

          <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeDrafts}
              onChange={(e) => setIncludeDrafts(e.target.checked)}
              className="rounded text-orange-600 h-3.5 w-3.5 cursor-pointer"
            />
            <span>Incl. concept-rooster</span>
          </label>

          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Upload een CSV- of Excel-bestand met maandcijfers (Horeca Inkomsten per Gewerkt Uur) om direct richturen voor volgend jaar te berekenen"
          >
            <Upload size={14} />
            <span>Importeer CSV/Excel</span>
            {customMonthsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded bg-white/20 text-[10px] font-black tabular-nums">
                +{customMonthsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download size={14} />
            <span>CSV Export</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50/70 p-4 rounded-2xl border border-emerald-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-900">
            Totaal Effectieve Uren (W{selectedWeek})
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {summary.totalEffectiveHours} <span className="text-xs font-bold text-slate-500">uur</span>
          </div>
          <div className="text-[11px] text-emerald-900 font-medium mt-0.5">
            {weekMeta.dateRange}
          </div>
          {week2025Ref.daysCovered > 0 && (
            <div className="mt-1.5 pt-1.5 border-t border-emerald-200/70 text-[10.5px] font-bold text-amber-900 space-y-0.5">
              <div>
                Ref. {week2025Ref.referencePeriodLabel}
                {week2025Ref.daysCovered < 7 ? ` (${week2025Ref.daysCovered}d)` : ''}:{' '}
                <span className="font-black">{week2025Ref.filteredHours}u</span>
              </div>
              {departmentFilter === 'all' && (
                <span className="block text-[9.5px] font-semibold text-amber-800">
                  Zaal {week2025Ref.zaalHours}u • Keuken {week2025Ref.keukenHours}u
                </span>
              )}
              {(week2025Ref.hasMultiYearJanReference || week2025Ref.referenceShortTag === "'26") && (
                <div className="text-[9.5px] font-black text-sky-900">
                  🎯 Norm-richturen: {week2025Ref.predictedFilteredHours}u
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-white p-4 rounded-2xl border border-emerald-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
            Door Personeel Opgegeven
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {summary.totalActualSubmittedHours} <span className="text-xs font-bold text-slate-500">uur</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
            {summary.actualSubmissionsCount} dagopgaven ingediend
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-orange-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-orange-900">
            Via Planning (Fallback)
          </div>
          <div className="text-2xl font-black text-orange-600 mt-1">
            {summary.totalScheduledFallbackHours} <span className="text-xs font-bold text-slate-500">uur</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
            {summary.scheduledFallbackCount} diensten zonder opgave
          </div>
        </div>

        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-700">
            Verschil t.o.v. Gepland
          </div>
          <div className={`text-2xl font-black mt-1 ${summary.differenceHours >= 0 ? 'text-slate-900' : 'text-amber-700'}`}>
            {summary.differenceHours > 0 ? `+${summary.differenceHours}` : summary.differenceHours}{' '}
            <span className="text-xs font-bold text-slate-500">uur</span>
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-0.5">
            Ingepland totaal: {summary.totalScheduledHours}u
          </div>
        </div>
      </div>

      {/* 7 Daily Summary Cards (Maandag t/m Zondag) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-xs font-black uppercase tracking-tight text-slate-800 flex items-center gap-1.5">
            <Calendar size={15} className="text-emerald-600" />
            <span>Effectief Gewerkte Uren per Dag (Week {selectedWeek})</span>
          </h4>
          <span className="text-[11px] text-slate-500">
            Klik op een dag om enkel die dag te bekijken of klik op een cel om uren aan te passen.
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {summary.dailyTotals.map((dayBucket) => {
            const dayInfo = getDayDateInfo(selectedWeek, dayBucket.day);
            const isSelectedDay = selectedDayDetail === dayBucket.day;
            const dayForecast = dayForecasts[dayBucket.day];
            const holidayInfo = dayHolidayInfos[dayBucket.day];
            const prevDay = dayComparablePrev[dayBucket.day];
            const comparable2025Hours = dayForecast
              ? getComparable2025HoursForDepartment(dayForecast, departmentFilter)
              : null;
            const scopeSummary = dayForecast
              ? getComparable2025ScopeSummary(dayForecast, departmentFilter)
              : null;
            const comparable2025RevPerHour = dayForecast
              ? getComparable2025RevenuePerHourForDepartment(dayForecast, departmentFilter)
              : null;

            return (
              <button
                key={dayBucket.day}
                type="button"
                onClick={() => setSelectedDayDetail(isSelectedDay ? null : dayBucket.day)}
                className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between ${
                  isSelectedDay
                    ? 'bg-emerald-50 border-emerald-500 shadow-sm'
                    : dayBucket.totalEffectiveHours > 0
                    ? 'bg-white border-slate-200 hover:border-orange-300'
                    : 'bg-slate-50/70 border-slate-200/70 opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <span className="text-xs font-black uppercase text-slate-800">
                      {DAYS_SHORT_NL[dayBucket.day]}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">{dayInfo.shortDate}</span>
                  </div>
                  {holidayInfo?.badgeLabel && (
                    <div
                      className="mt-1.5 inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-900 border border-sky-200 max-w-full truncate"
                      title={holidayInfo.fullLabel || holidayInfo.badgeLabel}
                    >
                      🏫 {holidayInfo.schoolHoliday?.shortName || holidayInfo.badgeLabel}
                    </div>
                  )}
                </div>

                <div className="my-2">
                  <div className="text-2xl font-black text-slate-900 leading-none">
                    {dayBucket.totalEffectiveHours}
                    <span className="text-xs font-bold text-slate-500 ml-0.5">u</span>
                  </div>
                </div>

                <div className="space-y-1 text-[10px] font-bold">
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Opgegeven ({dayBucket.actualStaffCount}):</span>
                    <span>{dayBucket.actualSubmittedHours}u</span>
                  </div>
                  <div className="flex items-center justify-between text-orange-700">
                    <span>Planning ({dayBucket.scheduledFallbackStaffCount}):</span>
                    <span>{dayBucket.scheduledFallbackHours}u</span>
                  </div>

                  {dayForecast && comparable2025Hours !== null ? (
                    <div
                      className="pt-1.5 mt-1.5 border-t border-slate-100 space-y-1"
                      title={`Vergelijkbaar met ${dayForecast.comparable2025LabelFull}: ${dayForecast.comparable2025ZaalHours}u zaal + ${dayForecast.comparable2025KeukenHours}u keuken = ${dayForecast.comparable2025TotalHours}u totaal${(dayForecast.multiYearReference || dayForecast.referenceShortTag === "'26") ? ` • Norm-richturen: ${getForecastHoursForDepartment(dayForecast, departmentFilter)}u` : ''}${scopeSummary ? ` • ${scopeSummary.fullText}` : ''}${comparable2025RevPerHour ? ` (€${comparable2025RevPerHour.toFixed(0)}/u)` : ''}`}
                    >
                      <div className="flex items-center justify-between text-amber-900">
                        <span className="flex items-center gap-1 truncate">
                          <TrendingUp size={10} className="shrink-0" />
                          <span className="truncate">{dayForecast.comparable2025LabelShort}</span>
                        </span>
                        <span className="font-black tabular-nums shrink-0 ml-1">{comparable2025Hours}u</span>
                      </div>
                      {departmentFilter === 'all' && (
                        <div className="text-[9.5px] font-semibold text-amber-800/90 tabular-nums">
                          🍽️ {dayForecast.comparable2025ZaalHours}u • 🍳 {dayForecast.comparable2025KeukenHours}u
                        </div>
                      )}
                      {(dayForecast.multiYearReference || dayForecast.referenceShortTag === "'26") && (
                        <div className="flex items-center justify-between text-[9.5px] font-black text-sky-900 tabular-nums">
                          <span>🎯 Norm:</span>
                          <span>{getForecastHoursForDepartment(dayForecast, departmentFilter)}u</span>
                        </div>
                      )}
                      {scopeSummary && (
                        <div
                          className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border text-center leading-tight ${scopeSummary.badgeMeta.compactClass}`}
                        >
                          <div className="truncate">
                            {getReferenceShortTag(dayForecast)}: {scopeSummary.compactText}
                          </div>
                          {scopeSummary.subNote && (
                            <div className="text-[8px] font-bold opacity-85 truncate">{scopeSummary.subNote}</div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : prevDay && holidayInfo?.isSchoolHoliday ? (
                    <div
                      className="pt-1.5 mt-1.5 border-t border-slate-100 text-[9px] font-semibold text-sky-800 truncate"
                      title={`Overeenkomstige schoolvakantiedag vorig jaar: ${prevDay.comparableLabelFull}`}
                    >
                      ≈ {prevDay.comparableLabelShort}
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Drilldown (when clicking one of the 7 day cards) */}
      {selectedDayDetail !== null && (
        <div className="bg-emerald-50/50 border-2 border-emerald-200 rounded-2xl p-4 space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black uppercase text-emerald-950 flex items-center gap-2">
              <Users size={15} className="text-emerald-600" />
              <span>
                Detail {DAYS_FULL_NL[selectedDayDetail]} ({getDayDateInfo(selectedWeek, selectedDayDetail).shortDate}) — Totaal:{' '}
                {summary.dailyTotals[selectedDayDetail].totalEffectiveHours}u
              </span>
            </h4>
            <button
              type="button"
              onClick={() => setSelectedDayDetail(null)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer flex items-center gap-1"
            >
              <X size={14} /> Sluit
            </button>
          </div>

          {(() => {
            const f = dayForecasts[selectedDayDetail];
            const hInfo = dayHolidayInfos[selectedDayDetail];
            const prevDay = dayComparablePrev[selectedDayDetail];
            if (!f && !hInfo?.badgeLabel && !prevDay) return null;

            if (!f) {
              return (
                <div className="bg-sky-50/80 border border-sky-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 text-sky-950 font-bold flex-wrap">
                    {hInfo?.badgeLabel && (
                      <span className="px-2 py-0.5 rounded-lg bg-sky-100 border border-sky-300 font-black">
                        🏫 {hInfo.fullLabel || hInfo.badgeLabel} (België)
                      </span>
                    )}
                    {prevDay && (
                      <span>
                        Overeenkomstige dag vorig jaar: <strong>{prevDay.comparableLabelFull}</strong>
                      </span>
                    )}
                  </div>
                </div>
              );
            }

            const scopeSummary = getComparable2025ScopeSummary(f, departmentFilter);
            const zaalMeta = getHoursStatusBadgeMeta(f.comparable2025StatusZaal);
            const keukenMeta = getHoursStatusBadgeMeta(f.comparable2025StatusKeuken);
            const revPerHour = getComparable2025RevenuePerHourForDepartment(f, departmentFilter);
            const refTag = getReferenceShortTag(f);
            const mr = f.multiYearReference;
            const normHours = getForecastHoursForDepartment(f, departmentFilter);

            return (
              <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-3.5 py-2.5 space-y-2 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-amber-950 font-bold flex-wrap">
                    <TrendingUp size={14} className="text-amber-700 shrink-0" />
                    <span>
                      Referentie ({f.referencePeriodLabel || '2025'}): <strong>{f.comparable2025LabelFull}</strong>
                    </span>
                    {hInfo?.badgeLabel && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 border border-sky-200 text-[10px] font-black">
                        🏫 {hInfo.fullLabel || hInfo.badgeLabel} (BE)
                      </span>
                    )}
                  </div>
                  <div className="text-amber-900 font-bold tabular-nums">
                    {refTag === "'25/'26" ? "Gem. '25/'26 gewerkt:" : `Gewerkt (${refTag}):`}{' '}
                    <strong>{getComparable2025HoursForDepartment(f, departmentFilter)}u</strong>
                    {departmentFilter === 'all' && (
                      <span className="text-amber-800 font-semibold">
                        {' '}(🍽️ Zaal {f.comparable2025ZaalHours}u • 🍳 Keuken {f.comparable2025KeukenHours}u)
                      </span>
                    )}
                  </div>
                </div>
                {(mr || refTag === "'26") && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] pt-1 border-t border-amber-200/60 tabular-nums">
                    {mr ? (
                      <div className="flex flex-wrap items-center gap-3 text-amber-900 font-semibold">
                        <span>
                          📅 {mr.label2025Short}:{' '}
                          <strong>
                            {departmentFilter === 'zaal'
                              ? mr.year2025.zaalHours
                              : departmentFilter === 'keuken'
                              ? mr.year2025.keukenHours
                              : mr.year2025.totalHours}u
                          </strong>
                          {departmentFilter === 'all' && ` (🍽️ ${mr.year2025.zaalHours}u / 🍳 ${mr.year2025.keukenHours}u)`}
                        </span>
                        <span>
                          📅 {mr.label2026Short}:{' '}
                          <strong>
                            {departmentFilter === 'zaal'
                              ? mr.year2026.zaalHours
                              : departmentFilter === 'keuken'
                              ? mr.year2026.keukenHours
                              : mr.year2026.totalHours}u
                          </strong>
                          {departmentFilter === 'all' && ` (🍽️ ${mr.year2026.zaalHours}u / 🍳 ${mr.year2026.keukenHours}u)`}
                        </span>
                      </div>
                    ) : (
                      <span className="text-amber-900 font-semibold">Basisnorm €124/€140 keuken • €162 zaal</span>
                    )}
                    <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-950 border border-sky-200 font-black">
                      🎯 Norm-richturen: {normHours}u
                      {departmentFilter === 'all' && ` (🍽️ ${f.predictedZaalHours}u • 🍳 ${f.predictedKeukenHours}u)`}
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-200/70">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-lg border text-[10.5px] font-black ${scopeSummary.badgeMeta.badgeClass}`}
                    title={`Omzet per uur (${refTag}): €${revPerHour.toFixed(2)}/u`}
                  >
                    Beoordeling {refTag}: {scopeSummary.fullText}
                  </span>
                  {departmentFilter === 'all' && (
                    <>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[10px] font-black ${zaalMeta.compactClass}`}>
                        🍽️ Zaal: {zaalMeta.label}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[10px] font-black ${keukenMeta.compactClass}`}>
                        🍳 Keuken: {keukenMeta.label}
                      </span>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {sortedRows
              .filter(r => r.days[selectedDayDetail].hours > 0 || r.days[selectedDayDetail].source === 'actual')
              .map(r => {
                const cell = r.days[selectedDayDetail];
                const entry = cell.entries[0];
                const shift = cell.scheduledShifts[0];

                return (
                  <div
                    key={r.employee.id}
                    className={`bg-white p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      cell.source === 'actual' ? 'border-emerald-300' : 'border-orange-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-900 truncate">{r.employee.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {cell.source === 'actual' && entry ? (
                          <span className="text-emerald-700 font-bold">
                            Opgegeven: {entry.actualStartTime} - {entry.actualEndTime}
                            {entry.breakMinutes ? ` (-${entry.breakMinutes}m)` : ''}
                          </span>
                        ) : shift ? (
                          <span className="text-orange-700 font-semibold">
                            Ingepland: {shift.startTime} - {shift.endTime}
                          </span>
                        ) : null}
                      </div>
                      {entry?.notes && (
                        <div className="text-[10px] italic text-slate-500 truncate">{entry.notes}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-sm font-black ${
                          cell.source === 'actual' ? 'text-emerald-700' : 'text-orange-600'
                        }`}
                      >
                        {cell.hours}u
                      </span>
                      {onSaveWorkedHours && (
                        <button
                          type="button"
                          onClick={() => openCellEditor(r.employee, selectedDayDetail)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                          title="Bewerk gewerkte uren"
                        >
                          <Edit3 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            {sortedRows.filter(r => r.days[selectedDayDetail].hours > 0 || r.days[selectedDayDetail].source === 'actual').length === 0 && (
              <div className="col-span-full text-xs text-slate-500 py-2">
                Geen opgegeven of ingeplande uren op deze dag.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Matrix Table: Medewerker x Ma t/m Zo (Desktop) + Dagkaarten (Smartphone) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-black uppercase tracking-tight text-slate-700">
            Overzicht per Medewerker &amp; Dag
          </span>
          <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Door personeel opgegeven
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" /> Ingepland (geen opgave)
            </span>
          </div>
        </div>

        {/* 📱 MOBILE DAY-BY-DAY VIEW (< md) */}
        <div className="md:hidden space-y-3">
          <div className="grid grid-cols-7 gap-1 bg-slate-100 p-1 rounded-2xl">
            {DAYS_SHORT_NL.map((dLabel, dIdx) => {
              const bucket = summary.dailyTotals[dIdx];
              const isActive = mobileDayIdx === dIdx;
              const mobForecast = dayForecasts[dIdx];
              return (
                <button
                  key={dLabel}
                  type="button"
                  onClick={() => setMobileDayIdx(dIdx)}
                  className={`py-2 px-1 rounded-xl text-center transition cursor-pointer min-h-[48px] flex flex-col items-center justify-center ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  <span className="text-[10px] font-black uppercase leading-none">{dLabel}</span>
                  <span className={`text-[10px] font-bold mt-1 tabular-nums ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                    {bucket?.totalEffectiveHours || 0}u
                  </span>
                  {mobForecast && (
                    <span className={`text-[8.5px] font-bold leading-tight tabular-nums ${isActive ? 'text-emerald-100/90' : 'text-amber-700'}`}>
                      {getReferenceShortTag(mobForecast)}: {getComparable2025HoursForDepartment(mobForecast, departmentFilter)}u
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="font-black text-emerald-950">
              {DAYS_FULL_NL[mobileDayIdx]} ({getDayDateInfo(selectedWeek, mobileDayIdx).shortDate})
            </span>
            <span className="font-black text-emerald-800 tabular-nums">
              Totaal: {summary.dailyTotals[mobileDayIdx]?.totalEffectiveHours || 0}u
            </span>
          </div>

          {(() => {
            const mf = dayForecasts[mobileDayIdx];
            const mHoliday = dayHolidayInfos[mobileDayIdx];
            const mPrev = dayComparablePrev[mobileDayIdx];
            if (!mf && !mHoliday?.badgeLabel) return null;

            if (!mf) {
              return (
                <div className="bg-sky-50/80 border border-sky-200 rounded-2xl px-3.5 py-2 text-[11px] space-y-0.5">
                  <div className="font-black text-sky-900">🏫 {mHoliday?.fullLabel || mHoliday?.badgeLabel} (BE)</div>
                  {mPrev && (
                    <div className="text-[10px] font-semibold text-sky-800">
                      Overeenkomstig vorig jaar: {mPrev.comparableLabelFull}
                    </div>
                  )}
                </div>
              );
            }

            const mScope = getComparable2025ScopeSummary(mf, departmentFilter);
            const mTag = getReferenceShortTag(mf);
            return (
              <div className="bg-amber-50/80 border border-amber-200 rounded-2xl px-3.5 py-2 text-[11px] space-y-1">
                <div className="flex items-center justify-between font-bold text-amber-950">
                  <span>{mTag === "'25/'26" ? "Vergelijkbaar '25/'26:" : `Gewerkt (${mTag}):`}</span>
                  <span className="font-black tabular-nums">
                    {getComparable2025HoursForDepartment(mf, departmentFilter)}u
                    {departmentFilter === 'all' && ` (🍽️ ${mf.comparable2025ZaalHours}u / 🍳 ${mf.comparable2025KeukenHours}u)`}
                  </span>
                </div>
                {(mf.multiYearReference || mTag === "'26") && (
                  <div className="flex items-center justify-between text-[10px] font-black text-sky-900 tabular-nums">
                    <span>🎯 Norm-richturen:</span>
                    <span>
                      {getForecastHoursForDepartment(mf, departmentFilter)}u
                      {departmentFilter === 'all' && ` (🍽️ ${mf.predictedZaalHours}u / 🍳 ${mf.predictedKeukenHours}u)`}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-semibold text-amber-800">
                    {mf.comparable2025LabelFull}
                    {mHoliday?.badgeLabel ? ` • 🏫 ${mHoliday.badgeLabel}` : ''}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded-md border text-[9.5px] font-black ${mScope.badgeMeta.compactClass}`}>
                    {mTag}: {mScope.fullText}
                  </span>
                </div>
              </div>
            );
          })()}

          <div className="space-y-2">
            {sortedRows.map(row => {
              const cell = row.days[mobileDayIdx];
              const entry = cell.entries[0];
              const shift = cell.scheduledShifts[0];
              const hasHours = cell.hours > 0 || cell.source === 'actual';

              return (
                <div
                  key={`mob_wh_${row.employee.id}`}
                  onClick={() => openCellEditor(row.employee, mobileDayIdx)}
                  className={`p-3.5 rounded-2xl border-2 border-l-4 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition ${
                    row.employee.department === 'keuken' ? 'border-l-amber-400' : 'border-l-orange-400'
                  } ${
                    cell.source === 'actual'
                      ? 'bg-emerald-50/50 border-emerald-300'
                      : cell.source === 'scheduled'
                      ? 'bg-amber-50/50 border-amber-200'
                      : 'bg-white border-slate-200 opacity-80'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-black text-xs text-slate-900 truncate">{row.employee.name}</span>
                      <span
                        className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                          row.employee.department === 'keuken'
                            ? 'bg-amber-100 text-amber-950 border-amber-300'
                            : 'bg-orange-100 text-orange-950 border-orange-200'
                        }`}
                      >
                        {row.employee.department === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-slate-600">
                      {cell.source === 'actual' && entry ? (
                        <span className="text-emerald-700 font-bold">
                          Opgegeven: {entry.actualStartTime} - {entry.actualEndTime}
                        </span>
                      ) : cell.source === 'scheduled' && shift ? (
                        <span className="text-amber-800 font-semibold">
                          Ingepland: {shift.startTime} - {shift.endTime}
                        </span>
                      ) : (
                        <span className="text-slate-400">Geen uren • Tik om in te vullen</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <span className={`text-sm font-black tabular-nums block ${
                        cell.source === 'actual'
                          ? 'text-emerald-700'
                          : cell.source === 'scheduled'
                          ? 'text-amber-700'
                          : 'text-slate-400'
                      }`}>
                        {hasHours ? `${cell.hours}u` : '0u'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold tabular-nums">
                        Week: {row.totalEffectiveHours}u
                      </span>
                    </div>
                    {onSaveWorkedHours && (
                      <span className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center">
                        <Edit3 size={14} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 💻 DESKTOP MATRIX TABLE (md+) */}
        <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 sticky left-0 bg-slate-100 z-10 min-w-[150px]">Medewerker</th>
                {DAYS_SHORT_NL.map((d, idx) => {
                  const headerForecast = dayForecasts[idx];
                  const headerHoliday = dayHolidayInfos[idx];
                  const headerPrev = dayComparablePrev[idx];
                  return (
                    <th
                      key={d}
                      title={
                        headerForecast
                          ? `Vergelijkbaar met ${headerForecast.comparable2025LabelFull}${headerHoliday?.fullLabel ? ` • ${headerHoliday.fullLabel}` : ''}`
                          : headerPrev && headerHoliday?.isSchoolHoliday
                          ? `${headerHoliday.fullLabel} • Vergelijkbaar met ${headerPrev.comparableLabelFull}`
                          : undefined
                      }
                      className={`py-3 px-2 text-center min-w-[88px] ${
                        selectedDayDetail === idx ? 'bg-emerald-100 text-emerald-950' : ''
                      }`}
                    >
                      <div>{d}</div>
                      <div className="text-[9px] font-bold text-slate-500 normal-case">
                        {getDayDateInfo(selectedWeek, idx).shortDate}
                      </div>
                      {headerHoliday?.badgeLabel && (
                        <div className="text-[8.5px] font-black text-sky-900 bg-sky-100/90 border border-sky-200 rounded px-1 py-0.2 normal-case mt-0.5 whitespace-nowrap">
                          🏫 {headerHoliday.schoolHoliday?.shortName || headerHoliday.badgeLabel}
                        </div>
                      )}
                      {headerForecast ? (
                        <div className="text-[8.5px] font-semibold text-amber-800 normal-case mt-0.5 whitespace-nowrap">
                          ≈ {headerForecast.comparable2025LabelShort.replace(' 2025', " '25")}
                        </div>
                      ) : headerPrev && headerHoliday?.isSchoolHoliday ? (
                        <div className="text-[8.5px] font-semibold text-sky-800 normal-case mt-0.5 whitespace-nowrap">
                          ≈ {headerPrev.comparableLabelShort}
                        </div>
                      ) : null}
                    </th>
                  );
                })}
                <th className="py-3 px-3 text-right bg-emerald-50 text-emerald-950 min-w-[85px]">
                  Effectief
                </th>
                <th className="py-3 px-3 text-right min-w-[80px]">Gepland</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedRows.map((row, rowIdx) => {
                const prevRow = rowIdx > 0 ? sortedRows[rowIdx - 1] : null;
                const showDeptGroupHeader =
                  departmentFilter === 'all' &&
                  (rowIdx === 0 || (prevRow?.employee.department || 'zaal') !== (row.employee.department || 'zaal'));
                const isKeukenRow = row.employee.department === 'keuken';
                return (
                  <React.Fragment key={row.employee.id}>
                    {showDeptGroupHeader && (
                      <tr className={isKeukenRow ? 'bg-amber-50/90 border-y border-amber-200' : 'bg-orange-50/90 border-y border-orange-200'}>
                        <td
                          colSpan={10}
                          className={`py-2 px-3 font-black uppercase text-[10.5px] tracking-wider ${
                            isKeukenRow ? 'text-amber-950' : 'text-orange-950'
                          }`}
                        >
                          {isKeukenRow ? '🍳 Afdeling Keuken' : '🍽️ Afdeling Zaal'}
                        </td>
                      </tr>
                    )}
                    <tr className="hover:bg-slate-50/70 transition">
                      <td
                        className={`py-2.5 px-3 sticky left-0 bg-white font-bold text-slate-900 border-r border-slate-100 border-l-4 ${
                          isKeukenRow ? 'border-l-amber-400' : 'border-l-orange-400'
                        }`}
                      >
                        <div className="truncate max-w-[160px]">{row.employee.name}</div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded border ${
                              isKeukenRow
                                ? 'bg-amber-100 text-amber-950 border-amber-300'
                                : 'bg-orange-100 text-orange-950 border-orange-200'
                            }`}
                          >
                            {isKeukenRow ? '🍳 Keuken' : '🍽️ Zaal'}
                          </span>
                          <span className="text-[10px] font-medium text-slate-400">{row.employee.statuut}</span>
                        </div>
                      </td>

                      {row.days.map((cell, dayIdx) => {
                        const entry = cell.entries[0];
                        return (
                          <td
                            key={dayIdx}
                            onClick={() => openCellEditor(row.employee, dayIdx)}
                            title={
                              cell.source === 'actual' && entry
                                ? `Opgegeven: ${entry.actualStartTime}-${entry.actualEndTime} (${cell.hours}u)${cell.scheduledHours ? ` • Gepland was ${cell.scheduledHours}u` : ''}${entry.notes ? ` • ${entry.notes}` : ''}`
                                : cell.source === 'scheduled'
                                ? `Volgens planning: ${cell.scheduledHours}u (klik om werkelijke uren in te vullen)`
                                : 'Klik om gewerkte uren toe te voegen'
                            }
                            className={`py-2 px-1.5 text-center cursor-pointer transition ${
                              selectedDayDetail === dayIdx ? 'bg-emerald-50/40' : ''
                            }`}
                          >
                            {cell.source === 'actual' ? (
                              <div className="inline-flex flex-col items-center px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 min-w-[54px]">
                                <span className="font-mono font-black text-xs">{cell.hours}u</span>
                                {entry && (
                                  <span className="text-[9px] text-emerald-700 leading-tight">
                                    {entry.actualStartTime}-{entry.actualEndTime}
                                  </span>
                                )}
                              </div>
                            ) : cell.source === 'scheduled' ? (
                              <div className="inline-flex flex-col items-center px-2 py-1 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-900 min-w-[54px]">
                                <span className="font-mono font-bold text-xs">{cell.hours}u</span>
                                <span className="text-[8.5px] uppercase text-amber-700 leading-tight">plan</span>
                              </div>
                            ) : (
                              <span className="text-slate-300 hover:text-orange-500 font-bold text-xs px-2 py-1 inline-block">
                                -
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-800 bg-emerald-50/40">
                        <div>{row.totalEffectiveHours} u</div>
                        {row.actualDaysCount > 0 && (
                          <div className="text-[9px] font-sans font-bold text-emerald-700 flex items-center justify-end gap-0.5">
                            <CheckCircle2 size={9} /> {row.actualDaysCount}d opgegeven
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-500">
                        {row.totalScheduledHours} u
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
              <tr>
                <td className="py-3 px-3 sticky left-0 bg-slate-100 uppercase text-[11px]">
                  Totaal per dag
                </td>
                {summary.dailyTotals.map((dayBucket) => (
                  <td key={dayBucket.day} className="py-3 px-2 text-center font-mono">
                    <div className="text-xs font-black text-slate-900">{dayBucket.totalEffectiveHours}u</div>
                    {dayBucket.totalScheduledHours !== dayBucket.totalEffectiveHours && (
                      <div className="text-[9px] text-slate-500 font-normal">
                        plan {dayBucket.totalScheduledHours}u
                      </div>
                    )}
                  </td>
                ))}
                <td className="py-3 px-3 text-right font-mono font-black text-emerald-800 bg-emerald-100/70">
                  {summary.totalEffectiveHours} u
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-slate-600">
                  {summary.totalScheduledHours} u
                </td>
              </tr>
              {week2025Ref.daysCovered > 0 && (
                <tr className="bg-amber-50/70 border-t border-amber-200 text-amber-950">
                  <td className="py-2.5 px-3 sticky left-0 bg-amber-50/95 uppercase text-[10px] leading-snug">
                    <div className="font-black text-amber-950">
                      {week2025Ref.referenceShortTag === "'25"
                        ? 'Vergelijkbaar 2025'
                        : `Referentie ${week2025Ref.referenceShortTag}`}
                    </div>
                    <div className="text-[9px] font-semibold text-amber-800 normal-case">
                      gewerkte uren &amp; norm ({week2025Ref.referencePeriodLabel})
                    </div>
                  </td>
                  {summary.dailyTotals.map((dayBucket) => {
                    const f = dayForecasts[dayBucket.day];
                    if (!f) {
                      return (
                        <td key={`ref25_${dayBucket.day}`} className="py-2.5 px-2 text-center text-slate-400 font-normal text-[10px]">
                          -
                        </td>
                      );
                    }
                    const refVal = getComparable2025HoursForDepartment(f, departmentFilter);
                    const scopeSummary = getComparable2025ScopeSummary(f, departmentFilter);
                    const revPerHour = getComparable2025RevenuePerHourForDepartment(f, departmentFilter);
                    const normVal = getForecastHoursForDepartment(f, departmentFilter);
                    const showNorm = Boolean(f.multiYearReference || f.referenceShortTag === "'26");
                    return (
                      <td
                        key={`ref25_${dayBucket.day}`}
                        className="py-2.5 px-1.5 text-center font-mono align-top"
                        title={`Referentie ${f.comparable2025LabelFull}: ${f.comparable2025ZaalHours}u zaal + ${f.comparable2025KeukenHours}u keuken = ${f.comparable2025TotalHours}u${showNorm ? ` • Norm-richturen: ${normVal}u` : ''} • ${scopeSummary.fullText} (€${revPerHour.toFixed(0)}/u)`}
                      >
                        <div className="text-xs font-black text-amber-950">{refVal}u</div>
                        {departmentFilter === 'all' && (
                          <div className="text-[8.5px] font-sans font-bold text-amber-800 leading-tight whitespace-nowrap">
                            🍽️ {f.comparable2025ZaalHours} • 🍳 {f.comparable2025KeukenHours}
                          </div>
                        )}
                        {showNorm && (
                          <div className="text-[8.5px] font-sans font-black text-sky-900 leading-tight mt-0.5 whitespace-nowrap">
                            🎯 Norm: {normVal}u
                          </div>
                        )}
                        <div className="text-[8.5px] font-sans font-semibold text-amber-700 leading-tight mt-0.5 whitespace-nowrap">
                          ≈ {f.comparable2025LabelShort.replace(' 2025', " '25")}
                        </div>
                        <div
                          className={`mt-1 inline-block font-sans text-[8.5px] font-black px-1.5 py-0.5 rounded border leading-tight whitespace-nowrap ${scopeSummary.badgeMeta.compactClass}`}
                        >
                          <div>{scopeSummary.compactText}</div>
                          {scopeSummary.subNote && (
                            <div className="text-[7.5px] font-bold opacity-85">{scopeSummary.subNote}</div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-3 text-right font-mono bg-amber-100/70 align-top">
                    <div className="text-xs font-black text-amber-950">{week2025Ref.filteredHours} u</div>
                    {departmentFilter === 'all' && (
                      <div className="text-[8.5px] font-sans font-bold text-amber-800 leading-tight whitespace-nowrap">
                        🍽️ {week2025Ref.zaalHours} • 🍳 {week2025Ref.keukenHours}
                      </div>
                    )}
                    {week2025Ref.hasMultiYearJanReference && (
                      <div className="text-[8.5px] font-sans font-black text-sky-900 leading-tight mt-0.5 whitespace-nowrap">
                        🎯 {week2025Ref.predictedFilteredHours} u
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right text-[10px] font-sans font-semibold text-amber-800 align-top">
                    {week2025Ref.daysCovered}d {week2025Ref.referenceShortTag}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>
      </div>

      {/* Quick Edit Modal for Manager */}
      {editCell && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-emerald-200 overflow-hidden animate-in fade-in duration-150 max-h-[92dvh] overflow-y-auto">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black uppercase tracking-tight">
                  {editCell.employee.name} • {DAYS_FULL_NL[editCell.day]}
                </h3>
                <p className="text-xs text-emerald-100">
                  Week {selectedWeek} ({getDayDateInfo(selectedWeek, editCell.day).shortDate})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditCell(null)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEditCell} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Begintijd
                  </label>
                  <input
                    type="time"
                    required
                    value={editCell.actualStartTime}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      const calc = calculateNetWorkedHours(nextStart, editCell.actualEndTime, editCell.breakMinutes, editCell.day);
                      setEditCell({ ...editCell, actualStartTime: nextStart, manualHoursOverride: String(calc) });
                    }}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Eindtijd
                  </label>
                  <input
                    type="time"
                    required
                    value={editCell.actualEndTime}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      const calc = calculateNetWorkedHours(editCell.actualStartTime, nextEnd, editCell.breakMinutes, editCell.day);
                      setEditCell({ ...editCell, actualEndTime: nextEnd, manualHoursOverride: String(calc) });
                    }}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Pauze (min)
                  </label>
                  <select
                    value={editCell.breakMinutes}
                    onChange={(e) => {
                      const mins = parseInt(e.target.value, 10);
                      const calc = calculateNetWorkedHours(editCell.actualStartTime, editCell.actualEndTime, mins, editCell.day);
                      setEditCell({ ...editCell, breakMinutes: mins, manualHoursOverride: String(calc) });
                    }}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
                  >
                    <option value={0}>0 min</option>
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>60 min</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Effectieve Uren
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="24"
                    required
                    value={editCell.manualHoursOverride}
                    onChange={(e) => setEditCell({ ...editCell, manualHoursOverride: e.target.value })}
                    className="w-full border-2 border-emerald-300 bg-emerald-50/40 rounded-xl px-3 py-2 font-black text-emerald-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                  Afdeling & Opmerking
                </label>
                <div className="flex gap-2">
                  <select
                    value={editCell.department}
                    onChange={(e) => setEditCell({ ...editCell, department: e.target.value as Department })}
                    className="border-2 border-slate-200 rounded-xl px-2.5 py-2 font-bold text-slate-800"
                  >
                    <option value="zaal">Zaal</option>
                    <option value="keuken">Keuken</option>
                  </select>
                  <input
                    type="text"
                    value={editCell.notes}
                    onChange={(e) => setEditCell({ ...editCell, notes: e.target.value })}
                    placeholder="Opmerking..."
                    className="flex-1 border-2 border-slate-200 rounded-xl px-3 py-2 font-medium text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                {editCell.existingEntryId && onDeleteWorkedHours && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteWorkedHours(editCell.existingEntryId!);
                      setEditCell(null);
                    }}
                    className="px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-black uppercase rounded-xl transition cursor-pointer flex items-center gap-1"
                    title="Terugzetten naar ingeplande uren"
                  >
                    <RotateCcw size={13} />
                    <span>Reset</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditCell(null)}
                  className="flex-1 py-2.5 border-2 border-slate-200 hover:bg-slate-50 text-slate-600 font-black uppercase rounded-xl transition cursor-pointer"
                >
                  Annuleren
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase rounded-xl shadow-md transition cursor-pointer"
                >
                  Opslaan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showImportModal && (
        <HistoricalMonthlyImportModal
          onClose={() => setShowImportModal(false)}
          onDataUpdated={() => setCustomForecastVersion(v => v + 1)}
        />
      )}
    </div>
  );
}
