import { Department, Employee, ScheduleBackup, Shift } from '../types';
import {
  CURRENT_WEEK_INFO,
  CURRENT_WEEK_NUMBER,
  DAYS_FULL_NL,
  MONTHS_NL,
  MONTHS_SHORT_NL,
  SPECIAL_DAYS_LIST,
  SPECIAL_DAYS_WEEK_NUMBER,
  getCurrentISOWeek,
  getDateOfISOWeek,
  getDayDateInfo,
  getISOYearForWeek
} from './weekUtils';
import { formatShiftRangeDisplay } from './i18n';

export interface LastScheduledInfo {
  employeeId: string;
  isoDate: string; // YYYY-MM-DD
  timestamp: number; // UTC midnight ms
  weekNumber: number;
  day: number;
  startTime: string;
  endTime: string;
  department: Department;
  dayLabel: string; // bijv. "Zaterdag 28 november 2026"
  shortLabel: string; // bijv. "Zaterdag 28 nov (W48)"
  fullLabel: string;
  source?: 'shift' | 'manual';
}

const MEMORY_STORAGE_KEY = 'cafe_last_scheduled_memory';

function getLocalTodayIso(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function resolveShiftYear(
  weekNumber: number,
  backupCreatedAt?: number,
  referenceDate: Date = new Date()
): number {
  if (backupCreatedAt) {
    const bd = new Date(backupCreatedAt);
    const bYear = bd.getUTCFullYear();
    const bMonth = bd.getUTCMonth(); // 0..11
    if (bMonth >= 9 && weekNumber <= 12) return bYear + 1;
    if (bMonth <= 2 && weekNumber >= 42) return bYear - 1;
    return bYear;
  }

  const refYear = referenceDate.getFullYear();
  if (CURRENT_WEEK_NUMBER <= 12 && weekNumber >= 42) {
    return refYear - 1;
  }
  return getISOYearForWeek(weekNumber, CURRENT_WEEK_INFO.year, CURRENT_WEEK_NUMBER);
}

export function buildManualLastScheduledRecord(
  employeeId: string,
  isoDate: string,
  department: Department = 'zaal'
): LastScheduledInfo | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    return null;
  }
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const dayOfMonth = Number(dStr);
  const utcDate = new Date(Date.UTC(year, monthIdx, dayOfMonth));
  if (
    Number.isNaN(utcDate.getTime()) ||
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== monthIdx ||
    utcDate.getUTCDate() !== dayOfMonth
  ) {
    return null;
  }

  const dayIndex = (utcDate.getUTCDay() + 6) % 7; // 0 = Ma .. 6 = Zo
  const { week } = getCurrentISOWeek(new Date(year, monthIdx, dayOfMonth));
  const dayFull = DAYS_FULL_NL[dayIndex] || '';
  const monthShort = MONTHS_SHORT_NL[monthIdx] || '';
  const monthFull = MONTHS_NL[monthIdx] || '';

  return {
    employeeId,
    isoDate,
    timestamp: utcDate.getTime(),
    weekNumber: week,
    day: dayIndex,
    startTime: '',
    endTime: '',
    department,
    dayLabel: `${dayFull} ${dayOfMonth} ${monthFull} ${year}`,
    shortLabel: `${dayFull} ${dayOfMonth} ${monthShort} (W${week})`,
    fullLabel: `${dayFull} ${dayOfMonth} ${monthFull} ${year} (Week ${week}) • Zelf ingevuld`,
    source: 'manual'
  };
}

