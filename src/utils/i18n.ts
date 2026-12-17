import { Department, EmployeeStatuut, ExperienceLevel, KitchenTask } from '../types';
import {
  CURRENT_WEEK_INFO,
  CURRENT_WEEK_NUMBER,
  DAYS_FULL_NL,
  DAYS_SHORT_NL,
  MONTHS_NL,
  MONTHS_SHORT_NL,
  SPECIAL_DAYS_LIST,
  SPECIAL_DAYS_WEEK_NUMBER,
  getDateOfISOWeek,
  getISOYearForWeek
} from './weekUtils';

export type AppLanguage = 'nl' | 'en';
export type AppMode = 'zaal' | 'keuken';

export const DAYS_FULL_EN = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
];

export const DAYS_SHORT_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const MONTHS_SHORT_EN = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export const SPECIAL_DAYS_EN: Record<number, { title: string; badge: string; note: string; closingNote?: string }> = {
  0: { title: "All Saints' Day", badge: "All Saints' Day", note: 'Open from 10:00 • Close 00:00' },
  1: { title: 'Armistice Day', badge: 'Armistice Day', note: 'Open from 10:00 • Close 00:00' },
  2: { title: 'Christmas Eve', badge: 'Christmas Eve', note: 'Closes strictly at 17:00', closingNote: 'Closes at 17:00' },
  3: { title: 'Christmas Day', badge: 'Christmas Day', note: 'Open from 10:00 • Close 00:00' },
  4: { title: "New Year's Eve", badge: "New Year's Eve", note: 'Closes strictly at 17:00', closingNote: 'Closes at 17:00' },
  5: { title: "New Year's Day", badge: 'New Year 2027', note: 'Open from 10:00 • Close 00:00' },
  6: { title: 'New Year Weekend', badge: 'New Year Weekend', note: 'Open from 11:30 • Close 02:00' }
};

export function getDayName(dayIndex: number, lang: AppLanguage): string {
  if (lang === 'en') return DAYS_FULL_EN[dayIndex] || `Day ${dayIndex + 1}`;
  return DAYS_FULL_NL[dayIndex] || `Dag ${dayIndex + 1}`;
}

export function getShortDayName(dayIndex: number, lang: AppLanguage): string {
  if (lang === 'en') return DAYS_SHORT_EN[dayIndex] || `D${dayIndex + 1}`;
  return DAYS_SHORT_NL[dayIndex] || `D${dayIndex + 1}`;
}

export function getDeptLabel(dept: Department | undefined, lang: AppLanguage, withEmoji = false): string {
  const isKitchen = dept === 'keuken';
  const label = isKitchen
    ? (lang === 'en' ? 'Kitchen' : 'Keuken')
    : (lang === 'en' ? 'Front of House' : 'Zaal');
  if (!withEmoji) return label;
  return `${isKitchen ? '🍳' : '🍽️'} ${label}`;
}

export interface KitchenTaskOption {
  value: KitchenTask;
  labelNl: string;
  labelEn: string;
  emoji: string;
  badgeClass: string;
  selectedClass: string;
}

export const KITCHEN_TASK_OPTIONS: KitchenTaskOption[] = [
  {
    value: 'afwas',
    labelNl: 'Afwas',
    labelEn: 'Dishwashing',
    emoji: '🧽',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
    selectedClass: 'bg-sky-600 text-white border-sky-700 shadow-xs'
  },
  {
    value: 'koude kant',
    labelNl: 'Koude kant',
    labelEn: 'Cold side',
    emoji: '🥗',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    selectedClass: 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
  },
  {
    value: 'passe',
    labelNl: 'Passe',
    labelEn: 'Pass',
    emoji: '🛎️',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
    selectedClass: 'bg-amber-500 text-white border-amber-600 shadow-xs'
  },
  {
    value: 'warme kant',
    labelNl: 'Warme kant',
    labelEn: 'Hot side',
    emoji: '🔥',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    selectedClass: 'bg-rose-600 text-white border-rose-700 shadow-xs'
  }
];

