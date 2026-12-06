import { Department, Employee, Shift, WorkedHoursEntry } from '../types';
import {
  calculateShiftDurationHours,
  getHulpsluitActualEndTime,
  getSluitActualEndTime,
  isFullDayStartTime
} from './employeeAgeUtils';
import { CURRENT_WEEK_NUMBER } from './weekUtils';

export type EffectiveHoursSource = 'actual' | 'scheduled' | 'none';

export interface EffectiveDayHoursResult {
  day: number;
  hours: number;
  source: EffectiveHoursSource;
  department: Department;
  entries: WorkedHoursEntry[];
  scheduledShifts: Shift[];
  scheduledHours: number;
  actualHours: number | null;
}

export interface ManagerDayTotals {
  day: number;
  totalEffectiveHours: number;
  actualSubmittedHours: number;
  scheduledFallbackHours: number;
  totalScheduledHours: number;
  actualStaffCount: number;
  scheduledFallbackStaffCount: number;
  zaalHours: number;
  keukenHours: number;
}

export interface ManagerEmployeeWorkedHoursRow {
  employee: Employee;
  days: EffectiveDayHoursResult[];
  totalEffectiveHours: number;
  totalScheduledHours: number;
  actualDaysCount: number;
  scheduledFallbackDaysCount: number;
  differenceHours: number;
}

export interface ManagerWeekWorkedHoursSummary {
  weekNumber: number;
  dailyTotals: ManagerDayTotals[];
  employeeRows: ManagerEmployeeWorkedHoursRow[];
  totalEffectiveHours: number;
  totalActualSubmittedHours: number;
  totalScheduledFallbackHours: number;
  totalScheduledHours: number;
  actualSubmissionsCount: number;
  scheduledFallbackCount: number;
  differenceHours: number;
}

/**
 * Deterministic ID per employee per week & day so logging/updating stays 1-entry-per-day clean.
 */
export function buildWorkedHoursEntryId(weekNumber: number, day: number, employeeId: string): string {
  return `wh_w${weekNumber}_d${day}_${employeeId}`;
}

/**
 * Converts Cafe In De Molen time notations ("16u00", "16:00", "Open", "Sluit", "Hulpsluit")
 * into standard 24h "HH:MM" strings suitable for HTML time inputs and clean display.
 */
