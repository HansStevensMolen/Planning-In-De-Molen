import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell
} from 'recharts';
import {
  Clock,
  Calendar,
  Users,
  UtensilsCrossed,
  Utensils,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Eye,
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Filter,
  Plus,
  Trash2,
  Edit,
  Layers,
  BarChart3,
  Moon,
  Sun,
  ShieldCheck,
  CheckCheck,
  Zap,
  UserCheck,
  UserX,
  AlertTriangle,
  Info,
  CalendarCheck2,
  Megaphone
} from 'lucide-react';
import { Employee, Shift, Department, EmployeeStatuut, EmployeeAvailability, DayAvailability } from '../types';
import { getWeekMeta, CURRENT_WEEK_NUMBER, getDayDateInfo, getEffectiveEmployeeAvailability, addISOWeeks } from '../utils/weekUtils';
import {
  formatEuroRounded,
  getComparable2025HoursForDepartment,
  getComparable2025RevenuePerHourForDepartment,
  getComparable2025ScopeSummary,
  getComparable2025StatusForDepartment,
  getComparableDayRevenueInfo,
  getComparableWeekRevenueSummary,
  getDecember2026DayForecast,
  getDecember2026WeekComparable2025Summary,
  getForecastHoursForDepartment,
  getHoursStatusBadgeMeta,
  getReferenceShortTag,
  getWeekDayBelgianHolidayInfo,
  getWeekDayComparablePreviousYear
} from '../utils/december2026Forecast';
import {
  getWeekDayRevenueForecast,
  getWeekRevenueForecasts,
  summarizeRevenueForecasts,
  getFilteredPredictedRevenue
} from '../utils/revenueForecastUtils';
import {
  timeStringToDecimalHours,
  calculateShiftDurationHours,
  calculateEmployeeWeeklyHours,
  checkWeeklyHoursCompliance,
  VAST_CONTRACT_WEEKLY_HOURS,
  HORECA_LEGAL_MAX_WEEKLY_HOURS,
  isMinorStudent
} from '../utils/employeeAgeUtils';
import { getSluitOptionLabel } from '../utils/availabilityTimeOptions';
import { sortEmployeesByDayAvailability, deduplicateEmployees, canEmployeeWorkSluitOrHulpsluit } from '../utils/employeeSortUtils';
import { formatShiftRangeDisplay } from '../utils/i18n';
import { isShiftModifiedDuringWeek } from '../utils/midWeekChangeUtils';

export interface AvailabilityGanttTimelineProps {
  shifts: Shift[];
  employees: Employee[];
  selectedWeek: number;
  availabilities: EmployeeAvailability[];
  onSelectWeek?: (week: number) => void;
  onOpenShiftModal?: (shiftOrNew?: Partial<Shift>) => void;
  onQuickCreateShift?: (shiftData: Partial<Shift>) => void;
  onDeleteShift?: (shiftId: string) => void;
  onSwitchToScheduleView?: () => void;
  isKitchenMode?: boolean;
}

const DAYS_OF_WEEK = [
  'Maandag',
  'Dinsdag',
  'Woensdag',
  'Donderdag',
  'Vrijdag',
  'Zaterdag',
  'Zondag'
];

// Timeline boundaries: 09:30 to 03:00 (next day)
const TIMELINE_START = 9.5;
const TIMELINE_END = 27.0; // 03:00 to give breathing room for 02:00 closing shifts
const TOTAL_HOURS = TIMELINE_END - TIMELINE_START;

// Hours for the timeline ruler and chart (10:00 to 02:00)
const RULER_HOURS = [
  10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26
];

function formatHourLabel(h: number): string {
  if (h === 24) return '00:00';
  if (h === 25) return '01:00';
  if (h === 26) return '02:00';
  if (h === 27) return '03:00';
  return `${h.toString().padStart(2, '0')}:00`;
}

