import { Department, Employee, Shift } from '../types';
import {
  CURRENT_WEEK_NUMBER,
  SPECIAL_DAYS_LIST,
  SPECIAL_DAYS_WEEK_NUMBER,
  getDateOfISOWeek,
  getISOYearForWeek,
  isKitchenEarlyCloseDay
} from './weekUtils';

export const KITCHEN_FULL_DAY_HOURS = 13;
export const KITCHEN_DEFAULT_END_HOUR = 23;

/**
 * Checks whether a startTime represents a full-day ("Open" / "De hele dag") shift.
 */
export function isFullDayStartTime(startTime?: string): boolean {
  const lower = (startTime || '').trim().toLowerCase();
  return (
    lower.startsWith('open') ||
    lower === 'de hele dag' ||
    lower === 'hele dag' ||
    lower === 'the whole day' ||
    lower === 'whole day'
  );
}

/**
 * Calculates exact age in full years based on ISO birthDate (YYYY-MM-DD or parseable date string).
 * Returns null if birthDate is invalid or absent.
 */
export function calculateAge(birthDate?: string | null, referenceDate: Date = new Date()): number | null {
  if (!birthDate || !birthDate.trim()) return null;
  const parsed = new Date(birthDate);
  if (isNaN(parsed.getTime())) return null;

  let age = referenceDate.getFullYear() - parsed.getFullYear();
  const monthDiff = referenceDate.getMonth() - parsed.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < parsed.getDate())) {
    age--;
  }
  return age >= 0 && age < 120 ? age : null;
}

/**
 * Formats birthDate (YYYY-MM-DD) to a friendly Dutch date format (e.g. "14/05/2008").
 */