const VALID_KITCHEN_TASKS = new Set<KitchenTask>(KITCHEN_TASK_OPTIONS.map(o => o.value));

export function sanitizeKitchenTasks(tasks: unknown): KitchenTask[] {
  if (!Array.isArray(tasks)) return [];
  const chosen = new Set<KitchenTask>();
  for (const item of tasks) {
    if (typeof item === 'string') {
      const normalized = item.trim().toLowerCase() as KitchenTask;
      if (VALID_KITCHEN_TASKS.has(normalized)) {
        chosen.add(normalized);
      }
    }
  }
  return KITCHEN_TASK_OPTIONS.map(o => o.value).filter(v => chosen.has(v));
}

export function getKitchenTaskOption(task: KitchenTask | string): KitchenTaskOption | undefined {
  const normalized = String(task || '').trim().toLowerCase();
  return KITCHEN_TASK_OPTIONS.find(o => o.value === normalized);
}

export function getKitchenTaskLabel(task: KitchenTask | string, lang: AppLanguage): string {
  const opt = getKitchenTaskOption(task);
  if (!opt) return String(task || '');
  return lang === 'en' ? opt.labelEn : opt.labelNl;
}

export function getStatuutLabel(statuut: EmployeeStatuut | string | undefined, lang: AppLanguage): string {
  if (!statuut) return '';
  if (lang === 'nl') return statuut;
  switch (statuut) {
    case 'Vast':
      return 'Permanent';
    case 'Flexi':
      return 'Flexi';
    case 'Student':
      return 'Student';
    case 'Extra':
      return 'Extra';
    default:
      return statuut;
  }
}

export function getExperienceLabel(exp: ExperienceLevel | string | undefined, lang: AppLanguage): string {
  if (!exp) return '';
  if (lang === 'nl') return exp;
  switch (exp) {
    case 'Beginner':
      return 'Beginner';
    case 'Gemiddeld':
      return 'Intermediate';
    case 'Ervaren':
      return 'Experienced';
    case 'Verantwoordelijke':
      return 'Supervisor';
    default:
      return exp;
  }
}

export function getAvailabilityStatusLabel(
  status: 'available' | 'preferred' | 'unavailable' | string,
  lang: AppLanguage
): string {
  if (lang === 'en') {
    if (status === 'preferred') return 'Preferred';
    if (status === 'available') return 'Available';
    return 'Unavailable';
  }
  if (status === 'preferred') return 'Voorkeur';
  if (status === 'available') return 'Beschikbaar';
  return 'Niet beschikbaar';
}

export function getNoticeCategoryLabel(
  category: 'planning' | 'wijziging' | 'belangrijk' | 'algemeen' | string | undefined,
  lang: AppLanguage
): string {
  if (!category) return '';
  if (lang === 'nl') return category;
  switch (category) {
    case 'planning':
      return 'schedule';
    case 'wijziging':
      return 'change';
    case 'belangrijk':
      return 'important';
    case 'algemeen':
      return 'general';
    default:
      return category;
  }
}

/**
 * Formats shift/availability time labels cleanly for Dutch or English UI
 * while leaving canonical values unchanged in storage.
 * e.g. 'Sluit (01u00)' -> 'Close (01:00)' in EN
 *      'Open (11u30)'  -> 'Open (11:30)' in EN
 *      'Hulpsluit'     -> 'Pre-close' in EN
 *      '16u00'         -> '16:00' in EN
 */
export function formatShiftTimeDisplay(timeStr: string | undefined, lang: AppLanguage): string {
  if (!timeStr) return '';
  if (lang === 'nl') return timeStr;
  let res = timeStr;
  res = res.replace(/\bSluit\b/gi, 'Close');
  res = res.replace(/\bHulpsluit\b/gi, 'Pre-close');
  res = res.replace(/(\d{1,2})u(\d{2})/gi, (_, h, m) => `${String(h).padStart(2, '0')}:${m}`);
  res = res.replace(/(\d{1,2})u\b/gi, (_, h) => `${String(h).padStart(2, '0')}:00`);
  return res;
}

