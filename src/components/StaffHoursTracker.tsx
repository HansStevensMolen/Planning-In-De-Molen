import React, { useState, useMemo } from 'react';
import { Department, Employee, Shift, WorkedHoursEntry } from '../types';
import {
  Clock,
  CheckCheck,
  Calendar,
  TrendingUp,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Printer,
  Briefcase,
  ShieldCheck,
  Building2,
  Coffee,
  ChefHat,
  Edit3,
  Plus,
  RotateCcw,
  X
} from 'lucide-react';
import {
  DAYS_FULL_NL,
  DAYS_SHORT_NL,
  getDayDateInfo,
  getWeekMeta,
  CURRENT_WEEK_NUMBER,
  AVAILABLE_WEEKS
} from '../utils/weekUtils';
import { calculateShiftDurationHours, getShiftTimingDetails } from '../utils/employeeAgeUtils';
import {
  buildWorkedHoursEntryId,
  calculateNetWorkedHours,
  getEffectiveDayWorkedHours,
  resolveShiftClockTimes
} from '../utils/workedHoursUtils';
import {
  VAST_CONTRACT_WEEKLY_HOURS,
  HORECA_LEGAL_OVERTIME_YEARLY_QUOTA,
  HORECA_LEGAL_MAX_WEEKLY_HOURS
} from '../utils/employeeAgeUtils';
import { formatShiftRangeDisplay } from '../utils/i18n';

interface StaffHoursTrackerProps {
  currentEmployee: Employee;
  shifts: Shift[];
  workedHours?: WorkedHoursEntry[];
  onSaveWorkedHours?: (entry: WorkedHoursEntry) => void;
  onDeleteWorkedHours?: (entryId: string) => void;
  initialWeekNumber?: number;
  onAcknowledgeShift?: (shiftId: string) => void;
}

interface DayEditorState {
  day: number;
  department: Department;
  actualStartTime: string;
  actualEndTime: string;
  breakMinutes: number;
  manualHoursOverride: string;
  notes: string;
  shiftId?: string;
  existingEntryId?: string;
}

