import { Department } from '../types';
import {
  getDateOfISOWeek,
  getISOYearForWeek,
  SPECIAL_DAYS_LIST,
  SPECIAL_DAYS_WEEK_NUMBER
} from './weekUtils';
import {
  BelgianDayHolidayInfo,
  ComparablePreviousYearDay,
  getBelgianHolidayInfoForDate,
  getComparablePreviousYearDay
} from './belgianSchoolHolidays';
import {
  JANUARY_2025_ACTUALS,
  JANUARY_2026_ACTUALS,
  JANUARY_2027_FORECAST,
  JANUARY_2027_FORECAST_BY_DATE,
  JANUARY_2027_WEEK_NUMBERS,
  MultiYearComparableReference
} from './january2027Forecast';
import {
  getCustomDayForecastByIsoDate,
  getCustomForecastWeekNumbers
} from './customHistoricalForecast';

export { getCustomForecastWeekNumbers };

export {
  JANUARY_2025_ACTUALS,
  JANUARY_2026_ACTUALS,
  JANUARY_2027_FORECAST,
  JANUARY_2027_FORECAST_BY_DATE,
  JANUARY_2027_WEEK_NUMBERS
};
export type { MultiYearComparableReference };

/**
 * Beoordeling van gepresteerde uren op basis van de geüploade Horeca-omzet/uur normen (2025):
 * - 'too_many':   Donkerrood (< ondergrens) — te veel uren ingezet / lage productiviteit
 * - 'attention':  Oranje (onder basisnorm) — iets te veel uren (aandachtszone)
 * - 'sufficient': Groen (op doel) — voldoende / optimale uren
 * - 'too_few':    Lichtrood (> bovengrens) — te weinig uren / onderbezetting & hoge werkdruk
 */
export type HoursPerformanceStatus = 'too_many' | 'attention' | 'sufficient' | 'too_few';

export interface HoursPerformanceBadgeMeta {
  status: HoursPerformanceStatus;
  shortLabel: string;
  label: string;
  detailLabel: string;
  badgeClass: string;
  compactClass: string;
}

export const HOURS_PERFORMANCE_META: Record<HoursPerformanceStatus, HoursPerformanceBadgeMeta> = {
  too_many: {
    status: 'too_many',
    shortLabel: 'Te veel',
    label: 'Te veel uren',
    detailLabel: 'Te veel uren (onder ondergrens — overbezetting)',
    badgeClass: 'bg-red-100 text-red-900 border-red-300',
    compactClass: 'bg-red-100 text-red-800 border-red-200'
  },
  attention: {
    status: 'attention',
    shortLabel: 'Iets te veel',
    label: 'Iets te veel uren',
    detailLabel: 'Iets te veel uren (onder basisnorm — aandachtszone)',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
    compactClass: 'bg-orange-100 text-orange-800 border-orange-200'
  },
  sufficient: {
    status: 'sufficient',
    shortLabel: 'Voldoende',
    label: 'Voldoende uren',
    detailLabel: 'Voldoende uren (op doel — optimale bezetting)',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    compactClass: 'bg-emerald-100 text-emerald-800 border-emerald-200'
  },
  too_few: {
    status: 'too_few',
    shortLabel: 'Te weinig',
    label: 'Te weinig uren',
    detailLabel: 'Te weinig uren (boven bovengrens — onderbezetting / hoge werkdruk)',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    compactClass: 'bg-rose-100 text-rose-800 border-rose-200'
  }
};

export interface December2025ActualDay {
  isoDate: string;
  keukenHours: number;
  zaalHours: number;
  totalHours: number;
  statusTotal: HoursPerformanceStatus;
  statusKeuken: HoursPerformanceStatus;
  statusZaal: HoursPerformanceStatus;
  revenuePerHourTotal: number;
  revenuePerHourKeuken: number;
  revenuePerHourZaal: number;
}

/**
 * Exacte cijfers & bezettingsstatussen uit het geüploade december 2025 overzicht.
 */