/**
 * Formats a shift or availability time range.
 * For 'keuken' (kitchen staff), end time is not applicable so only the start option is displayed
 * (e.g. 'De hele dag', 'Vanaf 12u00', 'Vanaf 14u00', 'Vanaf 16u00', 'Vanaf 18u00').
 */
export function formatShiftRangeDisplay(
  startTime: string | undefined,
  endTime: string | undefined,
  lang: AppLanguage = 'nl',
  department?: string
): string {
  const isEn = lang === 'en';
  if (department === 'keuken') {
    const raw = (startTime || '').trim();
    const rawEnd = (endTime || '').trim();
    const lower = raw.toLowerCase();
    const isFullDay =
      !raw ||
      lower.startsWith('open') ||
      lower === 'de hele dag' ||
      lower === 'hele dag' ||
      lower === 'the whole day' ||
      lower === 'whole day';

    if (rawEnd) {
      const endDisp = formatShiftTimeDisplay(rawEnd, lang);
      if (isFullDay) {
        return isEn ? `Whole day (until ${endDisp})` : `De hele dag (tot ${endDisp})`;
      }
      const strippedStart = raw.replace(/^(?:vanaf|from)\s+/i, '').trim();
      const startDisp = formatShiftTimeDisplay(strippedStart, lang);
      return `${startDisp} - ${endDisp}`;
    }

    if (isFullDay) {
      return isEn ? 'The whole day' : 'De hele dag';
    }
    if (lower === '12u00' || lower === '12:00' || lower === 'vanaf 12u00') return isEn ? 'From 12:00' : 'Vanaf 12u00';
    if (lower === '14u00' || lower === '14:00' || lower === 'vanaf 14u00') return isEn ? 'From 2:00 PM' : 'Vanaf 14u00';
    if (lower === '16u00' || lower === '16:00' || lower === 'vanaf 16u00') return isEn ? 'From 4:00 PM' : 'Vanaf 16u00';
    if (lower === '18u00' || lower === '18:00' || lower === 'vanaf 18u00') return isEn ? 'From 6:00 PM' : 'Vanaf 18u00';
    const disp = formatShiftTimeDisplay(raw, lang);
    if (lower.startsWith('vanaf ') || lower.startsWith('from ')) return disp;
    return isEn ? `From ${disp}` : `Vanaf ${disp}`;
  }

  const s = formatShiftTimeDisplay(startTime, lang);
  const e = formatShiftTimeDisplay(endTime, lang);
  if (!e) return s;
  if (!s) return e;
  return `${s} - ${e}`;
}