export function normalizeToClockHHMM(
  rawTime: string,
  isEnd = false,
  day = 0,
  notes?: string,
  weekNumber?: number
): string {
  const isSpecialHoliday = weekNumber === 99 && day !== 6;
  if (!rawTime) {
    return isEnd ? '23:00' : (day === 6 || isSpecialHoliday) ? '10:00' : '11:30';
  }
  const lower = rawTime.trim().toLowerCase();
  const notesLower = (notes || '').trim().toLowerCase();

  if (lower.startsWith('open')) {
    if (lower.includes('10u00') || lower.includes('10:00')) return '10:00';
    if (lower.includes('11u30') || lower.includes('11:30')) return '11:30';
    return (day === 6 || isSpecialHoliday) ? '10:00' : '11:30';
  }

  const isHulpsluit =
    lower === 'hulpsluit' || lower.startsWith('hulp') || (isEnd && notesLower.includes('hulpsluit'));
  if (isHulpsluit) {
    return getHulpsluitActualEndTime(day).timeStr.replace('u', ':');
  }

  const isSluit =
    lower === 'sluit' || lower.startsWith('sluit') || (isEnd && !isHulpsluit && notesLower.includes('sluit'));
  if (isSluit) {
    return getSluitActualEndTime(day, weekNumber).timeStr.replace('u', ':');
  }

  const match = lower.match(/^(?:vanaf|va\.?|from)?\s*(\d{1,2})[:uh.]?(\d{2})?/);
  if (match) {
    const h = Math.min(23, Math.max(0, parseInt(match[1], 10)));
    const m = match[2] ? Math.min(59, Math.max(0, parseInt(match[2], 10))) : 0;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  return isEnd ? '23:00' : '16:00';
}

/**
 * Resolves a Shift's start and end times into clean HH:MM strings.
 */
export function resolveShiftClockTimes(shift: Pick<Shift, 'startTime' | 'endTime' | 'day' | 'notes' | 'weekNumber' | 'department'>): {
  startTime: string;
  endTime: string;
} {
  if (shift.department === 'keuken' && isFullDayStartTime(shift.startTime)) {
    return {
      startTime: '10:00',
      endTime: '23:00'
    };
  }
  return {
    startTime: normalizeToClockHHMM(shift.startTime, false, shift.day, shift.notes, shift.weekNumber),
    endTime: normalizeToClockHHMM(shift.endTime, true, shift.day, shift.notes, shift.weekNumber)
  };
}

/**
 * Calculates net worked hours from startTime, endTime, and optional break minutes.
 */
export function calculateNetWorkedHours(
  startTime: string,
  endTime: string,
  breakMinutes = 0,
  day = 0,
  notes?: string,
  weekNumber?: number
): number {
  const gross = calculateShiftDurationHours(startTime, endTime, day, notes, weekNumber);
  const net = Math.max(0, gross - (Math.max(0, breakMinutes) / 60));
  return Math.round(net * 10) / 10;
}

/**
 * Core Business Rule:
 * Voor een medewerker op een specifieke week & dag:
 * - Als de medewerker effectief gewerkte uren heeft opgegeven -> gebruik de opgegeven uren.
 * - Anders -> val terug op de ingeplande uren.
 */
export function getEffectiveDayWorkedHours(
  employeeId: string,
  weekNumber: number,
  day: number,
  shifts: Shift[],
  workedHoursEntries: WorkedHoursEntry[],
  includeDrafts = false,
  fallbackDepartment: Department = 'zaal'
): EffectiveDayHoursResult {
  const entries = workedHoursEntries.filter(
    (entry) =>
      entry.employeeId === employeeId &&
      entry.weekNumber === weekNumber &&
      entry.day === day
  );

  const scheduledShifts = shifts.filter(
    (s) =>
      s.employeeId === employeeId &&
      (s.weekNumber || CURRENT_WEEK_NUMBER) === weekNumber &&
      s.day === day &&
      (s.status === 'published' || (includeDrafts && s.status === 'draft'))
  );

  const scheduledHoursRaw = scheduledShifts.reduce(
    (acc, s) => acc + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? weekNumber, s.department || fallbackDepartment),
    0
  );
  const scheduledHours = Math.round(scheduledHoursRaw * 10) / 10;

  if (entries.length > 0) {
    const actualRaw = entries.reduce((acc, e) => acc + (Number(e.hours) || 0), 0);
    const actualHours = Math.round(actualRaw * 10) / 10;
    return {
      day,
      hours: actualHours,
      source: 'actual',
      department: entries[0].department || scheduledShifts[0]?.department || fallbackDepartment,
      entries,
      scheduledShifts,
      scheduledHours,
      actualHours
    };
  }

  if (scheduledShifts.length > 0) {
    return {
      day,
      hours: scheduledHours,
      source: 'scheduled',
      department: scheduledShifts[0]?.department || fallbackDepartment,
      entries: [],
      scheduledShifts,
      scheduledHours,
      actualHours: null
    };
  }

  return {
    day,
    hours: 0,
    source: 'none',
    department: fallbackDepartment,
    entries: [],
    scheduledShifts: [],
    scheduledHours: 0,
    actualHours: null
  };
}

/**
 * Computes the complete per-day and per-employee effective worked hours overview for the manager.
 */
