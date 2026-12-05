import { Department, Employee, Notice, Shift } from '../types';

/**
 * Resolves the department ('keuken' | 'zaal' | 'all') a Notice belongs to.
 * Uses explicit `notice.department` when set, and falls back to linked shift,
 * target employee, or bilingual keyword matching for legacy notices.
 */
export function resolveNoticeDepartment(
  notice: Notice,
  shifts: Shift[] = [],
  employees: Employee[] = []
): Department | 'all' {
  if (notice.department === 'keuken' || notice.department === 'zaal' || notice.department === 'all') {
    return notice.department;
  }

  if (notice.shiftId) {
    const linkedShift = shifts.find((s) => s.id === notice.shiftId);
    if (linkedShift?.department) {
      return linkedShift.department;
    }
  }

  if (notice.targetEmployeeId) {
    const linkedEmp = employees.find((e) => e.id === notice.targetEmployeeId);
    if (linkedEmp?.department) {
      return linkedEmp.department;
    }
  }

  const text = `${notice.title || ''} ${notice.content || ''}`.toLowerCase();
  const mentionsKeuken = text.includes('keuken') || text.includes('kitchen') || text.includes('🍳');
  const mentionsZaal = text.includes('zaal') || text.includes('dining') || text.includes('🍽️');

  if (mentionsKeuken && !mentionsZaal) {
    return 'keuken';
  }
  if (mentionsZaal && !mentionsKeuken) {
    return 'zaal';
  }

  return 'all';
}

/**
 * Strict filter for kitchen-only dashboards and kitchen views:
 * returns true only for notices associated with the 'keuken' department.
 */
export function isKitchenRelatedNotice(
  notice: Notice,
  shifts: Shift[] = [],
  employees: Employee[] = []
): boolean {
  return resolveNoticeDepartment(notice, shifts, employees) === 'keuken';
}

/**
 * Matches a notice against a user-selected department filter.
 * - 'all': shows all notices (excluding nothing)
 * - 'keuken': strictly kitchen-related notices
 * - 'zaal': zaal-specific or general ('all') notices
 */
export function doesNoticeMatchDepartmentFilter(
  notice: Notice,
  filter: 'all' | Department,
  shifts: Shift[] = [],
  employees: Employee[] = []
): boolean {
  if (filter === 'all') return true;
  const resolved = resolveNoticeDepartment(notice, shifts, employees);
  if (filter === 'keuken') {
    return resolved === 'keuken';
  }
  return resolved === 'zaal' || resolved === 'all';
}

export const NOTICE_RETENTION_DAYS = 14; // 2 weken

/**
 * Parses a notice date string ('YYYY-MM-DD', ISO timestamp, or 'DD-MM-YYYY' / 'DD/MM/YYYY')
 * into a local calendar midnight timestamp (ms). Returns null if invalid.
 */
export function parseNoticeDateMs(dateStr?: string): number | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    const dt = new Date(y, m - 1, d);
    if (!isNaN(dt.getTime()) && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
      return dt.getTime();
    }
  }

  const euMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (euMatch) {
    const d = Number(euMatch[1]);
    const m = Number(euMatch[2]);
    const y = Number(euMatch[3]);
    const dt = new Date(y, m - 1, d);
    if (!isNaN(dt.getTime()) && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
      return dt.getTime();
    }
  }

  const parsed = Date.parse(trimmed);
  if (!isNaN(parsed)) {
    const dt = new Date(parsed);
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  }

  return null;
}

/**
 * Returns true when a notice is at least `retentionDays` (default: 14 days / 2 weeks) old.
 * Fails safe (returns false) when the date cannot be parsed.
 */
export function isNoticeExpired(
  notice: Notice,
  referenceDate: Date = new Date(),
  retentionDays: number = NOTICE_RETENTION_DAYS
): boolean {
  const noticeDayMs = parseNoticeDateMs(notice?.date);
  if (noticeDayMs === null) return false;
  const todayMidnightMs = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime();
  const ageDays = Math.round((todayMidnightMs - noticeDayMs) / 86400000);
  return ageDays >= retentionDays;
}

/**
 * Filters out notices that are 2 weeks (14 days) or older.
 */
export function pruneExpiredNotices(
  notices: Notice[],
  referenceDate: Date = new Date(),
  retentionDays: number = NOTICE_RETENTION_DAYS
): { activeNotices: Notice[]; removedNotices: Notice[]; removedCount: number } {
  if (!Array.isArray(notices)) {
    return { activeNotices: [], removedNotices: [], removedCount: 0 };
  }
  const activeNotices: Notice[] = [];
  const removedNotices: Notice[] = [];

  for (const n of notices) {
    if (!n) continue;
    if (isNoticeExpired(n, referenceDate, retentionDays)) {
      removedNotices.push(n);
    } else {
      activeNotices.push(n);
    }
  }

  return {
    activeNotices,
    removedNotices,
    removedCount: removedNotices.length
  };
}

