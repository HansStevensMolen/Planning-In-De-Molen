import { Department } from '../types';
import {
  getDateOfISOWeek,
  getISOYearForWeek,
  SPECIAL_DAYS_LIST,
  SPECIAL_DAYS_WEEK_NUMBER
} from './weekUtils';

export interface December2026DayForecast {
  isoDate: string; // YYYY-MM-DD in december 2026
  predictedKeukenHours: number;
  predictedZaalHours: number;
  predictedTotalHours: number;
  comparable2025IsoDate: string; // YYYY-MM-DD in december 2025
  comparable2025LabelShort: string; // bvb. "Zo 7 dec 2025"
  comparable2025LabelFull: string; // bvb. "zondag 7 december 2025"
  comparable2025KeukenHours: number;
  comparable2025ZaalHours: number;
  comparable2025TotalHours: number;
  holidayNote?: string;
}

export interface December2026WeekForecastSummary {
  daysCovered: number;
  zaalHours: number;
  keukenHours: number;
  totalHours: number;
  filteredHours: number;
}

/**
 * Volledige maandprognose december 2026 (tabblad December 2026) met bijhorende
 * vergelijkbare referentiedag uit december 2025 (tabblad December 2025).
 */
export const DECEMBER_2026_FORECAST: December2026DayForecast[] = [
  {
    isoDate: '2026-12-01',
    predictedKeukenHours: 24.5,
    predictedZaalHours: 27.75,
    predictedTotalHours: 52.25,
    comparable2025IsoDate: '2025-12-02',
    comparable2025LabelShort: 'Di 2 dec 2025',
    comparable2025LabelFull: 'dinsdag 2 december 2025',
    comparable2025KeukenHours: 33.75,
    comparable2025ZaalHours: 28.25,
    comparable2025TotalHours: 62
  },
  {
    isoDate: '2026-12-02',
    predictedKeukenHours: 37.5,
    predictedZaalHours: 43.25,
    predictedTotalHours: 80.75,
    comparable2025IsoDate: '2025-12-03',
    comparable2025LabelShort: 'Wo 3 dec 2025',
    comparable2025LabelFull: 'woensdag 3 december 2025',
    comparable2025KeukenHours: 33.5,
    comparable2025ZaalHours: 36.75,
    comparable2025TotalHours: 70.25
  },
  {
    isoDate: '2026-12-03',
    predictedKeukenHours: 37.5,
    predictedZaalHours: 41.5,
    predictedTotalHours: 79,
    comparable2025IsoDate: '2025-12-04',
    comparable2025LabelShort: 'Do 4 dec 2025',
    comparable2025LabelFull: 'donderdag 4 december 2025',
    comparable2025KeukenHours: 35.5,
    comparable2025ZaalHours: 35.5,
    comparable2025TotalHours: 71
  },
  {
    isoDate: '2026-12-04',
    predictedKeukenHours: 59.75,
    predictedZaalHours: 63.75,
    predictedTotalHours: 123.5,
    comparable2025IsoDate: '2025-12-05',
    comparable2025LabelShort: 'Vr 5 dec 2025',
    comparable2025LabelFull: 'vrijdag 5 december 2025',
    comparable2025KeukenHours: 46.75,
    comparable2025ZaalHours: 46.75,
    comparable2025TotalHours: 93.5
  },
  {
    isoDate: '2026-12-05',
    predictedKeukenHours: 37,
    predictedZaalHours: 41,
    predictedTotalHours: 78,
    comparable2025IsoDate: '2025-12-06',
    comparable2025LabelShort: 'Za 6 dec 2025',
    comparable2025LabelFull: 'zaterdag 6 december 2025',
    comparable2025KeukenHours: 41.5,
    comparable2025ZaalHours: 44,
    comparable2025TotalHours: 85.5,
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
    comparable2025KeukenHours: 48.25,
    comparable2025ZaalHours: 59.5,
    comparable2025TotalHours: 107.75
  },
  {
    isoDate: '2026-12-07',
    predictedKeukenHours: 23,
    predictedZaalHours: 26,
    predictedTotalHours: 49,
    comparable2025IsoDate: '2025-12-08',
    comparable2025LabelShort: 'Ma 8 dec 2025',
    comparable2025LabelFull: 'maandag 8 december 2025',
    comparable2025KeukenHours: 30.75,
    comparable2025ZaalHours: 28,
    comparable2025TotalHours: 58.75
  },
  {
    isoDate: '2026-12-08',
    predictedKeukenHours: 28,
    predictedZaalHours: 32.75,
    predictedTotalHours: 60.75,
    comparable2025IsoDate: '2025-12-09',
    comparable2025LabelShort: 'Di 9 dec 2025',
    comparable2025LabelFull: 'dinsdag 9 december 2025',
    comparable2025KeukenHours: 34.5,
    comparable2025ZaalHours: 34.5,
    comparable2025TotalHours: 69
  },
  {
    isoDate: '2026-12-09',
    predictedKeukenHours: 29.75,
    predictedZaalHours: 34.25,
    predictedTotalHours: 64,
    comparable2025IsoDate: '2025-12-10',
    comparable2025LabelShort: 'Wo 10 dec 2025',
    comparable2025LabelFull: 'woensdag 10 december 2025',
    comparable2025KeukenHours: 29.25,
    comparable2025ZaalHours: 33.25,
    comparable2025TotalHours: 62.5
  },
  {
    isoDate: '2026-12-10',
    predictedKeukenHours: 39,
    predictedZaalHours: 43.25,
    predictedTotalHours: 82.25,
    comparable2025IsoDate: '2025-12-11',
    comparable2025LabelShort: 'Do 11 dec 2025',
    comparable2025LabelFull: 'donderdag 11 december 2025',
    comparable2025KeukenHours: 31,
    comparable2025ZaalHours: 35,
    comparable2025TotalHours: 66
  },
  {
    isoDate: '2026-12-11',
    predictedKeukenHours: 45.75,
    predictedZaalHours: 50.5,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-12',
    comparable2025LabelShort: 'Vr 12 dec 2025',
    comparable2025LabelFull: 'vrijdag 12 december 2025',
    comparable2025KeukenHours: 34.5,
    comparable2025ZaalHours: 43.75,
    comparable2025TotalHours: 78.25
  },
  {
    isoDate: '2026-12-12',
    predictedKeukenHours: 51.75,
    predictedZaalHours: 55.75,
    predictedTotalHours: 107.5,
    comparable2025IsoDate: '2025-12-13',
    comparable2025LabelShort: 'Za 13 dec 2025',
    comparable2025LabelFull: 'zaterdag 13 december 2025',
    comparable2025KeukenHours: 49.75,
    comparable2025ZaalHours: 51.5,
    comparable2025TotalHours: 101.25
  },
  {
    isoDate: '2026-12-13',
    predictedKeukenHours: 45,
    predictedZaalHours: 55.75,
    predictedTotalHours: 100.75,
    comparable2025IsoDate: '2025-12-14',
    comparable2025LabelShort: 'Zo 14 dec 2025',
    comparable2025LabelFull: 'zondag 14 december 2025',
    comparable2025KeukenHours: 47,
    comparable2025ZaalHours: 56.25,
    comparable2025TotalHours: 103.25
  },
  {
    isoDate: '2026-12-14',
    predictedKeukenHours: 29.5,
    predictedZaalHours: 34.5,
    predictedTotalHours: 64,
    comparable2025IsoDate: '2025-12-15',
    comparable2025LabelShort: 'Ma 15 dec 2025',
    comparable2025LabelFull: 'maandag 15 december 2025',
    comparable2025KeukenHours: 31.25,
    comparable2025ZaalHours: 33,
    comparable2025TotalHours: 64.25
  },
  {
    isoDate: '2026-12-15',
    predictedKeukenHours: 26,
    predictedZaalHours: 30.25,
    predictedTotalHours: 56.25,
    comparable2025IsoDate: '2025-12-16',
    comparable2025LabelShort: 'Di 16 dec 2025',
    comparable2025LabelFull: 'dinsdag 16 december 2025',
    comparable2025KeukenHours: 38.5,
    comparable2025ZaalHours: 24.5,
    comparable2025TotalHours: 63
  },
  {
    isoDate: '2026-12-16',
    predictedKeukenHours: 46,
    predictedZaalHours: 50.25,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-17',
    comparable2025LabelShort: 'Wo 17 dec 2025',
    comparable2025LabelFull: 'woensdag 17 december 2025',
    comparable2025KeukenHours: 39.75,
    comparable2025ZaalHours: 37,
    comparable2025TotalHours: 76.75
  },
  {
    isoDate: '2026-12-17',
    predictedKeukenHours: 47.75,
    predictedZaalHours: 53.25,
    predictedTotalHours: 101,
    comparable2025IsoDate: '2025-12-18',
    comparable2025LabelShort: 'Do 18 dec 2025',
    comparable2025LabelFull: 'donderdag 18 december 2025',
    comparable2025KeukenHours: 41.25,
    comparable2025ZaalHours: 30.5,
    comparable2025TotalHours: 71.75
  },
  {
    isoDate: '2026-12-18',
    predictedKeukenHours: 52,
    predictedZaalHours: 55.25,
    predictedTotalHours: 107.25,
    comparable2025IsoDate: '2025-12-19',
    comparable2025LabelShort: 'Vr 19 dec 2025',
    comparable2025LabelFull: 'vrijdag 19 december 2025',
    comparable2025KeukenHours: 43.25,
    comparable2025ZaalHours: 46,
    comparable2025TotalHours: 89.25
  },
  {
    isoDate: '2026-12-19',
    predictedKeukenHours: 61.5,
    predictedZaalHours: 67.25,
    predictedTotalHours: 128.75,
    comparable2025IsoDate: '2025-12-20',
    comparable2025LabelShort: 'Za 20 dec 2025',
    comparable2025LabelFull: 'zaterdag 20 december 2025',
    comparable2025KeukenHours: 44,
    comparable2025ZaalHours: 42.5,
    comparable2025TotalHours: 86.5
  },
  {
    isoDate: '2026-12-20',
    predictedKeukenHours: 51,
    predictedZaalHours: 63.75,
    predictedTotalHours: 114.75,
    comparable2025IsoDate: '2025-12-21',
    comparable2025LabelShort: 'Zo 21 dec 2025',
    comparable2025LabelFull: 'zondag 21 december 2025',
    comparable2025KeukenHours: 49.25,
    comparable2025ZaalHours: 54.75,
    comparable2025TotalHours: 104
  },
  {
    isoDate: '2026-12-21',
    predictedKeukenHours: 52.75,
    predictedZaalHours: 55.75,
    predictedTotalHours: 108.5,
    comparable2025IsoDate: '2025-12-22',
    comparable2025LabelShort: 'Ma 22 dec 2025',
    comparable2025LabelFull: 'maandag 22 december 2025',
    comparable2025KeukenHours: 37.25,
    comparable2025ZaalHours: 37.25,
    comparable2025TotalHours: 74.5
  },
  {
    isoDate: '2026-12-22',
    predictedKeukenHours: 50.25,
    predictedZaalHours: 56,
    predictedTotalHours: 106.25,
    comparable2025IsoDate: '2025-12-23',
    comparable2025LabelShort: 'Di 23 dec 2025',
    comparable2025LabelFull: 'dinsdag 23 december 2025',
    comparable2025KeukenHours: 42.75,
    comparable2025ZaalHours: 48.25,
    comparable2025TotalHours: 91
  },
  {
    isoDate: '2026-12-23',
    predictedKeukenHours: 46,
    predictedZaalHours: 50.25,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-17',
    comparable2025LabelShort: 'Wo 17 dec 2025',
    comparable2025LabelFull: 'woensdag 17 december 2025 (ref. woensdag)',
    comparable2025KeukenHours: 39.75,
    comparable2025ZaalHours: 37,
    comparable2025TotalHours: 76.75
  },
  {
    isoDate: '2026-12-24',
    predictedKeukenHours: 5.25,
    predictedZaalHours: 7.25,
    predictedTotalHours: 12.5,
    comparable2025IsoDate: '2025-12-24',
    comparable2025LabelShort: 'Wo 24 dec 2025',
    comparable2025LabelFull: 'woensdag 24 december 2025 (Kerstavond)',
    comparable2025KeukenHours: 11.5,
    comparable2025ZaalHours: 12.5,
    comparable2025TotalHours: 24,
    holidayNote: 'Kerstavond (dicht 17u)'
  },
  {
    isoDate: '2026-12-25',
    predictedKeukenHours: 24.25,
    predictedZaalHours: 28.5,
    predictedTotalHours: 52.75,
    comparable2025IsoDate: '2025-12-25',
    comparable2025LabelShort: 'Do 25 dec 2025',
    comparable2025LabelFull: 'donderdag 25 december 2025 (Kerstmis)',
    comparable2025KeukenHours: 29,
    comparable2025ZaalHours: 22.5,
    comparable2025TotalHours: 51.5,
    holidayNote: 'Kerstmis'
  },
  {
    isoDate: '2026-12-26',
    predictedKeukenHours: 33.25,
    predictedZaalHours: 37.5,
    predictedTotalHours: 70.75,
    comparable2025IsoDate: '2025-12-26',
    comparable2025LabelShort: 'Vr 26 dec 2025',
    comparable2025LabelFull: 'vrijdag 26 december 2025 (2e Kerstdag)',
    comparable2025KeukenHours: 42.75,
    comparable2025ZaalHours: 40.25,
    comparable2025TotalHours: 83,
    holidayNote: '2e Kerstdag'
  },
  {
    isoDate: '2026-12-27',
    predictedKeukenHours: 49.75,
    predictedZaalHours: 65.5,
    predictedTotalHours: 115.25,
    comparable2025IsoDate: '2025-12-28',
    comparable2025LabelShort: 'Zo 28 dec 2025',
    comparable2025LabelFull: 'zondag 28 december 2025',
    comparable2025KeukenHours: 44,
    comparable2025ZaalHours: 57.75,
    comparable2025TotalHours: 101.75
  },
  {
    isoDate: '2026-12-28',
    predictedKeukenHours: 49.25,
    predictedZaalHours: 53.25,
    predictedTotalHours: 102.5,
    comparable2025IsoDate: '2025-12-29',
    comparable2025LabelShort: 'Ma 29 dec 2025',
    comparable2025LabelFull: 'maandag 29 december 2025',
    comparable2025KeukenHours: 35.5,
    comparable2025ZaalHours: 32.75,
    comparable2025TotalHours: 68.25
  },
  {
    isoDate: '2026-12-29',
    predictedKeukenHours: 38.75,
    predictedZaalHours: 45,
    predictedTotalHours: 83.75,
    comparable2025IsoDate: '2025-12-30',
    comparable2025LabelShort: 'Di 30 dec 2025',
    comparable2025LabelFull: 'dinsdag 30 december 2025',
    comparable2025KeukenHours: 39,
    comparable2025ZaalHours: 45.25,
    comparable2025TotalHours: 84.25
  },
  {
    isoDate: '2026-12-30',
    predictedKeukenHours: 46,
    predictedZaalHours: 50.25,
    predictedTotalHours: 96.25,
    comparable2025IsoDate: '2025-12-17',
    comparable2025LabelShort: 'Wo 17 dec 2025',
    comparable2025LabelFull: 'woensdag 17 december 2025 (ref. woensdag)',
    comparable2025KeukenHours: 39.75,
    comparable2025ZaalHours: 37,
    comparable2025TotalHours: 76.75
  },
  {
    isoDate: '2026-12-31',
    predictedKeukenHours: 4,
    predictedZaalHours: 8.5,
    predictedTotalHours: 12.5,
    comparable2025IsoDate: '2025-12-31',
    comparable2025LabelShort: 'Wo 31 dec 2025',
    comparable2025LabelFull: 'woensdag 31 december 2025 (Oudejaarsavond)',
    comparable2025KeukenHours: 11.5,
    comparable2025ZaalHours: 6.75,
    comparable2025TotalHours: 18.25,
    holidayNote: 'Oudejaarsavond (dicht 17u)'
  }
];