export function formatBirthDate(birthDate?: string | null): string {
  if (!birthDate || !birthDate.trim()) return '';
  const parsed = new Date(birthDate);
  if (isNaN(parsed.getTime())) return birthDate;
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Checks whether an employee is a student.
 */
export function isStudent(employee?: { statuut?: string } | null): boolean {
  if (!employee) return false;
  return (employee.statuut || '').toLowerCase() === 'student';
}

/**
 * Checks whether an employee works under the Belgian Horeca "Extra" (gelegenheidsarbeider) statuut.
 */
export function isExtraEmployee(employee?: { statuut?: string } | null): boolean {
  if (!employee) return false;
  return (employee.statuut || '').trim().toLowerCase() === 'extra';
}

/**
 * Checks whether a student is missing a required birthDate.
 */
export function isStudentMissingBirthDate(employee?: { statuut?: string; birthDate?: string } | null): boolean {
  if (!employee) return false;
  return isStudent(employee) && (!employee.birthDate || !employee.birthDate.trim());
}

/**
 * Checks whether an employee is a minor student (< 18 years old).
 */
export function isMinorStudent(
  employee?: { statuut?: string; birthDate?: string } | null,
  referenceDate: Date = new Date()
): boolean {
  if (!employee || !isStudent(employee)) return false;
  if (!employee.birthDate) return false;
  const age = calculateAge(employee.birthDate, referenceDate);
  return age !== null && age < 18;
}

/**
 * Helper to convert standard time strings to decimal hours (0.0 to 28.0 for night shifts).
 * Resolves 'Open', 'Sluit', 'Hulpsluit' into realistic hours.
 *
 * Bedrijfsnormen Café In De Molen:
 * - Sluitingsuren:
 *   - Maandag t/m Donderdag (weekdagen): tot 01u00 (25.0)
 *   - Vrijdag en Zaterdag: tot 02u00 (26.0)
 *   - Zondag en Feestdagen: tot 0u00 (24.0)
 * - Hulpsluit: stopt meestal om 0u00 (24.0).
 */
export function timeStringToDecimalHours(
  timeStr: string,
  isEnd = false,
  day = 0,
  notes?: string,
  weekNumber?: number
): number {
  if (!timeStr) return isEnd ? 23.0 : 11.5;
  const lower = timeStr.trim().toLowerCase();
  const notesLower = (notes || '').trim().toLowerCase();

  // Special named tags (e.g. 'Open', 'Open (11u30)', 'Open (10u00)')
  if (lower.startsWith('open')) {
    if (lower.includes('10u00') || lower.includes('10:00')) return 10.0;
    if (lower.includes('11u30') || lower.includes('11:30')) return 11.5;
    if (weekNumber === SPECIAL_DAYS_WEEK_NUMBER) {
      return day === 6 ? 11.5 : 10.0;
    }
    // Sunday opens at 10:00, other days at 11:30
    return day === 6 ? 10.0 : 11.5;
  }

  // Hulpsluit: stopt meestal om 0u00 (24.0)
  const isHulpsluit = lower === 'hulpsluit' || lower.startsWith('hulp') || (isEnd && notesLower.includes('hulpsluit'));
  if (isHulpsluit) {
    return 24.0;
  }

  // Sluit: weekdagen tot 01u00, vr/za tot 02u00, zon- en feestdagen tot 0u00
  const isSluit =
    lower === 'sluit' ||
    lower.startsWith('sluit') ||
    (isEnd && !isHulpsluit && notesLower.includes('sluit'));
  if (isSluit) {
    return getSluitActualEndTime(day, weekNumber).decimalHours;
  }

  // Parse strings like "9u30", "11:00", "11:30", "11u30", "vanaf 16u00", "16:00", "01:00", "0u00", "23u00"
  const match = lower.match(/^(?:vanaf|va\.?|from)?\s*(\d{1,2})[:uh\.]?(\d{2})?/);
  if (match) {
    const hours = parseInt(match[1], 10);
    const minutes = match[2] ? parseInt(match[2], 10) : 0;
    const decimal = hours + minutes / 60;

    // If it's an end time and in early morning (0:00 - 6:00), it's post-midnight (+24h)
    if (isEnd && hours >= 0 && hours <= 6) {
      return decimal + 24;
    }
    return decimal;
  }

  return isEnd ? 23.0 : 11.5;
}

/**
 * Sluitingstijden Café In De Molen:
 * - Weekdagen (Maandag t/m Donderdag, 0..3): 01u00
 * - Vrijdag en Zaterdag (4..5): 02u00
 * - Zondag (6) en Feestdagen: 0u00 (uitgezonderd Kerstavond/Oudejaarsavond 17u00)
 */
export function getOfficialClosingTime(
  day = 0,
  weekNumber?: number
): { timeStr: string; decimalHours: number } {
  if (weekNumber === SPECIAL_DAYS_WEEK_NUMBER) {
    if (day === 2 || day === 4) {
      return { timeStr: '17u00', decimalHours: 17.0 };
    }
    if (day === 6) {
      return { timeStr: '02u00', decimalHours: 26.0 };
    }
    return { timeStr: '0u00', decimalHours: 24.0 };
  }
  if (day === 4 || day === 5) return { timeStr: '02u00', decimalHours: 26.0 };
  if (day === 6) return { timeStr: '0u00', decimalHours: 24.0 };
  return { timeStr: '01u00', decimalHours: 25.0 };
}

/**
 * Berekende eindtijd voor de Sluit-rol:
 * - Weekdagen (Ma t/m Do): 01u00 (25.0)
 * - Vrijdag en Zaterdag: 02u00 (26.0)
 * - Zondag en Feestdagen: 0u00 (24.0)
 */
export function getSluitActualEndTime(
  day = 0,
  weekNumber?: number
): { timeStr: string; decimalHours: number } {
  return getOfficialClosingTime(day, weekNumber);
}

/**
 * Berekende eindtijd voor de Hulpsluit-rol:
 * Hulpsluit stopt meestal om 0u00 (24.0)
 */
export function getHulpsluitActualEndTime(_day = 0): { timeStr: string; decimalHours: number } {
  return { timeStr: '0u00', decimalHours: 24.0 };
}

/**
 * Geeft gedetailleerde toelichting op de urenberekening voor een shift
 */
export function getShiftTimingDetails(
  shift: {
    startTime: string;
    endTime: string;
    day?: number;
    notes?: string;
    weekNumber?: number;
    department?: Department;
  },
  lang: 'nl' | 'en' = 'nl'
): {
  isSluit: boolean;
  isHulpsluit: boolean;
  calculatedEndTimeStr: string;
  durationHours: number;
  badgeLabel?: string;
  explanation?: string;
} {
  const day = shift.day !== undefined ? shift.day : 0;
  const lowerEnd = (shift.endTime || '').trim().toLowerCase();
  const notesLower = (shift.notes || '').trim().toLowerCase();

  const durationHours = calculateShiftDurationHours(
    shift.startTime,
    shift.endTime,
    day,
    shift.notes,
    shift.weekNumber,
    shift.department
  );

  if (shift.department === 'keuken') {
    const explicitEnd = (shift.endTime || '').trim();
    const isEarlyClose15 =
      shift.weekNumber !== undefined && isKitchenEarlyCloseDay(shift.weekNumber, day);

    if (explicitEnd) {
      return {
        isSluit: false,
        isHulpsluit: false,
        calculatedEndTimeStr: explicitEnd,
        durationHours,
        badgeLabel: isEarlyClose15
          ? lang === 'en'
            ? `Kitchen closes ${explicitEnd}`
            : `Keuken sluit ${explicitEnd}`
          : undefined,
        explanation:
          lang === 'en'
            ? `Kitchen shift ends at ${explicitEnd}.`
            : `Keukenshift eindigt om ${explicitEnd}.`
      };
    }

    if (isEarlyClose15) {
      return {
        isSluit: false,
        isHulpsluit: false,
        calculatedEndTimeStr: lang === 'en' ? '15:00' : '15u00',
        durationHours,
        badgeLabel: lang === 'en' ? 'Kitchen closes 15:00' : 'Keuken sluit 15u00',
        explanation:
          lang === 'en'
            ? 'Kitchen closes at 15:00 on 24/12 & 31/12.'
            : 'De keuken sluit op 24/12 en 31/12 om 15u00.'
      };
    }

    if (isFullDayStartTime(shift.startTime)) {
      return {
        isSluit: false,
        isHulpsluit: false,
        calculatedEndTimeStr: '',
        durationHours: KITCHEN_FULL_DAY_HOURS,
        badgeLabel: lang === 'en' ? '~13h (Full day)' : '~13u (De hele dag)',
        explanation:
          lang === 'en'
            ? 'Kitchen full day counts as approximately 13 hours.'
            : 'Een volledige dag in de keuken telt voor ongeveer 13 uur.'
      };
    }
    return {
      isSluit: false,
      isHulpsluit: false,
      calculatedEndTimeStr: '',
      durationHours,
      explanation:
        lang === 'en'
          ? 'Estimated using average 23:00 kitchen end time.'
          : 'Berekend met gemiddeld einduur van 23u00 voor de keuken.'
    };
  }

  const isHulpsluit = lowerEnd === 'hulpsluit' || lowerEnd.startsWith('hulp') || notesLower.includes('hulpsluit');
  const isSluit = !isHulpsluit && (lowerEnd === 'sluit' || lowerEnd.startsWith('sluit') || notesLower.includes('sluit'));

  if (isHulpsluit) {
    return {
      isSluit: false,
      isHulpsluit: true,
      calculatedEndTimeStr: lang === 'en' ? '00:00' : '0u00',
      durationHours,
      badgeLabel: lang === 'en' ? 'Pre-close (until 00:00)' : 'Hulpsluit (tot 0u00)',
      explanation: lang === 'en' ? 'Pre-close finishes at 00:00' : 'Hulpsluit stopt om 0u00'
    };
  }

  if (isSluit) {
    const sluitInfo = getSluitActualEndTime(day, shift.weekNumber);
    const displayEnd = lang === 'en' ? sluitInfo.timeStr.replace(/(\d+)u(\d{2})/, (_, h, m) => `${String(h).padStart(2, '0')}:${m}`) : sluitInfo.timeStr;
    return {
      isSluit: true,
      isHulpsluit: false,
      calculatedEndTimeStr: displayEnd,
      durationHours,
      badgeLabel: lang === 'en' ? `Close (${displayEnd})` : `Sluit (${sluitInfo.timeStr})`,
      explanation: lang === 'en' ? `Closing shift: closes at ${displayEnd}` : `Sluitdienst: café sluit om ${sluitInfo.timeStr}`
    };
  }

  return {
    isSluit: false,
    isHulpsluit: false,
    calculatedEndTimeStr: shift.endTime,
    durationHours
  };
}

/**
 * Calculates duration of a shift in hours.
 * For kitchen staff ('keuken'):
 * - A full-day shift ('Open' / 'De hele dag') counts as ~13 hours.
 * - Regular shifts without an explicit end time use an average 23:00 end time.
 */
export function calculateShiftDurationHours(
  startTime: string,
  endTime: string,
  day = 0,
  notes?: string,
  weekNumber?: number,
  department?: Department
): number {
  if (department === 'keuken') {
    const hasExplicitEnd = Boolean(endTime && endTime.trim());
    const isEarlyClose15 =
      weekNumber !== undefined && isKitchenEarlyCloseDay(weekNumber, day);

    if (isFullDayStartTime(startTime) && !hasExplicitEnd && !isEarlyClose15) {
      return KITCHEN_FULL_DAY_HOURS;
    }

    const startLower = (startTime || '').trim().toLowerCase();
    const start =
      isFullDayStartTime(startTime) && isEarlyClose15 && !startLower.includes('11')
        ? 10.0
        : timeStringToDecimalHours(startTime, false, day, notes, weekNumber);

    let end = hasExplicitEnd
      ? timeStringToDecimalHours(endTime, true, day, notes, weekNumber)
      : isEarlyClose15
        ? 15.0
        : KITCHEN_DEFAULT_END_HOUR;

    if (end < start) {
      if (hasExplicitEnd) {
        end += 24;
      } else {
        end = start;
      }
    }

    return Math.round((end - start) * 10) / 10;
  }

  if (!endTime || !endTime.trim()) return 0;
  const start = timeStringToDecimalHours(startTime, false, day, notes, weekNumber);
  let end = timeStringToDecimalHours(endTime, true, day, notes, weekNumber);

  if (end < start) {
    end += 24;
  }

  const diff = end - start;
  return Math.round(diff * 10) / 10;
}

/**
 * Checks if a given end time extends past 23:00.
 * Belgian labor law for minors (<18): no work past 23:00.
 */
export function isShiftEndingAfter23(endTime: string, day = 0, notes?: string, weekNumber?: number): boolean {
  if (!endTime) return false;
  const lower = endTime.trim().toLowerCase();
  const notesLower = (notes || '').trim().toLowerCase();

  // 'Sluit' and 'Hulpsluit' are always past 23:00 in In De Molen (closing is 01:00, 02:00, or 00:00)
  if (
    lower === 'sluit' ||
    lower.startsWith('sluit') ||
    lower === 'hulpsluit' ||
    notesLower.includes('sluit') ||
    notesLower.includes('hulpsluit')
  ) {
    return true;
  }

  const dec = timeStringToDecimalHours(endTime, true, day, notes, weekNumber);
  // 23:00 is 23.0. Anything > 23.0 (e.g. 23:15, 23:30 = 23.5, 00:00 = 24.0, 01:00 = 25.0) is after 23:00!
  return dec > 23.0;
}

export interface MinorShiftValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
  isMinor: boolean;
  age: number | null;
  shiftHours: number;
}

