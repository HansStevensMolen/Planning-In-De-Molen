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
  Maximize2,
  Megaphone
} from 'lucide-react';
import { Employee, Shift, Department, EmployeeStatuut, EmployeeAvailability } from '../types';
import { getWeekMeta, CURRENT_WEEK_NUMBER, getDayDateInfo, addISOWeeks } from '../utils/weekUtils';
import {
  timeStringToDecimalHours,
  calculateShiftDurationHours,
  calculateEmployeeWeeklyHours,
  checkWeeklyHoursCompliance,
  VAST_CONTRACT_WEEKLY_HOURS,
  HORECA_LEGAL_MAX_WEEKLY_HOURS,
  isMinorStudent
} from '../utils/employeeAgeUtils';
import { sortEmployeesByDayAvailability, deduplicateEmployees } from '../utils/employeeSortUtils';
import { formatShiftRangeDisplay } from '../utils/i18n';
import { isShiftModifiedDuringWeek } from '../utils/midWeekChangeUtils';
import {
  formatEuroRounded,
  getComparableDayRevenueInfo,
  getComparableWeekRevenueSummary,
  getDecember2026DayForecast
} from '../utils/december2026Forecast';
import {
  getWeekDayRevenueForecast,
  getWeekRevenueForecasts,
  summarizeRevenueForecasts,
  getFilteredPredictedRevenue
} from '../utils/revenueForecastUtils';

export interface ScheduleGanttTimelineProps {
  shifts: Shift[];
  employees: Employee[];
  selectedWeek: number;
  onSelectWeek?: (week: number) => void;
  onOpenShiftModal?: (shiftOrNew?: Partial<Shift>) => void;
  onDeleteShift?: (shiftId: string) => void;
  availabilities?: EmployeeAvailability[];
  onSwitchToAvailabilityView?: () => void;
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

// Hours for the timeline ruler and chart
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

export default function ScheduleGanttTimeline({
  shifts,
  employees: rawEmployees,
  selectedWeek,
  onSelectWeek,
  onOpenShiftModal,
  onDeleteShift,
  availabilities = [],
  onSwitchToAvailabilityView,
  isKitchenMode = false
}: ScheduleGanttTimelineProps) {
  const employees = useMemo(() => deduplicateEmployees(rawEmployees), [rawEmployees]);
  const [selectedDay, setSelectedDay] = useState<number | 'week'>(() => {
    // Default to today if possible or Monday (0)
    const today = new Date().getDay();
    const mappedDay = today === 0 ? 6 : today - 1; // 0=Maandag ... 6=Zondag
    return mappedDay >= 0 && mappedDay <= 6 ? mappedDay : 0;
  });

  const [selectedDeptFilter, setSelectedDeptFilter] = useState<'all' | Department>('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'published' | 'draft' | 'confirmed' | 'unconfirmed' | 'modified'>('all');
  const [selectedStatuutFilter, setSelectedStatuutFilter] = useState<'all' | EmployeeStatuut>('all');
  const [chartViewType, setChartViewType] = useState<'stacked' | 'area'>('stacked');
  const [hoveredShiftId, setHoveredShiftId] = useState<string | null>(null);

  const weekMeta = useMemo(() => getWeekMeta(selectedWeek), [selectedWeek]);

  // Shifts in the selected week
  const weekShifts = useMemo(() => {
    return shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedWeek);
  }, [shifts, selectedWeek]);

  // Target requirements per day according to In De Molen standard rules
  const getDailyTargetStaff = (dayIdx: number, hour: number) => {
    // Daytime (before 16:00): 2 staff members
    if (hour < 16) return 2;
    // Evening (16:00 - 00:00):
    // Ma-Di: 4 | Wo-Do: 5 | Vr-Za-Zo: 7
    if (dayIdx <= 1) return 4;
    if (dayIdx <= 3) return 5;
    return 7;
  };

  // Shifts filtered for current view
  const filteredShifts = useMemo(() => {
    return weekShifts.filter(s => {
      if (selectedDay !== 'week' && s.day !== selectedDay) return false;
      if (selectedDeptFilter !== 'all' && (s.department || 'zaal') !== selectedDeptFilter) return false;
      if (selectedStatusFilter === 'published' && s.status !== 'published') return false;
      if (selectedStatusFilter === 'draft' && s.status !== 'draft') return false;
      if (selectedStatusFilter === 'confirmed' && (s.status !== 'published' || !s.acknowledged || s.isOpenShift || s.employeeId === 'open_shift')) return false;
      if (selectedStatusFilter === 'unconfirmed' && (s.status !== 'published' || Boolean(s.acknowledged) || s.isOpenShift || s.employeeId === 'open_shift')) return false;
      if (selectedStatusFilter === 'modified' && !isShiftModifiedDuringWeek(s)) return false;
      if (selectedStatuutFilter !== 'all') {
        const emp = employees.find(e => e.id === s.employeeId);
        if (emp && emp.statuut !== selectedStatuutFilter) return false;
      }
      return true;
    });
  }, [weekShifts, selectedDay, selectedDeptFilter, selectedStatusFilter, selectedStatuutFilter, employees]);

  // Hourly staffing calculation for Recharts
  const hourlyStaffingData = useMemo(() => {
    const dayIndex = typeof selectedDay === 'number' ? selectedDay : 4; // default to Friday if week overview

    return RULER_HOURS.map(hour => {
      const hourStart = hour;
      const hourEnd = hour + 1;
      const hourMid = hour + 0.5;

      // Find all shifts covering this hour
      const activeShiftsThisHour = weekShifts.filter(s => {
        if (selectedDay !== 'week' && s.day !== selectedDay) return false;
        if (selectedDay === 'week' && s.day !== 4) return false; // In week mode, represent a peak day or average

        const startDec = timeStringToDecimalHours(s.startTime, false, s.day, s.notes, s.weekNumber ?? selectedWeek);
        const endDec = timeStringToDecimalHours(s.endTime, true, s.day, s.notes, s.weekNumber ?? selectedWeek);

        return startDec < hourEnd && endDec > hourStart;
      });

      // Filter active shifts according to status if needed
      const applicableShifts = activeShiftsThisHour.filter(s => {
        if (selectedDeptFilter !== 'all' && (s.department || 'zaal') !== selectedDeptFilter) return false;
        if (selectedStatusFilter === 'published' && s.status !== 'published') return false;
        if (selectedStatusFilter === 'draft' && s.status !== 'draft') return false;
        if (selectedStatusFilter === 'confirmed' && (s.status !== 'published' || !s.acknowledged || s.isOpenShift || s.employeeId === 'open_shift')) return false;
        if (selectedStatusFilter === 'unconfirmed' && (s.status !== 'published' || Boolean(s.acknowledged) || s.isOpenShift || s.employeeId === 'open_shift')) return false;
        if (selectedStatusFilter === 'modified' && !isShiftModifiedDuringWeek(s)) return false;
        return true;
      });

      const zaalCount = applicableShifts.filter(s => (s.department || 'zaal') === 'zaal').length;
      const keukenCount = applicableShifts.filter(s => s.department === 'keuken').length;
      const draftCount = applicableShifts.filter(s => s.status === 'draft').length;
      const totalCount = zaalCount + keukenCount;

      const activeEmployeeNames = applicableShifts.map(s => {
        const isOpen = Boolean(s.isOpenShift || s.employeeId === 'open_shift');
        const emp = isOpen ? undefined : employees.find(e => e.id === s.employeeId);
        const dept = s.department || emp?.department || 'zaal';
        const wkHours = emp ? calculateEmployeeWeeklyHours(emp.id, selectedWeek, shifts, emp.department) : 0;
        return {
          name: isOpen ? '📢 Open shift' : (emp ? emp.name : 'Onbekend'),
          role: s.role || (dept === 'keuken' ? 'Keuken' : 'Zaal'),
          statuut: isOpen ? 'Open' : (emp?.statuut || 'Student'),
          weeklyHours: wkHours,
          startTime: s.startTime,
          endTime: s.endTime,
          timeRange: formatShiftRangeDisplay(s.startTime, s.endTime, 'nl', dept),
          isDraft: s.status === 'draft',
          isOpen,
          acknowledged: Boolean(s.acknowledged),
          isModifiedDuringWeek: isShiftModifiedDuringWeek(s),
          modifiedSummary: s.modifiedDuringWeekSummary || ''
        };
      });

      const target = getDailyTargetStaff(dayIndex, hour);

      return {
        hour,
        label: formatHourLabel(hour),
        displayRange: `${formatHourLabel(hour)} - ${formatHourLabel(hour + 1)}`,
        zaal: zaalCount,
        keuken: keukenCount,
        total: totalCount,
        draftCount,
        target,
        deficit: Math.max(0, target - totalCount),
        staff: activeEmployeeNames
      };
    });
  }, [weekShifts, selectedDay, selectedDeptFilter, selectedStatusFilter, employees]);

  // Peak staffing statistics
  const staffingStats = useMemo(() => {
    let peakStaff = 0;
    let peakHour = '19:00';
    let totalScheduledHours = 0;
    let sluitCount = 0;
    let hulpsluitCount = 0;
    let confirmedCount = 0;
    let unconfirmedCount = 0;
    let modifiedDuringWeekCount = 0;

    hourlyStaffingData.forEach(d => {
      if (d.total > peakStaff) {
        peakStaff = d.total;
        peakHour = d.label;
      }
    });

    filteredShifts.forEach(s => {
      const empDept = employees.find(e => e.id === s.employeeId)?.department;
      totalScheduledHours += calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? selectedWeek, s.department || empDept);
      const endLower = (s.endTime || '').toLowerCase();
      const notesLower = (s.notes || '').toLowerCase();
      if (endLower.includes('hulpsluit') || notesLower.includes('hulpsluit') || endLower.startsWith('hulp')) {
        hulpsluitCount++;
      } else if (endLower.includes('sluit') || notesLower.includes('sluit')) {
        sluitCount++;
      }
      const isOpen = Boolean(s.isOpenShift || s.employeeId === 'open_shift');
      if (!isOpen && s.status === 'published') {
        if (s.acknowledged) confirmedCount++;
        else unconfirmedCount++;
      }
      if (isShiftModifiedDuringWeek(s)) {
        modifiedDuringWeekCount++;
      }
    });

    return {
      peakStaff,
      peakHour,
      totalScheduledHours: Math.round(totalScheduledHours * 10) / 10,
      shiftsCount: filteredShifts.length,
      sluitCount,
      hulpsluitCount,
      confirmedCount,
      unconfirmedCount,
      modifiedDuringWeekCount
    };
  }, [hourlyStaffingData, filteredShifts]);