export const DECEMBER_2026_FORECAST_BY_DATE: Record<string, December2026DayForecast> =
  DECEMBER_2026_FORECAST.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, December2026DayForecast>);

/**
 * ISO weken waarin december 2026 dagen vallen (Week 49 t/m Week 53).
 */
export const DECEMBER_2026_WEEK_NUMBERS = [49, 50, 51, 52, 53];

/**
 * Berekent exact YYYY-MM-DD voor (weekNumber, dayIndex).
 */
export function resolveWeekDayIsoDate(weekNumber: number, dayIndex: number): string {
  if (weekNumber === SPECIAL_DAYS_WEEK_NUMBER) {
    return SPECIAL_DAYS_LIST[dayIndex]?.isoDate || '';
  }
  const year = DECEMBER_2026_WEEK_NUMBERS.includes(weekNumber)
    ? 2026
    : getISOYearForWeek(weekNumber);
  const mon = getDateOfISOWeek(weekNumber, year);
  const d = new Date(mon.getTime() + dayIndex * 86400000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Zoekt de december 2026 urenvoorspelling + vergelijkbare 2025-dag voor een specifieke week en dagindex.
 */
export function getDecember2026DayForecast(
  weekNumber: number,
  dayIndex: number
): December2026DayForecast | null {
  const isoDate = resolveWeekDayIsoDate(weekNumber, dayIndex);
  if (!isoDate) return null;
  return DECEMBER_2026_FORECAST_BY_DATE[isoDate] || null;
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
 * Sommeert de werkelijk gewerkte uren uit december 2025 (vergelijkbare dagen) voor alle decemberdagen in de geselecteerde week.
 */
export function getDecember2026WeekComparable2025Summary(
  weekNumber: number,
  departmentFilter: 'all' | Department
): December2026WeekForecastSummary {
  let daysCovered = 0;
  let zaalHours = 0;
  let keukenHours = 0;
  let totalHours = 0;

  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const f = getDecember2026DayForecast(weekNumber, dayIdx);
    if (!f) continue;
    daysCovered += 1;
    zaalHours += f.comparable2025ZaalHours;
    keukenHours += f.comparable2025KeukenHours;
    totalHours += f.comparable2025TotalHours;
  }

  zaalHours = Math.round(zaalHours * 100) / 100;
  keukenHours = Math.round(keukenHours * 100) / 100;
  totalHours = Math.round(totalHours * 100) / 100;

  const filteredHours =
    departmentFilter === 'zaal'
      ? zaalHours
      : departmentFilter === 'keuken'
      ? keukenHours
      : totalHours;

  return {
    daysCovered,
    zaalHours,
    keukenHours,
    totalHours,
    filteredHours
  };
}

/**
 * Geeft de voorspelde uren voor het gekozen afdelingsfilter ('all' | 'zaal' | 'keuken').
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
 * Sommeert de voorspelde december 2026 uren voor alle decemberdagen in de geselecteerde week.
 */
export function getDecember2026WeekForecastSummary(
  weekNumber: number,
  departmentFilter: 'all' | Department
): December2026WeekForecastSummary {
  let daysCovered = 0;
  let zaalHours = 0;
  let keukenHours = 0;
  let totalHours = 0;

  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const f = getDecember2026DayForecast(weekNumber, dayIdx);
    if (!f) continue;
    daysCovered += 1;
    zaalHours += f.predictedZaalHours;
    keukenHours += f.predictedKeukenHours;
    totalHours += f.predictedTotalHours;
  }

  zaalHours = Math.round(zaalHours * 100) / 100;
  keukenHours = Math.round(keukenHours * 100) / 100;
  totalHours = Math.round(totalHours * 100) / 100;

  const filteredHours =
    departmentFilter === 'zaal'
      ? zaalHours
      : departmentFilter === 'keuken'
      ? keukenHours
      : totalHours;

  return {
    daysCovered,
    zaalHours,
    keukenHours,
    totalHours,
    filteredHours
  };
}
