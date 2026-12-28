/**
 * Officiële Belgische (Vlaamse) schoolvakanties en feestdagen (2025–2027)
 * en hulpprogramma's om overeenkomstige dagen tussen jaren te bepalen
 * rekening houdend met schoolvakanties.
 */

export type BelgianHolidayType = 'school_holiday' | 'public_holiday' | 'special_day';

export interface BelgianSchoolHolidayPeriod {
  id: string;
  key: 'herfst' | 'kerst' | 'krokus' | 'pasen' | 'zomer';
  name: string;
  shortName: string;
  schoolYear: '2024-2025' | '2025-2026' | '2026-2027' | '2027-2028';
  startDate: string; // YYYY-MM-DD (inclusief)
  endDate: string;   // YYYY-MM-DD (inclusief)
}

export interface BelgianDayHolidayInfo {
  isoDate: string;
  isSchoolHoliday: boolean;
  schoolHoliday?: BelgianSchoolHolidayPeriod;
  schoolHolidayDayIndex?: number; // 1-gebaseerde dag binnen de vakantie
  publicHolidayName?: string;
  badgeLabel?: string; // Korte badge bvb. "Kerstvakantie" of "Kerstmis"
  fullLabel?: string;  // Volledige omschrijving
}

export interface ComparablePreviousYearDay {
  targetIsoDate: string;
  comparableIsoDate: string;
  comparableLabelShort: string;
  comparableLabelFull: string;
  matchedBySchoolHoliday: boolean;
  holidayContext?: string;
}

const SHORT_DAYS_NL = ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'];
const FULL_DAYS_NL = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'];
const SHORT_MONTHS_NL = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const FULL_MONTHS_NL = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december'
];

/**
 * Officiële Vlaamse / Belgische schoolvakanties (onderwijs.vlaanderen.be)
 */
export const BELGIAN_SCHOOL_HOLIDAYS: BelgianSchoolHolidayPeriod[] = [
  // Schooljaar 2024–2025 (relevant voor januari t/m augustus 2025)
  {
    id: 'kerst-2024',
    key: 'kerst',
    name: 'Kerstvakantie',
    shortName: 'Kerstvak.',
    schoolYear: '2024-2025',
    startDate: '2024-12-23',
    endDate: '2025-01-05'
  },
  {
    id: 'krokus-2025',
    key: 'krokus',
    name: 'Krokusvakantie',
    shortName: 'Krokusvak.',
    schoolYear: '2024-2025',
    startDate: '2025-03-03',
    endDate: '2025-03-09'
  },
  {
    id: 'pasen-2025',
    key: 'pasen',
    name: 'Paasvakantie',
    shortName: 'Paasvak.',
    schoolYear: '2024-2025',
    startDate: '2025-04-07',
    endDate: '2025-04-20'
  },
  {
    id: 'zomer-2025',
    key: 'zomer',
    name: 'Zomervakantie',
    shortName: 'Zomervak.',
    schoolYear: '2024-2025',
    startDate: '2025-07-01',
    endDate: '2025-08-31'
  },

  // Schooljaar 2025–2026
  {
    id: 'herfst-2025',
    key: 'herfst',
    name: 'Herfstvakantie',
    shortName: 'Herfstvak.',
    schoolYear: '2025-2026',
    startDate: '2025-10-27',
    endDate: '2025-11-02'
  },
  {
    id: 'kerst-2025',
    key: 'kerst',
    name: 'Kerstvakantie',
    shortName: 'Kerstvak.',
    schoolYear: '2025-2026',
    startDate: '2025-12-22',
    endDate: '2026-01-04'
  },
  {
    id: 'krokus-2026',
    key: 'krokus',
    name: 'Krokusvakantie',
    shortName: 'Krokusvak.',
    schoolYear: '2025-2026',
    startDate: '2026-02-16',
    endDate: '2026-02-22'
  },
  {
    id: 'pasen-2026',
    key: 'pasen',
    name: 'Paasvakantie',
    shortName: 'Paasvak.',
    schoolYear: '2025-2026',
    startDate: '2026-04-06',
    endDate: '2026-04-19'
  },
  {
    id: 'zomer-2026',
    key: 'zomer',
    name: 'Zomervakantie',
    shortName: 'Zomervak.',
    schoolYear: '2025-2026',
    startDate: '2026-07-01',
    endDate: '2026-08-31'
  },

  // Schooljaar 2026–2027
  {
    id: 'herfst-2026',
    key: 'herfst',
    name: 'Herfstvakantie',
    shortName: 'Herfstvak.',
    schoolYear: '2026-2027',
    startDate: '2026-11-02',
    endDate: '2026-11-08'
  },
  {
    id: 'kerst-2026',
    key: 'kerst',
    name: 'Kerstvakantie',
    shortName: 'Kerstvak.',
    schoolYear: '2026-2027',
    startDate: '2026-12-21',
    endDate: '2027-01-03'
  },
  {
    id: 'krokus-2027',
    key: 'krokus',
    name: 'Krokusvakantie',
    shortName: 'Krokusvak.',
    schoolYear: '2026-2027',
    startDate: '2027-02-08',
    endDate: '2027-02-14'
  },
  {
    id: 'pasen-2027',
    key: 'pasen',
    name: 'Paasvakantie',
    shortName: 'Paasvak.',
    schoolYear: '2026-2027',
    startDate: '2027-03-29',
    endDate: '2027-04-11'
  },
  {
    id: 'zomer-2027',
    key: 'zomer',
    name: 'Zomervakantie',
    shortName: 'Zomervak.',
    schoolYear: '2026-2027',
    startDate: '2027-07-01',
    endDate: '2027-08-31'
  },

  // Schooljaar 2027–2028 (Herfstvakantie relevant voor november 2027)
  {
    id: 'herfst-2027',
    key: 'herfst',
    name: 'Herfstvakantie',
    shortName: 'Herfstvak.',
    schoolYear: '2027-2028',
    startDate: '2027-11-01',
    endDate: '2027-11-07'
  }
];