/**
 * Validates a planned shift against the youth labor law rules:
 * 1. Under-18 students may NOT work after 23:00.
 * 2. Under-18 students may NOT work more than 8 hours per day.
 */
export function validateMinorShift(
  employee?: Employee | null,
  shift?: { startTime?: string; endTime?: string; day?: number; notes?: string; weekNumber?: number; department?: Department },
  existingShiftsOnSameDay: Shift[] = [],
  currentShiftId?: string,
  lang: 'nl' | 'en' = 'nl'
): MinorShiftValidationResult {
  const startTime = shift?.startTime || '16u00';
  const effectiveDept = shift?.department || employee?.department;
  const endTime = effectiveDept === 'keuken' ? '' : (shift?.endTime || '');
  const day = shift?.day !== undefined ? shift.day : 0;
  const shiftHours = calculateShiftDurationHours(startTime, endTime, day, shift?.notes, shift?.weekNumber, effectiveDept);

  if (!employee) {
    return { valid: true, isMinor: false, age: null, shiftHours };
  }

  // Only applies to students
  if (!isStudent(employee)) {
    return { valid: true, isMinor: false, age: null, shiftHours };
  }

  // Check if birthDate is missing
  if (!employee.birthDate || !employee.birthDate.trim()) {
    return {
      valid: true,
      isMinor: false,
      age: null,
      shiftHours,
      warning: lang === 'en'
        ? `⚠️ Note: ${employee.name} is a student without a birth date entered yet. Add their birth date to verify minor (<18) rules.`
        : `⚠️ Let op: ${employee.name} is student maar heeft nog geen geboortedatum ingevuld. Voer de geboortedatum in om te controleren of de student minderjarig (<18) is.`
    };
  }

  const age = calculateAge(employee.birthDate);
  if (age === null || age >= 18) {
    return { valid: true, isMinor: false, age, shiftHours };
  }

  // --- MINOR STUDENT RESTRICTIONS (Age < 18) ---

  // 1. Restriction: May not work after 23:00
  if (isShiftEndingAfter23(endTime, day, shift?.notes, shift?.weekNumber)) {
    return {
      valid: false,
      isMinor: true,
      age,
      shiftHours,
      error: lang === 'en'
        ? `Legal restriction: ${employee.name} is ${age} (< 18) and is not allowed to work after 23:00 (selected end time: ${endTime}).`
        : `Wettelijke overtreding: ${employee.name} is ${age} jaar (< 18) en mag volgens het arbeidsrecht niet werken na 23u00 (gekozen eindtijd: ${endTime}).`
    };
  }

  // 2. Restriction: May not work more than 8 hours per day (not enforced in kitchen planner)
  if (effectiveDept !== 'keuken') {
    if (shiftHours > 8) {
      return {
        valid: false,
        isMinor: true,
        age,
        shiftHours,
        error: lang === 'en'
          ? `Legal restriction: ${employee.name} is ${age} (< 18) and may work a maximum of 8 hours per day (this shift is ${shiftHours}h).`
          : `Wettelijke overtreding: ${employee.name} is ${age} jaar (< 18) en mag maximaal 8 uur per dag werken (deze dienst duurt ${shiftHours}u).`
      };
    }

    // 3. Restriction: Total hours across multiple shifts on the same day may not exceed 8 hours
    const otherShiftsToday = existingShiftsOnSameDay.filter(
      s => s.employeeId === employee.id && s.day === day && (!currentShiftId || s.id !== currentShiftId)
    );
    const otherHoursToday = otherShiftsToday.reduce(
      (sum, s) => sum + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? shift?.weekNumber, s.department || employee.department),
      0
    );

    if (otherHoursToday + shiftHours > 8) {
      return {
        valid: false,
        isMinor: true,
        age,
        shiftHours,
        error: lang === 'en'
          ? `Legal restriction: ${employee.name} already has ${otherHoursToday}h scheduled on this day. Adding ${shiftHours}h exceeds the 8h/day limit (${otherHoursToday + shiftHours}h).`
          : `Wettelijke overtreding: ${employee.name} heeft reeds ${otherHoursToday}u gepland op deze dag. Met deze dienst erbij (${shiftHours}u) wordt de wettelijke limiet van 8u/dag overschreden (${otherHoursToday + shiftHours}u).`
      };
    }
  }

  return { valid: true, isMinor: true, age, shiftHours };
}

