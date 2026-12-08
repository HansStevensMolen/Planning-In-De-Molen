import {
  formatIsoDateFullNl,
  formatIsoDateShortNl,
  getBelgianHolidayInfoForDate
} from './belgianSchoolHolidays';
import type { HoursPerformanceStatus } from './december2026Forecast';

export interface HistoricalRevenueActualDay {
  isoDate: string;
  totalRevenue: number;
  drinkRevenue: number;
  keukenRevenue: number;
  keukenHours: number;
  zaalHours: number;
  totalHours: number;
  revenuePerHourTotal: number;
  revenuePerHourKeuken: number;
  revenuePerHourZaal: number;
  statusTotal: HoursPerformanceStatus;
  statusKeuken: HoursPerformanceStatus;
  statusZaal: HoursPerformanceStatus;
}

export interface MultiYearComparableReference {
  year2025: HistoricalRevenueActualDay;
  year2026: HistoricalRevenueActualDay;
  label2025Short: string;
  label2026Short: string;
  label2025Full: string;
  label2026Full: string;
  averageTotalRevenue: number;
  averageKeukenRevenue: number;
}

/**
 * Officiële Horeca-omzet/uur normen uit de geüploade overzichten (2025–2026):
 * - Totaal:  ondergrens €78 | basisnorm €86 | bovengrens €94
 * - Keuken:  ma–za €105 / €124 / €136  •  zondag €115 / €140 / €155
 * - Zaal:    ondergrens €148 | basisnorm €162 | bovengrens €180
 */
export function classifyTotalRevenuePerHour(revPerHour: number): HoursPerformanceStatus {
  if (revPerHour < 78) return 'too_many';
  if (revPerHour < 86) return 'attention';
  if (revPerHour <= 94) return 'sufficient';
  return 'too_few';
}

export function classifyKeukenRevenuePerHour(revPerHour: number, isSunday: boolean): HoursPerformanceStatus {
  if (isSunday) {
    if (revPerHour < 115) return 'too_many';
    if (revPerHour < 140) return 'attention';
    if (revPerHour <= 155) return 'sufficient';
    return 'too_few';
  }
  if (revPerHour < 105) return 'too_many';
  if (revPerHour < 124) return 'attention';
  if (revPerHour <= 136) return 'sufficient';
  return 'too_few';
}

export function classifyZaalRevenuePerHour(revPerHour: number): HoursPerformanceStatus {
  if (revPerHour < 148) return 'too_many';
  if (revPerHour < 162) return 'attention';
  if (revPerHour <= 180) return 'sufficient';
  return 'too_few';
}

function isIsoSunday(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
}