export function getLocalizedDayDateInfo(
  weekNumber: number,
  dayIndex: number,
  lang: AppLanguage,
  year: number = getISOYearForWeek(weekNumber)
) {
  if (weekNumber === SPECIAL_DAYS_WEEK_NUMBER) {
    const sp = SPECIAL_DAYS_LIST[dayIndex] || SPECIAL_DAYS_LIST[0];
    if (lang === 'nl') {
      return {
        dayIndex,
        dayNameFull: sp.dayNameFull,
        dayNameShort: sp.dayNameShort,
        shortDate: sp.shortDate,
        fullDate: sp.fullDate,
        slashDate: sp.slashDate,
        formattedWithDay: sp.formattedWithDay,
        badge: sp.badge,
        title: sp.title,
        formNotes: sp.formNotes || ''
      };
    }
    const enMeta = SPECIAL_DAYS_EN[dayIndex] || SPECIAL_DAYS_EN[0];
    const parsed = new Date(`${sp.isoDate}T00:00:00Z`);
    const utcDayIdx = Number.isNaN(parsed.getTime()) ? dayIndex : (parsed.getUTCDay() + 6) % 7;
    const dNum = parsed.getUTCDate();
    const mShort = MONTHS_SHORT_EN[parsed.getUTCMonth()];
    const mFull = MONTHS_EN[parsed.getUTCMonth()];
    const dayFull = DAYS_FULL_EN[utcDayIdx];
    const dayShort = DAYS_SHORT_EN[utcDayIdx];
    return {
      dayIndex,
      dayNameFull: `${dayFull}, ${mShort} ${dNum}, ${parsed.getUTCFullYear()} (${enMeta.title})`,
      dayNameShort: `${dayShort} ${dNum} ${mShort}`,
      shortDate: `${dNum} ${mShort}`,
      fullDate: `${mFull} ${dNum}, ${parsed.getUTCFullYear()}`,
      slashDate: sp.slashDate,
      formattedWithDay: `${dayFull} ${dNum} ${mShort} (${enMeta.title})`,
      badge: enMeta.badge,
      title: enMeta.title,
      formNotes: enMeta.note
    };
  }

  const mon = getDateOfISOWeek(weekNumber, year);
  const d = new Date(mon.getTime() + dayIndex * 86400000);
  const dayOfMonth = d.getUTCDate();
  const mIdx = d.getUTCMonth();
  const mShort = lang === 'en' ? MONTHS_SHORT_EN[mIdx] : MONTHS_SHORT_NL[mIdx];
  const mFull = lang === 'en' ? MONTHS_EN[mIdx] : MONTHS_NL[mIdx];
  const dayNameFull = getDayName(dayIndex, lang);
  const dayNameShort = getShortDayName(dayIndex, lang);
  const shortDate = `${dayOfMonth} ${mShort}`;
  const fullDate = lang === 'en'
    ? `${mFull} ${dayOfMonth}, ${d.getUTCFullYear()}`
    : `${dayOfMonth} ${mFull} ${d.getUTCFullYear()}`;
  const slashDate = `${String(dayOfMonth).padStart(2, '0')}/${String(mIdx + 1).padStart(2, '0')}`;

  return {
    dayIndex,
    dayNameFull,
    dayNameShort,
    shortDate,
    fullDate,
    slashDate,
    formattedWithDay: `${dayNameFull} ${shortDate}`,
    badge: '',
    title: dayNameFull,
    formNotes: ''
  };
}

export function getLocalizedWeekLabel(
  weekNumber: number,
  lang: AppLanguage,
  currentWeek: number = CURRENT_WEEK_NUMBER
): { label: string; shortLabel: string; dateRange: string } {
  if (weekNumber === SPECIAL_DAYS_WEEK_NUMBER) {
    return lang === 'en'
      ? {
          label: 'Special Days',
          shortLabel: 'Special Days',
          dateRange: 'Nov 1, 2026 – Jan 2, 2027 (Holidays & Year-end)'
        }
      : {
          label: 'Speciale dagen',
          shortLabel: 'Speciale dagen',
          dateRange: '1 nov 2026 – 1 jan 2027 (Feestdagen & Eindejaar)'
        };
  }

  const year = getISOYearForWeek(weekNumber, CURRENT_WEEK_INFO.year, currentWeek);
  const mon = getDateOfISOWeek(weekNumber, year);
  const sun = new Date(mon.getTime() + 6 * 86400000);
  const currentMon = getDateOfISOWeek(currentWeek, CURRENT_WEEK_INFO.year);
  const diff = Math.round((mon.getTime() - currentMon.getTime()) / (7 * 86400000));

  let suffix = '';
  if (lang === 'en') {
    if (diff === 0) suffix = ' (Current week)';
    else if (diff === 1) suffix = ' (Next week)';
    else if (diff < 0) suffix = ' (Archive)';
    else suffix = ` (In ${diff} ${diff === 1 ? 'week' : 'weeks'})`;
  } else {
    if (diff === 0) suffix = ' (Huidige week)';
    else if (diff === 1) suffix = ' (Volgende week)';
    else if (diff < 0) suffix = ' (Archief)';
    else suffix = ` (Over ${diff} ${diff === 1 ? 'week' : 'weken'})`;
  }

  const months = lang === 'en' ? MONTHS_EN : MONTHS_NL;
  const dateRange = `${mon.getUTCDate()} ${months[mon.getUTCMonth()]} – ${sun.getUTCDate()} ${months[sun.getUTCMonth()]} ${sun.getUTCFullYear()}`;

  return {
    label: `Week ${weekNumber}${suffix}`,
    shortLabel: `Week ${weekNumber}`,
    dateRange
  };
}