export const MAX_EXTRA_CONSECUTIVE_DAYS = 2;

export interface ExtraConsecutiveDaysValidationResult {
  valid: boolean;
  isExtra: boolean;
  consecutiveDaysCount: number;
  streakDates: string[];
  error?: string;
}

const MS_PER_DAY = 86400000;
const SHORT_WEEKDAYS_NL = ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'];
const SHORT_WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Resolves a shift's (weekNumber, day) pair to an absolute UTC calendar day number
 * (days since Unix epoch). Handles ISO weeks, cross-week / year boundaries, and
 * Special Days (week 99).
 */
export function getShiftCalendarDayIndex(weekNumber?: number, day?: number): number | null {
  if (day === undefined || day === null || Number.isNaN(day)) return null;
  const wk = weekNumber !== undefined && weekNumber !== null ? weekNumber : CURRENT_WEEK_NUMBER;

  if (wk === SPECIAL_DAYS_WEEK_NUMBER) {
    const specialDay = SPECIAL_DAYS_LIST[day];
    if (!specialDay?.isoDate) return null;
    const parts = specialDay.isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    const utcMs = Date.UTC(parts[0], parts[1] - 1, parts[2]);
    return Math.floor(utcMs / MS_PER_DAY);
  }

  const mon = getDateOfISOWeek(wk, getISOYearForWeek(wk));
  const targetMs = mon.getTime() + day * MS_PER_DAY;
  return Math.floor(targetMs / MS_PER_DAY);
}