export default function AvailabilityGanttTimeline({
  shifts,
  employees: rawEmployees,
  selectedWeek,
  availabilities = [],
  onSelectWeek,
  onOpenShiftModal,
  onQuickCreateShift,
  onDeleteShift,
  onSwitchToScheduleView,
  isKitchenMode = false
}: AvailabilityGanttTimelineProps) {
  const employees = useMemo(() => deduplicateEmployees(rawEmployees), [rawEmployees]);
  
  // Selected day tab (0=Maandag ... 6=Zondag, or 'week')
  const [selectedDay, setSelectedDay] = useState<number | 'week'>(() => {
    const today = new Date().getDay();
    const mappedDay = today === 0 ? 6 : today - 1; // 0=Maandag ... 6=Zondag
    return mappedDay >= 0 && mappedDay <= 6 ? mappedDay : 0;
  });

  // Filters
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<'all' | Department>('all');
  const [selectedStatuutFilter, setSelectedStatuutFilter] = useState<'all' | EmployeeStatuut>('all');
  const [scheduledFilter, setScheduledFilter] = useState<'all' | 'unscheduled_only' | 'scheduled_only'>('all');
  const [chartViewType, setChartViewType] = useState<'stacked' | 'area'>('stacked');
  const [hoveredEmpId, setHoveredEmpId] = useState<string | null>(null);

  const weekMeta = useMemo(() => getWeekMeta(selectedWeek), [selectedWeek]);

  // All shifts belonging to the active week
  const weekShifts = useMemo(() => {
    return shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedWeek);
  }, [shifts, selectedWeek]);

  // Target requirements per day according to In De Molen standard rules
  const getDailyTargetStaff = (dayIdx: number, hour: number) => {
    if (hour < 16) return 2; // Daytime: 2 staff members
    if (dayIdx <= 1) return 4; // Ma-Di: 4 staff
    if (dayIdx <= 3) return 5; // Wo-Do: 5 staff
    return 7; // Vr-Za-Zo: 7 staff
  };

  // Compute availability window for an employee on a given day
  const getEmployeeDayWindow = (emp: Employee, dayIdx: number) => {
    const eff = getEffectiveEmployeeAvailability(emp, selectedWeek, availabilities);
    const dayAvail = eff.availability?.days?.find(d => d.day === dayIdx);
    
    const isAvail = dayAvail && (dayAvail.status === 'available' || dayAvail.status === 'preferred');
    const isPreferred = dayAvail?.status === 'preferred';
    const isUnavailable = dayAvail?.status === 'unavailable';

    // Start time resolution
    const isSpecialHoliday = selectedWeek === 99 && dayIdx !== 6;
    let startStr = dayAvail?.startTime || (dayIdx === 6 || isSpecialHoliday ? '10:00' : dayIdx >= 4 ? '11:30' : '16:00');
    if (!dayAvail?.startTime) {
      if (emp.statuut === 'Vast') startStr = (dayIdx === 6 || isSpecialHoliday) ? '10:00' : '11:30';
      else startStr = '16:00';
    }

    // End time resolution (kitchen has no endTime stored/shown, use 23:00 visually for Gantt timeline bar)
    const isKitchenEmp = emp.department === 'keuken';
    let endStr = isKitchenEmp ? '' : (dayAvail?.endTime || getSluitOptionLabel(dayIdx, selectedWeek === 99));
    if (!isKitchenEmp && isMinorStudent(emp)) {
      endStr = '23:00'; // Belgian law: no minor work past 23:00
    }

    const startDec = timeStringToDecimalHours(startStr, false, dayIdx, dayAvail?.notes, selectedWeek);
    let endDec = isKitchenEmp
      ? 23.0
      : timeStringToDecimalHours(endStr, true, dayIdx, dayAvail?.notes, selectedWeek);
    if (isMinorStudent(emp) && endDec > 23.0) {
      endDec = 23.0;
    }

    // Existing shifts for this employee on this day
    const empDayShifts = weekShifts.filter(s => s.employeeId === emp.id && s.day === dayIdx);
    const isScheduled = empDayShifts.length > 0;

    const canClose = canEmployeeWorkSluitOrHulpsluit(emp, dayAvail);

    return {
      isAvail: !!isAvail,
      isPreferred,
      isUnavailable,
      dayAvail,
      startStr,
      endStr,
      startDec,
      endDec,
      empDayShifts,
      isScheduled,
      canClose,
      notes: dayAvail?.notes || ''
    };
  };

  // Recharts Hourly Available Staffing Capacity data
  const hourlyAvailabilityData = useMemo(() => {
    const dayIndex = typeof selectedDay === 'number' ? selectedDay : 4; // default to Friday if week overview

    return RULER_HOURS.map(hour => {
      const hourStart = hour;
      const hourEnd = hour + 1;

      // Find all employees available covering this hour
      const availableEmployeesThisHour = employees.filter(emp => {
        if (emp.id === 'open_shift') return false;
        if (selectedDeptFilter !== 'all' && emp.department !== selectedDeptFilter) return false;
        if (selectedStatuutFilter !== 'all' && emp.statuut !== selectedStatuutFilter) return false;

        const info = getEmployeeDayWindow(emp, dayIndex);
        if (!info.isAvail) return false;

        return info.startDec < hourEnd && info.endDec > hourStart;
      });

      // Split into: ALREADY SCHEDULED this hour vs STILL FREE (available to schedule)
      const scheduledThisHour = availableEmployeesThisHour.filter(emp => {
        const empShifts = weekShifts.filter(s => s.employeeId === emp.id && s.day === dayIndex);
        return empShifts.some(s => {
          const sStart = timeStringToDecimalHours(s.startTime, false, dayIndex, s.notes, s.weekNumber ?? selectedWeek);
          const sEnd = timeStringToDecimalHours(s.endTime, true, dayIndex, s.notes, s.weekNumber ?? selectedWeek);
          return sStart < hourEnd && sEnd > hourStart;
        });
      });

      const freeToScheduleThisHour = availableEmployeesThisHour.filter(emp => {
        return !scheduledThisHour.some(sEmp => sEmp.id === emp.id);
      });

      const target = getDailyTargetStaff(dayIndex, hour);
      const totalAvailable = availableEmployeesThisHour.length;
      const scheduledCount = scheduledThisHour.length;
      const freeCount = freeToScheduleThisHour.length;

      return {
        hour,
        label: formatHourLabel(hour),
        displayRange: `${formatHourLabel(hour)} - ${formatHourLabel(hour + 1)}`,
        totalAvailable,
        scheduledCount,
        freeCount,
        target,
        deficit: Math.max(0, target - scheduledCount),
        availableStaff: availableEmployeesThisHour.map(e => {
          const isSched = scheduledThisHour.some(s => s.id === e.id);
          const s = weekShifts.find(sh => sh.employeeId === e.id && sh.day === dayIndex);
          const wkHours = calculateEmployeeWeeklyHours(e.id, selectedWeek, shifts, e.department);
          return {
            id: e.id,
            name: e.name,
            statuut: e.statuut,
            department: e.department,
            isScheduled: isSched,
            isDraft: s?.status === 'draft',
            acknowledged: Boolean(s?.acknowledged),
            isModifiedDuringWeek: isShiftModifiedDuringWeek(s),
            weeklyHours: wkHours,
            shiftTimes: s ? formatShiftRangeDisplay(s.startTime, s.endTime, 'nl', s.department || e.department || 'zaal') : null
          };
        })
      };
    });
  }, [employees, weekShifts, selectedDay, selectedDeptFilter, selectedStatuutFilter, availabilities]);

  // Scheduled hours this year vs comparable 2025 hours per day (0..6)
  const dailyHoursComparison = useMemo(() => {
    const empMap = new Map<string, Employee>();
    employees.forEach(e => empMap.set(e.id, e));

    return Array.from({ length: 7 }, (_, dayIdx) => {
      let zaalHours = 0;
      let keukenHours = 0;
      let draftHours = 0;
      let publishedHours = 0;

      weekShifts.forEach(s => {
        if (s.day !== dayIdx) return;
        const emp = empMap.get(s.employeeId);
        if (selectedStatuutFilter !== 'all' && emp?.statuut !== selectedStatuutFilter) return;

        const dept: Department = s.department || emp?.department || 'zaal';
        if (selectedDeptFilter !== 'all' && dept !== selectedDeptFilter) return;

        const h = calculateShiftDurationHours(
          s.startTime,
          s.endTime,
          s.day,
          s.notes,
          s.weekNumber ?? selectedWeek,
          dept
        );

        if (dept === 'keuken') {
          keukenHours += h;
        } else {
          zaalHours += h;
        }
        if (s.status === 'draft') {
          draftHours += h;
        } else {
          publishedHours += h;
        }
      });

      zaalHours = Math.round(zaalHours * 100) / 100;
      keukenHours = Math.round(keukenHours * 100) / 100;
      draftHours = Math.round(draftHours * 100) / 100;
      publishedHours = Math.round(publishedHours * 100) / 100;
      const totalHours = Math.round((zaalHours + keukenHours) * 100) / 100;
      const filteredHours =
        selectedDeptFilter === 'zaal'
          ? zaalHours
          : selectedDeptFilter === 'keuken'
          ? keukenHours
          : totalHours;

      const ref2025 = getDecember2026DayForecast(selectedWeek, dayIdx);
      const holidayInfo = getWeekDayBelgianHolidayInfo(selectedWeek, dayIdx);
      const comparablePrevDay = getWeekDayComparablePreviousYear(selectedWeek, dayIdx);
      const lastYearHours = ref2025
        ? getComparable2025HoursForDepartment(ref2025, selectedDeptFilter)
        : null;
      const predictedHours = ref2025
        ? getForecastHoursForDepartment(ref2025, selectedDeptFilter)
        : null;
      const lastYearStatus = ref2025
        ? getComparable2025StatusForDepartment(ref2025, selectedDeptFilter)
        : null;
      const lastYearScope = ref2025
        ? getComparable2025ScopeSummary(ref2025, selectedDeptFilter)
        : null;
      const lastYearRevPerHour = ref2025
        ? getComparable2025RevenuePerHourForDepartment(ref2025, selectedDeptFilter)
        : null;
      const comparableRevenue = getComparableDayRevenueInfo(
        ref2025,
        isKitchenMode ? 'keuken' : selectedDeptFilter
      );

      return {
        dayIdx,
        zaalHours,
        keukenHours,
        totalHours,
        filteredHours,
        draftHours,
        publishedHours,
        ref2025,
        holidayInfo,
        comparablePrevDay,
        lastYearHours,
        predictedHours,
        lastYearStatus,
        lastYearScope,
        lastYearRevPerHour,
        comparableRevenue
      };
    });
  }, [employees, weekShifts, selectedWeek, selectedDeptFilter, selectedStatuutFilter, isKitchenMode]);

  const activeHoursComparison = useMemo(() => {
    if (selectedDay === 'week') {
      const zaalHours = Math.round(dailyHoursComparison.reduce((acc, d) => acc + d.zaalHours, 0) * 100) / 100;
      const keukenHours = Math.round(dailyHoursComparison.reduce((acc, d) => acc + d.keukenHours, 0) * 100) / 100;
      const filteredHours = Math.round(dailyHoursComparison.reduce((acc, d) => acc + d.filteredHours, 0) * 100) / 100;
      const draftHours = Math.round(dailyHoursComparison.reduce((acc, d) => acc + d.draftHours, 0) * 100) / 100;
      const publishedHours = Math.round(dailyHoursComparison.reduce((acc, d) => acc + d.publishedHours, 0) * 100) / 100;
      const week2025 = getDecember2026WeekComparable2025Summary(selectedWeek, selectedDeptFilter);
      const weekSchoolHoliday = dailyHoursComparison.find(d => d.holidayInfo?.isSchoolHoliday)?.holidayInfo || null;
      const weekStatusCounts = dailyHoursComparison.reduce(
        (acc, d) => {
          if (d.lastYearStatus === 'sufficient') acc.sufficient++;
          else if (d.lastYearStatus === 'too_many') acc.tooMany++;
          else if (d.lastYearStatus === 'attention') acc.attention++;
          else if (d.lastYearStatus === 'too_few') acc.tooFew++;
          return acc;
        },
        { sufficient: 0, tooMany: 0, attention: 0, tooFew: 0 }
      );

      const weekRevenueSummary = getComparableWeekRevenueSummary(
        selectedWeek,
        isKitchenMode ? 'keuken' : selectedDeptFilter
      );

      return {
        label: `Hele Week ${selectedWeek}`,
        zaalHours,
        keukenHours,
        filteredHours,
        draftHours,
        publishedHours,
        hasLastYear: week2025.daysCovered > 0,
        referenceShortTag: week2025.referenceShortTag,
        referencePeriodLabel: week2025.referencePeriodLabel,
        hasMultiYearJanReference: week2025.hasMultiYearJanReference,
        lastYearHeading: week2025.hasMultiYearJanReference
          ? `Vergelijkbare week (${week2025.referencePeriodLabel})`
          : 'Vorig jaar ingepland / gewerkt (2025)',
        lastYearLabel:
          week2025.daysCovered < 7
            ? `Ref. ${week2025.referencePeriodLabel} (${week2025.daysCovered}d)`
            : week2025.hasMultiYearJanReference
            ? `Gem. gewerkt (${week2025.referencePeriodLabel})`
            : 'Vergelijkbare week 2025',
        lastYearHours: week2025.daysCovered > 0 ? week2025.filteredHours : null,
        lastYearZaalHours: week2025.zaalHours,
        lastYearKeukenHours: week2025.keukenHours,
        predictedHours: week2025.daysCovered > 0 ? week2025.predictedFilteredHours : null,
        predictedZaalHours: week2025.predictedZaalHours,
        predictedKeukenHours: week2025.predictedKeukenHours,
        multiYearReference: null,
        comparableRevenue: null,
        weekRevenueSummary,
        lastYearStatus: null,
        lastYearScope: null,
        lastYearStatusZaal: null,
        lastYearStatusKeuken: null,
        lastYearRevPerHour: null,
        holidayInfo: weekSchoolHoliday,
        comparablePrevDay: null,
        weekStatusCounts
      };
    }

    const dayComp = dailyHoursComparison[selectedDay];
    const dayDate = getDayDateInfo(selectedWeek, selectedDay);
    const refTag = dayComp.ref2025 ? getReferenceShortTag(dayComp.ref2025) : "'25";
    const isMultiYearJan = Boolean(dayComp.ref2025?.multiYearReference);

    return {
      label: `${DAYS_OF_WEEK[selectedDay]} ${dayDate.shortDate}`,
      zaalHours: dayComp.zaalHours,
      keukenHours: dayComp.keukenHours,
      filteredHours: dayComp.filteredHours,
      draftHours: dayComp.draftHours,
      publishedHours: dayComp.publishedHours,
      hasLastYear: Boolean(dayComp.ref2025),
      referenceShortTag: refTag,
      referencePeriodLabel: dayComp.ref2025?.referencePeriodLabel || 'dec 2025',
      hasMultiYearJanReference: isMultiYearJan,
      lastYearHeading: dayComp.ref2025?.referencePeriodLabel
        ? `Vergelijkbare dag (${dayComp.ref2025.referencePeriodLabel})`
        : 'Vorig jaar ingepland / gewerkt (2025)',
      lastYearLabel:
        dayComp.ref2025?.comparable2025LabelFull ||
        dayComp.comparablePrevDay?.comparableLabelFull ||
        'Vorig jaar (2025)',
      lastYearHours: dayComp.lastYearHours,
      lastYearZaalHours: dayComp.ref2025?.comparable2025ZaalHours ?? null,
      lastYearKeukenHours: dayComp.ref2025?.comparable2025KeukenHours ?? null,
      predictedHours: dayComp.predictedHours,
      predictedZaalHours: dayComp.ref2025?.predictedZaalHours ?? null,
      predictedKeukenHours: dayComp.ref2025?.predictedKeukenHours ?? null,
      multiYearReference: dayComp.ref2025?.multiYearReference ?? null,
      comparableRevenue: dayComp.comparableRevenue,
      weekRevenueSummary: null,
      lastYearStatus: dayComp.lastYearStatus,
      lastYearScope: dayComp.lastYearScope,
      lastYearStatusZaal: dayComp.ref2025?.comparable2025StatusZaal ?? null,
      lastYearStatusKeuken: dayComp.ref2025?.comparable2025StatusKeuken ?? null,
      lastYearRevPerHour: dayComp.lastYearRevPerHour,
      holidayInfo: dayComp.holidayInfo,
      comparablePrevDay: dayComp.comparablePrevDay,
      weekStatusCounts: null
    };
  }, [dailyHoursComparison, selectedDay, selectedWeek, selectedDeptFilter, isKitchenMode]);

  // Overall Statistics for this day
  const dayStats = useMemo(() => {
    const dayIndex = typeof selectedDay === 'number' ? selectedDay : 4;
    let availableCount = 0;
    let scheduledCount = 0;
    let closingCount = 0;
    let totalAvailHours = 0;

    employees.forEach(emp => {
      if (emp.id === 'open_shift') return;
      if (selectedDeptFilter !== 'all' && emp.department !== selectedDeptFilter) return;
      if (selectedStatuutFilter !== 'all' && emp.statuut !== selectedStatuutFilter) return;

      const info = getEmployeeDayWindow(emp, dayIndex);
      if (info.isAvail) {
        availableCount++;
        totalAvailHours += Math.max(0, info.endDec - info.startDec);
        if (info.isScheduled) scheduledCount++;
        if (info.canClose) closingCount++;
      }
    });

    return {
      availableCount,
      scheduledCount,
      unscheduledCount: Math.max(0, availableCount - scheduledCount),
      closingCount,
      totalAvailHours: Math.round(totalAvailHours)
    };
  }, [employees, weekShifts, selectedDay, selectedDeptFilter, selectedStatuutFilter, availabilities]);

  // Employees to render in the Gantt Rows
  const ganttRows = useMemo(() => {
    const dayIndex = typeof selectedDay === 'number' ? selectedDay : 4;

    // Filter employees
    const filtered = employees.filter(emp => {
      if (emp.id === 'open_shift') return false;
      if (selectedDeptFilter !== 'all' && emp.department !== selectedDeptFilter) return false;
      if (selectedStatuutFilter !== 'all' && emp.statuut !== selectedStatuutFilter) return false;

      const info = getEmployeeDayWindow(emp, dayIndex);

      if (scheduledFilter === 'unscheduled_only') {
        return info.isAvail && !info.isScheduled;
      }
      if (scheduledFilter === 'scheduled_only') {
        return info.isScheduled;
      }

      // Default: show all available, or with preference
      return info.isAvail || info.empDayShifts.length > 0;
    });

    // Sort using the manager's hierarchy:
    // 1. Vast
    // 2. Sluit of hulpsluit
    // 3. Flexi
    // 4. Student
    // 5. Extra
    return sortEmployeesByDayAvailability(filtered, dayIndex, selectedWeek, availabilities);
  }, [employees, selectedDay, selectedWeek, availabilities, selectedDeptFilter, selectedStatuutFilter, scheduledFilter, weekShifts]);

  // Handler: Direct quick 1-click draft shift creation
  const handleQuickAdd = (emp: Employee, dayIdx: number, defaultStart: string, defaultEnd: string) => {
    const resolvedEnd = emp.department === 'keuken' ? '' : defaultEnd;
    if (onQuickCreateShift) {
      onQuickCreateShift({
        employeeId: emp.id,
        day: dayIdx,
        weekNumber: selectedWeek,
        department: emp.department || 'zaal',
        startTime: defaultStart,
        endTime: resolvedEnd,
        status: 'draft',
        acknowledged: false,
        role: emp.department === 'keuken' ? 'Keuken' : 'Zaal'
      });
    } else if (onOpenShiftModal) {
      onOpenShiftModal({
        employeeId: emp.id,
        day: dayIdx,
        weekNumber: selectedWeek,
        department: emp.department || 'zaal',
        startTime: defaultStart,
        endTime: resolvedEnd,
        status: 'draft',
        acknowledged: false,
        role: emp.department === 'keuken' ? 'Keuken' : 'Zaal'
      });
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-6 font-sans">
      {/* 1. Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <CalendarCheck2 size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight uppercase">
                  Beschikbaarheden Tijdlijn & Roosterplanner
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                  Direct Inplannen
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Week {selectedWeek} ({weekMeta.dateRange}) • Bekijk wanneer medewerkers kunnen werken en plan met één klik diensten in
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls & View Switcher */}
        <div className="flex items-center gap-2 self-start md:self-auto flex-wrap">
          {onSelectWeek && (
            <div className="flex items-center bg-slate-100 rounded-xl p-1 text-slate-700">
              <button
                type="button"
                onClick={() => onSelectWeek(addISOWeeks(selectedWeek, -1))}
                className="p-1 rounded-lg hover:bg-white text-slate-600 hover:text-slate-900 transition cursor-pointer"
                title="Vorige week"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-xs font-black px-2.5 uppercase tracking-tight">
                Week {selectedWeek}
              </span>
              <button
                type="button"
                onClick={() => onSelectWeek(addISOWeeks(selectedWeek, 1))}
                className="p-1 rounded-lg hover:bg-white text-slate-600 hover:text-slate-900 transition cursor-pointer"
                title="Volgende week"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}

          {onSwitchToScheduleView && (
            <button
              type="button"
              onClick={onSwitchToScheduleView}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs uppercase tracking-tight rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              title="Schakel naar de weergave met alleen ingeplande diensten"
            >
              <BarChart3 size={15} className="text-indigo-600" />
              <span>Rooster Tijdlijn</span>
            </button>
          )}

          {onOpenShiftModal && (
            <button
              type="button"
              onClick={() => {
                const dept: Department = selectedDeptFilter === 'keuken' ? 'keuken' : 'zaal';
                const day = typeof selectedDay === 'number' ? selectedDay : 4;
                onOpenShiftModal({
                  isOpenShift: true,
                  employeeId: 'open_shift',
                  weekNumber: selectedWeek,
                  day,
                  department: dept,
                  startTime: dept === 'keuken' ? '16u00' : '16:00',
                  endTime: dept === 'keuken' ? '' : '01:00',
                  status: 'published',
                  acknowledged: false
                });
              }}
              className="px-3 py-2 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Plaats een openstaande shift op de tijdlijn waarop personeel zich direct kan inschrijven"
            >
              <Megaphone size={14} className="stroke-[2.5]" />
              <span>Open Shift</span>
            </button>
          )}

          {onOpenShiftModal && (
            <button
              type="button"
              onClick={() => {
                onOpenShiftModal({
                  weekNumber: selectedWeek,
                  day: typeof selectedDay === 'number' ? selectedDay : 4,
                  department: selectedDeptFilter === 'all' ? 'zaal' : selectedDeptFilter,
                  status: 'draft',
                  acknowledged: false
                });
              }}
              className="px-3.5 py-2 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 active:scale-95 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus size={16} className="stroke-[3]" />
              <span>Handmatig Inplannen</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Day Selector Tabs (Maandag t/m Zondag + Hele Week) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
        {DAYS_OF_WEEK.map((dayName, idx) => {
          const dayDateInfo = getDayDateInfo(selectedWeek, idx);
          
          // Count available vs scheduled on this day
          let availCount = 0;
          let schedCount = 0;
          employees.forEach(emp => {
            if (emp.id === 'open_shift') return;
            const w = getEmployeeDayWindow(emp, idx);
            if (w.isAvail) {
              availCount++;
              if (w.isScheduled) schedCount++;
            }
          });

          const isSelected = selectedDay === idx;
          const dayHoursComp = dailyHoursComparison[idx];

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedDay(idx)}
              className={`px-3 py-2 rounded-2xl flex flex-col items-start min-w-[132px] border transition cursor-pointer shrink-0 text-left ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-amber-500/40'
                  : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className={`text-[11px] font-black uppercase tracking-tight ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                  {dayName.slice(0, 2)}
                </span>
                <span className={`text-[10px] font-bold ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                  {dayDateInfo.shortDate}
                </span>
              </div>
              {dayHoursComp.holidayInfo?.badgeLabel && (
                <span
                  className={`mt-1 inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-md border truncate max-w-full ${
                    isSelected
                      ? 'bg-sky-500/25 text-sky-100 border-sky-400/50'
                      : 'bg-sky-50 text-sky-900 border-sky-200'
                  }`}
                  title={dayHoursComp.holidayInfo.fullLabel || dayHoursComp.holidayInfo.badgeLabel}
                >
                  🏫 {dayHoursComp.holidayInfo.schoolHoliday?.shortName || dayHoursComp.holidayInfo.badgeLabel}
                </span>
              )}
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`text-[10px] font-black px-1.5 py-0.2 rounded ${
                  isSelected 
                    ? 'bg-amber-500 text-white' 
                    : 'bg-amber-100 text-amber-950 border border-amber-200'
                }`} title={`${availCount} medewerkers beschikbaar`}>
                  {availCount} vrij
                </span>
                <span className={`text-[9.5px] font-bold ${isSelected ? 'text-slate-300' : 'text-slate-500'}`} title={`${schedCount} reeds ingepland`}>
                  ({schedCount} pl)
                </span>
              </div>
              <div className={`w-full mt-1.5 pt-1 border-t text-[9.5px] font-bold tabular-nums space-y-0.5 ${
                isSelected ? 'border-slate-700/80' : 'border-slate-100'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={isSelected ? 'text-emerald-300' : 'text-emerald-700'}>Dit jaar:</span>
                  <span className={`font-black ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                    {dayHoursComp.filteredHours}u
                  </span>
                </div>
                {dayHoursComp.lastYearHours !== null && (() => {
                  const refTag = dayHoursComp.ref2025 ? getReferenceShortTag(dayHoursComp.ref2025) : "'25";
                  const isMultiYear = Boolean(dayHoursComp.ref2025?.multiYearReference);
                  const refPeriod = dayHoursComp.ref2025?.referencePeriodLabel || 'Vorig jaar';
                  const showNorm = dayHoursComp.predictedHours !== null && (isMultiYear || refTag === "'26");
                  return (
                    <>
                      <div
                        className="flex items-center justify-between gap-2"
                        title={`Referentie ${refPeriod} (${dayHoursComp.ref2025?.comparable2025LabelFull}): ${dayHoursComp.ref2025?.comparable2025ZaalHours}u zaal + ${dayHoursComp.ref2025?.comparable2025KeukenHours}u keuken${showNorm ? ` • Norm-richturen: ${dayHoursComp.predictedHours}u` : ''}`}
                      >
                        <span className={isSelected ? 'text-amber-300' : 'text-amber-700'}>
                          {refTag === "'25" ? 'Vorig jaar:' : `Ref ${refTag}:`}
                        </span>
                        <span className={`font-black ${isSelected ? 'text-amber-200' : 'text-amber-900'}`}>
                          {dayHoursComp.lastYearHours}u
                        </span>
                      </div>
                      {showNorm && (
                        <div
                          className="flex items-center justify-between gap-2"
                          title={`Norm-richturen (basisnorm €124/€140 keuken & €162 zaal): ${dayHoursComp.ref2025?.predictedZaalHours}u zaal + ${dayHoursComp.ref2025?.predictedKeukenHours}u keuken`}
                        >
                          <span className={isSelected ? 'text-sky-300' : 'text-sky-700'}>Norm:</span>
                          <span className={`font-black ${isSelected ? 'text-sky-200' : 'text-sky-900'}`}>
                            {dayHoursComp.predictedHours}u
                          </span>
                        </div>
                      )}
                      {(() => {
                        const effDept: 'all' | Department = isKitchenMode ? 'keuken' : selectedDeptFilter;
                        const dayRevForecast = getWeekDayRevenueForecast(selectedWeek, idx);
                        const hasComparable = Boolean(
                          dayHoursComp.comparableRevenue &&
                            (dayHoursComp.comparableRevenue.year2025 || dayHoursComp.comparableRevenue.year2026)
                        );
                        if (!hasComparable && !dayRevForecast.hasData) return null;
                        return (
                          <div className={`pt-0.5 mt-0.5 border-t space-y-0.5 ${isSelected ? 'border-slate-700/70' : 'border-slate-100'}`}>
                            {dayHoursComp.comparableRevenue?.year2025 && (
                              <div
                                className="flex items-center justify-between gap-1.5"
                                title={`Inkomsten ${dayHoursComp.comparableRevenue.year2025.labelShort}: ${formatEuroRounded(dayHoursComp.comparableRevenue.year2025.totalRevenue)} totaal (🍳 ${formatEuroRounded(dayHoursComp.comparableRevenue.year2025.keukenRevenue)} keuken • 🍺 ${formatEuroRounded(dayHoursComp.comparableRevenue.year2025.drinkRevenue)} drank)`}
                              >
                                <span className={isSelected ? 'text-teal-300' : 'text-teal-700'}>
                                  {dayHoursComp.comparableRevenue.isKeukenFilter ? "🍳 '25:" : "Omzet '25:"}
                                </span>
                                <span className={`font-black ${isSelected ? 'text-teal-100' : 'text-teal-900'}`}>
                                  {formatEuroRounded(dayHoursComp.comparableRevenue.year2025.filteredRevenue)}
                                </span>
                              </div>
                            )}
                            {dayHoursComp.comparableRevenue?.year2026 && (
                              <div
                                className="flex items-center justify-between gap-1.5"
                                title={`Inkomsten ${dayHoursComp.comparableRevenue.year2026.labelShort}: ${formatEuroRounded(dayHoursComp.comparableRevenue.year2026.totalRevenue)} totaal (🍳 ${formatEuroRounded(dayHoursComp.comparableRevenue.year2026.keukenRevenue)} keuken • 🍺 ${formatEuroRounded(dayHoursComp.comparableRevenue.year2026.drinkRevenue)} drank)`}
                              >
                                <span className={isSelected ? 'text-teal-300' : 'text-teal-700'}>
                                  {dayHoursComp.comparableRevenue.isKeukenFilter ? "🍳 '26:" : "Omzet '26:"}
                                </span>
                                <span className={`font-black ${isSelected ? 'text-teal-100' : 'text-teal-900'}`}>
                                  {formatEuroRounded(dayHoursComp.comparableRevenue.year2026.filteredRevenue)}
                                </span>
                              </div>
                            )}
                            {dayRevForecast.hasData && (
                              <div
                                className="flex items-center justify-between gap-1.5"
                                title={`Omzetvoorspelling (${dayRevForecast.methodSummary}): ${formatEuroRounded(dayRevForecast.predictedTotalRevenue)} totaal (🍳 ${formatEuroRounded(dayRevForecast.predictedKeukenRevenue)} keuken • 🍺 ${formatEuroRounded(dayRevForecast.predictedDrinkRevenue)} drank • band ${formatEuroRounded(dayRevForecast.minTotalRevenue)}–${formatEuroRounded(dayRevForecast.maxTotalRevenue)})${dayRevForecast.manualOverride ? ' • Handmatig aangepast' : ''}`}
                              >
                                <span className={isSelected ? 'text-indigo-300' : 'text-indigo-700'}>
                                  {dayRevForecast.manualOverride ? 'Progn.*:' : 'Prognose:'}
                                </span>
                                <span className={`font-black ${isSelected ? 'text-indigo-100' : 'text-indigo-950'}`}>
                                  {formatEuroRounded(getFilteredPredictedRevenue(dayRevForecast, effDept))}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      {dayHoursComp.lastYearScope && (
                        <div
                          className={`mt-0.5 text-[8.5px] font-black px-1.5 py-0.5 rounded border text-center leading-tight ${dayHoursComp.lastYearScope.badgeMeta.compactClass}`}
                          title={`${dayHoursComp.lastYearScope.fullText}${dayHoursComp.lastYearRevPerHour ? ` (€${dayHoursComp.lastYearRevPerHour.toFixed(0)}/u)` : ''}`}
                        >
                          <div className="truncate">{refTag}: {dayHoursComp.lastYearScope.compactText}</div>
                          {dayHoursComp.lastYearScope.subNote && (
                            <div className="text-[7.5px] font-bold opacity-85 truncate">{dayHoursComp.lastYearScope.subNote}</div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setSelectedDay('week')}
          className={`px-3 py-2 rounded-2xl flex flex-col items-start min-w-[132px] border transition cursor-pointer shrink-0 text-left ${
            selectedDay === 'week'
              ? 'bg-purple-900 text-white border-purple-900 shadow-sm ring-2 ring-purple-400/40'
              : 'bg-purple-50 hover:bg-purple-100 text-purple-900 border-purple-200'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] font-black uppercase tracking-tight">Hele Week</span>
            <Layers size={13} className={selectedDay === 'week' ? 'text-purple-300' : 'text-purple-600'} />
          </div>
          <span className={`text-[10px] font-bold mt-1.5 ${selectedDay === 'week' ? 'text-purple-200' : 'text-purple-700'}`}>
            Alle 7 Dagen
          </span>
          {(() => {
            const effDept: 'all' | Department = isKitchenMode ? 'keuken' : selectedDeptFilter;
            const weekScheduled = Math.round(dailyHoursComparison.reduce((acc, d) => acc + d.filteredHours, 0) * 100) / 100;
            const week2025 = getDecember2026WeekComparable2025Summary(selectedWeek, selectedDeptFilter);
            const weekRev = getComparableWeekRevenueSummary(selectedWeek, effDept);
            const weekRevForecast = summarizeRevenueForecasts(getWeekRevenueForecasts(selectedWeek));
            const weekForecastVal = effDept === 'keuken' ? weekRevForecast.predictedKeukenRevenue : weekRevForecast.predictedTotalRevenue;
            return (
              <div className={`w-full mt-1.5 pt-1 border-t text-[9.5px] font-bold tabular-nums space-y-0.5 ${
                selectedDay === 'week' ? 'border-purple-700/80' : 'border-purple-200'
              }`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={selectedDay === 'week' ? 'text-emerald-300' : 'text-emerald-800'}>Dit jaar:</span>
                  <span className="font-black">{weekScheduled}u</span>
                </div>
                {week2025.daysCovered > 0 && (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <span className={selectedDay === 'week' ? 'text-amber-300' : 'text-amber-800'}>
                        {week2025.referenceShortTag === "'25" ? 'Vorig jaar:' : `Ref ${week2025.referenceShortTag}:`}
                      </span>
                      <span className="font-black">{week2025.filteredHours}u</span>
                    </div>
                    {(week2025.hasMultiYearJanReference || week2025.referenceShortTag === "'26") && (
                      <div className="flex items-center justify-between gap-2">
                        <span className={selectedDay === 'week' ? 'text-sky-300' : 'text-sky-800'}>Norm:</span>
                        <span className="font-black">{week2025.predictedFilteredHours}u</span>
                      </div>
                    )}
                  </>
                )}
                {(weekRev.days2025 > 0 || weekRev.days2026 > 0 || weekRevForecast.openDaysCount > 0) && (
                  <div className={`pt-0.5 mt-0.5 border-t space-y-0.5 ${selectedDay === 'week' ? 'border-purple-700/70' : 'border-purple-200/80'}`}>
                    {weekRev.days2025 > 0 && (
                      <div className="flex items-center justify-between gap-1.5" title={`Vergelijkbare weekinkomsten 2025 (${weekRev.days2025}d): ${formatEuroRounded(weekRev.total2025)} totaal (🍳 ${formatEuroRounded(weekRev.keuken2025)} keuken)`}>
                        <span className={selectedDay === 'week' ? 'text-teal-300' : 'text-teal-800'}>
                          {weekRev.isKeukenFilter ? "🍳 '25:" : "Omzet '25:"}
                        </span>
                        <span className="font-black">{formatEuroRounded(weekRev.filtered2025)}</span>
                      </div>
                    )}
                    {weekRev.days2026 > 0 && (
                      <div className="flex items-center justify-between gap-1.5" title={`Vergelijkbare weekinkomsten 2026 (${weekRev.days2026}d): ${formatEuroRounded(weekRev.total2026)} totaal (🍳 ${formatEuroRounded(weekRev.keuken2026)} keuken)`}>
                        <span className={selectedDay === 'week' ? 'text-teal-300' : 'text-teal-800'}>
                          {weekRev.isKeukenFilter ? "🍳 '26:" : "Omzet '26:"}
                        </span>
                        <span className="font-black">{formatEuroRounded(weekRev.filtered2026)}</span>
                      </div>
                    )}
                    {weekRevForecast.openDaysCount > 0 && (
                      <div
                        className="flex items-center justify-between gap-1.5"
                        title={`Weekprognose (${weekRevForecast.openDaysCount}d): ${formatEuroRounded(weekRevForecast.predictedTotalRevenue)} totaal (🍳 ${formatEuroRounded(weekRevForecast.predictedKeukenRevenue)} keuken • band ${formatEuroRounded(weekRevForecast.minTotalRevenue)}–${formatEuroRounded(weekRevForecast.maxTotalRevenue)})`}
                      >
                        <span className={selectedDay === 'week' ? 'text-indigo-300' : 'text-indigo-800'}>
                          Prognose:
                        </span>
                        <span className="font-black">{formatEuroRounded(weekForecastVal)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </button>
      </div>

      {/* 3. Filter Bar & Quick Stats */}
      <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Department */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 text-xs font-bold text-slate-700 shadow-2xs">
            <button
              type="button"
              onClick={() => setSelectedDeptFilter('all')}
              className={`px-2.5 py-1 rounded-lg uppercase tracking-tight transition cursor-pointer ${
                selectedDeptFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              🌐 Alles
            </button>
            <button
              type="button"
              onClick={() => setSelectedDeptFilter('zaal')}
              className={`px-2.5 py-1 rounded-lg uppercase tracking-tight transition cursor-pointer ${
                selectedDeptFilter === 'zaal' ? 'bg-orange-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              🍽️ Zaal
            </button>
            <button
              type="button"
              onClick={() => setSelectedDeptFilter('keuken')}
              className={`px-2.5 py-1 rounded-lg uppercase tracking-tight transition cursor-pointer ${
                selectedDeptFilter === 'keuken' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              🍳 Keuken
            </button>
          </div>

          {/* Statuut */}
          <select
            value={selectedStatuutFilter}
            onChange={(e) => setSelectedStatuutFilter(e.target.value as any)}
            className="bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="all">Alle Statuten</option>
            <option value="Vast">Vast</option>
            <option value="Flexi">Flexi</option>
            <option value="Student">Student</option>
            <option value="Extra">Extra</option>
          </select>

          {/* Planning Status Filter (Belangrijk voor plannen!) */}
          <select
            value={scheduledFilter}
            onChange={(e) => setScheduledFilter(e.target.value as any)}
            className="bg-white border border-amber-300 rounded-xl px-2.5 py-1 text-xs font-bold text-amber-950 focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="all">Iedereen tonen</option>
            <option value="unscheduled_only">⏳ Alleen NOG VRIJ om in te plannen</option>
            <option value="scheduled_only">✅ Alleen reeds ingepland</option>
          </select>

          {/* Chart Type Toggle */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 text-xs font-bold text-slate-700 shadow-2xs hidden sm:flex">
            <button
              type="button"
              onClick={() => setChartViewType('stacked')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                chartViewType === 'stacked' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="Gestapeld staafdiagram (Ingepland vs Vrij)"
            >
              Staafdiagram
            </button>
            <button
              type="button"
              onClick={() => setChartViewType('area')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                chartViewType === 'area' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="Vloeiend vlakdiagram"
            >
              Vlakdiagram
            </button>
          </div>
        </div>

        {/* Quick KPI stats for this day */}
        <div className="flex items-center gap-3 text-xs flex-wrap">
          <div className="flex items-center gap-1.5 text-slate-700">
            <Users size={14} className="text-amber-600" />
            <span className="font-bold">Beschikbaar:</span>
            <span className="font-black text-slate-900">{dayStats.availableCount} pers.</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-950 border border-emerald-300">
            <CheckCircle2 size={12} className="text-emerald-700" />
            <span>Ingepland: {dayStats.scheduledCount}</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-lg bg-amber-100 text-amber-950 border border-amber-300">
            <Sparkles size={12} className="text-amber-700" />
            <span>Nog te plannen: {dayStats.unscheduledCount}</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-950 border border-indigo-300">
            <ShieldCheck size={12} className="text-indigo-700" />
            <span>Sluitkrachten: {dayStats.closingCount}</span>
          </div>
        </div>
      </div>

      {/* 3b. Urenvergelijking: Dit jaar al ingepland vs. Vorig jaar (2025) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
              <Clock size={12} className="text-emerald-700 shrink-0" />
              <span>Dit jaar al ingepland ({activeHoursComparison.label})</span>
            </div>
            <div className="text-[11px] text-emerald-800 font-semibold mt-0.5 truncate">
              {selectedDeptFilter === 'all'
                ? `Zaal ${activeHoursComparison.zaalHours}u • Keuken ${activeHoursComparison.keukenHours}u`
                : `Afdeling: ${selectedDeptFilter === 'zaal' ? 'Zaal' : 'Keuken'}`}
              {activeHoursComparison.draftHours > 0 && (
                <span className="text-slate-600 font-medium">
                  {' '}• {activeHoursComparison.publishedHours}u def. + {activeHoursComparison.draftHours}u concept
                </span>
              )}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-2xl font-black text-emerald-950 tabular-nums leading-none">
              {activeHoursComparison.filteredHours}
              <span className="text-xs font-bold text-emerald-700 ml-0.5">u</span>
            </div>
          </div>
        </div>

        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5 flex-wrap">
              <TrendingUp size={12} className="text-amber-700 shrink-0" />
              <span>{activeHoursComparison.lastYearHeading}</span>
              {activeHoursComparison.holidayInfo?.badgeLabel && (
                <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-900 border border-sky-200 text-[9.5px] font-black normal-case">
                  🏫 {activeHoursComparison.holidayInfo.fullLabel || activeHoursComparison.holidayInfo.badgeLabel} (BE)
                </span>
              )}
            </div>
            {activeHoursComparison.hasLastYear && activeHoursComparison.lastYearHours !== null ? (
              <>
                <div className="text-[11px] text-amber-900 font-semibold truncate">
                  <span className="font-bold">{activeHoursComparison.lastYearLabel}</span>
                  {selectedDeptFilter === 'all' &&
                    activeHoursComparison.lastYearZaalHours !== null &&
                    activeHoursComparison.lastYearKeukenHours !== null && (
                      <span className="text-amber-800">
                        {' '}• 🍽️ Zaal {activeHoursComparison.lastYearZaalHours}u • 🍳 Keuken {activeHoursComparison.lastYearKeukenHours}u
                      </span>
                    )}
                </div>
                {activeHoursComparison.multiYearReference && (() => {
                  const mr = activeHoursComparison.multiYearReference;
                  const effDept = isKitchenMode ? 'keuken' : selectedDeptFilter;
                  const h25 =
                    effDept === 'zaal'
                      ? mr.year2025.zaalHours
                      : effDept === 'keuken'
                      ? mr.year2025.keukenHours
                      : mr.year2025.totalHours;
                  const h26 =
                    effDept === 'zaal'
                      ? mr.year2026.zaalHours
                      : effDept === 'keuken'
                      ? mr.year2026.keukenHours
                      : mr.year2026.totalHours;
                  const rev25 = effDept === 'keuken' ? mr.year2025.keukenRevenue : mr.year2025.totalRevenue;
                  const rev26 = effDept === 'keuken' ? mr.year2026.keukenRevenue : mr.year2026.totalRevenue;
                  return (
                    <div className="flex flex-col gap-0.5 text-[10px] font-bold text-amber-900/90 tabular-nums">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          📅 {mr.label2025Short}: <strong>{h25}u</strong>
                          {effDept === 'all' && ` (🍽️ ${mr.year2025.zaalHours}u / 🍳 ${mr.year2025.keukenHours}u)`}
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-teal-50 text-teal-900 border border-teal-200 font-black">
                          💶 {formatEuroRounded(rev25)}
                          {effDept === 'keuken'
                            ? ' keuken'
                            : effDept === 'all'
                            ? ` (🍳 ${formatEuroRounded(mr.year2025.keukenRevenue)})`
                            : ''}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>
                          📅 {mr.label2026Short}: <strong>{h26}u</strong>
                          {effDept === 'all' && ` (🍽️ ${mr.year2026.zaalHours}u / 🍳 ${mr.year2026.keukenHours}u)`}
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-teal-50 text-teal-900 border border-teal-200 font-black">
                          💶 {formatEuroRounded(rev26)}
                          {effDept === 'keuken'
                            ? ' keuken'
                            : effDept === 'all'
                            ? ` (🍳 ${formatEuroRounded(mr.year2026.keukenRevenue)})`
                            : ''}
                        </span>
                      </div>
                    </div>
                  );
                })()}
                {!activeHoursComparison.multiYearReference && activeHoursComparison.comparableRevenue && (() => {
                  const singleRev = activeHoursComparison.comparableRevenue.year2026 || activeHoursComparison.comparableRevenue.year2025;
                  if (!singleRev) return null;
                  const effDept = isKitchenMode ? 'keuken' : selectedDeptFilter;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold tabular-nums">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-900 border border-teal-200 font-black">
                        💶 Inkomsten {singleRev.labelShort}: {formatEuroRounded(singleRev.filteredRevenue)}
                        {effDept === 'keuken'
                          ? ' keuken'
                          : effDept === 'all'
                          ? ` (🍳 ${formatEuroRounded(singleRev.keukenRevenue)} keuken • 🍺 ${formatEuroRounded(singleRev.drinkRevenue)} drank)`
                          : ''}
                      </span>
                    </div>
                  );
                })()}
                {selectedDay === 'week' && activeHoursComparison.weekRevenueSummary && (activeHoursComparison.weekRevenueSummary.days2025 > 0 || activeHoursComparison.weekRevenueSummary.days2026 > 0) && (() => {
                  const wr = activeHoursComparison.weekRevenueSummary;
                  return (
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black tabular-nums">
                      {wr.days2025 > 0 && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-900 border border-teal-200">
                          💶 2025 ({wr.days2025}d): {formatEuroRounded(wr.filtered2025)}
                          {wr.isKeukenFilter ? ' keuken' : ` (🍳 ${formatEuroRounded(wr.keuken2025)})`}
                        </span>
                      )}
                      {wr.days2026 > 0 && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-teal-50 text-teal-900 border border-teal-200">
                          💶 2026 ({wr.days2026}d): {formatEuroRounded(wr.filtered2026)}
                          {wr.isKeukenFilter ? ' keuken' : ` (🍳 ${formatEuroRounded(wr.keuken2026)})`}
                        </span>
                      )}
                    </div>
                  );
                })()}
                {(() => {
                  const effDept: 'all' | Department = isKitchenMode ? 'keuken' : selectedDeptFilter;
                  if (selectedDay === 'week') {
                    const wf = summarizeRevenueForecasts(getWeekRevenueForecasts(selectedWeek));
                    if (wf.openDaysCount === 0) return null;
                    const wfVal = effDept === 'keuken' ? wf.predictedKeukenRevenue : wf.predictedTotalRevenue;
                    return (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-black text-indigo-950 bg-indigo-50/90 border border-indigo-200 rounded-lg px-2 py-0.5 w-fit tabular-nums">
                        <span>📈 Omzetprognose week ({wf.openDaysCount}d): {formatEuroRounded(wfVal)}</span>
                        {effDept === 'keuken' ? (
                          <span className="font-bold text-indigo-800">keuken</span>
                        ) : (
                          <span className="font-bold text-indigo-800">
                            (🍳 {formatEuroRounded(wf.predictedKeukenRevenue)} keuken · 🍺 {formatEuroRounded(wf.predictedDrinkRevenue)} drank)
                          </span>
                        )}
                      </div>
                    );
                  }
                  const df = getWeekDayRevenueForecast(selectedWeek, selectedDay);
                  if (!df.hasData) return null;
                  return (
                    <div
                      className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-black text-indigo-950 bg-indigo-50/90 border border-indigo-200 rounded-lg px-2 py-0.5 w-fit tabular-nums"
                      title={`${df.methodSummary} • Bandbreedte: ${formatEuroRounded(df.minTotalRevenue)} – ${formatEuroRounded(df.maxTotalRevenue)}`}
                    >
                      <span>
                        📈 Omzetprognose{df.manualOverride ? ' (aangepast)' : ''}: {formatEuroRounded(getFilteredPredictedRevenue(df, effDept))}
                      </span>
                      {effDept === 'keuken' ? (
                        <span className="font-bold text-indigo-800">keuken</span>
                      ) : (
                        <span className="font-bold text-indigo-800">
                          (🍳 {formatEuroRounded(df.predictedKeukenRevenue)} · 🍺 {formatEuroRounded(df.predictedDrinkRevenue)} · band {formatEuroRounded(df.minTotalRevenue)}–{formatEuroRounded(df.maxTotalRevenue)})
                        </span>
                      )}
                    </div>
                  );
                })()}
                {(activeHoursComparison.hasMultiYearJanReference || activeHoursComparison.referenceShortTag === "'26") && activeHoursComparison.predictedHours !== null && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-black text-sky-950 bg-sky-50/90 border border-sky-200 rounded-lg px-2 py-0.5 w-fit tabular-nums">
                    <span>🎯 Norm-richturen: {activeHoursComparison.predictedHours}u</span>
                    {selectedDeptFilter === 'all' &&
                      activeHoursComparison.predictedZaalHours !== null &&
                      activeHoursComparison.predictedKeukenHours !== null && (
                        <span className="font-bold text-sky-800">
                          (🍽️ Zaal {activeHoursComparison.predictedZaalHours}u • 🍳 Keuken {activeHoursComparison.predictedKeukenHours}u)
                        </span>
                      )}
                  </div>
                )}
                {activeHoursComparison.lastYearScope && (() => {
                  const scopeSummary = activeHoursComparison.lastYearScope;
                  const zaalMeta = activeHoursComparison.lastYearStatusZaal
                    ? getHoursStatusBadgeMeta(activeHoursComparison.lastYearStatusZaal)
                    : null;
                  const keukenMeta = activeHoursComparison.lastYearStatusKeuken
                    ? getHoursStatusBadgeMeta(activeHoursComparison.lastYearStatusKeuken)
                    : null;
                  return (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[10px] font-black ${scopeSummary.badgeMeta.badgeClass}`}
                        title={`${scopeSummary.fullText}${activeHoursComparison.lastYearRevPerHour ? ` — Omzet/uur ${activeHoursComparison.referenceShortTag}: €${activeHoursComparison.lastYearRevPerHour.toFixed(2)}/u` : ''}`}
                      >
                        Beoordeling {activeHoursComparison.referenceShortTag}: {scopeSummary.fullText}
                      </span>
                      {selectedDeptFilter === 'all' && zaalMeta && keukenMeta && (
                        <span className="text-[10px] font-bold text-slate-600">
                          (🍽️ Zaal: <span className="font-black text-slate-800">{zaalMeta.shortLabel}</span> • 🍳 Keuken:{' '}
                          <span className="font-black text-slate-800">{keukenMeta.shortLabel}</span>)
                        </span>
                      )}
                    </div>
                  );
                })()}
                {selectedDay === 'week' && activeHoursComparison.weekStatusCounts && (
                  <div className="flex items-center gap-1.5 flex-wrap text-[9.5px] font-black pt-0.5">
                    {activeHoursComparison.weekStatusCounts.sufficient > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200">
                        {activeHoursComparison.weekStatusCounts.sufficient}d voldoende
                      </span>
                    )}
                    {activeHoursComparison.weekStatusCounts.tooMany > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-900 border border-red-200">
                        {activeHoursComparison.weekStatusCounts.tooMany}d te veel
                      </span>
                    )}
                    {activeHoursComparison.weekStatusCounts.attention > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-900 border border-orange-200">
                        {activeHoursComparison.weekStatusCounts.attention}d iets te veel
                      </span>
                    )}
                    {activeHoursComparison.weekStatusCounts.tooFew > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 border border-rose-200">
                        {activeHoursComparison.weekStatusCounts.tooFew}d te weinig
                      </span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="text-[11px] text-slate-600 font-medium">
                {activeHoursComparison.comparablePrevDay ? (
                  <>
                    Overeenkomstige dag vorig jaar:{' '}
                    <strong className="text-slate-800">{activeHoursComparison.comparablePrevDay.comparableLabelFull}</strong>
                    {activeHoursComparison.comparablePrevDay.matchedBySchoolHoliday && (
                      <span className="text-sky-800 font-bold"> (schoolvakantie-koppeling)</span>
                    )}
                    <span className="block text-[10px] text-slate-500">Geen geüploade referentie-uren voor deze week.</span>
                  </>
                ) : (
                  'Geen referentiedata beschikbaar voor deze week.'
                )}
              </div>
            )}
          </div>
          <div className="text-right shrink-0">
            {activeHoursComparison.hasLastYear && activeHoursComparison.lastYearHours !== null ? (
              <>
                <div className="text-2xl font-black text-amber-950 tabular-nums leading-none">
                  {activeHoursComparison.lastYearHours}
                  <span className="text-xs font-bold text-amber-700 ml-0.5">u</span>
                </div>
                {(() => {
                  const diff =
                    Math.round((activeHoursComparison.filteredHours - activeHoursComparison.lastYearHours) * 100) / 100;
                  return (
                    <div
                      className={`text-[10px] font-black mt-0.5 tabular-nums ${
                        diff >= 0 ? 'text-emerald-700' : 'text-amber-800'
                      }`}
                    >
                      {diff > 0 ? `+${diff}u` : `${diff}u`} t.o.v. {activeHoursComparison.referenceShortTag}
                    </div>
                  );
                })()}
              </>
            ) : (
              <div className="text-lg font-black text-slate-400">—</div>
            )}
          </div>
        </div>
      </div>

      {/* 4. VISUAL PART 1: RECHARTS HOURLY AVAILABILITY CAPACITY (CAPACITEIT PER UUR) */}
      <div className="bg-amber-50/40 rounded-3xl p-4 sm:p-5 border border-amber-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase text-amber-950 tracking-tight flex items-center gap-2">
              <span>Beschikbaarheidscapaciteit per Uur (10:00 - 02:00)</span>
              <span className="text-[10px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full font-bold">
                Recharts Tijdreeks
              </span>
            </h3>
            <p className="text-[11px] text-slate-600 font-medium">
              Toont hoeveel personeelsleden er per uur beschikbaar zijn, hoeveel er al zijn ingepland, en hoeveel extra krachten je nog kunt inzetten.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-emerald-600 inline-block" />
              <span>Reeds Ingepland</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
              <span>Nog Vrij om in te plannen</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-slate-500 inline-block" />
              <span>Doelbezetting (Norm)</span>
            </div>
          </div>
        </div>

        {/* Recharts Component */}
        <div className="h-56 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            {chartViewType === 'stacked' ? (
              <BarChart data={hourlyAvailabilityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#fed7aa" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#78350f' }}
                  interval={0}
                  tickLine={false}
                />
                <YAxis 
                  allowDecimals={false}
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#78350f' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomHourlyAvailabilityTooltip />} />
                <ReferenceLine 
                  y={typeof selectedDay === 'number' && selectedDay <= 1 ? 4 : 5} 
                  stroke="#9a3412" 
                  strokeDasharray="4 4" 
                  label={{ value: 'Avondnorm', position: 'top', fill: '#9a3412', fontSize: 9, fontWeight: 700 }} 
                />
                <Bar dataKey="scheduledCount" stackId="a" fill="#16a34a" radius={[0, 0, 0, 0]} name="Ingepland" />
                <Bar dataKey="freeCount" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Nog Vrij" />
              </BarChart>
            ) : (
              <AreaChart data={hourlyAvailabilityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTotalAvail" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#fed7aa" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#78350f' }}
                  interval={0}
                  tickLine={false}
                />
                <YAxis 
                  allowDecimals={false}
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#78350f' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomHourlyAvailabilityTooltip />} />
                <Area 
                  type="monotone" 
                  dataKey="totalAvailable" 
                  stroke="#d97706" 
                  strokeWidth={2.5}
                  fillOpacity={1} 
                  fill="url(#colorTotalAvail)" 
                  name="Totaal Beschikbaar"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* 5. VISUAL PART 2: GANTT-STIJL BESCHIKBAARHEDEN TIJDLIJN MET DIRECTE INPLANKNOP */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase text-slate-800 tracking-tight flex items-center gap-2">
              <span>Gantt Beschikbaarheid per Medewerker & Direct Inplannen</span>
              <span className="text-[10px] text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full font-bold">
                {ganttRows.length} teamleden getoond
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Vaste medewerkers bovenaan, daarna wie kan sluiten/hulpsluiten, flexi's en studenten. Klik op een balk of knop om direct in te plannen.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[10.5px] font-bold text-slate-500 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-amber-200 border border-amber-400" />
              <span>Beschikbaar Tijdvenster</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-emerald-600 text-white" />
              <span>Al Ingeplande Shift</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center px-1 py-0.2 rounded bg-emerald-500 text-white text-[9px] font-black">✓</span>
              <span>Bevestigd</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-flex items-center justify-center px-1 py-0.2 rounded bg-white text-rose-700 border border-rose-300 text-[9px] font-black">⏳</span>
              <span>Nog niet bevestigd</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-violet-600" />
              <span>Gewijzigd tijdens week</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded border border-dashed border-amber-500 bg-amber-100" />
              <span>Concept Shift</span>
            </span>
          </div>
        </div>

        {/* Gantt View Container with Horizontal Scroll if needed */}
        <div className="border border-slate-200 rounded-3xl overflow-hidden shadow-xs bg-white">
          <div className="overflow-x-auto">
            <div className="min-w-[940px]">
            {/* Timeline Header Ruler (Hours 10:00 to 02:00) */}
            <div className="flex border-b border-slate-200 bg-slate-100/90 sticky top-0 z-20 text-[10.5px] font-black text-slate-700 uppercase">
              {/* Sticky Left Column 1: Employee */}
              <div className="sticky left-0 z-30 w-[236px] min-w-[236px] max-w-[236px] p-3 border-r border-slate-200 shrink-0 bg-slate-100 flex items-center justify-between">
                <span>Medewerker & Inplannen</span>
                <Users size={14} className="text-slate-400" />
              </div>

              {/* Sticky Left Column 2: Weekly Planned Hours */}
              <div className="sticky left-[236px] z-30 w-[96px] min-w-[96px] max-w-[96px] px-2.5 py-2.5 border-r-2 border-slate-300 shrink-0 bg-slate-100 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] flex flex-col items-end justify-center leading-tight">
                <span>Weekuren</span>
                <span className="text-[9px] font-semibold normal-case text-slate-500 tabular-nums">Wk {selectedWeek}</span>
              </div>

              {/* Time Ruler Columns */}
              <div className="flex-1 grid grid-cols-17 relative">
                {RULER_HOURS.map((h) => (
                  <div 
                    key={h} 
                    className={`py-3 px-1 text-center border-r border-slate-200/80 last:border-r-0 truncate ${
                      h >= 16 && h < 24 ? 'bg-amber-50/50 text-amber-950 font-black' : h >= 24 ? 'bg-indigo-50/60 text-indigo-950 font-black' : ''
                    }`}
                  >
                    <span>{formatHourLabel(h)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* OPENSTAANDE SHIFTEN RIJ (Klik op een uur of '+ Open' om direct een open shift aan te maken) */}
            {onOpenShiftModal && (() => {
              const targetDay = typeof selectedDay === 'number' ? selectedDay : 4;
              const openDayShifts = weekShifts.filter(s => {
                if (!s.isOpenShift && s.employeeId !== 'open_shift') return false;
                if (selectedDay !== 'week' && s.day !== selectedDay) return false;
                if (selectedDeptFilter !== 'all' && (s.department || 'zaal') !== selectedDeptFilter) return false;
                return true;
              });
              const openDayHours = Math.round(
                openDayShifts.reduce(
                  (acc, s) =>
                    acc + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? selectedWeek, s.department || 'zaal'),
                  0
                ) * 10
              ) / 10;

              const triggerOpenShiftAtHour = (startHour?: number) => {
                const dept: Department = selectedDeptFilter === 'keuken' ? 'keuken' : 'zaal';
                const normalizedHour = startHour !== undefined ? (startHour >= 24 ? startHour - 24 : startHour) : 16;
                const startTime =
                  dept === 'keuken'
                    ? `${String(normalizedHour).padStart(2, '0')}u00`
                    : `${String(normalizedHour).padStart(2, '0')}:00`;
                onOpenShiftModal({
                  isOpenShift: true,
                  employeeId: 'open_shift',
                  weekNumber: selectedWeek,
                  day: targetDay,
                  department: dept,
                  startTime,
                  endTime: dept === 'keuken' ? '' : '01:00',
                  status: 'published',
                  acknowledged: false
                });
              };

              return (
                <div className="flex items-stretch border-b-2 border-amber-300 bg-amber-50/70">
                  {/* Sticky Left Column 1 */}
                  <div className="sticky left-0 z-10 w-[236px] min-w-[236px] max-w-[236px] p-2.5 border-r border-amber-200 shrink-0 bg-amber-100/95 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                        <Megaphone size={13} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-black text-amber-950 truncate leading-tight">
                          Open Shiften
                        </div>
                        <div className="text-[9.5px] font-semibold text-amber-800 truncate">
                          Klik op uur om te plaatsen
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerOpenShiftAtHour()}
                      className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black cursor-pointer shrink-0 flex items-center gap-0.5"
                      title="Nieuwe openstaande shift aanmaken"
                    >
                      <Plus size={11} className="stroke-[3]" />
                      <span>Open</span>
                    </button>
                  </div>

                  {/* Sticky Left Column 2: Count & Hours */}
                  <div className="sticky left-[236px] z-10 w-[96px] min-w-[96px] max-w-[96px] px-2.5 py-2 border-r-2 border-amber-300 shrink-0 bg-amber-50/95 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)] flex flex-col justify-center text-right tabular-nums">
                    <span className="text-xs font-black text-amber-950">
                      {openDayShifts.length} open
                    </span>
                    <span className="text-[9.5px] font-bold text-amber-800">
                      {openDayHours > 0 ? `${openDayHours}u` : 'Geen'}
                    </span>
                  </div>

                  {/* Right: Clickable Hour Grid + Open Shift Bars */}
                  <div className="flex-1 relative min-h-[54px] flex items-center">
                    <div className="absolute inset-0 grid grid-cols-17">
                      {RULER_HOURS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => triggerOpenShiftAtHour(h)}
                          className="h-full border-r border-amber-200/70 last:border-r-0 hover:bg-amber-200/50 transition cursor-pointer flex items-center justify-center group/slot"
                          title={`Klik om een openstaande shift vanaf ${formatHourLabel(h)} aan te maken`}
                        >
                          <Plus size={11} className="text-amber-700 opacity-0 group-hover/slot:opacity-100 transition" />
                        </button>
                      ))}
                    </div>

                    {openDayShifts.map((shift, idx) => {
                      const startDec = timeStringToDecimalHours(shift.startTime, false, shift.day, shift.notes, shift.weekNumber ?? selectedWeek);
                      const endDec = timeStringToDecimalHours(shift.endTime, true, shift.day, shift.notes, shift.weekNumber ?? selectedWeek);
                      const clampedStart = Math.max(TIMELINE_START, startDec);
                      const clampedEnd = Math.min(TIMELINE_END, endDec);
                      const durationHours = Math.max(0.5, clampedEnd - clampedStart);
                      const leftPct = ((clampedStart - TIMELINE_START) / TOTAL_HOURS) * 100;
                      const widthPct = Math.max(4, (durationHours / TOTAL_HOURS) * 100);
                      const isKeuken = shift.department === 'keuken';
                      const isMidWeekChanged = isShiftModifiedDuringWeek(shift);
                      const shiftTimeText = formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shift.department || 'zaal');
                      const shiftDurationHrs = Math.round(calculateShiftDurationHours(shift.startTime, shift.endTime, shift.day, shift.notes, shift.weekNumber ?? selectedWeek, shift.department || 'zaal') * 10) / 10;

                      return (
                        <div
                          key={shift.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenShiftModal(shift);
                          }}
                          style={{
                            left: `${leftPct}%`,
                            width: `${widthPct}%`,
                            zIndex: 10 + idx
                          }}
                          className={`absolute h-8 rounded-xl border-2 border-dashed shadow-xs px-2 flex items-center justify-between gap-1 cursor-pointer select-none ${
                            isMidWeekChanged
                              ? 'bg-violet-100 text-violet-950 border-violet-600 hover:bg-violet-200'
                              : 'bg-white text-amber-950 border-amber-500 hover:bg-amber-100'
                          }`}
                          title={`📢 Openstaande shift (${isKeuken ? 'Keuken' : 'Zaal'}): ${shiftTimeText}${shiftDurationHrs > 0 ? ` (${shiftDurationHrs}u)` : ''}${isMidWeekChanged ? ` • 🔄 ${shift.modifiedDuringWeekSummary || 'Gewijzigd tijdens week'}` : ''} — Klik om te bewerken of toe te wijzen`}
                        >
                          <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                            <span className={`text-[10px] font-black shrink-0 ${isMidWeekChanged ? 'text-violet-700' : 'text-amber-700'}`}>
                              {isMidWeekChanged ? '🔄' : '📢'}
                            </span>
                            <span className="text-[10.5px] font-black truncate leading-none">
                              {isKeuken ? 'Keuken' : 'Zaal'} · {shiftTimeText}
                            </span>
                          </div>
                          {shiftDurationHrs > 0 && (
                            <span className="text-[9.5px] font-black text-amber-800 shrink-0 tabular-nums">
                              {shiftDurationHrs}u
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Gantt Rows */}
            {ganttRows.length === 0 ? (
              <div className="p-12 text-center text-slate-500 space-y-2">
                <Users size={32} className="mx-auto text-slate-300 stroke-[1.5]" />
                <p className="text-xs font-bold text-slate-600">
                  Geen medewerkers gevonden die voldoen aan de geselecteerde filters.
                </p>
                <p className="text-[11px] text-slate-400">
                  Kies een andere dag of selecteer "Iedereen tonen".
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {ganttRows.map((emp) => {
                  const dayIdx = typeof selectedDay === 'number' ? selectedDay : 4;
                  const windowInfo = getEmployeeDayWindow(emp, dayIdx);
                  const isMinor = isMinorStudent(emp);
                  const isHovered = hoveredEmpId === emp.id;

                  // Total planned weekly hours & compliance for this employee
                  const empWeekHours = calculateEmployeeWeeklyHours(emp.id, selectedWeek, shifts, emp.department);
                  const empWeekShiftCount = weekShifts.filter(s => s.employeeId === emp.id && !s.isOpenShift).length;
                  const empComp = checkWeeklyHoursCompliance(emp, empWeekHours, 'nl', {
                    ignoreMaxWeeklyLimit: isKitchenMode || selectedDeptFilter === 'keuken' || emp.department === 'keuken',
                    department: emp.department
                  });
                  const isVastEmp = emp.statuut === 'Vast';
                  const barMax = isVastEmp ? HORECA_LEGAL_MAX_WEEKLY_HOURS : empComp.maxWeeklyLimit;
                  const fillPct = Math.min(100, Math.round((empWeekHours / barMax) * 100));
                  const vastNormMarkerPct = Math.round((VAST_CONTRACT_WEEKLY_HOURS / HORECA_LEGAL_MAX_WEEKLY_HOURS) * 100);

                  // Convert availability window to % positions
                  const availStart = Math.max(TIMELINE_START, windowInfo.startDec);
                  const availEnd = Math.min(TIMELINE_END, windowInfo.endDec);
                  const availDuration = Math.max(0.5, availEnd - availStart);
                  const availLeftPct = ((availStart - TIMELINE_START) / TOTAL_HOURS) * 100;
                  const availWidthPct = Math.max(3, (availDuration / TOTAL_HOURS) * 100);

                  return (
                    <div
                      key={emp.id}
                      onMouseEnter={() => setHoveredEmpId(emp.id)}
                      onMouseLeave={() => setHoveredEmpId(null)}
                      className={`flex items-stretch transition-colors ${
                        isHovered ? 'bg-orange-50/40' : 'hover:bg-slate-50/60'
                      }`}
                    >
                      {/* Sticky Left Column 1: Employee details + Action button */}
                      <div
                        className="sticky left-0 z-10 w-[236px] min-w-[236px] max-w-[236px] p-3 border-r border-slate-200 shrink-0 bg-white space-y-1.5 flex flex-col justify-center"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-7 h-7 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
                                emp.department === 'keuken'
                                  ? 'bg-amber-100 text-amber-950'
                                  : 'bg-orange-100 text-orange-950'
                              }`}
                            >
                              {emp.name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <span className="font-black text-xs text-slate-900 truncate block" title={emp.name}>
                                {emp.name}
                              </span>
                              <div className="text-[10px] text-slate-600 font-semibold truncate">
                                <span className={emp.department === 'keuken' ? 'text-amber-800 font-bold' : 'text-orange-700 font-bold'}>
                                  {emp.department === 'keuken' ? 'Keuken' : 'Zaal'}
                                </span>
                                <span className="text-slate-400"> · </span>
                                <span>{emp.statuut}</span>
                                {windowInfo.canClose && <span className="text-purple-800 font-bold"> · Sluit</span>}
                                {isMinor && <span className="text-rose-700 font-bold" title="Minderjarig student: max tot 23:00"> · &lt;18</span>}
                              </div>
                            </div>
                          </div>

                          {/* Quick Plan Button */}
                          {!windowInfo.isScheduled ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (onOpenShiftModal) {
                                  onOpenShiftModal({
                                    employeeId: emp.id,
                                    day: dayIdx,
                                    weekNumber: selectedWeek,
                                    department: emp.department || 'zaal',
                                    startTime: windowInfo.startStr,
                                    endTime: emp.department === 'keuken' ? '' : windowInfo.endStr,
                                    status: 'draft',
                                    acknowledged: false,
                                    role: emp.department === 'keuken' ? 'Keuken' : 'Zaal'
                                  });
                                }
                              }}
                              className="px-2 py-1 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white font-black text-[10px] uppercase tracking-tight rounded-xl shadow-xs transition flex items-center gap-0.5 cursor-pointer shrink-0 whitespace-nowrap"
                              title={`Plan direct een dienst in voor ${emp.name} (${formatShiftRangeDisplay(windowInfo.startStr, windowInfo.endStr, 'nl', emp.department || 'zaal')})`}
                            >
                              <Plus size={12} className="stroke-[3]" />
                              <span>Plan</span>
                            </button>
                          ) : (() => {
                            const publishedEmpShifts = windowInfo.empDayShifts.filter(s => s.status === 'published');
                            const hasMidWeekChange = windowInfo.empDayShifts.some(isShiftModifiedDuringWeek);
                            const allDraft = publishedEmpShifts.length === 0;
                            const allConfirmed = publishedEmpShifts.length > 0 && publishedEmpShifts.every(s => Boolean(s.acknowledged));
                            if (allDraft) {
                              return (
                                <span
                                  className={`text-[10px] font-black border px-1.5 py-0.5 rounded-lg shrink-0 whitespace-nowrap ${
                                    hasMidWeekChange
                                      ? 'text-violet-900 bg-violet-100 border-violet-300'
                                      : 'text-amber-800 bg-amber-100 border-amber-300'
                                  }`}
                                  title={hasMidWeekChange ? 'Concept-shift (gewijzigd tijdens week)' : 'Concept-shift (nog niet gepubliceerd)'}
                                >
                                  {hasMidWeekChange ? '🔄 Concept' : 'Concept'}
                                </span>
                              );
                            }
                            return allConfirmed ? (
                              <span
                                className={`text-[10px] font-black border px-1.5 py-0.5 rounded-lg shrink-0 whitespace-nowrap ${
                                  hasMidWeekChange
                                    ? 'text-violet-900 bg-violet-100 border-violet-300'
                                    : 'text-emerald-800 bg-emerald-100 border-emerald-300'
                                }`}
                                title={hasMidWeekChange ? 'Gewijzigd tijdens de week • Bevestigd door medewerker' : 'Shift bevestigd door medewerker'}
                              >
                                {hasMidWeekChange ? '🔄 ✓ Bev.' : '✓ Bevestigd'}
                              </span>
                            ) : (
                              <span
                                className={`text-[10px] font-black border px-1.5 py-0.5 rounded-lg shrink-0 whitespace-nowrap ${
                                  hasMidWeekChange
                                    ? 'text-violet-900 bg-violet-100 border-rose-400'
                                    : 'text-rose-800 bg-rose-50 border-rose-300'
                                }`}
                                title={hasMidWeekChange ? 'Gewijzigd tijdens de week — wacht nog op bevestiging' : 'Gepubliceerde shift — wacht nog op bevestiging'}
                              >
                                {hasMidWeekChange ? '🔄 ⏳ Niet bev.' : '⏳ Niet bev.'}
                              </span>
                            );
                          })()}
                        </div>

                        {/* Notes or timing detail */}
                        {windowInfo.notes ? (
                          <p className="text-[10px] text-amber-900 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200 truncate" title={windowInfo.notes}>
                            💬 {windowInfo.notes}
                          </p>
                        ) : (
                          <p className="text-[10px] text-slate-500 font-medium truncate">
                            Vrij: {formatShiftRangeDisplay(windowInfo.startStr, windowInfo.endStr, 'nl', emp.department || 'zaal')}
                          </p>
                        )}
                      </div>

                      {/* Sticky Left Column 2: Weekly Planned Hours */}
                      <div
                        className={`sticky left-[236px] z-10 w-[96px] min-w-[96px] max-w-[96px] px-2.5 py-2.5 border-r-2 border-slate-200 shrink-0 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] flex flex-col justify-center text-right ${
                          empComp.isOvertime
                            ? 'bg-rose-50'
                            : empComp.isVastUnderhours
                              ? 'bg-amber-50/90'
                              : 'bg-white'
                        }`}
                        title={`Week ${selectedWeek}: ${empWeekHours}u ingepland (${empWeekShiftCount} ${empWeekShiftCount === 1 ? 'shift' : 'shiften'})${empComp.message ? ` — ${empComp.message}` : ''}`}
                      >
                        <div className="flex items-baseline justify-end gap-0.5 leading-none">
                          <span className={`text-sm font-black tabular-nums ${
                            empComp.isOvertime
                              ? 'text-rose-700'
                              : empComp.isVastUnderhours
                                ? 'text-amber-800'
                                : empComp.isWithinOvertimeQuota
                                  ? 'text-sky-800'
                                  : empComp.isVastOptimal
                                    ? 'text-emerald-800'
                                    : empWeekHours > 0
                                      ? 'text-slate-900'
                                      : 'text-slate-400'
                          }`}>
                            {empWeekHours}u
                          </span>
                          {isVastEmp && (
                            <span className="text-[10px] font-semibold text-slate-400 tabular-nums">/{VAST_CONTRACT_WEEKLY_HOURS}</span>
                          )}
                        </div>
                        <div className="relative h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden my-1">
                          <div
                            className={`h-full rounded-full ${
                              empComp.isOvertime
                                ? 'bg-rose-500'
                                : empComp.isVastUnderhours
                                  ? 'bg-amber-500'
                                  : empComp.isWithinOvertimeQuota
                                    ? 'bg-sky-500'
                                    : empComp.isVastOptimal
                                      ? 'bg-emerald-500'
                                      : empWeekHours > 0
                                        ? 'bg-emerald-500'
                                        : 'bg-slate-300'
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                          {isVastEmp && (
                            <div
                              className="absolute top-0 bottom-0 w-0.5 bg-slate-700/70"
                              style={{ left: `${vastNormMarkerPct}%` }}
                            />
                          )}
                        </div>
                        <div className="text-[9.5px] font-bold leading-tight truncate tabular-nums">
                          {empComp.isOvertime ? (
                            <span className="text-rose-700">+{empComp.excessHours}u over!</span>
                          ) : empComp.isVastUnderhours ? (
                            <span className="text-amber-800">-{empComp.shortageHours}u tekort</span>
                          ) : empComp.isWithinOvertimeQuota ? (
                            <span className="text-sky-800">+{empComp.overtimeQuotaHours}u ov.</span>
                          ) : empComp.isVastOptimal ? (
                            <span className="text-emerald-700">✓ Op norm</span>
                          ) : (
                            <span className="text-slate-500">{empWeekShiftCount} sh.</span>
                          )}
                        </div>
                      </div>

                      {/* Right Timeline Grid: Availability Window + Active Shifts */}
                      <div className="flex-1 min-h-[64px] relative flex items-center overflow-hidden">
                        {/* 17 hour grid guidelines */}
                        <div className="absolute inset-0 grid grid-cols-17 pointer-events-none">
                          {RULER_HOURS.map((h) => (
                            <div 
                              key={h} 
                              className={`border-r border-slate-100 last:border-r-0 ${
                                h >= 16 && h < 24 ? 'bg-amber-50/20' : h >= 24 ? 'bg-indigo-50/25' : ''
                              }`} 
                            />
                          ))}
                        </div>

                        {/* 1. Availability Window Bar (Background) */}
                        {windowInfo.isAvail && (
                          <div
                            onClick={() => {
                              if (!windowInfo.isScheduled && onOpenShiftModal) {
                                onOpenShiftModal({
                                  employeeId: emp.id,
                                  day: dayIdx,
                                  weekNumber: selectedWeek,
                                  department: emp.department || 'zaal',
                                  startTime: windowInfo.startStr,
                                  endTime: emp.department === 'keuken' ? '' : windowInfo.endStr,
                                  status: 'draft',
                                  acknowledged: false,
                                  role: emp.department === 'keuken' ? 'Keuken' : 'Zaal'
                                });
                              }
                            }}
                            style={{
                              left: `${availLeftPct}%`,
                              width: `${availWidthPct}%`
                            }}
                            className={`absolute h-10 rounded-2xl flex items-center justify-between px-3 border transition cursor-pointer select-none ${
                              windowInfo.isScheduled
                                ? 'bg-amber-50/50 border-amber-200/60 opacity-60'
                                : 'bg-gradient-to-r from-amber-100/90 to-orange-100/90 border-2 border-dashed border-amber-400 hover:border-orange-500 hover:bg-amber-100 hover:shadow-sm'
                            }`}
                            title={`Beschikbaar: ${formatShiftRangeDisplay(windowInfo.startStr, windowInfo.endStr, 'nl', emp.department || 'zaal')} • Klik om direct een shift in te plannen voor ${emp.name}`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Sparkles size={12} className="text-amber-700 shrink-0" />
                              <span className="text-[10px] font-black text-amber-950 truncate">
                                Beschikbaar: {formatShiftRangeDisplay(windowInfo.startStr, windowInfo.endStr, 'nl', emp.department || 'zaal')}
                              </span>
                            </div>

                            {!windowInfo.isScheduled && (
                              <span className="text-[9.5px] font-black uppercase text-orange-700 bg-white/80 px-2 py-0.5 rounded-lg shadow-2xs border border-orange-200 hidden sm:inline">
                                + Klik om in te plannen
                              </span>
                            )}
                          </div>
                        )}

                        {/* 2. Scheduled Shift Bars on top (Foreground) */}
                        {windowInfo.empDayShifts.map((shift) => {
                          const sStart = timeStringToDecimalHours(shift.startTime, false, shift.day, shift.notes, shift.weekNumber ?? selectedWeek);
                          const isKeuken = (shift.department || emp.department) === 'keuken';
                          const sEnd = isKeuken && !shift.endTime
                            ? 23.0
                            : timeStringToDecimalHours(shift.endTime, true, shift.day, shift.notes, shift.weekNumber ?? selectedWeek);

                          const clampedStart = Math.max(TIMELINE_START, sStart);
                          const clampedEnd = Math.min(TIMELINE_END, sEnd);
                          const durationHours = Math.max(0.5, clampedEnd - clampedStart);
                          const actualDuration = calculateShiftDurationHours(shift.startTime, shift.endTime, shift.day, shift.notes, shift.weekNumber ?? selectedWeek, shift.department || emp.department);

                          const leftPct = ((clampedStart - TIMELINE_START) / TOTAL_HOURS) * 100;
                          const widthPct = Math.max(2.5, (durationHours / TOTAL_HOURS) * 100);

                          const isDraft = shift.status === 'draft';
                          const isAcknowledged = Boolean(shift.acknowledged);
                          const isMidWeekChanged = isShiftModifiedDuringWeek(shift);
                          const endLower = (shift.endTime || '').toLowerCase();
                          const isSluit = !isKeuken && (endLower.includes('sluit') || (shift.notes || '').toLowerCase().includes('sluit'));
                          const shiftTimeText = formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shift.department || emp.department || 'zaal');
                          const confirmStatusText = isDraft
                            ? '[CONCEPT]'
                            : isAcknowledged
                              ? '[✓ BEVESTIGD]'
                              : '[⏳ NOG NIET BEVESTIGD]';
                          const midWeekTitleSuffix = isMidWeekChanged
                            ? ` • 🔄 ${shift.modifiedDuringWeekSummary || 'Gewijzigd tijdens week'}`
                            : '';

                          return (
                            <div
                              key={shift.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (onOpenShiftModal) onOpenShiftModal(shift);
                              }}
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`
                              }}
                              className={`absolute h-9 rounded-xl flex items-center justify-between px-2.5 transition-all shadow-sm cursor-pointer select-none group/shift ${
                                isDraft
                                  ? isMidWeekChanged
                                    ? 'bg-violet-100 text-violet-950 border-2 border-dashed border-violet-500 hover:bg-violet-200'
                                    : 'bg-amber-200 text-amber-950 border-2 border-dashed border-amber-500 hover:bg-amber-300'
                                  : isMidWeekChanged
                                  ? `bg-gradient-to-r from-violet-600 to-purple-700 text-white hover:brightness-105 ${!isAcknowledged ? 'ring-2 ring-rose-400/90 ring-offset-1' : 'ring-1 ring-violet-300'}`
                                  : isKeuken
                                  ? `bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:brightness-105 ${!isAcknowledged ? 'ring-2 ring-rose-400/90 ring-offset-1' : ''}`
                                  : `bg-gradient-to-r from-emerald-600 to-teal-700 text-white hover:brightness-105 ${!isAcknowledged ? 'ring-2 ring-rose-400/90 ring-offset-1' : ''}`
                              }`}
                              title={`Ingeplande Dienst: ${shiftTimeText}${actualDuration > 0 ? ` (${actualDuration}u)` : ''} • ${shift.role || (isKeuken ? 'Keuken' : 'Zaal')} ${confirmStatusText}${midWeekTitleSuffix} • Klik om te bewerken`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                                {!isDraft && (
                                  isAcknowledged ? (
                                    <span
                                      className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-400 text-emerald-950 text-[9.5px] font-black shrink-0 shadow-2xs border border-white/70"
                                      title="Bevestigd door medewerker"
                                    >
                                      ✓
                                    </span>
                                  ) : (
                                    <span
                                      className="inline-flex items-center justify-center px-1 h-4 rounded-full bg-white text-rose-700 text-[9px] font-black shrink-0 shadow-2xs border border-rose-300"
                                      title="Nog niet bevestigd door medewerker"
                                    >
                                      ⏳
                                    </span>
                                  )
                                )}
                                {isMidWeekChanged && (
                                  <span
                                    className="inline-flex items-center justify-center px-1 h-4 rounded-full bg-violet-950/40 text-violet-100 text-[9px] font-black shrink-0 border border-violet-300/60"
                                    title={shift.modifiedDuringWeekSummary || 'Gewijzigd tijdens week'}
                                  >
                                    🔄
                                  </span>
                                )}
                                {isKeuken ? (
                                  <Utensils size={12} className="shrink-0 opacity-80" />
                                ) : (
                                  <UtensilsCrossed size={12} className="shrink-0 opacity-80" />
                                )}
                                <span className="text-[11px] font-black truncate leading-none">
                                  {shiftTimeText}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0 ml-1">
                                {isMidWeekChanged && (
                                  <span className="text-[8.5px] font-black bg-white/95 text-violet-900 border border-violet-300 px-1.5 py-0.2 rounded uppercase hidden lg:inline">
                                    Gewijzigd
                                  </span>
                                )}
                                {!isDraft && (
                                  <span
                                    className={`text-[8.5px] font-black px-1.5 py-0.2 rounded uppercase hidden md:inline ${
                                      isAcknowledged
                                        ? 'bg-emerald-950/35 text-emerald-100 border border-emerald-200/40'
                                        : 'bg-white text-rose-700 border border-rose-300'
                                    }`}
                                  >
                                    {isAcknowledged ? 'Bevestigd' : 'Niet bev.'}
                                  </span>
                                )}
                                {isDraft && (
                                  <span className="text-[8.5px] font-black bg-amber-400 text-amber-950 px-1 py-0.2 rounded uppercase">
                                    Concept
                                  </span>
                                )}
                                {isSluit && (
                                  <span className="text-[8.5px] font-black bg-black/20 text-white px-1 py-0.2 rounded uppercase">
                                    Sluit
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Custom Tooltip component for Recharts Availability
function CustomHourlyAvailabilityTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload;
  const staff = data.availableStaff || [];

  return (
    <div className="bg-slate-900 text-white p-3.5 rounded-2xl shadow-xl text-xs space-y-2.5 border border-slate-700 min-w-[240px] max-w-sm font-sans">
      <div className="flex items-center justify-between border-b border-slate-700 pb-2">
        <span className="font-black text-amber-400 uppercase tracking-tight text-[11px]">
          🕒 {data.displayRange}
        </span>
        <span className="font-black text-xs bg-slate-800 px-2 py-0.5 rounded-full">
          {data.totalAvailable} beschikbaar
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-800/60 p-2 rounded-xl">
        <div className="text-emerald-400 font-bold">
          ✓ Al Ingepland: <strong>{data.scheduledCount}</strong>
        </div>
        <div className="text-amber-400 font-bold">
          ⚡ Nog Vrij: <strong>{data.freeCount}</strong>
        </div>
        <div className="text-slate-300 font-bold">
          Norm: <strong>{data.target}</strong>
        </div>
        <div className={data.scheduledCount >= data.target ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
          {data.scheduledCount >= data.target ? '✓ Norm behaald' : `⚠️ -${data.target - data.scheduledCount} nodig`}
        </div>
      </div>

      {staff.length > 0 ? (
        <div className="space-y-1.5 pt-1 border-t border-slate-800 max-h-40 overflow-y-auto">
          <div className="text-[10px] text-slate-400 uppercase font-black tracking-wider">
            Beschikbare teamleden dit uur:
          </div>
          {staff.map((s: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between text-[11px] gap-2">
              <span className="font-bold truncate text-slate-200">
                {s.name} <span className="text-[9.5px] text-slate-400 font-normal">({s.statuut} · {s.weeklyHours ?? 0}u/wk)</span>
              </span>
              <span className={`text-[9.5px] px-1.5 py-0.2 rounded font-black uppercase shrink-0 ${
                !s.isScheduled
                  ? 'bg-amber-950 text-amber-300 border border-amber-800'
                  : s.isModifiedDuringWeek
                    ? 'bg-violet-950 text-violet-200 border border-violet-600'
                    : s.isDraft
                      ? 'bg-amber-900 text-amber-200 border border-amber-700'
                      : s.acknowledged
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-rose-950 text-rose-200 border border-rose-800'
              }`}>
                {!s.isScheduled
                  ? 'Vrij'
                  : `${s.isModifiedDuringWeek ? '🔄 ' : ''}${s.isDraft ? 'Concept' : s.acknowledged ? '✓ Bevestigd' : '⏳ Niet bev.'}`}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 italic">Geen medewerkers beschikbaar dit uur.</p>
      )}
    </div>
  );
}