/**
 * Belgische wettelijke feestdagen en bijzondere horecadagen (2025–2027)
 */
export const BELGIAN_PUBLIC_HOLIDAYS: Record<string, string> = {
  // 2025
  '2025-01-01': 'Nieuwjaar',
  '2025-04-20': 'Pasen',
  '2025-04-21': 'Paasmaandag',
  '2025-05-01': 'Dag van de Arbeid',
  '2025-05-29': 'O.L.H. Hemelvaart',
  '2025-05-30': 'Brugdag Hemelvaart',
  '2025-06-08': 'Pinksteren',
  '2025-06-09': 'Pinkstermaandag',
  '2025-07-21': 'Nationale Feestdag',
  '2025-08-15': 'O.L.V. Hemelvaart',
  '2025-11-01': 'Allerheiligen',
  '2025-11-11': 'Wapenstilstand',
  '2025-12-06': 'Sinterklaas',
  '2025-12-24': 'Kerstavond',
  '2025-12-25': 'Kerstmis',
  '2025-12-26': '2e Kerstdag',
  '2025-12-31': 'Oudejaarsavond',

  // 2026
  '2026-01-01': 'Nieuwjaar',
  '2026-04-05': 'Pasen',
  '2026-04-06': 'Paasmaandag',
  '2026-05-01': 'Dag van de Arbeid',
  '2026-05-14': 'O.L.H. Hemelvaart',
  '2026-05-15': 'Brugdag Hemelvaart',
  '2026-05-24': 'Pinksteren',
  '2026-05-25': 'Pinkstermaandag',
  '2026-07-21': 'Nationale Feestdag',
  '2026-08-15': 'O.L.V. Hemelvaart',
  '2026-11-01': 'Allerheiligen',
  '2026-11-11': 'Wapenstilstand',
  '2026-12-06': 'Sinterklaas',
  '2026-12-24': 'Kerstavond',
  '2026-12-25': 'Kerstmis',
  '2026-12-26': '2e Kerstdag',
  '2026-12-31': 'Oudejaarsavond',

  // 2027
  '2027-01-01': 'Nieuwjaar',
  '2027-03-28': 'Pasen',
  '2027-03-29': 'Paasmaandag',
  '2027-05-01': 'Dag van de Arbeid',
  '2027-05-06': 'O.L.H. Hemelvaart',
  '2027-05-07': 'Brugdag Hemelvaart',
  '2027-05-16': 'Pinksteren',
  '2027-05-17': 'Pinkstermaandag',
  '2027-07-21': 'Nationale Feestdag',
  '2027-08-15': 'O.L.V. Hemelvaart',
  '2027-11-01': 'Allerheiligen',
  '2027-11-11': 'Wapenstilstand',
  '2027-12-24': 'Kerstavond',
  '2027-12-25': 'Kerstmis',
  '2027-12-26': '2e Kerstdag',
  '2027-12-31': 'Oudejaarsavond'
};