function formatCalendarDayIndex(dayIndex: number, lang: 'nl' | 'en' = 'nl'): string {
  const d = new Date(dayIndex * MS_PER_DAY);
  const weekday = (lang === 'en' ? SHORT_WEEKDAYS_EN : SHORT_WEEKDAYS_NL)[d.getUTCDay()];
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${weekday} ${dd}/${mm}`;
}

/**
 * Validates that an employee working as "Extra" (gelegenheidsarbeider) is NEVER scheduled
 * for 3 or more consecutive calendar days (Belgian Horeca PC 302 rule: max 2 consecutive days).
 * Evaluates across all weeks (including Sat+Sun+Mon week boundaries and Special Days).
 * Multiple shifts on the same calendar date count as 1 day.
 */
export function validateExtraConsecutiveDays(
  employee?: Employee | null,
  shift?: { day?: number; weekNumber?: number },
  allShifts: Shift[] = [],
  currentShiftId?: string,
  lang: 'nl' | 'en' = 'nl'
): ExtraConsecutiveDaysValidationResult {
  if (!employee || !isExtraEmployee(employee)) {
    return { valid: true, isExtra: false, consecutiveDaysCount: 0, streakDates: [] };
  }

  const targetDayIdx = getShiftCalendarDayIndex(shift?.weekNumber, shift?.day);
  if (targetDayIdx === null) {
    return { valid: true, isExtra: true, consecutiveDaysCount: 0, streakDates: [] };
  }

  const workedDays = new Set<number>();
  allShifts.forEach(s => {
    if (!s || s.employeeId !== employee.id) return;
    if (s.employeeId === 'open_shift' || s.status === 'archived') return;
    if (currentShiftId && s.id === currentShiftId) return;
    const idx = getShiftCalendarDayIndex(s.weekNumber, s.day);
    if (idx !== null) {
      workedDays.add(idx);
    }
  });

  workedDays.add(targetDayIdx);

  let startIdx = targetDayIdx;
  while (workedDays.has(startIdx - 1)) {
    startIdx--;
  }
  let endIdx = targetDayIdx;
  while (workedDays.has(endIdx + 1)) {
    endIdx++;
  }

  const consecutiveDaysCount = endIdx - startIdx + 1;
  const streakDates: string[] = [];
  for (let i = startIdx; i <= endIdx; i++) {
    streakDates.push(formatCalendarDayIndex(i, lang));
  }

  if (consecutiveDaysCount > MAX_EXTRA_CONSECUTIVE_DAYS) {
    return {
      valid: false,
      isExtra: true,
      consecutiveDaysCount,
      streakDates,
      error:
        lang === 'en'
          ? `Error: ${employee.name} works as Extra and cannot be scheduled for a 3rd consecutive day (max ${MAX_EXTRA_CONSECUTIVE_DAYS} consecutive days). This shift would create ${consecutiveDaysCount} consecutive days (${streakDates.join(', ')}).`
          : `Foutmelding: ${employee.name} werkt als Extra en mag geen 3e dag op rij worden ingepland (maximaal ${MAX_EXTRA_CONSECUTIVE_DAYS} opeenvolgende dagen). Met deze shift zou dit ${consecutiveDaysCount} dagen op rij zijn (${streakDates.join(', ')}).`
    };
  }

  return {
    valid: true,
    isExtra: true,
    consecutiveDaysCount,
    streakDates
  };
}

export const VAST_CONTRACT_WEEKLY_HOURS = 38;
export const HORECA_LEGAL_OVERTIME_YEARLY_QUOTA = 360; // PC 302 Horeca (met GKS / witte kassa): 360 netto-overuren per jaar
export const HORECA_LEGAL_MAX_WEEKLY_HOURS = 50; // Wettelijke weekgrens België (incl. overuren)
export const NON_VAST_MAX_WEEKLY_HOURS = 45;

export interface WeeklyHoursComplianceResult {
  hours: number;
  contractHours: number; // 38u voor Vast, 0 voor niet-vast
  maxWeeklyLimit: number; // 50u voor Vast (wettelijke weekgrens incl. overuren), 45u voor niet-vast
  ignoreMaxWeeklyLimit: boolean; // true in keukenplanner: geen rekening houden met maximumuren
  isOvertime: boolean; // > maxWeeklyLimit (> 50u voor Vast, > 45u voor niet-vast; altijd false als ignoreMaxWeeklyLimit)
  isVastUnderhours: boolean; // statuut === 'Vast' && < 38u
  isVastOptimal: boolean; // statuut === 'Vast' && >= 38u (en <= 50u buiten keukenplanner)
  isWithinOvertimeQuota: boolean; // statuut === 'Vast' && > 38u && !isOvertime
  overtimeQuotaHours: number; // uren boven 38u voor Vast (telt mee op het wettelijk contingent van 360u/jaar)
  excessHours: number; // uren boven maxWeeklyLimit
  shortageHours: number; // 38 - hours voor Vast
  message?: string;
}

/**
 * Calculates total planned hours for an employee in a given week.
 */
export function calculateEmployeeWeeklyHours(
  employeeId: string,
  weekNumber: number,
  shifts: Shift[],
  fallbackDepartment?: Department
): number {
  if (!employeeId || employeeId === 'open_shift') return 0;
  const empShifts = shifts.filter(
    s => s.employeeId === employeeId && (s.weekNumber || 26) === weekNumber
  );
  const total = empShifts.reduce(
    (sum, s) => sum + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? weekNumber, s.department || fallbackDepartment),
    0
  );
  return Math.round(total * 10) / 10;
}

/**
 * Calculates cumulative planned overtime hours (> 38h/week) across all weeks for a permanent ('Vast') employee
 * against the Belgian Horeca PC 302 statutory overtime quota (360h/year).
 */
export function calculateEmployeeYearlyPlannedOvertime(
  employeeId: string,
  shifts: Shift[],
  fallbackDepartment?: Department
): { usedHours: number; remainingHours: number; quotaHours: number; percentage: number } {
  if (!employeeId || employeeId === 'open_shift') {
    return {
      usedHours: 0,
      remainingHours: HORECA_LEGAL_OVERTIME_YEARLY_QUOTA,
      quotaHours: HORECA_LEGAL_OVERTIME_YEARLY_QUOTA,
      percentage: 0
    };
  }
  const byWeek = new Map<number, number>();
  shifts.forEach(s => {
    if (s.employeeId !== employeeId) return;
    const wk = s.weekNumber || 26;
    if (wk <= 0 || wk > 53) return; // negeer speciale-dagen pseudo-week
    const dur = calculateShiftDurationHours(
      s.startTime,
      s.endTime,
      s.day,
      s.notes,
      wk,
      s.department || fallbackDepartment
    );
    byWeek.set(wk, (byWeek.get(wk) || 0) + dur);
  });

  let used = 0;
  byWeek.forEach(wkHours => {
    if (wkHours > VAST_CONTRACT_WEEKLY_HOURS) {
      used += wkHours - VAST_CONTRACT_WEEKLY_HOURS;
    }
  });
  const usedHours = Math.round(used * 10) / 10;
  const remainingHours = Math.max(0, Math.round((HORECA_LEGAL_OVERTIME_YEARLY_QUOTA - usedHours) * 10) / 10);
  const percentage = Math.min(100, Math.round((usedHours / HORECA_LEGAL_OVERTIME_YEARLY_QUOTA) * 100));
  return {
    usedHours,
    remainingHours,
    quotaHours: HORECA_LEGAL_OVERTIME_YEARLY_QUOTA,
    percentage
  };
}

/**
 * Evaluates weekly hours compliance (Belgische Horeca PC 302):
 * 1. Vast personeel: 38u/week basiscontract + wettelijk contingent overuren (360u/jaar, max 50u/week).
 * 2. Waarschuwing wanneer een vaste kracht onder 38u/week blijft.
 * 3. Waarschuwing bij overschrijding van de maximale weekgrens (> 50u voor Vast, > 45u voor overige medewerkers).
 */
export function checkWeeklyHoursCompliance(
  employee: Employee | null | undefined,
  weeklyHours: number,
  lang: 'nl' | 'en' = 'nl',
  options?: { ignoreMaxWeeklyLimit?: boolean; department?: Department }
): WeeklyHoursComplianceResult {
  const roundedHours = Math.round(weeklyHours * 10) / 10;
  const isVast = employee?.statuut === 'Vast';
  const ignoreMaxWeeklyLimit = Boolean(
    options?.ignoreMaxWeeklyLimit ||
    options?.department === 'keuken' ||
    employee?.department === 'keuken'
  );
  const contractHours = isVast ? VAST_CONTRACT_WEEKLY_HOURS : 0;
  const maxWeeklyLimit = isVast ? HORECA_LEGAL_MAX_WEEKLY_HOURS : NON_VAST_MAX_WEEKLY_HOURS;
  const isOvertime = !ignoreMaxWeeklyLimit && roundedHours > maxWeeklyLimit;
  const isVastUnderhours = isVast && roundedHours < VAST_CONTRACT_WEEKLY_HOURS;
  const isVastOptimal = isVast && roundedHours >= VAST_CONTRACT_WEEKLY_HOURS && (ignoreMaxWeeklyLimit || roundedHours <= HORECA_LEGAL_MAX_WEEKLY_HOURS);
  const overtimeQuotaHours = isVast && roundedHours > VAST_CONTRACT_WEEKLY_HOURS
    ? Math.round((roundedHours - VAST_CONTRACT_WEEKLY_HOURS) * 10) / 10
    : 0;
  const isWithinOvertimeQuota = isVast && overtimeQuotaHours > 0 && !isOvertime;
  const excessHours = isOvertime ? Math.round((roundedHours - maxWeeklyLimit) * 10) / 10 : 0;
  const shortageHours = isVastUnderhours ? Math.round((VAST_CONTRACT_WEEKLY_HOURS - roundedHours) * 10) / 10 : 0;

  let message: string | undefined;
  if (isOvertime) {
    message = isVast
      ? (lang === 'en'
          ? `Legal weekly limit warning: ${employee?.name || 'Permanent staff'} has ${roundedHours}h scheduled this week (> ${maxWeeklyLimit}h legal weekly max, +${excessHours}h over).`
          : `Wettelijke weekgrens overschreden: ${employee?.name || 'Vaste medewerker'} heeft ${roundedHours}u ingepland in deze week (> ${maxWeeklyLimit}u wettelijk maximum incl. overuren, +${excessHours}u te veel).`)
      : (lang === 'en'
          ? `Overtime warning: ${employee?.name || 'Staff member'} has ${roundedHours}h scheduled this week (> ${maxWeeklyLimit}h limit, +${excessHours}h over).`
          : `Overwerk waarschuwing: ${employee?.name || 'Medewerker'} heeft al ${roundedHours}u ingepland in deze week (> ${maxWeeklyLimit}u limiet, +${excessHours}u te veel).`);
  } else if (isVastUnderhours) {
    message = lang === 'en'
      ? `Contract hours warning: ${employee?.name || 'Permanent staff'} has ${roundedHours}h scheduled and is below the ${VAST_CONTRACT_WEEKLY_HOURS}h/week contract norm (${shortageHours}h short).`
      : `Contractnorm waarschuwing: ${employee?.name || 'Vaste medewerker'} heeft ${roundedHours}u ingepland en geraakt nog niet aan het vast contract van ${VAST_CONTRACT_WEEKLY_HOURS}u per week (tekort van ${shortageHours}u).`;
  } else if (isWithinOvertimeQuota) {
    message = ignoreMaxWeeklyLimit
      ? (lang === 'en'
          ? `${employee?.name || 'Permanent staff'} is at ${roundedHours}h (${VAST_CONTRACT_WEEKLY_HOURS}h contract + ${overtimeQuotaHours}h extra).`
          : `${employee?.name || 'Vaste medewerker'} zit op ${roundedHours}u (${VAST_CONTRACT_WEEKLY_HOURS}u vast contract + ${overtimeQuotaHours}u extra).`)
      : (lang === 'en'
          ? `${employee?.name || 'Permanent staff'} is at ${roundedHours}h (${VAST_CONTRACT_WEEKLY_HOURS}h contract + ${overtimeQuotaHours}h statutory overtime, quota ${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}h/year).`
          : `${employee?.name || 'Vaste medewerker'} zit op ${roundedHours}u (${VAST_CONTRACT_WEEKLY_HOURS}u vast contract + ${overtimeQuotaHours}u uit het wettelijk contingent overuren van ${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u/jaar).`);
  } else if (isVastOptimal) {
    message = lang === 'en'
      ? `${employee?.name || 'Permanent staff'} is on the ${VAST_CONTRACT_WEEKLY_HOURS}h/week contract norm (${roundedHours}h).`
      : `${employee?.name || 'Vaste medewerker'} zit met ${roundedHours}u precies op de contractnorm van ${VAST_CONTRACT_WEEKLY_HOURS}u per week.`;
  }

  return {
    hours: roundedHours,
    contractHours,
    maxWeeklyLimit,
    ignoreMaxWeeklyLimit,
    isOvertime,
    isVastUnderhours,
    isVastOptimal,
    isWithinOvertimeQuota,
    overtimeQuotaHours,
    excessHours,
    shortageHours,
    message
  };
}