function roundToQuarterHour(hours: number): number {
  return Math.round(hours * 4) / 4;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildActualDay(
  isoDate: string,
  totalRevenue: number,
  drinkRevenue: number,
  keukenRevenue: number,
  keukenHours: number,
  zaalHours: number,
  totalHours: number,
  revenuePerHourTotal: number,
  revenuePerHourKeuken: number,
  revenuePerHourZaal: number
): HistoricalRevenueActualDay {
  const isSun = isIsoSunday(isoDate);
  return {
    isoDate,
    totalRevenue,
    drinkRevenue,
    keukenRevenue,
    keukenHours,
    zaalHours,
    totalHours,
    revenuePerHourTotal,
    revenuePerHourKeuken,
    revenuePerHourZaal,
    statusTotal: classifyTotalRevenuePerHour(revenuePerHourTotal),
    statusKeuken: classifyKeukenRevenuePerHour(revenuePerHourKeuken, isSun),
    statusZaal: classifyZaalRevenuePerHour(revenuePerHourZaal)
  };
}

/**
 * Exacte cijfers uit het geüploade PDF-overzicht voor januari 2025
 * (Week Totaal: €188.136,10 omzet | 1157,5u keuken | 1182,25u zaal | 2339,75u totaal).
 */
export const JANUARY_2025_ACTUALS: HistoricalRevenueActualDay[] = [
  buildActualDay('2025-01-01', 4569.8, 1602.9, 2966.9, 31.25, 17.5, 48.75, 93.74, 94.94, 261.13),
  buildActualDay('2025-01-02', 5724.0, 1808.7, 3915.3, 31.0, 35.75, 66.75, 85.75, 126.3, 160.11),
  buildActualDay('2025-01-03', 7516.3, 2239.5, 5276.8, 42.75, 42.5, 85.25, 88.17, 123.43, 176.85),
  buildActualDay('2025-01-04', 7175.1, 2260.4, 4914.7, 41.25, 45.5, 86.75, 82.71, 119.14, 157.69),
  buildActualDay('2025-01-05', 6643.3, 1945.3, 4698.0, 44.0, 48.5, 92.5, 71.82, 106.77, 136.98),
  buildActualDay('2025-01-06', 2677.0, 1158.4, 1518.6, 28.75, 28.0, 56.75, 47.17, 52.82, 95.61),
  buildActualDay('2025-01-07', 3594.4, 1358.5, 2235.9, 31.0, 31.5, 62.5, 57.51, 72.13, 114.11),
  buildActualDay('2025-01-08', 3651.2, 1558.4, 2092.8, 30.25, 30.75, 61.0, 59.86, 69.18, 118.74),
  buildActualDay('2025-01-09', 3491.1, 1419.9, 2071.2, 29.25, 27.75, 57.0, 61.25, 70.81, 125.81),
  buildActualDay('2025-01-10', 7281.0, 2376.3, 4904.7, 48.0, 45.25, 93.25, 78.08, 102.18, 160.91),
  buildActualDay('2025-01-11', 8089.6, 2770.3, 5319.3, 43.25, 41.75, 85.0, 95.17, 122.99, 193.76),
  buildActualDay('2025-01-12', 9098.4, 3019.5, 6078.9, 47.0, 54.0, 101.0, 90.08, 129.34, 168.49),
  buildActualDay('2025-01-13', 4757.0, 1924.7, 2832.3, 31.5, 31.0, 62.5, 76.11, 89.91, 153.45),
  buildActualDay('2025-01-14', 5617.4, 1764.3, 3853.1, 33.0, 30.75, 63.75, 88.12, 116.76, 182.68),
  buildActualDay('2025-01-15', 5319.4, 1954.9, 3364.5, 33.25, 34.75, 68.0, 78.23, 101.19, 153.08),
  buildActualDay('2025-01-16', 5556.3, 1919.7, 3636.6, 35.25, 36.75, 72.0, 77.17, 103.17, 151.19),
  buildActualDay('2025-01-17', 7306.0, 2475.3, 4830.7, 43.25, 46.5, 89.75, 81.4, 111.69, 157.12),
  buildActualDay('2025-01-18', 8645.0, 2657.7, 5987.3, 44.5, 48.25, 92.75, 93.21, 134.55, 179.17),
  buildActualDay('2025-01-19', 8938.9, 2824.8, 6114.1, 46.25, 52.75, 99.0, 90.29, 132.2, 169.46),
  buildActualDay('2025-01-20', 4016.0, 1250.3, 2765.7, 31.75, 29.25, 61.0, 65.84, 87.11, 137.3),
  buildActualDay('2025-01-21', 5025.1, 1688.1, 3337.0, 31.75, 34.25, 66.0, 76.14, 105.1, 146.72),
  buildActualDay('2025-01-22', 6416.9, 2003.1, 4413.8, 34.0, 36.0, 70.0, 91.67, 129.82, 178.25),
  buildActualDay('2025-01-23', 4872.2, 1780.5, 3091.7, 34.25, 35.0, 69.25, 70.36, 90.27, 139.21),
  buildActualDay('2025-01-24', 7160.9, 2433.9, 4727.0, 43.0, 45.5, 88.5, 80.91, 109.93, 157.38),
  buildActualDay('2025-01-25', 7912.5, 2464.0, 5448.5, 46.25, 46.75, 93.0, 85.08, 117.81, 169.25),
  buildActualDay('2025-01-26', 8670.7, 2889.0, 5781.7, 44.5, 54.0, 98.5, 88.03, 129.93, 160.57),
  buildActualDay('2025-01-27', 4197.9, 1376.1, 2821.8, 30.75, 23.75, 54.5, 77.03, 91.77, 176.75),
  buildActualDay('2025-01-28', 5684.1, 1711.5, 3972.6, 32.0, 38.5, 70.5, 80.63, 124.14, 147.64),
  buildActualDay('2025-01-29', 4317.5, 1639.7, 2677.8, 32.0, 32.5, 64.5, 66.94, 83.68, 132.85),
  buildActualDay('2025-01-30', 5711.5, 2126.3, 3585.2, 35.25, 38.25, 73.5, 77.71, 101.71, 149.32),
  buildActualDay('2025-01-31', 8499.6, 2673.9, 5825.7, 47.25, 39.0, 86.25, 98.55, 123.3, 217.94)
];

/**
 * Exacte cijfers uit het geüploade PDF-overzicht voor januari 2026
 * (Week Totaal: €226.626,10 omzet | 1212,75u keuken | 1277u zaal | 2489,75u totaal).
 */
export const JANUARY_2026_ACTUALS: HistoricalRevenueActualDay[] = [
  buildActualDay('2026-01-01', 5792.9, 2021.3, 3771.6, 31.25, 32.5, 63.75, 90.87, 120.69, 178.24),
  buildActualDay('2026-01-02', 7588.2, 2729.0, 4859.2, 44.5, 45.25, 89.75, 84.55, 109.2, 167.7),
  buildActualDay('2026-01-03', 7310.4, 2613.4, 4697.0, 41.25, 47.0, 88.25, 82.84, 113.87, 155.54),
  buildActualDay('2026-01-04', 10004.9, 3454.4, 6550.5, 41.0, 55.25, 96.25, 103.95, 159.77, 181.08),
  buildActualDay('2026-01-05', 4053.1, 1207.1, 2846.0, 31.25, 26.25, 57.5, 70.49, 91.07, 154.4),
  buildActualDay('2026-01-06', 4693.9, 1600.8, 3093.1, 33.0, 31.5, 64.5, 72.77, 93.73, 149.01),
  buildActualDay('2026-01-07', 3293.7, 1283.1, 2010.6, 32.5, 31.0, 63.5, 51.87, 61.86, 106.25),
  buildActualDay('2026-01-08', 5220.3, 1994.2, 3226.1, 33.5, 32.5, 66.0, 79.1, 96.3, 160.62),
  buildActualDay('2026-01-09', 8561.8, 3120.8, 5441.0, 44.75, 50.5, 95.25, 89.89, 121.59, 169.54),
  buildActualDay('2026-01-10', 8964.3, 2804.7, 6159.6, 46.0, 47.75, 93.75, 95.62, 133.9, 187.73),
  buildActualDay('2026-01-11', 10435.3, 3561.9, 6873.4, 47.25, 53.75, 101.0, 103.32, 145.47, 194.15),
  buildActualDay('2026-01-12', 5206.0, 2247.4, 2958.6, 30.5, 33.75, 64.25, 81.03, 97.0, 154.25),
  buildActualDay('2026-01-13', 6074.5, 2401.5, 3673.0, 30.5, 31.5, 62.0, 97.98, 120.43, 192.84),
  buildActualDay('2026-01-14', 4559.4, 1539.5, 3019.9, 31.0, 34.25, 65.25, 69.88, 97.42, 133.12),
  buildActualDay('2026-01-15', 5390.1, 1950.5, 3439.6, 33.5, 34.5, 68.0, 79.27, 102.67, 156.23),
  buildActualDay('2026-01-16', 8901.8, 3161.3, 5740.5, 43.25, 49.5, 92.75, 95.98, 132.73, 179.83),
  buildActualDay('2026-01-17', 10494.8, 3414.5, 7080.3, 48.25, 48.0, 96.25, 109.04, 146.74, 218.64),
  buildActualDay('2026-01-18', 10495.1, 3599.9, 6895.2, 48.25, 57.0, 105.25, 99.72, 142.91, 184.12),
  buildActualDay('2026-01-19', 5799.3, 2059.4, 3739.9, 31.25, 34.5, 65.75, 88.2, 119.68, 168.1),
  buildActualDay('2026-01-20', 5362.1, 1717.3, 3644.8, 30.5, 31.5, 62.0, 86.49, 119.5, 170.23),
  buildActualDay('2026-01-21', 7039.8, 2189.2, 4850.6, 38.75, 36.5, 75.25, 93.55, 125.18, 192.87),
  buildActualDay('2026-01-22', 7379.1, 2648.2, 4730.9, 35.5, 36.75, 72.25, 102.13, 133.26, 200.79),
  buildActualDay('2026-01-23', 9881.8, 3103.1, 6778.7, 42.75, 56.75, 99.5, 99.31, 158.57, 174.13),
  buildActualDay('2026-01-24', 11628.0, 3631.2, 7996.8, 53.25, 59.25, 112.5, 103.36, 150.17, 196.25),
  buildActualDay('2026-01-25', 11336.6, 3792.6, 7544.0, 49.0, 63.25, 112.25, 100.99, 153.96, 179.23),
  buildActualDay('2026-01-26', 4202.6, 1609.3, 2593.3, 31.0, 30.0, 61.0, 68.9, 83.65, 140.09),
  buildActualDay('2026-01-27', 5535.9, 1831.8, 3704.1, 42.0, 30.0, 72.0, 76.89, 88.19, 184.53),
  buildActualDay('2026-01-28', 6342.3, 2346.5, 3995.8, 27.5, 35.0, 62.5, 101.48, 145.3, 181.21),
  buildActualDay('2026-01-29', 6174.3, 2060.0, 4114.3, 38.25, 35.0, 73.25, 84.29, 107.56, 176.41),
  buildActualDay('2026-01-30', 9229.7, 2914.4, 6315.3, 50.75, 48.0, 98.75, 93.47, 124.44, 192.29),
  buildActualDay('2026-01-31', 9674.1, 3220.6, 6453.5, 50.75, 38.75, 89.5, 108.09, 127.16, 249.65)
];

export const JANUARY_2025_ACTUALS_BY_DATE: Record<string, HistoricalRevenueActualDay> =
  JANUARY_2025_ACTUALS.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, HistoricalRevenueActualDay>);