function buildLastScheduledRecord(
  shift: Shift,
  backupCreatedAt?: number,
  referenceDate: Date = new Date()
): LastScheduledInfo | null {
  if (!shift || !shift.employeeId || shift.employeeId === 'open_shift' || shift.isOpenShift) {
    return null;
  }
  if (shift.status === 'draft') {
    return null;
  }
  if (typeof shift.day !== 'number' || Number.isNaN(shift.day)) {
    return null;
  }

  const weekNumber = shift.weekNumber || CURRENT_WEEK_NUMBER;

  if (weekNumber === SPECIAL_DAYS_WEEK_NUMBER) {
    const sp = SPECIAL_DAYS_LIST[shift.day];
    if (!sp) return null;
    const ts = Date.parse(`${sp.isoDate}T00:00:00Z`);
    const deptLabel = shift.department === 'keuken' ? 'Keuken' : 'Zaal';
    const spDate = new Date(`${sp.isoDate}T00:00:00Z`);
    const spDayIdx = Number.isNaN(spDate.getTime()) ? 0 : (spDate.getUTCDay() + 6) % 7;
    const spDayFull = DAYS_FULL_NL[spDayIdx] || '';
    return {
      employeeId: shift.employeeId,
      isoDate: sp.isoDate,
      timestamp: Number.isNaN(ts) ? 0 : ts,
      weekNumber,
      day: shift.day,
      startTime: shift.startTime,
      endTime: shift.endTime,
      department: shift.department || 'zaal',
      dayLabel: sp.dayNameFull,
      shortLabel: `${spDayFull} ${sp.shortDate} (${sp.title})`,
      fullLabel: `${sp.dayNameFull} • ${formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shift.department || 'zaal')} (${deptLabel})`,
      source: 'shift'
    };
  }

  if (weekNumber < 1 || weekNumber > 53 || shift.day < 0 || shift.day > 6) {
    return null;
  }

  const resolvedYear = resolveShiftYear(weekNumber, backupCreatedAt, referenceDate);
  const mon = getDateOfISOWeek(weekNumber, resolvedYear);
  const shiftDate = new Date(mon.getTime() + shift.day * 86400000);
  const isoDate = shiftDate.toISOString().slice(0, 10);
  const dayInfo = getDayDateInfo(weekNumber, shift.day, resolvedYear);
  const deptLabel = shift.department === 'keuken' ? 'Keuken' : 'Zaal';

  return {
    employeeId: shift.employeeId,
    isoDate,
    timestamp: shiftDate.getTime(),
    weekNumber,
    day: shift.day,
    startTime: shift.startTime,
    endTime: shift.endTime,
    department: shift.department || 'zaal',
    dayLabel: `${dayInfo.dayNameFull} ${dayInfo.fullDate}`,
    shortLabel: `${dayInfo.dayNameFull} ${dayInfo.shortDate} (W${weekNumber})`,
    fullLabel: `${dayInfo.dayNameFull} ${dayInfo.fullDate} (Week ${weekNumber}) • ${formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shift.department || 'zaal')} (${deptLabel})`,
    source: 'shift'
  };
}