function parseIsoUtc(isoDate: string): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatIsoDateShortNl(isoDate: string): string {
  const d = parseIsoUtc(isoDate);
  if (!d) return isoDate;
  return `${SHORT_DAYS_NL[d.getUTCDay()]} ${d.getUTCDate()} ${SHORT_MONTHS_NL[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatIsoDateFullNl(isoDate: string): string {
  const d = parseIsoUtc(isoDate);
  if (!d) return isoDate;
  return `${FULL_DAYS_NL[d.getUTCDay()]} ${d.getUTCDate()} ${FULL_MONTHS_NL[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function diffDaysUtc(startIso: string, endIso: string): number {
  const a = parseIsoUtc(startIso);
  const b = parseIsoUtc(endIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

/**
 * Controleert of een ISO-datum (YYYY-MM-DD) in een Belgische schoolvakantie
 * of op een officiële Belgische feestdag valt.
 */
export function getBelgianHolidayInfoForDate(isoDate: string): BelgianDayHolidayInfo {
  const schoolHoliday = BELGIAN_SCHOOL_HOLIDAYS.find(
    period => isoDate >= period.startDate && isoDate <= period.endDate
  );
  const publicHolidayName = BELGIAN_PUBLIC_HOLIDAYS[isoDate];
  const schoolHolidayDayIndex = schoolHoliday
    ? diffDaysUtc(schoolHoliday.startDate, isoDate) + 1
    : undefined;

  let badgeLabel: string | undefined;
  let fullLabel: string | undefined;

  if (publicHolidayName && schoolHoliday) {
    badgeLabel = `${publicHolidayName} • ${schoolHoliday.shortName}`;
    fullLabel = `${publicHolidayName} (${schoolHoliday.name} België)`;
  } else if (publicHolidayName) {
    badgeLabel = publicHolidayName;
    fullLabel = `${publicHolidayName} (feestdag België)`;
  } else if (schoolHoliday) {
    badgeLabel = schoolHoliday.name;
    fullLabel = `${schoolHoliday.name} België (dag ${schoolHolidayDayIndex})`;
  }

  return {
    isoDate,
    isSchoolHoliday: Boolean(schoolHoliday),
    schoolHoliday,
    schoolHolidayDayIndex,
    publicHolidayName,
    badgeLabel,
    fullLabel
  };
}

/**
 * Bepaalt de overeenkomstige dag vorig jaar voor elke willekeurige datum,
 * met voorrang voor Belgische schoolvakanties (dezelfde vakantiedag in de
 * overeenkomstige schoolvakantie van het voorgaande schooljaar) en vaste
 * feestdagen (Kerstmis, Kerstavond, Oudejaarsavond, enz.).
 */
export function getComparablePreviousYearDay(isoDate: string): ComparablePreviousYearDay | null {
  const target = parseIsoUtc(isoDate);
  if (!target) return null;

  const info = getBelgianHolidayInfoForDate(isoDate);

  // 1. Vaste kalenderfeestdagen (bvb. Kerstavond 24/12, Kerstmis 25/12, 2e Kerstdag 26/12, Oudejaar 31/12, 1/1, 1/5, 21/7, 15/8, 1/11, 11/11)
  const mmdd = isoDate.slice(5);
  const fixedHolidays = ['01-01', '05-01', '07-21', '08-15', '11-01', '11-11', '12-24', '12-25', '12-26', '12-31'];
  if (fixedHolidays.includes(mmdd)) {
    const prevYear = target.getUTCFullYear() - 1;
    const prevIso = `${prevYear}-${mmdd}`;
    const labelSuffix = info.publicHolidayName ? ` (${info.publicHolidayName})` : '';
    return {
      targetIsoDate: isoDate,
      comparableIsoDate: prevIso,
      comparableLabelShort: formatIsoDateShortNl(prevIso),
      comparableLabelFull: `${formatIsoDateFullNl(prevIso)}${labelSuffix}`,
      matchedBySchoolHoliday: info.isSchoolHoliday,
      holidayContext: info.fullLabel
    };
  }

  // 2. Belgische schoolvakantie: match met exact dezelfde dag binnen dezelfde vakantie vorig schooljaar
  if (info.schoolHoliday && info.schoolHolidayDayIndex !== undefined) {
    const prevSchoolYear =
      info.schoolHoliday.schoolYear === '2026-2027'
        ? '2025-2026'
        : info.schoolHoliday.schoolYear === '2025-2026'
        ? '2024-2025'
        : null;
    const prevPeriod = prevSchoolYear
      ? BELGIAN_SCHOOL_HOLIDAYS.find(
          p => p.key === info.schoolHoliday!.key && p.schoolYear === prevSchoolYear
        )
      : undefined;

    if (prevPeriod) {
      const prevStart = parseIsoUtc(prevPeriod.startDate);
      if (prevStart) {
        const mapped = new Date(prevStart.getTime() + (info.schoolHolidayDayIndex - 1) * 86400000);
        const mappedIso = toIsoUtc(mapped);
        return {
          targetIsoDate: isoDate,
          comparableIsoDate: mappedIso,
          comparableLabelShort: formatIsoDateShortNl(mappedIso),
          comparableLabelFull: `${formatIsoDateFullNl(mappedIso)} (${prevPeriod.name})`,
          matchedBySchoolHoliday: true,
          holidayContext: `${info.schoolHoliday.name} België`
        };
      }
    }
  }

  // 3. Reguliere dag: zelfde weekdag ~52 weken (364 dagen) eerder
  const prevRegular = new Date(target.getTime() - 364 * 86400000);
  const prevIso = toIsoUtc(prevRegular);
  return {
    targetIsoDate: isoDate,
    comparableIsoDate: prevIso,
    comparableLabelShort: formatIsoDateShortNl(prevIso),
    comparableLabelFull: formatIsoDateFullNl(prevIso),
    matchedBySchoolHoliday: false,
    holidayContext: info.fullLabel
  };
}