export const JANUARY_2026_ACTUALS_BY_DATE: Record<string, HistoricalRevenueActualDay> =
  JANUARY_2026_ACTUALS.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, HistoricalRevenueActualDay>);

export interface RawJanuary2027MappingEntry {
  isoDate: string; // YYYY-MM-DD in januari 2027
  comparable2025IsoDate: string;
  comparable2026IsoDate: string;
  holidayNote?: string;
}

/**
 * Koppeling van elke dag in januari 2027 aan de overeenkomstige dag in januari 2025 én januari 2026:
 * - Nieuwjaar (1 jan): vaste feestdagkoppeling 01-01-2025 & 01-01-2026
 * - Kerstvakantie België (2-3 jan 2027): zaterdag & zondag van het kerstvakantieweekend (4-5 jan 2025 & 3-4 jan 2026)
 * - Schoolweken na Kerstvakantie (ma 4 jan t/m vr 29 jan 2027): exact dezelfde weekdag in dezelfde week na kerstvakantie
 * - Laatste weekend januari (za 30 & zo 31 jan 2027): laatste reguliere zaterdag/zondag van jan 2025 & jan 2026
 */
const RAW_JANUARY_2027_MAPPING: RawJanuary2027MappingEntry[] = [
  // Week 53 (2026) — Einde Kerstvakantie België
  { isoDate: '2027-01-01', comparable2025IsoDate: '2025-01-01', comparable2026IsoDate: '2026-01-01', holidayNote: 'Nieuwjaar • Kerstvakantie' },
  { isoDate: '2027-01-02', comparable2025IsoDate: '2025-01-04', comparable2026IsoDate: '2026-01-03', holidayNote: 'Nieuwjaarsweekend • Kerstvakantie' },
  { isoDate: '2027-01-03', comparable2025IsoDate: '2025-01-05', comparable2026IsoDate: '2026-01-04', holidayNote: 'Laatste dag Kerstvakantie' },

  // Week 1 (2027) — 1e schoolweek na Kerstvakantie
  { isoDate: '2027-01-04', comparable2025IsoDate: '2025-01-06', comparable2026IsoDate: '2026-01-05' },
  { isoDate: '2027-01-05', comparable2025IsoDate: '2025-01-07', comparable2026IsoDate: '2026-01-06' },
  { isoDate: '2027-01-06', comparable2025IsoDate: '2025-01-08', comparable2026IsoDate: '2026-01-07' },
  { isoDate: '2027-01-07', comparable2025IsoDate: '2025-01-09', comparable2026IsoDate: '2026-01-08' },
  { isoDate: '2027-01-08', comparable2025IsoDate: '2025-01-10', comparable2026IsoDate: '2026-01-09' },
  { isoDate: '2027-01-09', comparable2025IsoDate: '2025-01-11', comparable2026IsoDate: '2026-01-10' },
  { isoDate: '2027-01-10', comparable2025IsoDate: '2025-01-12', comparable2026IsoDate: '2026-01-11' },

  // Week 2 (2027)
  { isoDate: '2027-01-11', comparable2025IsoDate: '2025-01-13', comparable2026IsoDate: '2026-01-12' },
  { isoDate: '2027-01-12', comparable2025IsoDate: '2025-01-14', comparable2026IsoDate: '2026-01-13' },
  { isoDate: '2027-01-13', comparable2025IsoDate: '2025-01-15', comparable2026IsoDate: '2026-01-14' },
  { isoDate: '2027-01-14', comparable2025IsoDate: '2025-01-16', comparable2026IsoDate: '2026-01-15' },
  { isoDate: '2027-01-15', comparable2025IsoDate: '2025-01-17', comparable2026IsoDate: '2026-01-16' },
  { isoDate: '2027-01-16', comparable2025IsoDate: '2025-01-18', comparable2026IsoDate: '2026-01-17' },
  { isoDate: '2027-01-17', comparable2025IsoDate: '2025-01-19', comparable2026IsoDate: '2026-01-18' },

  // Week 3 (2027)
  { isoDate: '2027-01-18', comparable2025IsoDate: '2025-01-20', comparable2026IsoDate: '2026-01-19' },
  { isoDate: '2027-01-19', comparable2025IsoDate: '2025-01-21', comparable2026IsoDate: '2026-01-20' },
  { isoDate: '2027-01-20', comparable2025IsoDate: '2025-01-22', comparable2026IsoDate: '2026-01-21' },
  { isoDate: '2027-01-21', comparable2025IsoDate: '2025-01-23', comparable2026IsoDate: '2026-01-22' },
  { isoDate: '2027-01-22', comparable2025IsoDate: '2025-01-24', comparable2026IsoDate: '2026-01-23' },
  { isoDate: '2027-01-23', comparable2025IsoDate: '2025-01-25', comparable2026IsoDate: '2026-01-24' },
  { isoDate: '2027-01-24', comparable2025IsoDate: '2025-01-26', comparable2026IsoDate: '2026-01-25' },

  // Week 4 (2027)
  { isoDate: '2027-01-25', comparable2025IsoDate: '2025-01-27', comparable2026IsoDate: '2026-01-26' },
  { isoDate: '2027-01-26', comparable2025IsoDate: '2025-01-28', comparable2026IsoDate: '2026-01-27' },
  { isoDate: '2027-01-27', comparable2025IsoDate: '2025-01-29', comparable2026IsoDate: '2026-01-28' },
  { isoDate: '2027-01-28', comparable2025IsoDate: '2025-01-30', comparable2026IsoDate: '2026-01-29' },
  { isoDate: '2027-01-29', comparable2025IsoDate: '2025-01-31', comparable2026IsoDate: '2026-01-30' },
  { isoDate: '2027-01-30', comparable2025IsoDate: '2025-01-25', comparable2026IsoDate: '2026-01-31' },
  { isoDate: '2027-01-31', comparable2025IsoDate: '2025-01-26', comparable2026IsoDate: '2026-01-25' }
];