export function getManagerDailyWorkedHoursSummary(
  weekNumber: number,
  employees: Employee[],
  shifts: Shift[],
  workedHoursEntries: WorkedHoursEntry[],
  departmentFilter: 'all' | Department = 'all',
  includeDrafts = false
): ManagerWeekWorkedHoursSummary {
  const dailyTotals: ManagerDayTotals[] = Array.from({ length: 7 }, (_, day) => ({
    day,
    totalEffectiveHours: 0,
    actualSubmittedHours: 0,
    scheduledFallbackHours: 0,
    totalScheduledHours: 0,
    actualStaffCount: 0,
    scheduledFallbackStaffCount: 0,
    zaalHours: 0,
    keukenHours: 0
  }));

  // Include active staff; include manager emp1 only if they actually have shifts or worked-hours logged
  const relevantEmployees = employees.filter((emp) => {
    const hasShiftInWeek = shifts.some(
      (s) =>
        s.employeeId === emp.id &&
        (s.weekNumber || CURRENT_WEEK_NUMBER) === weekNumber &&
        (s.status === 'published' || (includeDrafts && s.status === 'draft'))
    );
    const hasWorkedInWeek = workedHoursEntries.some(
      (w) => w.employeeId === emp.id && w.weekNumber === weekNumber
    );

    if (emp.id === 'emp1' && emp.role === 'beheerder' && !hasShiftInWeek && !hasWorkedInWeek) {
      return false;
    }
    if (!emp.active && !hasShiftInWeek && !hasWorkedInWeek) {
      return false;
    }
    if (departmentFilter !== 'all' && emp.department !== departmentFilter) {
      // Allow employee if they logged/worked in filtered dept this week
      const workedInFilteredDept =
        shifts.some(
          (s) =>
            s.employeeId === emp.id &&
            (s.weekNumber || CURRENT_WEEK_NUMBER) === weekNumber &&
            s.department === departmentFilter
        ) ||
        workedHoursEntries.some(
          (w) =>
            w.employeeId === emp.id &&
            w.weekNumber === weekNumber &&
            w.department === departmentFilter
        );
      if (!workedInFilteredDept) return false;
    }
    return true;
  });

  const employeeRows: ManagerEmployeeWorkedHoursRow[] = relevantEmployees.map((emp) => {
    const days: EffectiveDayHoursResult[] = [];
    let totalEffectiveHours = 0;
    let totalScheduledHours = 0;
    let actualDaysCount = 0;
    let scheduledFallbackDaysCount = 0;

    for (let day = 0; day < 7; day++) {
      const res = getEffectiveDayWorkedHours(
        emp.id,
        weekNumber,
        day,
        shifts,
        workedHoursEntries,
        includeDrafts,
        emp.department || 'zaal'
      );

      // If filtering by department, only include hours belonging to that department when employee works cross-dept
      const matchesDept = departmentFilter === 'all' || res.department === departmentFilter;
      const effectiveH = matchesDept ? res.hours : 0;
      const scheduledH = matchesDept ? res.scheduledHours : 0;

      const dayResult: EffectiveDayHoursResult = matchesDept
        ? res
        : { ...res, hours: 0, scheduledHours: 0, source: 'none' };

      days.push(dayResult);

      totalEffectiveHours += effectiveH;
      totalScheduledHours += scheduledH;

      const dayBucket = dailyTotals[day];
      dayBucket.totalEffectiveHours += effectiveH;
      dayBucket.totalScheduledHours += scheduledH;

      if (dayResult.source === 'actual') {
        actualDaysCount += 1;
        dayBucket.actualSubmittedHours += effectiveH;
        dayBucket.actualStaffCount += 1;
      } else if (dayResult.source === 'scheduled' && effectiveH > 0) {
        scheduledFallbackDaysCount += 1;
        dayBucket.scheduledFallbackHours += effectiveH;
        dayBucket.scheduledFallbackStaffCount += 1;
      }

      if (effectiveH > 0) {
        if (dayResult.department === 'keuken') {
          dayBucket.keukenHours += effectiveH;
        } else {
          dayBucket.zaalHours += effectiveH;
        }
      }
    }

    totalEffectiveHours = Math.round(totalEffectiveHours * 10) / 10;
    totalScheduledHours = Math.round(totalScheduledHours * 10) / 10;

    return {
      employee: emp,
      days,
      totalEffectiveHours,
      totalScheduledHours,
      actualDaysCount,
      scheduledFallbackDaysCount,
      differenceHours: Math.round((totalEffectiveHours - totalScheduledHours) * 10) / 10
    };
  });

  // Round daily buckets
  dailyTotals.forEach((d) => {
    d.totalEffectiveHours = Math.round(d.totalEffectiveHours * 10) / 10;
    d.actualSubmittedHours = Math.round(d.actualSubmittedHours * 10) / 10;
    d.scheduledFallbackHours = Math.round(d.scheduledFallbackHours * 10) / 10;
    d.totalScheduledHours = Math.round(d.totalScheduledHours * 10) / 10;
    d.zaalHours = Math.round(d.zaalHours * 10) / 10;
    d.keukenHours = Math.round(d.keukenHours * 10) / 10;
  });

  const totalEffectiveHours = Math.round(
    dailyTotals.reduce((acc, d) => acc + d.totalEffectiveHours, 0) * 10
  ) / 10;
  const totalActualSubmittedHours = Math.round(
    dailyTotals.reduce((acc, d) => acc + d.actualSubmittedHours, 0) * 10
  ) / 10;
  const totalScheduledFallbackHours = Math.round(
    dailyTotals.reduce((acc, d) => acc + d.scheduledFallbackHours, 0) * 10
  ) / 10;
  const totalScheduledHours = Math.round(
    dailyTotals.reduce((acc, d) => acc + d.totalScheduledHours, 0) * 10
  ) / 10;
  const actualSubmissionsCount = dailyTotals.reduce((acc, d) => acc + d.actualStaffCount, 0);
  const scheduledFallbackCount = dailyTotals.reduce((acc, d) => acc + d.scheduledFallbackStaffCount, 0);

  return {
    weekNumber,
    dailyTotals,
    employeeRows,
    totalEffectiveHours,
    totalActualSubmittedHours,
    totalScheduledFallbackHours,
    totalScheduledHours,
    actualSubmissionsCount,
    scheduledFallbackCount,
    differenceHours: Math.round((totalEffectiveHours - totalScheduledHours) * 10) / 10
  };
}