export function loadRememberedLastScheduled(): Record<string, LastScheduledInfo> {
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, LastScheduledInfo>;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function saveRememberedLastScheduled(map: Record<string, LastScheduledInfo>): void {
  try {
    localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function isCandidateNewer(candidate: LastScheduledInfo, current?: LastScheduledInfo): boolean {
  if (!current) return true;
  if (candidate.isoDate !== current.isoDate) {
    return candidate.isoDate > current.isoDate;
  }
  return (candidate.startTime || '') > (current.startTime || '');
}

/**
 * Looks back across active shifts, historical schedule backups, remembered shift history,
 * and manually entered dates on Employee profiles to find the most recent scheduled day.
 * If no scheduled shift or manual date is found for an employee, that employee is omitted (left blank/open).
 */
export function computeLastScheduledMap(
  employees: Employee[],
  activeShifts: Shift[],
  scheduleBackups: ScheduleBackup[] = [],
  referenceDate: Date = new Date()
): Record<string, LastScheduledInfo> {
  const todayIso = getLocalTodayIso(referenceDate);
  const safeEmployees = Array.isArray(employees) ? employees : [];
  const safeActiveShifts = Array.isArray(activeShifts) ? activeShifts : [];
  const safeBackups = Array.isArray(scheduleBackups) ? scheduleBackups : [];
  const validEmployeeIds = new Set(safeEmployees.filter(e => e && e.id).map(e => e.id));
  const shiftResult: Record<string, LastScheduledInfo> = {};

  // 1. Seed from remembered past shift records in localStorage (only valid employees and <= today)
  const remembered = loadRememberedLastScheduled();
  Object.values(remembered).forEach((rec) => {
    if (
      rec &&
      rec.employeeId &&
      rec.source !== 'manual' &&
      validEmployeeIds.has(rec.employeeId) &&
      rec.isoDate &&
      rec.isoDate <= todayIso
    ) {
      if (isCandidateNewer(rec, shiftResult[rec.employeeId])) {
        // Ensure dayLabel & full day name exist even if cached from an older format
        const normalizedDayLabel = rec.dayLabel || buildManualLastScheduledRecord(rec.employeeId, rec.isoDate, rec.department)?.dayLabel || rec.shortLabel || rec.isoDate;
        const normalizedShort = rec.shortLabel?.includes('(') && DAYS_FULL_NL.some(d => (rec.shortLabel || '').startsWith(d))
          ? rec.shortLabel
          : (buildManualLastScheduledRecord(rec.employeeId, rec.isoDate, rec.department)?.shortLabel || rec.shortLabel || rec.isoDate);
        shiftResult[rec.employeeId] = {
          ...rec,
          dayLabel: normalizedDayLabel,
          shortLabel: normalizedShort,
          fullLabel: rec.fullLabel || normalizedDayLabel,
          source: 'shift'
        };
      }
    }
  });

  // 2. Look back through all old schedule backups
  safeBackups.forEach((backup) => {
    if (!backup || !Array.isArray(backup.shifts)) return;
    backup.shifts.forEach((sh) => {
      if (!sh || !sh.employeeId || !validEmployeeIds.has(sh.employeeId)) return;
      const rec = buildLastScheduledRecord(sh, backup.createdAt, referenceDate);
      if (!rec || rec.isoDate > todayIso) return;
      if (isCandidateNewer(rec, shiftResult[sh.employeeId])) {
        shiftResult[sh.employeeId] = rec;
      }
    });
  });

  // 3. Check all active shifts (which also retain past weeks & earlier days of current week)
  safeActiveShifts.forEach((sh) => {
    if (!sh || !sh.employeeId || !validEmployeeIds.has(sh.employeeId)) return;
    const rec = buildLastScheduledRecord(sh, undefined, referenceDate);
    if (!rec || rec.isoDate > todayIso) return;
    if (isCandidateNewer(rec, shiftResult[sh.employeeId])) {
      shiftResult[sh.employeeId] = rec;
    }
  });

  // Persist shift-based discoveries in localStorage memory (without manual overrides)
  if (Object.keys(shiftResult).length > 0) {
    saveRememberedLastScheduled(shiftResult);
  }

  // 4. Merge manually entered dates from Employee records (stored in Firestore)
  const result: Record<string, LastScheduledInfo> = { ...shiftResult };
  safeEmployees.forEach((emp) => {
    if (!emp || !emp.id || !emp.manualLastScheduledDate) return;
    const manualRec = buildManualLastScheduledRecord(
      emp.id,
      emp.manualLastScheduledDate,
      emp.department || 'zaal'
    );
    if (!manualRec) return;
    if (isCandidateNewer(manualRec, result[emp.id])) {
      result[emp.id] = manualRec;
    }
  });

  return result;
}

const DAYS_FULL_EN_LS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS_EN_LS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const MONTHS_SHORT_EN_LS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatLastScheduledLabels(
  info?: LastScheduledInfo | null,
  lang: 'nl' | 'en' = 'nl'
): { dayLabel: string; shortLabel: string; fullLabel: string } | null {
  if (!info || (!info.dayLabel && !info.shortLabel && !info.isoDate)) {
    return null;
  }

  const fallbackDay = info.dayLabel || info.shortLabel || info.isoDate || '';
  const fallbackShort = info.shortLabel || fallbackDay;
  const fallbackFull = info.fullLabel || fallbackDay;

  if (lang === 'nl') {
    return {
      dayLabel: fallbackDay,
      shortLabel: fallbackShort,
      fullLabel: fallbackFull
    };
  }
  const parts = (info.isoDate || '').split('-');
  if (parts.length !== 3) {
    return { dayLabel: fallbackDay, shortLabel: fallbackShort, fullLabel: fallbackFull };
  }
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const dayOfMonth = Number(parts[2]);
  const utc = new Date(Date.UTC(year, monthIdx, dayOfMonth));
  if (Number.isNaN(utc.getTime())) {
    return { dayLabel: fallbackDay, shortLabel: fallbackShort, fullLabel: fallbackFull };
  }
  const dayIdx = (utc.getUTCDay() + 6) % 7;
  const dayFull = DAYS_FULL_EN_LS[dayIdx] || '';
  const mFull = MONTHS_EN_LS[monthIdx] || '';
  const mShort = MONTHS_SHORT_EN_LS[monthIdx] || '';
  const deptEn = info.department === 'keuken' ? 'Kitchen' : 'Front of House';
  const wkNum = info.weekNumber || CURRENT_WEEK_NUMBER;
  const dayLabel = `${dayFull}, ${mFull} ${dayOfMonth}, ${year}`;
  const shortLabel = `${dayFull} ${dayOfMonth} ${mShort} (W${wkNum})`;
  const fullLabel = info.source === 'manual'
    ? `${dayLabel} (Week ${wkNum}) • Manually entered`
    : `${dayLabel} (Week ${wkNum}) • ${info.startTime || ''} - ${info.endTime || ''} (${deptEn})`;
  return { dayLabel, shortLabel, fullLabel };
}