export const DECEMBER_2025_ACTUALS: December2025ActualDay[] = [
  { isoDate: '2025-12-01', keukenHours: 32, zaalHours: 31.5, totalHours: 63.5, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'attention', revenuePerHourTotal: 75.85, revenuePerHourKeuken: 98.57, revenuePerHourZaal: 152.9 },
  { isoDate: '2025-12-02', keukenHours: 33.75, zaalHours: 28.25, totalHours: 62, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'attention', revenuePerHourTotal: 69.04, revenuePerHourKeuken: 83.29, revenuePerHourZaal: 151.52 },
  { isoDate: '2025-12-03', keukenHours: 33.5, zaalHours: 36.75, totalHours: 70.25, statusTotal: 'too_few', statusKeuken: 'sufficient', statusZaal: 'too_few', revenuePerHourTotal: 95.64, revenuePerHourKeuken: 128.8, revenuePerHourZaal: 182.82 },
  { isoDate: '2025-12-04', keukenHours: 35.5, zaalHours: 35.5, totalHours: 71, statusTotal: 'sufficient', statusKeuken: 'attention', statusZaal: 'too_few', revenuePerHourTotal: 90.35, revenuePerHourKeuken: 121.74, revenuePerHourZaal: 180.69 },
  { isoDate: '2025-12-05', keukenHours: 46.75, zaalHours: 46.75, totalHours: 93.5, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'too_few', revenuePerHourTotal: 105.32, revenuePerHourKeuken: 147.08, revenuePerHourZaal: 210.64 },
  { isoDate: '2025-12-06', keukenHours: 41.5, zaalHours: 44, totalHours: 85.5, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_many', revenuePerHourTotal: 73.95, revenuePerHourKeuken: 102.74, revenuePerHourZaal: 143.7 },
  { isoDate: '2025-12-07', keukenHours: 48.25, zaalHours: 59.5, totalHours: 107.75, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_many', revenuePerHourTotal: 73.11, revenuePerHourKeuken: 111.26, revenuePerHourZaal: 132.4 },
  { isoDate: '2025-12-08', keukenHours: 30.75, zaalHours: 28, totalHours: 58.75, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_many', revenuePerHourTotal: 68.27, revenuePerHourKeuken: 85.97, revenuePerHourZaal: 143.24 },
  { isoDate: '2025-12-09', keukenHours: 34.5, zaalHours: 34.5, totalHours: 69, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_many', revenuePerHourTotal: 73.42, revenuePerHourKeuken: 93.74, revenuePerHourZaal: 146.84 },
  { isoDate: '2025-12-10', keukenHours: 29.25, zaalHours: 33.25, totalHours: 62.5, statusTotal: 'attention', statusKeuken: 'attention', statusZaal: 'attention', revenuePerHourTotal: 84.9, revenuePerHourKeuken: 117.18, revenuePerHourZaal: 159.59 },
  { isoDate: '2025-12-11', keukenHours: 31, zaalHours: 35, totalHours: 66, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'too_few', revenuePerHourTotal: 100.98, revenuePerHourKeuken: 144.88, revenuePerHourZaal: 190.43 },
  { isoDate: '2025-12-12', keukenHours: 34.5, zaalHours: 43.75, totalHours: 78.25, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'sufficient', revenuePerHourTotal: 99.63, revenuePerHourKeuken: 153.07, revenuePerHourZaal: 178.2 },
  { isoDate: '2025-12-13', keukenHours: 49.75, zaalHours: 51.5, totalHours: 101.25, statusTotal: 'attention', statusKeuken: 'attention', statusZaal: 'sufficient', revenuePerHourTotal: 85.04, revenuePerHourKeuken: 119.7, revenuePerHourZaal: 167.19 },
  { isoDate: '2025-12-14', keukenHours: 47, zaalHours: 56.25, totalHours: 103.25, statusTotal: 'attention', statusKeuken: 'attention', statusZaal: 'attention', revenuePerHourTotal: 83.61, revenuePerHourKeuken: 124.16, revenuePerHourZaal: 153.48 },
  { isoDate: '2025-12-15', keukenHours: 31.25, zaalHours: 33, totalHours: 64.25, statusTotal: 'attention', statusKeuken: 'attention', statusZaal: 'sufficient', revenuePerHourTotal: 83.32, revenuePerHourKeuken: 109.12, revenuePerHourZaal: 162.22 },
  { isoDate: '2025-12-16', keukenHours: 38.5, zaalHours: 24.5, totalHours: 63, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_few', revenuePerHourTotal: 74.72, revenuePerHourKeuken: 77.73, revenuePerHourZaal: 192.13 },
  { isoDate: '2025-12-17', keukenHours: 39.75, zaalHours: 37, totalHours: 76.75, statusTotal: 'too_few', statusKeuken: 'sufficient', statusZaal: 'too_few', revenuePerHourTotal: 101.2, revenuePerHourKeuken: 133.36, revenuePerHourZaal: 209.92 },
  { isoDate: '2025-12-18', keukenHours: 41.25, zaalHours: 30.5, totalHours: 71.75, statusTotal: 'too_few', statusKeuken: 'sufficient', statusZaal: 'too_few', revenuePerHourTotal: 114.87, revenuePerHourKeuken: 133.56, revenuePerHourZaal: 270.23 },
  { isoDate: '2025-12-19', keukenHours: 43.25, zaalHours: 46, totalHours: 89.25, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'too_few', revenuePerHourTotal: 95.28, revenuePerHourKeuken: 138.55, revenuePerHourZaal: 184.86 },
  { isoDate: '2025-12-20', keukenHours: 44, zaalHours: 42.5, totalHours: 86.5, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'too_few', revenuePerHourTotal: 119.91, revenuePerHourKeuken: 161.05, revenuePerHourZaal: 244.04 },
  { isoDate: '2025-12-21', keukenHours: 49.25, zaalHours: 54.75, totalHours: 104, statusTotal: 'too_few', statusKeuken: 'attention', statusZaal: 'sufficient', revenuePerHourTotal: 94.65, revenuePerHourKeuken: 134.41, revenuePerHourZaal: 179.79 },
  { isoDate: '2025-12-22', keukenHours: 37.25, zaalHours: 37.25, totalHours: 74.5, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'too_few', revenuePerHourTotal: 115.56, revenuePerHourKeuken: 162.81, revenuePerHourZaal: 231.12 },
  { isoDate: '2025-12-23', keukenHours: 42.75, zaalHours: 48.25, totalHours: 91, statusTotal: 'too_few', statusKeuken: 'sufficient', statusZaal: 'sufficient', revenuePerHourTotal: 95.25, revenuePerHourKeuken: 135.04, revenuePerHourZaal: 179.64 },
  { isoDate: '2025-12-24', keukenHours: 11.5, zaalHours: 12.5, totalHours: 24, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_many', revenuePerHourTotal: 47.49, revenuePerHourKeuken: 52.79, revenuePerHourZaal: 91.18 },
  { isoDate: '2025-12-25', keukenHours: 29, zaalHours: 22.5, totalHours: 51.5, statusTotal: 'attention', statusKeuken: 'too_many', statusZaal: 'too_few', revenuePerHourTotal: 85.75, revenuePerHourKeuken: 96.14, revenuePerHourZaal: 196.26 },
  { isoDate: '2025-12-26', keukenHours: 42.75, zaalHours: 40.25, totalHours: 83, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_many', revenuePerHourTotal: 69.91, revenuePerHourKeuken: 89.74, revenuePerHourZaal: 144.17 },
  { isoDate: '2025-12-27', keukenHours: 29, zaalHours: 50, totalHours: 79, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'too_few', revenuePerHourTotal: 116.83, revenuePerHourKeuken: 211.55, revenuePerHourZaal: 184.59 },
  { isoDate: '2025-12-28', keukenHours: 44, zaalHours: 57.75, totalHours: 101.75, statusTotal: 'too_few', statusKeuken: 'sufficient', statusZaal: 'sufficient', revenuePerHourTotal: 99.72, revenuePerHourKeuken: 147.03, revenuePerHourZaal: 175.7 },
  { isoDate: '2025-12-29', keukenHours: 35.5, zaalHours: 32.75, totalHours: 68.25, statusTotal: 'too_few', statusKeuken: 'too_few', statusZaal: 'too_few', revenuePerHourTotal: 120.21, revenuePerHourKeuken: 160.12, revenuePerHourZaal: 250.52 },
  { isoDate: '2025-12-30', keukenHours: 39, zaalHours: 45.25, totalHours: 84.25, statusTotal: 'attention', statusKeuken: 'attention', statusZaal: 'attention', revenuePerHourTotal: 82.98, revenuePerHourKeuken: 114.41, revenuePerHourZaal: 154.5 },
  { isoDate: '2025-12-31', keukenHours: 11.5, zaalHours: 6.75, totalHours: 18.25, statusTotal: 'too_many', statusKeuken: 'too_many', statusZaal: 'too_few', revenuePerHourTotal: 74.35, revenuePerHourKeuken: 40.78, revenuePerHourZaal: 201.02 }
];

export const DECEMBER_2025_ACTUALS_BY_DATE: Record<string, December2025ActualDay> =
  DECEMBER_2025_ACTUALS.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, December2025ActualDay>);

export interface December2026DayForecast {
  isoDate: string; // YYYY-MM-DD in december 2026 of januari 2027
  predictedKeukenHours: number;
  predictedZaalHours: number;
  predictedTotalHours: number;
  comparable2025IsoDate: string; // YYYY-MM-DD referentiedatum
  comparable2025LabelShort: string; // bvb. "Zo 7 dec 2025" of "Ma 6/5 jan '25/'26"
  comparable2025LabelFull: string; // bvb. "zondag 7 december 2025" of "Ma 6 jan 2025 & Ma 5 jan 2026"
  comparable2025KeukenHours: number;
  comparable2025ZaalHours: number;
  comparable2025TotalHours: number;
  comparable2025StatusTotal: HoursPerformanceStatus;
  comparable2025StatusKeuken: HoursPerformanceStatus;
  comparable2025StatusZaal: HoursPerformanceStatus;
  comparable2025RevenuePerHourTotal: number;
  comparable2025RevenuePerHourKeuken: number;
  comparable2025RevenuePerHourZaal: number;
  isSchoolHoliday: boolean;
  schoolHolidayLabel?: string;
  holidayNote?: string;
  /** Korte jaaraanduiding voor badges ("'25" voor december, "'25/'26" voor januari 2027) */
  referenceShortTag?: string;
  /** Leesbare referentieperiode ("dec 2025" of "jan 2025 & 2026") */
  referencePeriodLabel?: string;
  /** Detailcijfers per afzonderlijk referentiejaar (januari 2025 & januari 2026) */
  multiYearReference?: MultiYearComparableReference;
}

export interface December2026WeekForecastSummary {
  daysCovered: number;
  zaalHours: number;
  keukenHours: number;
  totalHours: number;
  filteredHours: number;
  predictedZaalHours: number;
  predictedKeukenHours: number;
  predictedTotalHours: number;
  predictedFilteredHours: number;
  referencePeriodLabel: string;
  referenceShortTag: string;
  hasMultiYearJanReference: boolean;
}

interface RawDecember2026Entry {
  isoDate: string;
  predictedKeukenHours: number;
  predictedZaalHours: number;
  predictedTotalHours: number;
  comparable2025IsoDate: string;
  comparable2025LabelShort: string;
  comparable2025LabelFull: string;
  holidayNote?: string;
}

/**
 * December 2026 referentiekoppeling naar overeenkomstige dagen in december 2025,
 * rekening houdend met weekdag, feestdagen én de Belgische schoolvakanties
 * (Kerstvakantie 2026: ma 21 dec 2026 – zo 3 jan 2027 ↔ Kerstvakantie 2025: ma 22 dec 2025 – zo 4 jan 2026).
 */
const RAW_DECEMBER_2026_MAPPING: RawDecember2026Entry[] = [
  {
    isoDate: '2026-12-01',
    predictedKeukenHours: 24.5,
    predictedZaalHours: 27.75,
    predictedTotalHours: 52.25,
    comparable2025IsoDate: '2025-12-02',
    comparable2025LabelShort: 'Di 2 dec 2025',
    comparable2025LabelFull: 'dinsdag 2 december 2025'
  },
  {
    isoDate: '2026-12-02',
    predictedKeukenHours: 37.5,
    predictedZaalHours: 43.25,
    predictedTotalHours: 80.75,
    comparable2025IsoDate: '2025-12-03',
    comparable2025LabelShort: 'Wo 3 dec 2025',
    comparable2025LabelFull: 'woensdag 3 december 2025'
  },
  {
    isoDate: '2026-12-03',
    predictedKeukenHours: 37.5,
    predictedZaalHours: 41.5,
    predictedTotalHours: 79,
    comparable2025IsoDate: '2025-12-04',
    comparable2025LabelShort: 'Do 4 dec 2025',
    comparable2025LabelFull: 'donderdag 4 december 2025'
  },
  {
    isoDate: '2026-12-04',
    predictedKeukenHours: 59.75,
    predictedZaalHours: 63.75,
    predictedTotalHours: 123.5,
    comparable2025IsoDate: '2025-12-05',
    comparable2025LabelShort: 'Vr 5 dec 2025',
    comparable2025LabelFull: 'vrijdag 5 december 2025'
  },
  {
    isoDate: '2026-12-05',
    predictedKeukenHours: 37,
    predictedZaalHours: 41,
    predictedTotalHours: 78,
    comparable2025IsoDate: '2025-12-06',
    comparable2025LabelShort: 'Za 6 dec 2025',
    comparable2025LabelFull: 'zaterdag 6 december 2025 (Sinterklaas)',
    holidayNote: 'Sinterklaasweekend'
  },
  {
    isoDate: '2026-12-06',
    predictedKeukenHours: 41.25,
    predictedZaalHours: 51,
    predictedTotalHours: 92.25,
    comparable2025IsoDate: '2025-12-07',
    comparable2025LabelShort: 'Zo 7 dec 2025',
    comparable2025LabelFull: 'zondag 7 december 2025',
    holidayNote: 'Sinterklaas'
  },
  {
    isoDate: '2026-12-07',
    predictedKeukenHours: 23,
    predictedZaalHours: 26,
    predictedTotalHours: 49,
    comparable2025IsoDate: '2025-12-08',
    comparable2025LabelShort: 'Ma 8 dec 2025',
    comparable2025LabelFull: 'maandag 8 december 2025'
  },
  {
    isoDate: '2026-12-08',
    predictedKeukenHours: 28,
    predictedZaalHours: 32.75,
    predictedTotalHours: 60.75,
    comparable2025IsoDate: '2025-12-09',
    comparable2025LabelShort: 'Di 9 dec 2025',
    comparable2025LabelFull: 'dinsdag 9 december 2025'
  },
  {
    isoDate: '2026-12-09',
    predictedKeukenHours: 29.75,
    predictedZaalHours: 34.25,
    predictedTotalHours: 64,
    comparable2025IsoDate: '2025-12-10',
    comparable2025LabelShort: 'Wo 10 dec 2025',
    comparable2025LabelFull: 'woensdag 10 december 2025'
  },
  {
    isoDate: '2026-12-10',
    predictedKeukenHours: 39,
    predictedZaalHours: 43.25,
    predictedTotalHours: 82.25,
    comparable2025IsoDate: '2025-12-11',
    comparable2025LabelShort: 'Do 11 dec 2025',
    comparable2025LabelFull: 'donderdag 11 december 2025'
  },
  {
    isoDate: '2026-12-11',
    predictedKeukenHours: 45.75,
    predictedZaalHours: 50.5,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-12',
    comparable2025LabelShort: 'Vr 12 dec 2025',
    comparable2025LabelFull: 'vrijdag 12 december 2025'
  },
  {
    isoDate: '2026-12-12',
    predictedKeukenHours: 51.75,
    predictedZaalHours: 55.75,
    predictedTotalHours: 107.5,
    comparable2025IsoDate: '2025-12-13',
    comparable2025LabelShort: 'Za 13 dec 2025',
    comparable2025LabelFull: 'zaterdag 13 december 2025'
  },
  {
    isoDate: '2026-12-13',
    predictedKeukenHours: 45,
    predictedZaalHours: 55.75,
    predictedTotalHours: 100.75,
    comparable2025IsoDate: '2025-12-14',
    comparable2025LabelShort: 'Zo 14 dec 2025',
    comparable2025LabelFull: 'zondag 14 december 2025'
  },
  {
    isoDate: '2026-12-14',
    predictedKeukenHours: 29.5,
    predictedZaalHours: 34.5,
    predictedTotalHours: 64,
    comparable2025IsoDate: '2025-12-15',
    comparable2025LabelShort: 'Ma 15 dec 2025',
    comparable2025LabelFull: 'maandag 15 december 2025'
  },
  {
    isoDate: '2026-12-15',
    predictedKeukenHours: 26,
    predictedZaalHours: 30.25,
    predictedTotalHours: 56.25,
    comparable2025IsoDate: '2025-12-16',
    comparable2025LabelShort: 'Di 16 dec 2025',
    comparable2025LabelFull: 'dinsdag 16 december 2025'
  },
  {
    isoDate: '2026-12-16',
    predictedKeukenHours: 46,
    predictedZaalHours: 50.25,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-17',
    comparable2025LabelShort: 'Wo 17 dec 2025',
    comparable2025LabelFull: 'woensdag 17 december 2025'
  },
  {
    isoDate: '2026-12-17',
    predictedKeukenHours: 47.75,
    predictedZaalHours: 53.25,
    predictedTotalHours: 101,
    comparable2025IsoDate: '2025-12-18',
    comparable2025LabelShort: 'Do 18 dec 2025',
    comparable2025LabelFull: 'donderdag 18 december 2025'
  },
  {
    isoDate: '2026-12-18',
    predictedKeukenHours: 52,
    predictedZaalHours: 55.25,
    predictedTotalHours: 107.25,
    comparable2025IsoDate: '2025-12-19',
    comparable2025LabelShort: 'Vr 19 dec 2025',
    comparable2025LabelFull: 'vrijdag 19 december 2025 (laatste schooldag)'
  },
  {
    isoDate: '2026-12-19',
    predictedKeukenHours: 61.5,
    predictedZaalHours: 67.25,
    predictedTotalHours: 128.75,
    comparable2025IsoDate: '2025-12-20',
    comparable2025LabelShort: 'Za 20 dec 2025',
    comparable2025LabelFull: 'zaterdag 20 december 2025 (startweekend Kerstvakantie)',
    holidayNote: 'Start Kerstvakantie'
  },
  {
    isoDate: '2026-12-20',
    predictedKeukenHours: 51,
    predictedZaalHours: 63.75,
    predictedTotalHours: 114.75,
    comparable2025IsoDate: '2025-12-21',
    comparable2025LabelShort: 'Zo 21 dec 2025',
    comparable2025LabelFull: 'zondag 21 december 2025 (startweekend Kerstvakantie)',
    holidayNote: 'Start Kerstvakantie'
  },
  {
    isoDate: '2026-12-21',
    predictedKeukenHours: 52.75,
    predictedZaalHours: 55.75,
    predictedTotalHours: 108.5,
    comparable2025IsoDate: '2025-12-22',
    comparable2025LabelShort: 'Ma 22 dec 2025',
    comparable2025LabelFull: 'maandag 22 december 2025 (Kerstvakantie)',
    holidayNote: 'Kerstvakantie'
  },
  {
    isoDate: '2026-12-22',
    predictedKeukenHours: 50.25,
    predictedZaalHours: 56,
    predictedTotalHours: 106.25,
    comparable2025IsoDate: '2025-12-23',
    comparable2025LabelShort: 'Di 23 dec 2025',
    comparable2025LabelFull: 'dinsdag 23 december 2025 (Kerstvakantie)',
    holidayNote: 'Kerstvakantie'
  },
  {
    // Wo 23 dec 2026 valt in de Belgische Kerstvakantie (dag vóór Kerstavond).
    // In 2025 was wo 24 dec Kerstavond; de overeenkomstige vakantiedag vóór Kerstavond was di 23 dec 2025.
    isoDate: '2026-12-23',
    predictedKeukenHours: 46,
    predictedZaalHours: 50.25,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-23',
    comparable2025LabelShort: 'Di 23 dec 2025',
    comparable2025LabelFull: 'dinsdag 23 december 2025 (Kerstvakantie, dag vóór Kerstavond)',
    holidayNote: 'Kerstvakantie'
  },
  {
    isoDate: '2026-12-24',
    predictedKeukenHours: 5.25,
    predictedZaalHours: 7.25,
    predictedTotalHours: 12.5,
    comparable2025IsoDate: '2025-12-24',
    comparable2025LabelShort: 'Wo 24 dec 2025',
    comparable2025LabelFull: 'woensdag 24 december 2025 (Kerstavond • Kerstvakantie)',
    holidayNote: 'Kerstavond (dicht 17u)'
  },
  {
    isoDate: '2026-12-25',
    predictedKeukenHours: 24.25,
    predictedZaalHours: 28.5,
    predictedTotalHours: 52.75,
    comparable2025IsoDate: '2025-12-25',
    comparable2025LabelShort: 'Do 25 dec 2025',
    comparable2025LabelFull: 'donderdag 25 december 2025 (Kerstmis • Kerstvakantie)',
    holidayNote: 'Kerstmis'
  },
  {
    isoDate: '2026-12-26',
    predictedKeukenHours: 33.25,
    predictedZaalHours: 37.5,
    predictedTotalHours: 70.75,
    comparable2025IsoDate: '2025-12-26',
    comparable2025LabelShort: 'Vr 26 dec 2025',
    comparable2025LabelFull: 'vrijdag 26 december 2025 (2e Kerstdag • Kerstvakantie)',
    holidayNote: '2e Kerstdag'
  },
  {
    isoDate: '2026-12-27',
    predictedKeukenHours: 49.75,
    predictedZaalHours: 65.5,
    predictedTotalHours: 115.25,
    comparable2025IsoDate: '2025-12-28',
    comparable2025LabelShort: 'Zo 28 dec 2025',
    comparable2025LabelFull: 'zondag 28 december 2025 (Kerstvakantie)',
    holidayNote: 'Kerstvakantie'
  },
  {
    isoDate: '2026-12-28',
    predictedKeukenHours: 49.25,
    predictedZaalHours: 53.25,
    predictedTotalHours: 102.5,
    comparable2025IsoDate: '2025-12-29',
    comparable2025LabelShort: 'Ma 29 dec 2025',
    comparable2025LabelFull: 'maandag 29 december 2025 (Kerstvakantie)',
    holidayNote: 'Kerstvakantie'
  },
  {
    isoDate: '2026-12-29',
    predictedKeukenHours: 38.75,
    predictedZaalHours: 45,
    predictedTotalHours: 83.75,
    comparable2025IsoDate: '2025-12-30',
    comparable2025LabelShort: 'Di 30 dec 2025',
    comparable2025LabelFull: 'dinsdag 30 december 2025 (Kerstvakantie)',
    holidayNote: 'Kerstvakantie'
  },
  {
    // Wo 30 dec 2026 valt in de Belgische Kerstvakantie (dag vóór Oudejaarsavond).
    // In 2025 was wo 31 dec Oudejaarsavond; de overeenkomstige vakantiedag vóór Oudejaar was di 30 dec 2025.
    isoDate: '2026-12-30',
    predictedKeukenHours: 46,
    predictedZaalHours: 50.25,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-30',
    comparable2025LabelShort: 'Di 30 dec 2025',
    comparable2025LabelFull: 'dinsdag 30 december 2025 (Kerstvakantie, dag vóór Oudejaar)',
    holidayNote: 'Kerstvakantie'
  },
  {
    isoDate: '2026-12-31',
    predictedKeukenHours: 4,
    predictedZaalHours: 8.5,
    predictedTotalHours: 12.5,
    comparable2025IsoDate: '2025-12-31',
    comparable2025LabelShort: 'Wo 31 dec 2025',
    comparable2025LabelFull: 'woensdag 31 december 2025 (Oudejaarsavond • Kerstvakantie)',
    holidayNote: 'Oudejaarsavond (dicht 17u)'
  }
];

export const DECEMBER_2026_FORECAST: December2026DayForecast[] = RAW_DECEMBER_2026_MAPPING.map(item => {
  const actual2025 = DECEMBER_2025_ACTUALS_BY_DATE[item.comparable2025IsoDate];
  const holidayInfo = getBelgianHolidayInfoForDate(item.isoDate);

  return {
    ...item,
    comparable2025KeukenHours: actual2025?.keukenHours ?? 0,
    comparable2025ZaalHours: actual2025?.zaalHours ?? 0,
    comparable2025TotalHours: actual2025?.totalHours ?? 0,
    comparable2025StatusTotal: actual2025?.statusTotal ?? 'sufficient',
    comparable2025StatusKeuken: actual2025?.statusKeuken ?? 'sufficient',
    comparable2025StatusZaal: actual2025?.statusZaal ?? 'sufficient',
    comparable2025RevenuePerHourTotal: actual2025?.revenuePerHourTotal ?? 0,
    comparable2025RevenuePerHourKeuken: actual2025?.revenuePerHourKeuken ?? 0,
    comparable2025RevenuePerHourZaal: actual2025?.revenuePerHourZaal ?? 0,
    isSchoolHoliday: holidayInfo.isSchoolHoliday,
    schoolHolidayLabel: holidayInfo.schoolHoliday?.name,
    referenceShortTag: "'25",
    referencePeriodLabel: 'dec 2025'
  };
});

export const DECEMBER_2026_FORECAST_BY_DATE: Record<string, December2026DayForecast> =
  DECEMBER_2026_FORECAST.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, December2026DayForecast>);

/**
 * Gecombineerde opzoektabel voor zowel december 2026 (op basis van dec 2025)
 * als januari 2027 (op basis van jan 2025 én jan 2026).
 */
export const ALL_FORECAST_BY_DATE: Record<string, December2026DayForecast> = {
  ...DECEMBER_2026_FORECAST_BY_DATE,
  ...JANUARY_2027_FORECAST_BY_DATE
};

/**
 * ISO weken waarin december 2026 dagen vallen (Week 49 t/m Week 53).
 */
export const DECEMBER_2026_WEEK_NUMBERS = [49, 50, 51, 52, 53];

/**
 * Alle ISO weken waarvoor historische referentiedata beschikbaar is (december 2026 + januari 2027).
 */
export const FORECAST_WEEK_NUMBERS = [49, 50, 51, 52, 53, 1, 2, 3, 4];

/**
 * Berekent exact YYYY-MM-DD voor (weekNumber, dayIndex).
 */
export function resolveWeekDayIsoDate(weekNumber: number, dayIndex: number): string {
  if (weekNumber === SPECIAL_DAYS_WEEK_NUMBER) {
    return SPECIAL_DAYS_LIST[dayIndex]?.isoDate || '';
  }
  const year = DECEMBER_2026_WEEK_NUMBERS.includes(weekNumber)
    ? 2026
    : weekNumber >= 1 && weekNumber <= 4
    ? 2027
    : getISOYearForWeek(weekNumber);
  const mon = getDateOfISOWeek(weekNumber, year);
  const d = new Date(mon.getTime() + dayIndex * 86400000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Geeft de Belgische schoolvakantie- en feestdaginfo voor elke week & dag.
 */
export function getWeekDayBelgianHolidayInfo(
  weekNumber: number,
  dayIndex: number
): BelgianDayHolidayInfo | null {
  const isoDate = resolveWeekDayIsoDate(weekNumber, dayIndex);
  if (!isoDate) return null;
  return getBelgianHolidayInfoForDate(isoDate);
}

/**
 * Geeft de overeenkomstige dag(en) uit het referentiejaar voor elke willekeurige week & dag
 * (met voorrang voor de december 2025 en januari 2025/2026 koppelingen én Belgische schoolvakanties).
 */
export function getWeekDayComparablePreviousYear(
  weekNumber: number,
  dayIndex: number
): ComparablePreviousYearDay | null {
  const isoDate = resolveWeekDayIsoDate(weekNumber, dayIndex);
  if (!isoDate) return null;
  const matched = getCustomDayForecastByIsoDate(isoDate) || ALL_FORECAST_BY_DATE[isoDate];
  if (matched) {
    return {
      targetIsoDate: isoDate,
      comparableIsoDate: matched.comparable2025IsoDate,
      comparableLabelShort: matched.comparable2025LabelShort,
      comparableLabelFull: matched.comparable2025LabelFull,
      matchedBySchoolHoliday: matched.isSchoolHoliday,
      holidayContext: matched.schoolHolidayLabel || matched.holidayNote
    };
  }
  return getComparablePreviousYearDay(isoDate);
}

/**
 * Zoekt de vergelijkbare referentiedag + gewerkte uren, norm-richturen en bezettingsstatus
 * voor een specifieke week en dagindex (december 2026 via dec 2025; januari 2027 via jan 2025 & jan 2026;
 * of zelf geïmporteerde maandcijfers via CSV/Excel).
 */
export function getDecember2026DayForecast(
  weekNumber: number,
  dayIndex: number
): December2026DayForecast | null {
  const isoDate = resolveWeekDayIsoDate(weekNumber, dayIndex);
  if (!isoDate) return null;
  return getCustomDayForecastByIsoDate(isoDate) || ALL_FORECAST_BY_DATE[isoDate] || null;
}

export function getReferenceShortTag(forecast: December2026DayForecast): string {
  return forecast.referenceShortTag || "'25";
}

export function getReferencePeriodLabel(forecast: December2026DayForecast): string {
  return forecast.referencePeriodLabel || 'dec 2025';
}

/**
 * Geeft de werkelijk gewerkte uren op de vergelijkbare dag in 2025 voor het gekozen afdelingsfilter ('all' | 'zaal' | 'keuken').
 */
export function getComparable2025HoursForDepartment(
  forecast: December2026DayForecast,
  departmentFilter: 'all' | Department
): number {
  if (departmentFilter === 'zaal') return forecast.comparable2025ZaalHours;
  if (departmentFilter === 'keuken') return forecast.comparable2025KeukenHours;
  return forecast.comparable2025TotalHours;
}

/**
 * Geeft de bezettingsbeoordeling (voldoende / te veel / iets te veel / te weinig uren)
 * uit het geüploade 2025 bestand voor het gekozen afdelingsfilter.
 */
export function getComparable2025StatusForDepartment(
  forecast: December2026DayForecast,
  departmentFilter: 'all' | Department
): HoursPerformanceStatus {
  if (departmentFilter === 'zaal') return forecast.comparable2025StatusZaal;
  if (departmentFilter === 'keuken') return forecast.comparable2025StatusKeuken;
  return forecast.comparable2025StatusTotal;
}

export function getComparable2025RevenuePerHourForDepartment(
  forecast: December2026DayForecast,
  departmentFilter: 'all' | Department
): number {
  if (departmentFilter === 'zaal') return forecast.comparable2025RevenuePerHourZaal;
  if (departmentFilter === 'keuken') return forecast.comparable2025RevenuePerHourKeuken;
  return forecast.comparable2025RevenuePerHourTotal;
}

export function getHoursStatusBadgeMeta(status: HoursPerformanceStatus): HoursPerformanceBadgeMeta {
  return HOURS_PERFORMANCE_META[status];
}

export interface Comparable2025ScopeSummary {
  status: HoursPerformanceStatus;
  badgeMeta: HoursPerformanceBadgeMeta;
  /** Korte aanduiding incl. zaal / keuken / beiden, bvb. "Te veel (keuken)" of "Te veel (beiden)" */
  compactText: string;
  /** Optionele tweede regel wanneer zaal & keuken tegenovergesteld of verschillend scoorden */
  subNote?: string;
  /** Volledige zin voor detailbanners en tooltips */
  fullText: string;
}

/**
 * Geeft een duidelijke beoordeling van de gepresteerde uren in 2025,
 * met expliciete vermelding of het om zaal, keuken of beiden ging.
 */
export function getComparable2025ScopeSummary(
  forecast: December2026DayForecast,
  departmentFilter: 'all' | Department
): Comparable2025ScopeSummary {
  const statusTotal = forecast.comparable2025StatusTotal;
  const statusZaal = forecast.comparable2025StatusZaal;
  const statusKeuken = forecast.comparable2025StatusKeuken;

  if (departmentFilter === 'zaal') {
    const meta = HOURS_PERFORMANCE_META[statusZaal];
    return {
      status: statusZaal,
      badgeMeta: meta,
      compactText: `${meta.shortLabel} (zaal)`,
      fullText: `${meta.label} in de zaal`
    };
  }

  if (departmentFilter === 'keuken') {
    const meta = HOURS_PERFORMANCE_META[statusKeuken];
    return {
      status: statusKeuken,
      badgeMeta: meta,
      compactText: `${meta.shortLabel} (keuken)`,
      fullText: `${meta.label} in de keuken`
    };
  }

  const zaalOver = statusZaal === 'too_many';
  const keukenOver = statusKeuken === 'too_many';
  const zaalAtt = statusZaal === 'attention';
  const keukenAtt = statusKeuken === 'attention';
  const zaalUnder = statusZaal === 'too_few';
  const keukenUnder = statusKeuken === 'too_few';

  // 1. Duidelijk te veel uren in beiden
  if (zaalOver && keukenOver) {
    return {
      status: 'too_many',
      badgeMeta: HOURS_PERFORMANCE_META.too_many,
      compactText: 'Te veel (beiden)',
      fullText: 'Te veel uren in beiden (zaal én keuken)'
    };
  }

  // 2. Te veel uren in één van de twee afdelingen (of totaal te veel)
  if (statusTotal === 'too_many' || (statusTotal === 'attention' && (zaalOver || keukenOver))) {
    if (keukenOver && !zaalOver) {
      const zaalMeta = HOURS_PERFORMANCE_META[statusZaal];
      return {
        status: 'too_many',
        badgeMeta: HOURS_PERFORMANCE_META.too_many,
        compactText: 'Te veel (keuken)',
        subNote: `Zaal: ${zaalMeta.shortLabel.toLowerCase()}`,
        fullText: `Te veel uren in de keuken (zaal: ${zaalMeta.label.toLowerCase()})`
      };
    }
    if (zaalOver && !keukenOver) {
      const keukenMeta = HOURS_PERFORMANCE_META[statusKeuken];
      return {
        status: 'too_many',
        badgeMeta: HOURS_PERFORMANCE_META.too_many,
        compactText: 'Te veel (zaal)',
        subNote: `Keuken: ${keukenMeta.shortLabel.toLowerCase()}`,
        fullText: `Te veel uren in de zaal (keuken: ${keukenMeta.label.toLowerCase()})`
      };
    }
    return {
      status: 'too_many',
      badgeMeta: HOURS_PERFORMANCE_META.too_many,
      compactText: 'Te veel (beiden)',
      fullText: 'Te veel uren in beiden (zaal én keuken)'
    };
  }

  // 3. Aandachtszone / iets te veel uren
  if (statusTotal === 'attention') {
    if (zaalAtt && keukenAtt) {
      return {
        status: 'attention',
        badgeMeta: HOURS_PERFORMANCE_META.attention,
        compactText: 'Iets te veel (beiden)',
        fullText: 'Iets te veel uren in beiden (zaal én keuken)'
      };
    }
    if (keukenAtt && !zaalAtt) {
      const zaalMeta = HOURS_PERFORMANCE_META[statusZaal];
      return {
        status: 'attention',
        badgeMeta: HOURS_PERFORMANCE_META.attention,
        compactText: 'Iets te veel (keuken)',
        subNote: `Zaal: ${zaalMeta.shortLabel.toLowerCase()}`,
        fullText: `Iets te veel uren in de keuken (zaal: ${zaalMeta.label.toLowerCase()})`
      };
    }
    if (zaalAtt && !keukenAtt) {
      const keukenMeta = HOURS_PERFORMANCE_META[statusKeuken];
      return {
        status: 'attention',
        badgeMeta: HOURS_PERFORMANCE_META.attention,
        compactText: 'Iets te veel (zaal)',
        subNote: `Keuken: ${keukenMeta.shortLabel.toLowerCase()}`,
        fullText: `Iets te veel uren in de zaal (keuken: ${keukenMeta.label.toLowerCase()})`
      };
    }
    return {
      status: 'attention',
      badgeMeta: HOURS_PERFORMANCE_META.attention,
      compactText: 'Iets te veel (beiden)',
      fullText: `Iets te veel uren (zaal: ${HOURS_PERFORMANCE_META[statusZaal].shortLabel.toLowerCase()}, keuken: ${HOURS_PERFORMANCE_META[statusKeuken].shortLabel.toLowerCase()})`
    };
  }

  // 4. Te weinig uren
  if (statusTotal === 'too_few') {
    if (zaalUnder && keukenUnder) {
      return {
        status: 'too_few',
        badgeMeta: HOURS_PERFORMANCE_META.too_few,
        compactText: 'Te weinig (beiden)',
        fullText: 'Te weinig uren in beiden (zaal én keuken)'
      };
    }
    if (zaalUnder && !keukenUnder) {
      const keukenMeta = HOURS_PERFORMANCE_META[statusKeuken];
      return {
        status: 'too_few',
        badgeMeta: HOURS_PERFORMANCE_META.too_few,
        compactText: 'Te weinig (zaal)',
        subNote: `Keuken: ${keukenMeta.shortLabel.toLowerCase()}`,
        fullText: `Te weinig uren in de zaal (keuken: ${keukenMeta.label.toLowerCase()})`
      };
    }
    if (keukenUnder && !zaalUnder) {
      const zaalMeta = HOURS_PERFORMANCE_META[statusZaal];
      return {
        status: 'too_few',
        badgeMeta: HOURS_PERFORMANCE_META.too_few,
        compactText: 'Te weinig (keuken)',
        subNote: `Zaal: ${zaalMeta.shortLabel.toLowerCase()}`,
        fullText: `Te weinig uren in de keuken (zaal: ${zaalMeta.label.toLowerCase()})`
      };
    }
    return {
      status: 'too_few',
      badgeMeta: HOURS_PERFORMANCE_META.too_few,
      compactText: 'Te weinig (beiden)',
      subNote: `Z: ${HOURS_PERFORMANCE_META[statusZaal].shortLabel.toLowerCase()} • K: ${HOURS_PERFORMANCE_META[statusKeuken].shortLabel.toLowerCase()}`,
      fullText: `Te weinig uren in totaal (zaal: ${HOURS_PERFORMANCE_META[statusZaal].label.toLowerCase()}, keuken: ${HOURS_PERFORMANCE_META[statusKeuken].label.toLowerCase()})`
    };
  }

  // 5. Voldoende uren
  if (statusZaal === 'sufficient' && statusKeuken === 'sufficient') {
    return {
      status: 'sufficient',
      badgeMeta: HOURS_PERFORMANCE_META.sufficient,
      compactText: 'Voldoende (beiden)',
      fullText: 'Voldoende uren in beiden (zaal én keuken)'
    };
  }
  return {
    status: 'sufficient',
    badgeMeta: HOURS_PERFORMANCE_META.sufficient,
    compactText: 'Voldoende (totaal)',
    subNote: `Z: ${HOURS_PERFORMANCE_META[statusZaal].shortLabel.toLowerCase()} • K: ${HOURS_PERFORMANCE_META[statusKeuken].shortLabel.toLowerCase()}`,
    fullText: `Voldoende uren totaal (zaal: ${HOURS_PERFORMANCE_META[statusZaal].label.toLowerCase()}, keuken: ${HOURS_PERFORMANCE_META[statusKeuken].label.toLowerCase()})`
  };
}

/**
 * Sommeert de referentie-uren (dec 2025 of gemiddelde jan 2025 & 2026) én norm-richturen
 * voor alle gedekte dagen in de geselecteerde week.
 */
export function getDecember2026WeekComparable2025Summary(
  weekNumber: number,
  departmentFilter: 'all' | Department
): December2026WeekForecastSummary {
  let daysCovered = 0;
  let zaalHours = 0;
  let keukenHours = 0;
  let totalHours = 0;
  let predictedZaalHours = 0;
  let predictedKeukenHours = 0;
  let predictedTotalHours = 0;
  let hasDec2025 = false;
  let hasJan2526 = false;
  const customLabels = new Set<string>();
  const customTags = new Set<string>();

  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const f = getDecember2026DayForecast(weekNumber, dayIdx);
    if (!f) continue;
    daysCovered += 1;
    zaalHours += f.comparable2025ZaalHours;
    keukenHours += f.comparable2025KeukenHours;
    totalHours += f.comparable2025TotalHours;
    predictedZaalHours += f.predictedZaalHours;
    predictedKeukenHours += f.predictedKeukenHours;
    predictedTotalHours += f.predictedTotalHours;
    if (f.multiYearReference) {
      hasJan2526 = true;
    } else if (f.referencePeriodLabel && f.referencePeriodLabel !== 'dec 2025') {
      customLabels.add(f.referencePeriodLabel);
      if (f.referenceShortTag) customTags.add(f.referenceShortTag);
    } else {
      hasDec2025 = true;
    }
  }

  zaalHours = Math.round(zaalHours * 100) / 100;
  keukenHours = Math.round(keukenHours * 100) / 100;
  totalHours = Math.round(totalHours * 100) / 100;
  predictedZaalHours = Math.round(predictedZaalHours * 100) / 100;
  predictedKeukenHours = Math.round(predictedKeukenHours * 100) / 100;
  predictedTotalHours = Math.round(predictedTotalHours * 100) / 100;

  const filteredHours =
    departmentFilter === 'zaal'
      ? zaalHours
      : departmentFilter === 'keuken'
      ? keukenHours
      : totalHours;

  const predictedFilteredHours =
    departmentFilter === 'zaal'
      ? predictedZaalHours
      : departmentFilter === 'keuken'
      ? predictedKeukenHours
      : predictedTotalHours;

  const customLabelArr = Array.from(customLabels);
  const referencePeriodLabel =
    customLabelArr.length > 0 && !hasDec2025 && !hasJan2526
      ? customLabelArr.join(' & ')
      : hasDec2025 && hasJan2526
      ? "dec '25 & jan '25/'26"
      : hasJan2526
      ? 'jan 2025 & 2026'
      : 'dec 2025';

  const customTagArr = Array.from(customTags);
  const referenceShortTag =
    customTagArr.length > 0 && !hasDec2025 && !hasJan2526
      ? customTagArr[0]
      : hasJan2526
      ? "'25/'26"
      : "'25";

  return {
    daysCovered,
    zaalHours,
    keukenHours,
    totalHours,
    filteredHours,
    predictedZaalHours,
    predictedKeukenHours,
    predictedTotalHours,
    predictedFilteredHours,
    referencePeriodLabel,
    referenceShortTag,
    hasMultiYearJanReference: hasJan2526
  };
}

/**
 * Geeft de voorspelde / norm-richturen voor het gekozen afdelingsfilter ('all' | 'zaal' | 'keuken').
 */
export function getForecastHoursForDepartment(
  forecast: December2026DayForecast,
  departmentFilter: 'all' | Department
): number {
  if (departmentFilter === 'zaal') return forecast.predictedZaalHours;
  if (departmentFilter === 'keuken') return forecast.predictedKeukenHours;
  return forecast.predictedTotalHours;
}

/**
 * Sommeert de norm-richturen voor alle gedekte dagen in de geselecteerde week.
 */
export function getDecember2026WeekForecastSummary(
  weekNumber: number,
  departmentFilter: 'all' | Department
): December2026WeekForecastSummary {
  const summary = getDecember2026WeekComparable2025Summary(weekNumber, departmentFilter);
  return {
    ...summary,
    zaalHours: summary.predictedZaalHours,
    keukenHours: summary.predictedKeukenHours,
    totalHours: summary.predictedTotalHours,
    filteredHours: summary.predictedFilteredHours
  };
}