  // Open shifts matching current day/department/status filters
  const openShiftsForView = useMemo(() => {
    return filteredShifts.filter(s => Boolean(s.isOpenShift || s.employeeId === 'open_shift'));
  }, [filteredShifts]);

  const openShiftTotalHours = useMemo(() => {
    return Math.round(
      openShiftsForView.reduce(
        (acc, s) =>
          acc + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? selectedWeek, s.department || 'zaal'),
        0
      ) * 10
    ) / 10;
  }, [openShiftsForView, selectedWeek]);

  const handleTriggerNewOpenShift = (startHour?: number) => {
    if (!onOpenShiftModal) return;
    const dept: Department = selectedDeptFilter === 'keuken' ? 'keuken' : 'zaal';
    const day = typeof selectedDay === 'number' ? selectedDay : 4;
    const normalizedHour = startHour !== undefined ? (startHour >= 24 ? startHour - 24 : startHour) : 16;
    const startTime =
      dept === 'keuken'
        ? `${String(normalizedHour).padStart(2, '0')}u00`
        : `${String(normalizedHour).padStart(2, '0')}:00`;
    onOpenShiftModal({
      isOpenShift: true,
      employeeId: 'open_shift',
      weekNumber: selectedWeek,
      day,
      department: dept,
      startTime,
      endTime: dept === 'keuken' ? '' : '01:00',
      status: 'published',
      acknowledged: false
    });
  };

  // Scheduled employees for the Gantt rows (ordered Vast -> Closing -> Flexi -> Student)
  const ganttRows = useMemo(() => {
    const assignedShifts = filteredShifts.filter(s => !s.isOpenShift && s.employeeId !== 'open_shift');
    if (selectedDay === 'week') {
      // Group shifts across week or show scheduled employees
      const activeEmployeeIds = Array.from(new Set(assignedShifts.map(s => s.employeeId)));
      const scheduledEmps = employees.filter(e => activeEmployeeIds.includes(e.id));
      return sortEmployeesByDayAvailability(scheduledEmps, 4, selectedWeek, availabilities);
    }

    const scheduledEmpsThisDay = employees.filter(emp =>
      assignedShifts.some(s => s.employeeId === emp.id)
    );

    // Sort using the user's desired hierarchy: Vast -> Sluit/Hulpsluit -> Flexi -> Student
    return sortEmployeesByDayAvailability(scheduledEmpsThisDay, selectedDay, selectedWeek, availabilities);
  }, [filteredShifts, employees, selectedDay, selectedWeek, availabilities]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-6 space-y-6 font-sans">
      {/* 1. Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <BarChart3 size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight uppercase">
                  Rooster Tijdlijn & Bezetting per Uur
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-purple-100 text-purple-900 border border-purple-200">
                  Gantt-Visualisatie
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Week {selectedWeek} ({weekMeta.dateRange}) • Direct inzicht in piekmomenten, zaal & keukenbezetting
              </p>
            </div>
          </div>
        </div>

        {/* Week Switcher & Action buttons */}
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

          {onSwitchToAvailabilityView && (
            <button
              type="button"
              onClick={onSwitchToAvailabilityView}
              className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-950 font-black text-xs uppercase tracking-tight rounded-xl border border-amber-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Bekijk alle ingevoerde beschikbaarheden en plan direct diensten in"
            >
              <Sparkles size={14} className="text-amber-600 fill-amber-500" />
              <span>Beschikbaarheden & Inplannen</span>
            </button>
          )}

          {onOpenShiftModal && (
            <button
              type="button"
              onClick={() => handleTriggerNewOpenShift()}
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
              className="px-3 py-2 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus size={15} className="stroke-[3]" />
              <span>Dienst Inplannen</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Day Selector Tabs (Maandag t/m Zondag + Hele Week) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin">
        {DAYS_OF_WEEK.map((dayName, idx) => {
          const dayDateInfo = getDayDateInfo(selectedWeek, idx);
          const dayShifts = weekShifts.filter(s => s.day === idx);
          const hasDraft = dayShifts.some(s => s.status === 'draft');
          const isSelected = selectedDay === idx;
          const effDept: 'all' | Department = isKitchenMode ? 'keuken' : selectedDeptFilter;
          const dayForecast = getDecember2026DayForecast(selectedWeek, idx);
          const dayRev = getComparableDayRevenueInfo(dayForecast, effDept);
          const dayRevForecast = getWeekDayRevenueForecast(selectedWeek, idx);
          const hasDayRevBlock = Boolean(
            (dayRev && (dayRev.year2025 || dayRev.year2026)) || dayRevForecast.hasData
          );

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedDay(idx)}
              className={`px-3 py-2 rounded-2xl flex flex-col items-start min-w-[122px] border transition cursor-pointer shrink-0 text-left ${
                isSelected
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm ring-2 ring-orange-500/30'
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
              <div className="flex items-center gap-1 mt-1">
                <span className={`text-[10px] font-black px-1.5 py-0.2 rounded ${
                  isSelected 
                    ? 'bg-orange-500 text-white' 
                    : 'bg-slate-100 text-slate-700'
                }`}>
                  {dayShifts.length} sh
                </span>
                {hasDraft && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Bevat concept-diensten" />
                )}
              </div>
              {hasDayRevBlock && (
                <div className={`w-full mt-1.5 pt-1 border-t text-[9.5px] font-bold tabular-nums space-y-0.5 ${
                  isSelected ? 'border-slate-700/80' : 'border-slate-100'
                }`}>
                  {dayRev?.year2025 && (
                    <div
                      className="flex items-center justify-between gap-1.5"
                      title={`Inkomsten ${dayRev.year2025.labelShort}: ${formatEuroRounded(dayRev.year2025.totalRevenue)} totaal (🍳 ${formatEuroRounded(dayRev.year2025.keukenRevenue)} keuken • 🍺 ${formatEuroRounded(dayRev.year2025.drinkRevenue)} drank)`}
                    >
                      <span className={isSelected ? 'text-teal-300' : 'text-teal-700'}>
                        {dayRev.isKeukenFilter ? "🍳 '25:" : "Omzet '25:"}
                      </span>
                      <span className={`font-black ${isSelected ? 'text-teal-100' : 'text-teal-900'}`}>
                        {formatEuroRounded(dayRev.year2025.filteredRevenue)}
                      </span>
                    </div>
                  )}
                  {dayRev?.year2026 && (
                    <div
                      className="flex items-center justify-between gap-1.5"
                      title={`Inkomsten ${dayRev.year2026.labelShort}: ${formatEuroRounded(dayRev.year2026.totalRevenue)} totaal (🍳 ${formatEuroRounded(dayRev.year2026.keukenRevenue)} keuken • 🍺 ${formatEuroRounded(dayRev.year2026.drinkRevenue)} drank)`}
                    >
                      <span className={isSelected ? 'text-teal-300' : 'text-teal-700'}>
                        {dayRev.isKeukenFilter ? "🍳 '26:" : "Omzet '26:"}
                      </span>
                      <span className={`font-black ${isSelected ? 'text-teal-100' : 'text-teal-900'}`}>
                        {formatEuroRounded(dayRev.year2026.filteredRevenue)}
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
              )}
            </button>
          );
        })}

        {(() => {
          const effDept: 'all' | Department = isKitchenMode ? 'keuken' : selectedDeptFilter;
          const weekRev = getComparableWeekRevenueSummary(selectedWeek, effDept);
          const weekRevForecast = summarizeRevenueForecasts(getWeekRevenueForecasts(selectedWeek));
          const weekForecastAmount =
            effDept === 'keuken' ? weekRevForecast.predictedKeukenRevenue : weekRevForecast.predictedTotalRevenue;
          return (
            <button
              type="button"
              onClick={() => setSelectedDay('week')}
              className={`px-3 py-2 rounded-2xl flex flex-col items-start min-w-[126px] border transition cursor-pointer shrink-0 text-left ${
                selectedDay === 'week'
                  ? 'bg-purple-900 text-white border-purple-900 shadow-sm ring-2 ring-purple-400/40'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-900 border-purple-200'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-[11px] font-black uppercase tracking-tight">Hele Week</span>
                <Layers size={13} className={selectedDay === 'week' ? 'text-purple-300' : 'text-purple-600'} />
              </div>
              <span className={`text-[10px] font-bold mt-1 ${selectedDay === 'week' ? 'text-purple-200' : 'text-purple-700'}`}>
                Alle 7 Dagen
              </span>
              {(weekRev.days2025 > 0 || weekRev.days2026 > 0 || weekRevForecast.openDaysCount > 0) && (
                <div className={`w-full mt-1.5 pt-1 border-t text-[9.5px] font-bold tabular-nums space-y-0.5 ${
                  selectedDay === 'week' ? 'border-purple-700/80' : 'border-purple-200'
                }`}>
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
                      <span className="font-black">{formatEuroRounded(weekForecastAmount)}</span>
                    </div>
                  )}
                </div>
              )}
            </button>
          );
        })()}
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

          {/* Status */}
          <select
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value as any)}
            className="bg-white border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer shadow-2xs"
          >
            <option value="all">Alle Statussen</option>
            <option value="published">🟢 Gepubliceerd</option>
            <option value="confirmed">✅ Bevestigd</option>
            <option value="unconfirmed">⏳ Nog niet bevestigd</option>
            <option value="modified">🔄 Gewijzigd tijdens week</option>
            <option value="draft">🟡 Concept / Ontwerp</option>
          </select>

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

          {/* Chart Type Toggle */}
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-0.5 text-xs font-bold text-slate-700 shadow-2xs">
            <button
              type="button"
              onClick={() => setChartViewType('stacked')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                chartViewType === 'stacked' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="Gestapeld staafdiagram (Zaal + Keuken)"
            >
              Staafdiagram
            </button>
            <button
              type="button"
              onClick={() => setChartViewType('area')}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                chartViewType === 'area' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
              title="Vloeiend vlakkendiagram"
            >
              Vlakdiagram
            </button>
          </div>
        </div>

        {/* Quick KPI stats */}
        <div className="flex items-center gap-3 text-xs flex-wrap">
          <div className="flex items-center gap-1.5 text-slate-700">
            <TrendingUp size={14} className="text-orange-600" />
            <span className="font-bold">Piek:</span>
            <span className="font-black text-slate-900">{staffingStats.peakStaff} pers.</span>
            <span className="text-slate-400">({staffingStats.peakHour})</span>
          </div>

          <div className="flex items-center gap-1.5 text-slate-700">
            <Clock size={14} className="text-indigo-600" />
            <span className="font-bold">Totaal:</span>
            <span className="font-black text-slate-900">{staffingStats.totalScheduledHours}u</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-950 border border-emerald-300">
            <ShieldCheck size={12} className="text-emerald-700" />
            <span>Sluit: {staffingStats.sluitCount} · Hulp: {staffingStats.hulpsluitCount}</span>
          </div>

          {(staffingStats.confirmedCount + staffingStats.unconfirmedCount) > 0 && (
            <div
              className={`flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-lg border ${
                staffingStats.unconfirmedCount === 0
                  ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                  : 'bg-rose-50 text-rose-900 border-rose-200'
              }`}
              title={`${staffingStats.confirmedCount} bevestigd, ${staffingStats.unconfirmedCount} nog niet bevestigd`}
            >
              {staffingStats.unconfirmedCount === 0 ? (
                <CheckCircle2 size={12} className="text-emerald-700" />
              ) : (
                <AlertCircle size={12} className="text-rose-600" />
              )}
              <span>
                Bevestigd: {staffingStats.confirmedCount}/{staffingStats.confirmedCount + staffingStats.unconfirmedCount}
              </span>
            </div>
          )}

          {staffingStats.modifiedDuringWeekCount > 0 && (
            <button
              type="button"
              onClick={() => setSelectedStatusFilter(prev => prev === 'modified' ? 'all' : 'modified')}
              className={`flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-lg border cursor-pointer transition ${
                selectedStatusFilter === 'modified'
                  ? 'bg-violet-700 text-white border-violet-800'
                  : 'bg-violet-100 text-violet-950 border-violet-300 hover:bg-violet-200'
              }`}
              title="Klik om te filteren op shiften die tijdens de week gewijzigd werden"
            >
              <span>🔄 Gewijzigd: {staffingStats.modifiedDuringWeekCount}</span>
            </button>
          )}
        </div>
      </div>

      {/* 3b. Vergelijkbare daginkomsten 2025 & 2026 + Omzetvoorspelling */}
      {(() => {
        const effDept: 'all' | Department = isKitchenMode ? 'keuken' : selectedDeptFilter;
        if (selectedDay === 'week') {
          const wr = getComparableWeekRevenueSummary(selectedWeek, effDept);
          const wf = summarizeRevenueForecasts(getWeekRevenueForecasts(selectedWeek));
          if (wr.days2025 === 0 && wr.days2026 === 0 && wf.openDaysCount === 0) return null;
          const wfVal = effDept === 'keuken' ? wf.predictedKeukenRevenue : wf.predictedTotalRevenue;
          return (
            <div className="bg-teal-50/75 border border-teal-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-black uppercase tracking-wider text-[10.5px] text-teal-900 flex items-center gap-1.5">
                <TrendingUp size={13} className="text-teal-700 shrink-0" />
                <span>Omzet &amp; Voorspelling (Week {selectedWeek})</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 tabular-nums">
                {wf.openDaysCount > 0 && (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950 font-black text-[11px]"
                    title={`Bandbreedte weekprognose: ${formatEuroRounded(wf.minTotalRevenue)} – ${formatEuroRounded(wf.maxTotalRevenue)} • Drank: ${formatEuroRounded(wf.predictedDrinkRevenue)}`}
                  >
                    🎯 Prognose ({wf.openDaysCount}d): {formatEuroRounded(wfVal)}
                    {effDept === 'keuken' ? (
                      <span className="text-indigo-700 font-bold">keuken</span>
                    ) : (
                      <span className="text-indigo-700 font-semibold">(🍳 {formatEuroRounded(wf.predictedKeukenRevenue)})</span>
                    )}
                  </span>
                )}
                {wr.days2025 > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-teal-200 text-teal-950 font-black text-[11px]">
                    📅 2025 ({wr.days2025}d): {formatEuroRounded(wr.filtered2025)}
                    {wr.isKeukenFilter ? (
                      <span className="text-teal-700 font-bold">keuken</span>
                    ) : (
                      <span className="text-slate-500 font-semibold">(🍳 {formatEuroRounded(wr.keuken2025)})</span>
                    )}
                  </span>
                )}
                {wr.days2026 > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-teal-200 text-teal-950 font-black text-[11px]">
                    📅 2026 ({wr.days2026}d): {formatEuroRounded(wr.filtered2026)}
                    {wr.isKeukenFilter ? (
                      <span className="text-teal-700 font-bold">keuken</span>
                    ) : (
                      <span className="text-slate-500 font-semibold">(🍳 {formatEuroRounded(wr.keuken2026)})</span>
                    )}
                  </span>
                )}
              </div>
            </div>
          );
        }

        const dayForecast = getDecember2026DayForecast(selectedWeek, selectedDay);
        const dayRev = getComparableDayRevenueInfo(dayForecast, effDept);
        const dayRevForecast = getWeekDayRevenueForecast(selectedWeek, selectedDay);
        if ((!dayRev || (!dayRev.year2025 && !dayRev.year2026)) && !dayRevForecast.hasData) return null;
        const dayDateInfo = getDayDateInfo(selectedWeek, selectedDay);
        const mr = dayForecast?.multiYearReference;

        return (
          <div className="bg-teal-50/75 border border-teal-200 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-black uppercase tracking-wider text-[10.5px] text-teal-900 flex items-center gap-1.5">
              <TrendingUp size={13} className="text-teal-700 shrink-0" />
              <span>
                Omzet &amp; Voorspelling ({DAYS_OF_WEEK[selectedDay]} {dayDateInfo.shortDate})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              {dayRevForecast.hasData && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-950 font-black text-[11px]"
                  title={`${dayRevForecast.methodSummary} • Bandbreedte: ${formatEuroRounded(dayRevForecast.minTotalRevenue)} – ${formatEuroRounded(dayRevForecast.maxTotalRevenue)} • Drank: ${formatEuroRounded(dayRevForecast.predictedDrinkRevenue)}${dayRevForecast.manualOverride?.note ? ` • Notitie: ${dayRevForecast.manualOverride.note}` : ''}`}
                >
                  🎯 Prognose{dayRevForecast.manualOverride ? ' (aangepast)' : ''}: {formatEuroRounded(getFilteredPredictedRevenue(dayRevForecast, effDept))}
                  {effDept === 'keuken' ? (
                    <span className="text-indigo-700 font-bold">keuken</span>
                  ) : (
                    <span className="text-indigo-700 font-semibold">
                      (🍳 {formatEuroRounded(dayRevForecast.predictedKeukenRevenue)} · band {formatEuroRounded(dayRevForecast.minTotalRevenue)}–{formatEuroRounded(dayRevForecast.maxTotalRevenue)})
                    </span>
                  )}
                </span>
              )}
              {dayRev?.year2025 && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-teal-200 text-teal-950 font-black text-[11px]"
                  title={`Totaal: ${formatEuroRounded(dayRev.year2025.totalRevenue)} • Keuken: ${formatEuroRounded(dayRev.year2025.keukenRevenue)} • Drank: ${formatEuroRounded(dayRev.year2025.drinkRevenue)}`}
                >
                  📅 {dayRev.year2025.labelShort}: {formatEuroRounded(dayRev.year2025.filteredRevenue)}
                  {dayRev.isKeukenFilter ? (
                    <span className="text-teal-700 font-bold">keuken</span>
                  ) : (
                    <span className="text-slate-500 font-semibold">(🍳 {formatEuroRounded(dayRev.year2025.keukenRevenue)})</span>
                  )}
                  {mr && (
                    <span className="text-amber-800 font-bold">
                      · {effDept === 'keuken' ? mr.year2025.keukenHours : effDept === 'zaal' ? mr.year2025.zaalHours : mr.year2025.totalHours}u
                    </span>
                  )}
                </span>
              )}
              {dayRev?.year2026 && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-teal-200 text-teal-950 font-black text-[11px]"
                  title={`Totaal: ${formatEuroRounded(dayRev.year2026.totalRevenue)} • Keuken: ${formatEuroRounded(dayRev.year2026.keukenRevenue)} • Drank: ${formatEuroRounded(dayRev.year2026.drinkRevenue)}`}
                >
                  📅 {dayRev.year2026.labelShort}: {formatEuroRounded(dayRev.year2026.filteredRevenue)}
                  {dayRev.isKeukenFilter ? (
                    <span className="text-teal-700 font-bold">keuken</span>
                  ) : (
                    <span className="text-slate-500 font-semibold">(🍳 {formatEuroRounded(dayRev.year2026.keukenRevenue)})</span>
                  )}
                  {mr && (
                    <span className="text-amber-800 font-bold">
                      · {effDept === 'keuken' ? mr.year2026.keukenHours : effDept === 'zaal' ? mr.year2026.zaalHours : mr.year2026.totalHours}u
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>
        );
      })()}

      {/* 4. VISUAL PART 1: RECHARTS HOURLY STAFFING DISTRIBUTION (BEZETTING PER UUR) */}
      <div className="bg-slate-50/70 rounded-3xl p-4 sm:p-5 border border-slate-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase text-slate-800 tracking-tight flex items-center gap-2">
              <span>Bezetting per Uur (Aanwezige Medewerkers)</span>
              <span className="text-[10px] text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full font-bold">
                Recharts Tijdreeks
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Toont het exacte aantal ingeplande personeelsleden voor elk uur van de dag (10:00 - 02:00).
            </p>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-bold text-slate-600">
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-orange-600 inline-block" />
              <span>Zaal</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-amber-500 inline-block" />
              <span>Keuken</span>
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
              <BarChart data={hourlyStaffingData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                  interval={0}
                  tickLine={false}
                />
                <YAxis 
                  allowDecimals={false}
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomHourlyTooltip />} />
                <ReferenceLine 
                  y={typeof selectedDay === 'number' && selectedDay <= 1 ? 4 : 5} 
                  stroke="#94a3b8" 
                  strokeDasharray="4 4" 
                  label={{ value: 'Avondnorm', position: 'top', fill: '#64748b', fontSize: 9, fontWeight: 700 }} 
                />
                <Bar dataKey="zaal" stackId="a" fill="#ea580c" radius={[0, 0, 0, 0]} name="Zaal" />
                <Bar dataKey="keuken" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Keuken" />
              </BarChart>
            ) : (
              <AreaChart data={hourlyStaffingData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTotalStaff" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ea580c" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#ea580c" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis 
                  dataKey="label" 
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                  interval={0}
                  tickLine={false}
                />
                <YAxis 
                  allowDecimals={false}
                  tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomHourlyTooltip />} />
                <Area 
                  type="monotone" 
                  dataKey="total" 
                  stroke="#ea580c" 
                  strokeWidth={2.5}
                  fillOpacity={1} 
                  fill="url(#colorTotalStaff)" 
                  name="Totaal Bezetting"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* 5. VISUAL PART 2: GANTT-STIJL TIJDLIJN ROOSTER GRAFIEK */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-black uppercase text-slate-800 tracking-tight flex items-center gap-2">
              <span>Gantt Rooster Tijdlijn per Medewerker</span>
              <span className="text-[10px] text-orange-700 bg-orange-100 px-2 py-0.5 rounded-full font-bold">
                {ganttRows.length} teamleden ingepland
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 font-medium">
              Vaste medewerkers bovenaan, daarna wie kan sluiten/hulpsluiten, flexi's en studenten.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[10.5px] font-bold text-slate-500 flex-wrap">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-orange-500" />
              <span>Zaal</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-amber-500" />
              <span>Keuken</span>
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
              <span className="w-2.5 h-2.5 rounded border border-dashed border-amber-500 bg-amber-50" />
              <span>Concept (Ontwerp)</span>
            </span>
          </div>
        </div>

        {/* Gantt View Container with Horizontal Scroll if needed */}
        <div className="border border-slate-200 rounded-3xl overflow-hidden shadow-xs bg-white">
          <div className="overflow-x-auto">
            <div className="min-w-[880px]">
            {/* Timeline Header Ruler (Hours 10:00 to 02:00) */}
            <div className="flex border-b border-slate-200 bg-slate-100/80 sticky top-0 z-20 text-[10.5px] font-black text-slate-700 uppercase">
              {/* Sticky Left Column 1 */}
              <div className="sticky left-0 z-30 w-[196px] min-w-[196px] max-w-[196px] p-3 border-r border-slate-200 shrink-0 bg-slate-100 flex items-center justify-between">
                <span>Medewerker</span>
                <Users size={14} className="text-slate-400" />
              </div>

              {/* Sticky Left Column 2: Weekly Hours */}
              <div className="sticky left-[196px] z-30 w-[104px] min-w-[104px] max-w-[104px] px-2.5 py-2.5 border-r-2 border-slate-300 shrink-0 bg-slate-100 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] flex flex-col items-end justify-center leading-tight">
                <span>Weekuren</span>
                <span className="text-[9px] font-semibold normal-case text-slate-500 tabular-nums">Wk {selectedWeek}</span>
              </div>

              {/* Time Ruler Columns */}
              <div className="flex-1 grid grid-cols-17 relative">
                {RULER_HOURS.map((h) => (
                  <div 
                    key={h} 
                    className={`py-3 px-1 text-center border-r border-slate-200/80 last:border-r-0 truncate ${
                      h >= 16 && h < 24 ? 'bg-amber-50/40 text-amber-950' : h >= 24 ? 'bg-indigo-50/50 text-indigo-950 font-black' : ''
                    }`}
                  >
                    <span>{formatHourLabel(h)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* OPENSTAANDE SHIFTEN RIJ (Klik op een uur of op '+ Open' om direct een open shift aan te maken) */}
            {onOpenShiftModal && (
              <div className="flex items-stretch border-b-2 border-amber-300 bg-amber-50/70">
                {/* Sticky Left Column 1 */}
                <div className="sticky left-0 z-10 w-[196px] min-w-[196px] max-w-[196px] p-2.5 border-r border-amber-200 shrink-0 bg-amber-100/95 flex items-center justify-between gap-2">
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
                    onClick={() => handleTriggerNewOpenShift()}
                    className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black cursor-pointer shrink-0 flex items-center gap-0.5"
                    title="Nieuwe openstaande shift aanmaken"
                  >
                    <Plus size={11} className="stroke-[3]" />
                    <span>Open</span>
                  </button>
                </div>

                {/* Sticky Left Column 2: Count & Open Hours */}
                <div className="sticky left-[196px] z-10 w-[104px] min-w-[104px] max-w-[104px] px-2.5 py-2 border-r-2 border-amber-300 shrink-0 bg-amber-50/95 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)] flex flex-col justify-center text-right tabular-nums">
                  <span className="text-xs font-black text-amber-950">
                    {openShiftsForView.length} {openShiftsForView.length === 1 ? 'open' : 'open'}
                  </span>
                  <span className="text-[9.5px] font-bold text-amber-800">
                    {openShiftTotalHours > 0 ? `${openShiftTotalHours}u` : 'Geen'}
                  </span>
                </div>

                {/* Right: Clickable Hour Grid + Existing Open Shift Bars */}
                <div className="flex-1 relative min-h-[54px] flex items-center">
                  <div className="absolute inset-0 grid grid-cols-17">
                    {RULER_HOURS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleTriggerNewOpenShift(h)}
                        className="h-full border-r border-amber-200/70 last:border-r-0 hover:bg-amber-200/50 transition cursor-pointer flex items-center justify-center group/slot"
                        title={`Klik om een openstaande shift vanaf ${formatHourLabel(h)} aan te maken`}
                      >
                        <Plus size={11} className="text-amber-700 opacity-0 group-hover/slot:opacity-100 transition" />
                      </button>
                    ))}
                  </div>

                  {openShiftsForView.map((shift, idx) => {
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
            )}

            {/* Gantt Rows */}
            {ganttRows.length === 0 && openShiftsForView.length === 0 ? (
              <div className="p-12 text-center text-slate-500 space-y-2">
                <Clock size={32} className="mx-auto text-slate-300 stroke-[1.5]" />
                <p className="text-sm font-bold text-slate-700">
                  Geen ingeplande diensten gevonden voor deze selectie.
                </p>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Pas de filters aan, klik op een uur in de Open Shiften rij, of plan een nieuwe dienst in via de knoppen hierboven.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {ganttRows.map((emp) => {
                  const empShifts = filteredShifts.filter(s => s.employeeId === emp.id);
                  const totalDayHours = Math.round(
                    empShifts.reduce((acc, s) => acc + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? selectedWeek, s.department || emp.department), 0) * 10
                  ) / 10;
                  const totalWeekHours = calculateEmployeeWeeklyHours(emp.id, selectedWeek, shifts, emp.department);
                  const empComp = checkWeeklyHoursCompliance(emp, totalWeekHours, 'nl', {
                    ignoreMaxWeeklyLimit: isKitchenMode || selectedDeptFilter === 'keuken' || emp.department === 'keuken',
                    department: emp.department
                  });
                  const isVastEmp = emp.statuut === 'Vast';
                  const barMax = isVastEmp ? HORECA_LEGAL_MAX_WEEKLY_HOURS : empComp.maxWeeklyLimit;
                  const fillPct = Math.min(100, Math.round((totalWeekHours / barMax) * 100));
                  const vastNormMarkerPct = Math.round((VAST_CONTRACT_WEEKLY_HOURS / HORECA_LEGAL_MAX_WEEKLY_HOURS) * 100);

                  return (
                    <div 
                      key={emp.id} 
                      className="flex items-stretch hover:bg-slate-50/70 transition-colors group relative"
                    >
                      {/* Sticky Left Column 1: Employee Identity */}
                      <div
                        className="sticky left-0 z-10 w-[196px] min-w-[196px] max-w-[196px] p-3 border-r border-slate-200 shrink-0 bg-white group-hover:bg-slate-50/90 flex items-center gap-2.5"
                      >
                        <div 
                          className="w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 text-white shadow-2xs"
                          style={{ backgroundColor: emp.color || (emp.department === 'keuken' ? '#d97706' : '#ea580c') }}
                        >
                          {emp.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-black text-slate-900 truncate leading-tight" title={emp.name}>
                            {emp.name}
                          </div>
                          <div className="text-[10px] text-slate-600 font-semibold truncate mt-0.5">
                            <span className={emp.department === 'keuken' ? 'text-amber-800 font-bold' : 'text-orange-700 font-bold'}>
                              {emp.department === 'keuken' ? 'Keuken' : 'Zaal'}
                            </span>
                            <span className="text-slate-400"> · </span>
                            <span>{emp.statuut}</span>
                          </div>
                        </div>
                      </div>

                      {/* Sticky Left Column 2: Weekly Planned Hours (+ Day Hours) */}
                      <div
                        className={`sticky left-[196px] z-10 w-[104px] min-w-[104px] max-w-[104px] px-2.5 py-2.5 border-r-2 border-slate-200 shrink-0 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] flex flex-col justify-center text-right ${
                          empComp.isOvertime
                            ? 'bg-rose-50'
                            : empComp.isVastUnderhours
                              ? 'bg-amber-50/90'
                              : 'bg-white group-hover:bg-slate-50/90'
                        }`}
                        title={`Week ${selectedWeek}: ${totalWeekHours}u ingepland${selectedDay !== 'week' ? ` (vandaag: ${totalDayHours}u)` : ''}${empComp.message ? ` — ${empComp.message}` : ''}`}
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
                                    : 'text-slate-900'
                          }`}>
                            {totalWeekHours}u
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
                                      : 'bg-orange-500'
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
                          {selectedDay !== 'week' ? (
                            <span className="text-slate-500">Dag: {totalDayHours}u</span>
                          ) : empComp.isOvertime ? (
                            <span className="text-rose-700">+{empComp.excessHours}u over!</span>
                          ) : empComp.isVastUnderhours ? (
                            <span className="text-amber-800">-{empComp.shortageHours}u tekort</span>
                          ) : empComp.isWithinOvertimeQuota ? (
                            <span className="text-sky-800">+{empComp.overtimeQuotaHours}u ov.</span>
                          ) : empComp.isVastOptimal ? (
                            <span className="text-emerald-700">✓ Op norm</span>
                          ) : (
                            <span className="text-slate-500">Week {selectedWeek}</span>
                          )}
                        </div>
                      </div>

                      {/* Right: Gantt Bars in Timeline */}
                      <div className="flex-1 relative min-h-[60px] bg-slate-50/30 flex items-center">
                        {/* Vertical hour guidelines */}
                        <div className="absolute inset-0 grid grid-cols-17 pointer-events-none">
                          {RULER_HOURS.map((h) => (
                            <div 
                              key={h} 
                              className={`border-r border-slate-200/50 last:border-r-0 ${
                                h >= 16 && h < 24 ? 'bg-amber-500/[0.02]' : h >= 24 ? 'bg-indigo-500/[0.04]' : ''
                              }`} 
                            />
                          ))}
                        </div>

                        {/* Render Shift Bars for this employee */}
                        {empShifts.map((shift) => {
                          const startDec = timeStringToDecimalHours(shift.startTime, false, shift.day, shift.notes, shift.weekNumber ?? selectedWeek);
                          const endDec = timeStringToDecimalHours(shift.endTime, true, shift.day, shift.notes, shift.weekNumber ?? selectedWeek);

                          // Clamp to timeline range
                          const clampedStart = Math.max(TIMELINE_START, startDec);
                          const clampedEnd = Math.min(TIMELINE_END, endDec);
                          const durationHours = Math.max(0.5, clampedEnd - clampedStart);

                          const leftPct = ((clampedStart - TIMELINE_START) / TOTAL_HOURS) * 100;
                          const widthPct = Math.max(2.5, (durationHours / TOTAL_HOURS) * 100);

                          const isDraft = shift.status === 'draft';
                          const isAcknowledged = Boolean(shift.acknowledged);
                          const isMidWeekChanged = isShiftModifiedDuringWeek(shift);
                          const isKeuken = (shift.department || emp.department) === 'keuken';
                          const endLower = (shift.endTime || '').toLowerCase();
                          const isSluit = !isKeuken && (endLower.includes('sluit') || (shift.notes || '').toLowerCase().includes('sluit'));
                          const shiftTimeText = formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shift.department || emp.department || 'zaal');
                          const shiftDurationHrs = Math.round(calculateShiftDurationHours(shift.startTime, shift.endTime, shift.day, shift.notes, shift.weekNumber ?? selectedWeek, shift.department || emp.department) * 10) / 10;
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
                              onClick={() => onOpenShiftModal && onOpenShiftModal(shift)}
                              onMouseEnter={() => setHoveredShiftId(shift.id)}
                              onMouseLeave={() => setHoveredShiftId(null)}
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`
                              }}
                              className={`absolute h-9 rounded-xl flex items-center justify-between px-2.5 transition-all shadow-xs cursor-pointer select-none group/bar ${
                                isDraft
                                  ? isMidWeekChanged
                                    ? 'bg-violet-100/95 text-violet-950 border-2 border-dashed border-violet-500 hover:bg-violet-200'
                                    : 'bg-amber-100/90 text-amber-950 border-2 border-dashed border-amber-400 hover:bg-amber-200'
                                  : isMidWeekChanged
                                  ? `bg-gradient-to-r from-violet-600 to-purple-700 text-white hover:brightness-105 ${!isAcknowledged ? 'ring-2 ring-rose-400/90 ring-offset-1' : 'ring-1 ring-violet-300'}`
                                  : isKeuken
                                  ? `bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:brightness-105 ${!isAcknowledged ? 'ring-2 ring-rose-400/90 ring-offset-1' : ''}`
                                  : `bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:brightness-105 ${!isAcknowledged ? 'ring-2 ring-rose-400/90 ring-offset-1' : ''}`
                              }`}
                              title={`${emp.name}: ${shiftTimeText}${shiftDurationHrs > 0 ? ` (${shiftDurationHrs}u)` : ''} • ${shift.role || (isKeuken ? 'Keuken' : 'Zaal')} ${confirmStatusText}${midWeekTitleSuffix}`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                                {!isDraft && (
                                  isAcknowledged ? (
                                    <span
                                      className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500 text-white text-[9.5px] font-black shrink-0 shadow-2xs border border-white/60"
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
                                        ? 'bg-emerald-500/90 text-white border border-emerald-200/60'
                                        : 'bg-white text-rose-700 border border-rose-300'
                                    }`}
                                  >
                                    {isAcknowledged ? 'Bevestigd' : 'Niet bev.'}
                                  </span>
                                )}
                                {isSluit && (
                                  <span className="text-[9px] font-black bg-black/20 text-white px-1.5 py-0.2 rounded uppercase">
                                    Sluit
                                  </span>
                                )}
                                {isDraft && (
                                  <span className="text-[8.5px] font-black bg-amber-400 text-amber-950 px-1 py-0.2 rounded uppercase">
                                    Concept
                                  </span>
                                )}
                                {shiftDurationHrs > 0 && (
                                  <span className="text-[9.5px] font-black opacity-90 hidden sm:inline">
                                    {shiftDurationHrs}u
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

// Custom Tooltip component for Recharts
function CustomHourlyTooltip({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;

  const data = payload[0].payload;
  const staff = data.staff || [];

  return (
    <div className="bg-slate-900 text-white p-3 rounded-2xl shadow-xl text-xs space-y-2 border border-slate-700 min-w-[210px] max-w-xs font-sans">
      <div className="flex items-center justify-between border-b border-slate-700 pb-1.5">
        <span className="font-black text-amber-400 uppercase tracking-tight text-[11px]">
          🕒 {data.displayRange}
        </span>
        <span className="font-black text-xs bg-slate-800 px-2 py-0.5 rounded-full">
          {data.total} {data.total === 1 ? 'medewerker' : 'medewerkers'}
        </span>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold">
        <span>Zaal: <strong className="text-orange-400">{data.zaal}</strong></span>
        <span>Keuken: <strong className="text-amber-400">{data.keuken}</strong></span>
        <span>Norm: <strong className="text-slate-400">{data.target}</strong></span>
      </div>

      {staff.length > 0 ? (
        <div className="space-y-1 pt-1 border-t border-slate-800 max-h-36 overflow-y-auto">
          <div className="text-[10px] text-slate-400 uppercase font-black tracking-wider">
            Aanwezige medewerkers:
          </div>
          {staff.map((s: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between text-[11px] gap-2">
              <span className="font-bold truncate text-slate-200 flex items-center gap-1">
                {!s.isOpen && !s.isDraft && (
                  <span
                    className={s.acknowledged ? 'text-emerald-400' : 'text-amber-400'}
                    title={s.acknowledged ? 'Bevestigd' : 'Nog niet bevestigd'}
                  >
                    {s.acknowledged ? '✓' : '⏳'}
                  </span>
                )}
                {s.isModifiedDuringWeek && (
                  <span className="text-violet-300" title={s.modifiedSummary || 'Gewijzigd tijdens week'}>
                    🔄
                  </span>
                )}
                <span className={`truncate ${s.isModifiedDuringWeek ? 'text-violet-200' : ''}`}>{s.name}</span>
                <span className="text-[9.5px] text-slate-400 font-normal shrink-0">({s.statuut} · {s.weeklyHours ?? 0}u/wk)</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono shrink-0">
                {s.timeRange || `${s.startTime}-${s.endTime}`}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-400 italic">Geen medewerkers actief dit uur.</p>
      )}

      {data.total < data.target && (
        <div className="text-[10px] text-rose-300 bg-rose-950/60 p-1.5 rounded-lg border border-rose-800/60 font-bold">
          ⚠️ Onder bezettingsnorm (-{data.target - data.total} medewerkers nodig)
        </div>
      )}
    </div>
  );
}