/**
 * ISO weken waarin januari 2027 dagen vallen:
 * - Week 53 (2026): vr 1 jan – zo 3 jan 2027
 * - Week 1 t/m 4 (2027): ma 4 jan – zo 31 jan 2027
 */
export const JANUARY_2027_WEEK_NUMBERS = [53, 1, 2, 3, 4];

export interface January2027DayForecastRecord {
  isoDate: string;
  predictedKeukenHours: number;
  predictedZaalHours: number;
  predictedTotalHours: number;
  comparable2025IsoDate: string;
  comparable2025LabelShort: string;
  comparable2025LabelFull: string;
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
  referenceShortTag: "'25/'26";
  referencePeriodLabel: 'jan 2025 & 2026';
  multiYearReference: MultiYearComparableReference;
}

export const JANUARY_2027_FORECAST: January2027DayForecastRecord[] = RAW_JANUARY_2027_MAPPING.map(item => {
  const actual2025 = JANUARY_2025_ACTUALS_BY_DATE[item.comparable2025IsoDate];
  const actual2026 = JANUARY_2026_ACTUALS_BY_DATE[item.comparable2026IsoDate];
  const holidayInfo = getBelgianHolidayInfoForDate(item.isoDate);
  const isSun = isIsoSunday(item.isoDate);

  // Gemiddeld werkelijk gewerkte uren over januari 2025 & januari 2026 (op kwartier afgerond)
  const avgKeukenHours = roundToQuarterHour((actual2025.keukenHours + actual2026.keukenHours) / 2);
  const avgZaalHours = roundToQuarterHour((actual2025.zaalHours + actual2026.zaalHours) / 2);
  const avgTotalHours = round2(avgKeukenHours + avgZaalHours);

  // Gecombineerde omzet per gewerkt uur over beide referentiejaren
  const combinedTotalRevenue = actual2025.totalRevenue + actual2026.totalRevenue;
  const combinedKeukenRevenue = actual2025.keukenRevenue + actual2026.keukenRevenue;
  const combinedTotalHours = actual2025.totalHours + actual2026.totalHours;
  const combinedKeukenHours = actual2025.keukenHours + actual2026.keukenHours;
  const combinedZaalHours = actual2025.zaalHours + actual2026.zaalHours;

  const avgRevPerHourTotal = round2(combinedTotalRevenue / combinedTotalHours);
  const avgRevPerHourKeuken = round2(combinedKeukenRevenue / combinedKeukenHours);
  const avgRevPerHourZaal = round2(combinedTotalRevenue / combinedZaalHours);

  // Norm-richturen 2027 op basis van gemiddelde omzet (2025 & 2026) gedeeld door de officiële basisnorm
  // (Keuken: €140/u op zondag, €124/u op ma–za • Zaal: €162/u)
  const averageTotalRevenue = round2(combinedTotalRevenue / 2);
  const averageKeukenRevenue = round2(combinedKeukenRevenue / 2);
  const keukenNorm = isSun ? 140 : 124;
  const zaalNorm = 162;

  const predictedKeukenHours = roundToQuarterHour(averageKeukenRevenue / keukenNorm);
  const predictedZaalHours = roundToQuarterHour(averageTotalRevenue / zaalNorm);
  const predictedTotalHours = round2(predictedKeukenHours + predictedZaalHours);

  const label2025Short = formatIsoDateShortNl(actual2025.isoDate);
  const label2026Short = formatIsoDateShortNl(actual2026.isoDate);
  const label2025Full = formatIsoDateFullNl(actual2025.isoDate);
  const label2026Full = formatIsoDateFullNl(actual2026.isoDate);

  const day25Num = parseInt(actual2025.isoDate.slice(8), 10);
  const day26Num = parseInt(actual2026.isoDate.slice(8), 10);
  const shortDayName = label2026Short.split(' ')[0];
  const comparableShortCombined =
    item.isoDate === '2027-01-01'
      ? "1 jan '25/'26"
      : `${shortDayName} ${day25Num}/${day26Num} jan '25/'26`;

  const suffix = item.holidayNote ? ` (${item.holidayNote})` : '';
  const comparableFullCombined = `${label2025Short} & ${label2026Short}${suffix}`;

  return {
    isoDate: item.isoDate,
    predictedKeukenHours,
    predictedZaalHours,
    predictedTotalHours,
    comparable2025IsoDate: actual2026.isoDate,
    comparable2025LabelShort: comparableShortCombined,
    comparable2025LabelFull: comparableFullCombined,
    comparable2025KeukenHours: avgKeukenHours,
    comparable2025ZaalHours: avgZaalHours,
    comparable2025TotalHours: avgTotalHours,
    comparable2025StatusTotal: classifyTotalRevenuePerHour(avgRevPerHourTotal),
    comparable2025StatusKeuken: classifyKeukenRevenuePerHour(avgRevPerHourKeuken, isSun),
    comparable2025StatusZaal: classifyZaalRevenuePerHour(avgRevPerHourZaal),
    comparable2025RevenuePerHourTotal: avgRevPerHourTotal,
    comparable2025RevenuePerHourKeuken: avgRevPerHourKeuken,
    comparable2025RevenuePerHourZaal: avgRevPerHourZaal,
    isSchoolHoliday: holidayInfo.isSchoolHoliday,
    schoolHolidayLabel: holidayInfo.schoolHoliday?.name,
    holidayNote: item.holidayNote,
    referenceShortTag: "'25/'26",
    referencePeriodLabel: 'jan 2025 & 2026',
    multiYearReference: {
      year2025: actual2025,
      year2026: actual2026,
      label2025Short,
      label2026Short,
      label2025Full,
      label2026Full,
      averageTotalRevenue,
      averageKeukenRevenue
    }
  };
});

export const JANUARY_2027_FORECAST_BY_DATE: Record<string, January2027DayForecastRecord> =
  JANUARY_2027_FORECAST.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, January2027DayForecastRecord>);
