import { Shift } from '../types';
import {
  CURRENT_WEEK_NUMBER,
  SPECIAL_DAYS_WEEK_NUMBER,
  getDateOfISOWeek,
  getISOYearForWeek
} from './weekUtils';

/**
 * Checks whether a timestamp falls within the calendar week (Monday 00:00 local time
 * through Sunday 23:59:59.999 local time) of the given ISO week number.
 */
export function isTimestampDuringWeek(
  weekNumber: number | undefined,
  timestamp: number = Date.now()
): boolean {
  const wk = weekNumber || CURRENT_WEEK_NUMBER;
  if (wk === SPECIAL_DAYS_WEEK_NUMBER) {
    return false;
  }

  const isoYear = getISOYearForWeek(wk);
  const mondayUtc = getDateOfISOWeek(wk, isoYear);
  const mondayLocal = new Date(
    mondayUtc.getUTCFullYear(),
    mondayUtc.getUTCMonth(),
    mondayUtc.getUTCDate(),
    0,
    0,
    0,
    0
  );
  const nextMondayLocal = new Date(
    mondayUtc.getUTCFullYear(),
    mondayUtc.getUTCMonth(),
    mondayUtc.getUTCDate() + 7,
    0,
    0,
    0,
    0
  );

  return timestamp >= mondayLocal.getTime() && timestamp < nextMondayLocal.getTime();
}

/**
 * Returns true if this shift was explicitly flagged as modified/added during its active week.
 */
export function isShiftModifiedDuringWeek(shift?: Pick<Shift, 'modifiedDuringWeek'> | null): boolean {
  return Boolean(shift?.modifiedDuringWeek);
}

/**
 * Builds a concise human-readable Dutch summary for a mid-week shift modification.
 */
export function buildMidWeekChangeSummary(params: {
  empChanged?: boolean;
  dayChanged?: boolean;
  timeChanged?: boolean;
  deptChanged?: boolean;
  notesChanged?: boolean;
  isNew?: boolean;
}): string {
  if (params.isNew) return 'Nieuw tijdens week';
  const parts: string[] = [];
  if (params.empChanged) parts.push('Medewerker gewijzigd');
  if (params.dayChanged) parts.push('Dag gewijzigd');
  if (params.timeChanged) parts.push('Uren aangepast');
  if (params.deptChanged) parts.push('Afdeling gewijzigd');
  if (params.notesChanged && parts.length === 0) parts.push('Opmerking aangepast');
  return parts.length > 0 ? parts.join(' · ') : 'Gewijzigd tijdens week';
}