export default function StaffHoursTracker({
  currentEmployee,
  shifts,
  workedHours = [],
  onSaveWorkedHours,
  onDeleteWorkedHours,
  initialWeekNumber = CURRENT_WEEK_NUMBER,
  onAcknowledgeShift
}: StaffHoursTrackerProps) {
  const [selectedWeek, setSelectedWeek] = useState<number>(initialWeekNumber);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<DayEditorState | null>(null);

  // Published shifts for this employee
  const employeePublishedShifts = useMemo(() => {
    return shifts.filter(s => s.employeeId === currentEmployee.id && s.status === 'published');
  }, [shifts, currentEmployee.id]);

  // Worked hours entries for this employee
  const employeeWorkedEntries = useMemo(() => {
    return workedHours.filter(w => w.employeeId === currentEmployee.id);
  }, [workedHours, currentEmployee.id]);

  // Available weeks list
  const availableWeeksList = useMemo(() => {
    const weekSet = new Set<number>();
    AVAILABLE_WEEKS.forEach(w => weekSet.add(w.weekNumber));
    employeePublishedShifts.forEach(s => {
      if (s.weekNumber) weekSet.add(s.weekNumber);
    });
    employeeWorkedEntries.forEach(w => {
      if (w.weekNumber) weekSet.add(w.weekNumber);
    });
    return Array.from(weekSet).sort((a, b) => a - b);
  }, [employeePublishedShifts, employeeWorkedEntries]);

  // Per-day effective breakdown for selected week (Ma..Zo)
  const dayBreakdowns = useMemo(() => {
    return Array.from({ length: 7 }, (_, dayIdx) =>
      getEffectiveDayWorkedHours(
        currentEmployee.id,
        selectedWeek,
        dayIdx,
        shifts,
        workedHours,
        false,
        currentEmployee.department || 'zaal'
      )
    );
  }, [currentEmployee.id, currentEmployee.department, selectedWeek, shifts, workedHours]);

  // Week statistics combining actual submitted hours + scheduled fallback
  const weekStats = useMemo(() => {
    let effectiveTotal = 0;
    let actualSubmittedHours = 0;
    let scheduledTotal = 0;
    let zaalHours = 0;
    let keukenHours = 0;
    let shiftCount = 0;
    let acknowledgedCount = 0;
    let actualDaysCount = 0;

    dayBreakdowns.forEach((dayRes) => {
      effectiveTotal += dayRes.hours;
      scheduledTotal += dayRes.scheduledHours;
      shiftCount += dayRes.scheduledShifts.length;
      acknowledgedCount += dayRes.scheduledShifts.filter(s => s.acknowledged).length;

      if (dayRes.source === 'actual') {
        actualDaysCount += 1;
        actualSubmittedHours += dayRes.hours;
      }

      if (dayRes.hours > 0) {
        if (dayRes.department === 'keuken') {
          keukenHours += dayRes.hours;
        } else {
          zaalHours += dayRes.hours;
        }
      }
    });

    const activeDays = dayBreakdowns.filter(d => d.hours > 0 || d.scheduledShifts.length > 0 || d.source === 'actual').length;

    return {
      effectiveTotal: Math.round(effectiveTotal * 10) / 10,
      actualSubmittedHours: Math.round(actualSubmittedHours * 10) / 10,
      scheduledTotal: Math.round(scheduledTotal * 10) / 10,
      differenceHours: Math.round((effectiveTotal - scheduledTotal) * 10) / 10,
      zaalHours: Math.round(zaalHours * 10) / 10,
      keukenHours: Math.round(keukenHours * 10) / 10,
      shiftCount,
      acknowledgedCount,
      actualDaysCount,
      activeDays
    };
  }, [dayBreakdowns]);

  // Yearly & per-week totals using effective hours (actual when submitted, scheduled fallback otherwise)
  const yearlyStats = useMemo(() => {
    let totalYearHours = 0;
    const weekTotals: Record<number, { effective: number; scheduled: number; actualDays: number }> = {};

    availableWeeksList.forEach(wk => {
      let wkEffective = 0;
      let wkScheduled = 0;
      let wkActualDays = 0;
      for (let d = 0; d < 7; d++) {
        const res = getEffectiveDayWorkedHours(
          currentEmployee.id,
          wk,
          d,
          shifts,
          workedHours,
          false,
          currentEmployee.department || 'zaal'
        );
        wkEffective += res.hours;
        wkScheduled += res.scheduledHours;
        if (res.source === 'actual') wkActualDays += 1;
      }
      wkEffective = Math.round(wkEffective * 10) / 10;
      wkScheduled = Math.round(wkScheduled * 10) / 10;
      weekTotals[wk] = { effective: wkEffective, scheduled: wkScheduled, actualDays: wkActualDays };
      totalYearHours += wkEffective;
    });

    return {
      totalYearHours: Math.round(totalYearHours * 10) / 10,
      weekTotals
    };
  }, [availableWeeksList, currentEmployee.id, currentEmployee.department, shifts, workedHours]);

  const selectedWeekMeta = getWeekMeta(selectedWeek);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 3500);
  };

  // Open modal editor for a specific day
  const openDayEditor = (dayIdx: number) => {
    const breakdown = dayBreakdowns[dayIdx];
    const existing = breakdown.entries[0];
    const firstShift = breakdown.scheduledShifts[0];

    if (existing) {
      setEditorState({
        day: dayIdx,
        department: existing.department || currentEmployee.department || 'zaal',
        actualStartTime: existing.actualStartTime || '16:00',
        actualEndTime: existing.actualEndTime || '23:00',
        breakMinutes: existing.breakMinutes ?? 0,
        manualHoursOverride: String(existing.hours),
        notes: existing.notes || '',
        shiftId: existing.shiftId || firstShift?.id,
        existingEntryId: existing.id
      });
      return;
    }

    if (firstShift) {
      const resolved = resolveShiftClockTimes(firstShift);
      const calcHours = calculateNetWorkedHours(resolved.startTime, resolved.endTime, 0, dayIdx, firstShift.notes);
      setEditorState({
        day: dayIdx,
        department: firstShift.department || currentEmployee.department || 'zaal',
        actualStartTime: resolved.startTime,
        actualEndTime: resolved.endTime,
        breakMinutes: 0,
        manualHoursOverride: String(calcHours),
        notes: firstShift.notes || '',
        shiftId: firstShift.id
      });
      return;
    }

    // Unscheduled day default
    const defaultStart = dayIdx === 6 ? '11:00' : '17:00';
    const defaultEnd = '23:00';
    const calcHours = calculateNetWorkedHours(defaultStart, defaultEnd, 0, dayIdx);
    setEditorState({
      day: dayIdx,
      department: currentEmployee.department || 'zaal',
      actualStartTime: defaultStart,
      actualEndTime: defaultEnd,
      breakMinutes: 0,
      manualHoursOverride: String(calcHours),
      notes: ''
    });
  };

  // One-click confirm scheduled shift as actual worked hours
  const handleQuickConfirmScheduledDay = (dayIdx: number) => {
    if (!onSaveWorkedHours) return;
    const breakdown = dayBreakdowns[dayIdx];
    const firstShift = breakdown.scheduledShifts[0];
    if (!firstShift) return;

    const resolved = resolveShiftClockTimes(firstShift);
    const entry: WorkedHoursEntry = {
      id: buildWorkedHoursEntryId(selectedWeek, dayIdx, currentEmployee.id),
      employeeId: currentEmployee.id,
      employeeName: currentEmployee.name,
      department: firstShift.department || currentEmployee.department || 'zaal',
      weekNumber: selectedWeek,
      day: dayIdx,
      shiftId: firstShift.id,
      actualStartTime: resolved.startTime,
      actualEndTime: resolved.endTime,
      breakMinutes: 0,
      hours: breakdown.scheduledHours,
      notes: firstShift.notes ? `Conform planning (${firstShift.notes})` : 'Conform planning',
      updatedAt: Date.now(),
      updatedBy: currentEmployee.name
    };
    onSaveWorkedHours(entry);
    showToast(`${DAYS_FULL_NL[dayIdx]}: ${breakdown.scheduledHours}u bevestigd als effectief gewerkt.`);
  };

  const unconfirmedScheduledDayIndices = useMemo(() => {
    return dayBreakdowns
      .map((d, idx) => (d.source !== 'actual' && d.scheduledShifts.length > 0 ? idx : -1))
      .filter(idx => idx >= 0);
  }, [dayBreakdowns]);

  const handleQuickConfirmAllScheduledDays = () => {
    if (!onSaveWorkedHours || unconfirmedScheduledDayIndices.length === 0) return;
    let totalConfirmed = 0;
    unconfirmedScheduledDayIndices.forEach(dayIdx => {
      const breakdown = dayBreakdowns[dayIdx];
      const firstShift = breakdown.scheduledShifts[0];
      if (!firstShift) return;
      const resolved = resolveShiftClockTimes(firstShift);
      onSaveWorkedHours({
        id: buildWorkedHoursEntryId(selectedWeek, dayIdx, currentEmployee.id),
        employeeId: currentEmployee.id,
        employeeName: currentEmployee.name,
        department: firstShift.department || currentEmployee.department || 'zaal',
        weekNumber: selectedWeek,
        day: dayIdx,
        shiftId: firstShift.id,
        actualStartTime: resolved.startTime,
        actualEndTime: resolved.endTime,
        breakMinutes: 0,
        hours: breakdown.scheduledHours,
        notes: firstShift.notes ? `Conform planning (${firstShift.notes})` : 'Conform planning',
        updatedAt: Date.now(),
        updatedBy: currentEmployee.name
      });
      totalConfirmed += breakdown.scheduledHours;
    });
    const rounded = Math.round(totalConfirmed * 100) / 100;
    showToast(
      `Alle ${unconfirmedScheduledDayIndices.length} geplande dagen (${rounded}u) in 1 klik bevestigd zoals gepland.`
    );
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorState || !onSaveWorkedHours) return;

    const parsedManual = parseFloat(editorState.manualHoursOverride.replace(',', '.'));
    const calculated = calculateNetWorkedHours(
      editorState.actualStartTime,
      editorState.actualEndTime,
      editorState.breakMinutes,
      editorState.day
    );
    const finalHours = !isNaN(parsedManual) && parsedManual >= 0
      ? Math.round(parsedManual * 10) / 10
      : calculated;

    const entry: WorkedHoursEntry = {
      id: editorState.existingEntryId || buildWorkedHoursEntryId(selectedWeek, editorState.day, currentEmployee.id),
      employeeId: currentEmployee.id,
      employeeName: currentEmployee.name,
      department: editorState.department,
      weekNumber: selectedWeek,
      day: editorState.day,
      shiftId: editorState.shiftId,
      actualStartTime: editorState.actualStartTime,
      actualEndTime: editorState.actualEndTime,
      breakMinutes: editorState.breakMinutes,
      hours: finalHours,
      notes: editorState.notes.trim() || undefined,
      updatedAt: Date.now(),
      updatedBy: currentEmployee.name
    };

    onSaveWorkedHours(entry);
    setEditorState(null);
    showToast(`${DAYS_FULL_NL[entry.day]}: ${entry.hours}u opgeslagen.`);
  };

  const handleResetDayEntry = (entryId: string, dayIdx: number) => {
    if (!onDeleteWorkedHours) return;
    onDeleteWorkedHours(entryId);
    if (editorState && editorState.day === dayIdx) {
      setEditorState(null);
    }
    showToast(`${DAYS_FULL_NL[dayIdx]} teruggezet naar planning.`);
  };

  // Copy weekly hours summary to clipboard
  const handleCopyWeekSummary = () => {
    const lines: string[] = [];
    lines.push(`📋 EFFECTIEF GEWERKTE UREN • IN DE MOLEN • WEEK ${selectedWeek}`);
    lines.push(`Medewerker: ${currentEmployee.name} (${currentEmployee.statuut})`);
    lines.push(`Periode: ${selectedWeekMeta.dateRange}`);
    lines.push(`────────────────────────────────────────`);
    lines.push(`TOTAAL EFFECTIEF: ${weekStats.effectiveTotal} uur (Ingepland: ${weekStats.scheduledTotal} uur)`);
    lines.push(`────────────────────────────────────────`);

    dayBreakdowns.forEach((dayRes, dayIdx) => {
      if (dayRes.hours === 0 && dayRes.scheduledShifts.length === 0 && dayRes.source === 'none') return;
      const dayInfo = getDayDateInfo(selectedWeek, dayIdx);
      if (dayRes.source === 'actual' && dayRes.entries[0]) {
        const entry = dayRes.entries[0];
        const pauzeTxt = entry.breakMinutes ? `, -${entry.breakMinutes}m pauze` : '';
        lines.push(`• ${dayInfo.dayNameFull} ${dayInfo.shortDate}: ${entry.actualStartTime} - ${entry.actualEndTime}${pauzeTxt} = ${dayRes.hours}u [Opgegeven]`);
      } else if (dayRes.source === 'scheduled') {
        const s = dayRes.scheduledShifts[0];
        const schedLabel = formatShiftRangeDisplay(s.startTime, s.endTime, 'nl', s.department || currentEmployee.department || 'zaal');
        lines.push(`• ${dayInfo.dayNameFull} ${dayInfo.shortDate}: ${schedLabel}${dayRes.hours > 0 ? ` = ${dayRes.hours}u` : ''} [Volgens planning]`);
      }
    });

    lines.push(`────────────────────────────────────────`);
    navigator.clipboard.writeText(lines.join('\n'));
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2500);
  };

  const currentWeekIdx = availableWeeksList.indexOf(selectedWeek);
  const canGoPrev = currentWeekIdx > 0;
  const canGoNext = currentWeekIdx < availableWeeksList.length - 1;

  const isStudent = currentEmployee.statuut === 'Student';
  const studentLimit = 600;
  const studentRemaining = Math.max(0, Math.round((studentLimit - yearlyStats.totalYearHours) * 10) / 10);
  const studentPercentage = Math.min(100, Math.round((yearlyStats.totalYearHours / studentLimit) * 100));

  const isVast = currentEmployee.statuut === 'Vast';
  const contractTargetHours = VAST_CONTRACT_WEEKLY_HOURS; // 38u per week vast contract
  const vastDiff = Math.round((weekStats.effectiveTotal - contractTargetHours) * 10) / 10;
  const weekOvertimeHours = Math.max(0, vastDiff);
  const yearlyOvertimeUsed = useMemo(() => {
    if (!isVast) return 0;
    let totalOt = 0;
    Object.values(yearlyStats.weekTotals).forEach((wk) => {
      if (wk.effective > VAST_CONTRACT_WEEKLY_HOURS) {
        totalOt += wk.effective - VAST_CONTRACT_WEEKLY_HOURS;
      }
    });
    return Math.round(totalOt * 10) / 10;
  }, [isVast, yearlyStats.weekTotals]);
  const yearlyOvertimeRemaining = Math.max(0, Math.round((HORECA_LEGAL_OVERTIME_YEARLY_QUOTA - yearlyOvertimeUsed) * 10) / 10);
  const yearlyOvertimePercentage = Math.min(100, Math.round((yearlyOvertimeUsed / HORECA_LEGAL_OVERTIME_YEARLY_QUOTA) * 100));

  return (
    <div className="space-y-5 font-sans text-left animate-in fade-in duration-200">

      {/* Toast confirmation */}
      {savedToast && (
        <div className="bg-emerald-50 border-2 border-emerald-300 text-emerald-950 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between shadow-sm">
          <span className="flex items-center gap-2">
            <CheckCheck size={16} className="text-emerald-600 shrink-0" />
            <span>{savedToast}</span>
          </span>
          <button type="button" onClick={() => setSavedToast(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* 1. Header Banner */}
      <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 rounded-3xl p-5 sm:p-6 text-white shadow-lg relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white flex items-center gap-2">
              <Clock size={22} className="text-amber-200 shrink-0" />
              <span>Effectief Gewerkte Uren • {currentEmployee.name}</span>
            </h2>
            <p className="text-xs text-amber-100 font-medium mt-1 max-w-2xl">
              Geef hier per dag je werkelijk gewerkte uren in. Wat je invult telt direct mee voor je eigen totaal én voor het dagoverzicht van de beheerder.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 bg-white/15 backdrop-blur-sm p-3 rounded-2xl border border-white/20">
            <div className="w-12 h-12 rounded-xl bg-white text-orange-600 flex flex-col items-center justify-center font-black shadow-md">
              <span className="text-lg leading-none">{weekStats.effectiveTotal}</span>
              <span className="text-[9px] uppercase tracking-tight text-slate-500">Uur</span>
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-200">Week {selectedWeek}</div>
              <div className="text-xs font-bold text-white">
                {weekStats.actualDaysCount} {weekStats.actualDaysCount === 1 ? 'dag' : 'dagen'} zelf opgegeven
              </div>
              <div className="text-[10px] text-amber-100/90 mt-0.5">
                Ingepland: {weekStats.scheduledTotal}u
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Week Selector Toolbar */}
      <div className="bg-white p-4 rounded-3xl border-2 border-orange-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => canGoPrev && setSelectedWeek(availableWeeksList[currentWeekIdx - 1])}
            disabled={!canGoPrev}
            className="p-2 rounded-xl bg-orange-50 hover:bg-orange-100 disabled:opacity-30 disabled:cursor-not-allowed text-orange-800 font-bold transition cursor-pointer"
            title="Vorige week"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={() => setSelectedWeek(CURRENT_WEEK_NUMBER)}
            className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer whitespace-nowrap ${
              selectedWeek === CURRENT_WEEK_NUMBER
                ? 'bg-orange-500 text-white shadow-xs'
                : 'bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-200'
            }`}
          >
            Huidige Week ({CURRENT_WEEK_NUMBER})
          </button>

          <button
            type="button"
            onClick={() => canGoNext && setSelectedWeek(availableWeeksList[currentWeekIdx + 1])}
            disabled={!canGoNext}
            className="p-2 rounded-xl bg-orange-50 hover:bg-orange-100 disabled:opacity-30 disabled:cursor-not-allowed text-orange-800 font-bold transition cursor-pointer"
            title="Volgende week"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1 sm:pb-0">
          {availableWeeksList.map(wNum => {
            const isSel = selectedWeek === wNum;
            const isCur = wNum === CURRENT_WEEK_NUMBER;
            const wSummary = yearlyStats.weekTotals[wNum];
            const weekTotal = wSummary?.effective || 0;

            return (
              <button
                key={wNum}
                type="button"
                onClick={() => setSelectedWeek(wNum)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex flex-col items-center shrink-0 cursor-pointer ${
                  isSel
                    ? 'bg-orange-500 text-white shadow-sm'
                    : 'bg-slate-50 hover:bg-orange-50 text-slate-700 border border-slate-200'
                }`}
              >
                <div className="flex items-center gap-1">
                  <span>W{wNum}</span>
                  {isCur && <span className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-amber-300' : 'bg-orange-500'}`} />}
                </div>
                <span className={`text-[10px] font-bold ${isSel ? 'text-amber-100' : 'text-slate-400'}`}>
                  {weekTotal > 0 ? `${weekTotal}u` : '0u'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={handleCopyWeekSummary}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-tight rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copySuccess ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            <span>{copySuccess ? 'Gekopieerd!' : 'Kopiëren'}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition cursor-pointer"
            title="Print urenoverzicht"
          >
            <Printer size={15} />
          </button>
        </div>
      </div>

      {/* 3. Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-3xl border-2 border-emerald-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-emerald-700 text-xs font-black uppercase">
            <span>Effectief Gewerkt</span>
            <Clock size={16} className="text-emerald-600" />
          </div>
          <div className="mt-2">
            <span className="text-3xl font-black text-slate-900 tracking-tight">{weekStats.effectiveTotal}</span>
            <span className="text-xs font-bold text-slate-500 ml-1">uur</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {weekStats.actualSubmittedHours}u opgegeven • {Math.max(0, Math.round((weekStats.effectiveTotal - weekStats.actualSubmittedHours) * 10) / 10)}u planning
          </p>
        </div>

        <div className="bg-white p-4 rounded-3xl border-2 border-orange-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs font-black uppercase">
            <span>Ingepland Rooster</span>
            <Calendar size={16} className="text-amber-500" />
          </div>
          <div className="mt-2">
            <span className="text-3xl font-black text-slate-800 tracking-tight">{weekStats.scheduledTotal}</span>
            <span className="text-xs font-bold text-slate-500 ml-1">uur</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Verschil:{' '}
            <strong className={weekStats.differenceHours >= 0 ? 'text-emerald-700' : 'text-amber-700'}>
              {weekStats.differenceHours > 0 ? `+${weekStats.differenceHours}u` : `${weekStats.differenceHours}u`}
            </strong>
          </p>
        </div>

        <div className="bg-white p-4 rounded-3xl border-2 border-orange-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs font-black uppercase">
            <span>Afdelingen</span>
            <Building2 size={16} className="text-indigo-500" />
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-600 flex items-center gap-1">
                <Coffee size={12} className="text-amber-600" /> Zaal:
              </span>
              <span className="font-black text-slate-800">{weekStats.zaalHours}u</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-600 flex items-center gap-1">
                <ChefHat size={12} className="text-orange-600" /> Keuken:
              </span>
              <span className="font-black text-slate-800">{weekStats.keukenHours}u</span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden flex mt-2">
            {weekStats.effectiveTotal > 0 && (
              <>
                <div
                  className="bg-amber-500 h-full"
                  style={{ width: `${(weekStats.zaalHours / weekStats.effectiveTotal) * 100}%` }}
                />
                <div
                  className="bg-orange-600 h-full"
                  style={{ width: `${(weekStats.keukenHours / weekStats.effectiveTotal) * 100}%` }}
                />
              </>
            )}
          </div>
        </div>

        <div className="bg-white p-4 rounded-3xl border-2 border-orange-100 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 text-xs font-black uppercase">
            <span>Ingevuld</span>
            <ShieldCheck size={16} className="text-emerald-500" />
          </div>
          <div className="mt-2">
            <span className="text-3xl font-black text-slate-800 tracking-tight">{weekStats.actualDaysCount}</span>
            <span className="text-xs font-bold text-slate-500 ml-1">/ {Math.max(weekStats.activeDays, weekStats.actualDaysCount)} dagen</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Statuut: <strong className="text-slate-700">{currentEmployee.statuut}</strong>
          </p>
        </div>
      </div>

      {/* 4. Statuut cards */}
      {isStudent && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 p-5 rounded-3xl border-2 border-amber-200 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="p-2 bg-amber-500 text-white rounded-2xl shrink-0 shadow-xs">
                <Sparkles size={16} />
              </span>
              <div>
                <h4 className="text-xs font-black uppercase tracking-tight text-amber-950">
                  Studentencontingent 600 Uur (Effectief + Planning)
                </h4>
                <p className="text-xs text-amber-900 font-medium mt-0.5">
                  Als jobstudent mag je tot 600 uur per jaar werken aan verlaagde RSZ-bijdragen.
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-sm font-black text-amber-950">{yearlyStats.totalYearHours} u</span>
              <span className="text-xs text-amber-800 font-bold"> / 600 u ({studentPercentage}%)</span>
              <div className="text-[11px] font-black text-emerald-800 mt-0.5">{studentRemaining} uur over</div>
            </div>
          </div>

          <div className="w-full bg-amber-200/80 h-3 rounded-full overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                studentPercentage > 85 ? 'bg-rose-500' : studentPercentage > 60 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${studentPercentage}%` }}
            />
          </div>
        </div>
      )}

      {isVast && (
        <div className="bg-blue-50/70 p-5 rounded-3xl border-2 border-blue-200 text-xs text-blue-950 space-y-3 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="p-2 bg-blue-600 text-white rounded-2xl shrink-0 shadow-xs">
                <Briefcase size={16} />
              </span>
              <div>
                <p className="font-black uppercase tracking-tight">
                  Vast Contract: {contractTargetHours} uur / week + wettelijk contingent overuren ({HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u / jaar)
                </p>
                <p className="text-blue-900 mt-0.5 leading-relaxed">
                  Deze week: <strong>{weekStats.effectiveTotal}u</strong>{' '}
                  {weekOvertimeHours > 0 ? (
                    <>
                      ({contractTargetHours}u basis + <strong>{weekOvertimeHours}u overuren</strong>
                      {weekStats.effectiveTotal > HORECA_LEGAL_MAX_WEEKLY_HOURS ? ` • ⚠️ boven wettelijk weekmax ${HORECA_LEGAL_MAX_WEEKLY_HOURS}u` : ''})
                    </>
                  ) : vastDiff < 0 ? (
                    <>(nog <strong>{Math.abs(vastDiff)}u</strong> onder de 38u-basisnorm)</>
                  ) : (
                    <>(precies op de 38u-basisnorm)</>
                  )}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right shrink-0">
              <span className={`inline-block px-2.5 py-1 rounded-xl text-xs font-black uppercase whitespace-nowrap ${
                weekStats.effectiveTotal > HORECA_LEGAL_MAX_WEEKLY_HOURS
                  ? 'bg-rose-100 text-rose-900 border border-rose-300'
                  : vastDiff >= 0
                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                    : 'bg-amber-100 text-amber-900 border border-amber-300'
              }`}>
                {weekOvertimeHours > 0
                  ? `+${weekOvertimeHours}u overuren`
                  : vastDiff === 0
                    ? '✓ 38u op norm'
                    : `${vastDiff}u t.o.v. 38u`}
              </span>
              <div className="text-[11px] font-black text-blue-900 mt-1">
                Contingent: {yearlyOvertimeUsed}u / {HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u ({yearlyOvertimeRemaining}u over)
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold text-blue-800">
              <span>Wettelijk contingent overuren PC 302 Horeca ({HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u/jaar • max {HORECA_LEGAL_MAX_WEEKLY_HOURS}u/week)</span>
              <span>{yearlyOvertimePercentage}% benut</span>
            </div>
            <div className="w-full bg-blue-200/80 h-2.5 rounded-full overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  yearlyOvertimePercentage > 85 ? 'bg-rose-500' : yearlyOvertimePercentage > 65 ? 'bg-amber-500' : 'bg-blue-600'
                }`}
                style={{ width: `${yearlyOvertimePercentage}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 5. Dag-voor-dag Ingeven & Specificatie Week X */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
              <Calendar size={16} className="text-orange-500" />
              <span>Jouw Uren per Dag • Week {selectedWeek} ({selectedWeekMeta.dateRange})</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik op <strong>Uren invullen</strong> of <strong>Bevestig gepland</strong> per dag. Als je niets opgeeft, tellen je ingeplande uren mee.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onSaveWorkedHours && unconfirmedScheduledDayIndices.length > 0 && (
              <button
                type="button"
                onClick={handleQuickConfirmAllScheduledDays}
                className="min-h-[38px] px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <CheckCheck size={14} />
                <span>
                  Bevestig alle {unconfirmedScheduledDayIndices.length} dagen zoals gepland
                </span>
              </button>
            )}
            <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Zelf opgegeven
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-orange-400 inline-block" /> Planning (fallback)
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {DAYS_FULL_NL.map((dayName, dayIdx) => {
            const dayInfo = getDayDateInfo(selectedWeek, dayIdx);
            const dayRes = dayBreakdowns[dayIdx];
            const entry = dayRes.entries[0];
            const hasScheduled = dayRes.scheduledShifts.length > 0;
            const isActual = dayRes.source === 'actual' && Boolean(entry);

            return (
              <div
                key={dayIdx}
                className={`p-3.5 rounded-2xl border-2 transition flex flex-col justify-between min-h-[190px] ${
                  isActual
                    ? 'bg-emerald-50/40 border-emerald-400 shadow-xs'
                    : hasScheduled
                    ? 'bg-white border-orange-200 shadow-xs hover:border-orange-300'
                    : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                {/* Header */}
                <div>
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <span className="text-xs font-black uppercase tracking-tight text-slate-800">
                      {DAYS_SHORT_NL[dayIdx]}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">{dayInfo.shortDate}</span>
                  </div>

                  {/* Body */}
                  <div className="mt-2.5 space-y-2">
                    {isActual && entry && (
                      <div className="bg-white p-2.5 rounded-xl border border-emerald-300 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                            Opgegeven
                          </span>
                          <span className="text-xs font-black text-emerald-700">{dayRes.hours}u</span>
                        </div>
                        <div className="text-[11px] font-black text-slate-800">
                          {entry.actualStartTime} - {entry.actualEndTime}
                        </div>
                        {(entry.breakMinutes || 0) > 0 && (
                          <div className="text-[10px] text-slate-500">
                            Pauze: {entry.breakMinutes} min
                          </div>
                        )}
                        <div className="text-[10px] font-bold text-slate-600 uppercase">
                          {entry.department === 'keuken' ? 'Keuken' : 'Zaal'}
                        </div>
                        {entry.notes && (
                          <p className="text-[10px] text-slate-500 italic truncate" title={entry.notes}>
                            {entry.notes}
                          </p>
                        )}
                      </div>
                    )}

                    {hasScheduled && (
                      <div className={`p-2 rounded-xl border space-y-1 ${
                        isActual ? 'bg-slate-50 border-slate-200 opacity-85' : 'bg-orange-50/80 border-orange-150'
                      }`}>
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-slate-500 uppercase">
                            {isActual ? 'Gepland was:' : 'Ingepland'}
                          </span>
                          <span className="font-black text-orange-600">{dayRes.scheduledHours}u</span>
                        </div>
                        {dayRes.scheduledShifts.map(shift => {
                          const timing = getShiftTimingDetails({ ...shift, department: shift.department || currentEmployee.department || 'zaal' });
                          return (
                            <div key={shift.id} className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                                <span>{formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shift.department || currentEmployee.department || 'zaal')}</span>
                                <span className="text-[9px] uppercase text-slate-500">
                                  {shift.department === 'keuken' ? 'Keuken' : 'Zaal'}
                                </span>
                              </div>
                              {timing.badgeLabel && !isActual && (
                                <div className="text-[8.5px] font-bold text-slate-600 truncate" title={timing.explanation}>
                                  {timing.badgeLabel}
                                </div>
                              )}
                              {!shift.acknowledged && onAcknowledgeShift && (
                                <button
                                  type="button"
                                  onClick={() => onAcknowledgeShift(shift.id)}
                                  className="w-full py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-[9px] font-black uppercase cursor-pointer"
                                >
                                  Bevestig gezien
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {!isActual && !hasScheduled && (
                      <div className="py-4 text-center text-slate-400">
                        <span className="text-[11px] font-bold block">Geen dienst</span>
                        <span className="text-[10px] text-slate-400 block">Vrij</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="pt-2.5 mt-2 border-t border-slate-100 space-y-1.5">
                  {isActual && entry ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openDayEditor(dayIdx)}
                        className="flex-1 min-h-[42px] sm:min-h-0 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] sm:text-[10px] font-black uppercase transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 size={12} />
                        <span>Aanpassen</span>
                      </button>
                      {onDeleteWorkedHours && (
                        <button
                          type="button"
                          onClick={() => handleResetDayEntry(entry.id, dayIdx)}
                          className="min-h-[42px] min-w-[42px] sm:min-h-0 sm:min-w-0 p-2 sm:p-1.5 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 rounded-xl transition cursor-pointer flex items-center justify-center"
                          title="Wis opgegeven uren"
                        >
                          <RotateCcw size={14} />
                        </button>
                      )}
                    </div>
                  ) : hasScheduled ? (
                    <div className="space-y-1.5 sm:space-y-1">
                      <button
                        type="button"
                        onClick={() => handleQuickConfirmScheduledDay(dayIdx)}
                        className="w-full min-h-[42px] sm:min-h-0 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] sm:text-[10px] font-black uppercase transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Check size={12} />
                        <span>Bevestig ({dayRes.scheduledHours}u)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openDayEditor(dayIdx)}
                        className="w-full min-h-[42px] sm:min-h-0 py-1.5 px-2 bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-200 rounded-xl text-[11px] sm:text-[10px] font-black uppercase transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Edit3 size={12} />
                        <span>Uren aanpassen</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openDayEditor(dayIdx)}
                      className="w-full min-h-[42px] sm:min-h-0 py-1.5 px-2 bg-white hover:bg-orange-50 text-slate-700 border border-slate-200 hover:border-orange-300 rounded-xl text-[11px] sm:text-[10px] font-black uppercase transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Plus size={12} />
                      <span>Uren ingeven</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 6. Wekenoverzicht Tabel */}
      <div className="bg-white p-5 rounded-3xl border-2 border-orange-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-xs font-black uppercase tracking-tight text-slate-800 flex items-center gap-1.5">
              <TrendingUp size={15} className="text-orange-500" />
              <span>Wekenoverzicht Effectieve Uren</span>
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              Vergelijking tussen ingeplande en effectief gewerkte uren per week.
            </p>
          </div>
          <div className="text-right text-xs">
            <span className="text-slate-400 font-bold">Jaartotaal effectief: </span>
            <span className="font-black text-slate-900">{yearlyStats.totalYearHours} uur</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-black uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">Week</th>
                <th className="py-2.5 px-3">Periode</th>
                <th className="py-2.5 px-3 text-right">Ingepland</th>
                <th className="py-2.5 px-3 text-right">Effectief Gewerkt</th>
                <th className="py-2.5 px-3 text-center">Opgegeven</th>
                <th className="py-2.5 px-3 text-center">Actie</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {availableWeeksList.map(wNum => {
                const wMeta = getWeekMeta(wNum);
                const isSelected = selectedWeek === wNum;
                const isCurrent = wNum === CURRENT_WEEK_NUMBER;
                const wData = yearlyStats.weekTotals[wNum] || { effective: 0, scheduled: 0, actualDays: 0 };

                return (
                  <tr
                    key={wNum}
                    onClick={() => setSelectedWeek(wNum)}
                    className={`transition cursor-pointer ${isSelected ? 'bg-orange-50/80 font-bold' : 'hover:bg-slate-50'}`}
                  >
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-slate-800">Week {wNum}</span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 bg-orange-500 text-white rounded text-[9px] font-black uppercase">
                            Huidig
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-500">{wMeta.dateRange}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600">{wData.scheduled} u</td>
                    <td className="py-3 px-3 text-right font-mono font-black text-emerald-700">{wData.effective} u</td>
                    <td className="py-3 px-3 text-center">
                      {wData.actualDays > 0 ? (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 text-[10px] font-black">
                          {wData.actualDays} {wData.actualDays === 1 ? 'dag' : 'dagen'}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Planning</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedWeek(wNum);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                          isSelected ? 'bg-orange-500 text-white' : 'bg-slate-100 hover:bg-orange-100 text-slate-700'
                        }`}
                      >
                        {isSelected ? 'Geselecteerd' : 'Bekijk'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Effectief Gewerkte Uren Ingeven / Bewerken */}
      {editorState && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-orange-200 overflow-hidden max-h-[92dvh] overflow-y-auto animate-in fade-in duration-150">
            <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black uppercase tracking-tight">
                  Gewerkte Uren • {DAYS_FULL_NL[editorState.day]}
                </h3>
                <p className="text-xs text-orange-100">
                  Week {selectedWeek} ({getDayDateInfo(selectedWeek, editorState.day).shortDate})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorState(null)}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveEditor} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Begintijd (Effectief)
                  </label>
                  <input
                    type="time"
                    required
                    value={editorState.actualStartTime}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      const autoH = calculateNetWorkedHours(nextStart, editorState.actualEndTime, editorState.breakMinutes, editorState.day);
                      setEditorState({
                        ...editorState,
                        actualStartTime: nextStart,
                        manualHoursOverride: String(autoH)
                      });
                    }}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 focus:outline-none focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Eindtijd (Effectief)
                  </label>
                  <input
                    type="time"
                    required
                    value={editorState.actualEndTime}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      const autoH = calculateNetWorkedHours(editorState.actualStartTime, nextEnd, editorState.breakMinutes, editorState.day);
                      setEditorState({
                        ...editorState,
                        actualEndTime: nextEnd,
                        manualHoursOverride: String(autoH)
                      });
                    }}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                  Pauze aftrekken (minuten)
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[0, 15, 30, 45, 60].map(mins => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        const autoH = calculateNetWorkedHours(editorState.actualStartTime, editorState.actualEndTime, mins, editorState.day);
                        setEditorState({
                          ...editorState,
                          breakMinutes: mins,
                          manualHoursOverride: String(autoH)
                        });
                      }}
                      className={`px-2.5 py-1.5 rounded-xl font-black text-[11px] border transition cursor-pointer ${
                        editorState.breakMinutes === mins
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-orange-50'
                      }`}
                    >
                      {mins === 0 ? 'Geen' : `${mins}m`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Afdeling
                  </label>
                  <select
                    value={editorState.department}
                    onChange={(e) => setEditorState({ ...editorState, department: e.target.value as Department })}
                    className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 focus:outline-none focus:border-orange-500"
                  >
                    <option value="zaal">Zaal</option>
                    <option value="keuken">Keuken</option>
                  </select>
                </div>
                <div>
                  <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                    Netto Uren Totaal
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="24"
                    required
                    value={editorState.manualHoursOverride}
                    onChange={(e) => setEditorState({ ...editorState, manualHoursOverride: e.target.value })}
                    className="w-full border-2 border-emerald-300 bg-emerald-50/40 rounded-xl px-3 py-2 font-black text-emerald-900 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                  Opmerking (Optioneel)
                </label>
                <input
                  type="text"
                  value={editorState.notes}
                  onChange={(e) => setEditorState({ ...editorState, notes: e.target.value })}
                  placeholder="Bijv. Langer gebleven voor opkuis, vroeger begonnen..."
                  className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 font-medium text-slate-800 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-2 pb-safe">
                <button
                  type="button"
                  onClick={() => setEditorState(null)}
                  className="flex-1 min-h-[44px] py-2.5 border-2 border-slate-200 hover:bg-slate-50 text-slate-600 font-black uppercase rounded-xl transition cursor-pointer"
                >
                  Annuleren
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black uppercase rounded-xl shadow-md transition cursor-pointer"
                >
                  Uren Opslaan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
