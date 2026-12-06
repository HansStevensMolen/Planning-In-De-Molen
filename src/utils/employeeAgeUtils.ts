import { Department, Employee, Shift } from '../types';
import { SPECIAL_DAYS_WEEK_NUMBER } from './weekUtils';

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
        !shift.endTime || !shift.endTime.trim()
          ? lang === 'en'
            ? 'Estimated using average 23:00 kitchen end time.'
            : 'Berekend met gemiddeld einduur van 23u00 voor de keuken.'
          : undefined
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
    if (isFullDayStartTime(startTime)) {
      return KITCHEN_FULL_DAY_HOURS;
    }
    const start = timeStringToDecimalHours(startTime, false, day, notes, weekNumber);
    const hasExplicitEnd = Boolean(endTime && endTime.trim());
    let end = hasExplicitEnd
      ? timeStringToDecimalHours(endTime, true, day, notes, weekNumber)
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

  // 2. Restriction: May not work more than 8 hours per day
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

  return { valid: true, isMinor: true, age, shiftHours };
}

export interface WeeklyHoursComplianceResult {
  hours: number;
  isOvertime: boolean; // > 45u
  isVastUnderhours: boolean; // statuut === 'Vast' && < 42u
  isVastOptimal: boolean; // statuut === 'Vast' && >= 42u && <= 45u
  excessHours: number; // hours > 45
  shortageHours: number; // 42 - hours for Vast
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
 * Evaluates weekly hours compliance:
 * 1. Warning when any employee is planned for > 45 hours (to prevent overtime).
 * 2. Warning when a permanent employee ('Vast') does not reach 42 hours per week.
 */
export function checkWeeklyHoursCompliance(
  employee: Employee | null | undefined,
  weeklyHours: number,
  lang: 'nl' | 'en' = 'nl'
): WeeklyHoursComplianceResult {
  const roundedHours = Math.round(weeklyHours * 10) / 10;
  const isOvertime = roundedHours > 45;
  const isVast = employee?.statuut === 'Vast';
  const isVastUnderhours = isVast && roundedHours < 42;
  const isVastOptimal = isVast && roundedHours >= 42 && roundedHours <= 45;
  const excessHours = isOvertime ? Math.round((roundedHours - 45) * 10) / 10 : 0;
  const shortageHours = isVastUnderhours ? Math.round((42 - roundedHours) * 10) / 10 : 0;

  let message: string | undefined;
  if (isOvertime) {
    message = lang === 'en'
      ? `Overtime warning: ${employee?.name || 'Staff member'} has ${roundedHours}h scheduled this week (> 45h limit, +${excessHours}h over).`
      : `Overwerk waarschuwing: ${employee?.name || 'Medewerker'} heeft al ${roundedHours}u ingepland in deze week (> 45u limiet om overwerk te voorkomen, +${excessHours}u te veel).`;
  } else if (isVastUnderhours) {
    message = lang === 'en'
      ? `Contract hours warning: ${employee?.name || 'Permanent staff'} has ${roundedHours}h scheduled and is below the 42h/week norm (${shortageHours}h short).`
      : `Contractnorm waarschuwing: ${employee?.name || 'Vaste medewerker'} heeft ${roundedHours}u ingepland en geraakt nog niet aan de contractnorm van 42u per week (tekort van ${shortageHours}u).`;
  } else if (isVastOptimal) {
    message = lang === 'en'
      ? `${employee?.name || 'Permanent staff'} is at ${roundedHours}h (within the 42-45h/week norm).`
      : `${employee?.name || 'Vaste medewerker'} zit met ${roundedHours}u op de contractnorm van 42-45u per week.`;
  }

  return {
    hours: roundedHours,
    isOvertime,
    isVastUnderhours,
    isVastOptimal,
    excessHours,
    shortageHours,
    message
  };
}
