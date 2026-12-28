import {
  formatIsoDateFullNl,
  formatIsoDateShortNl,
  getBelgianHolidayInfoForDate
} from './belgianSchoolHolidays';
import {
  classifyKeukenRevenuePerHour,
  classifyTotalRevenuePerHour,
  classifyZaalRevenuePerHour,
  HistoricalRevenueActualDay,
  JANUARY_2025_ACTUALS,
  JANUARY_2026_ACTUALS,
  MultiYearComparableReference
} from './january2027Forecast';
import type { December2026DayForecast } from './december2026Forecast';

/**
 * Compact dagtuple uit het officiële PDF-overzicht ("Horeca Inkomsten per Gewerkt Uur"):
 * [dagVanMaand, totaleInkomsten, drankInkomsten, keukenInkomsten, urenKeuken, urenZaal]
 */
type RawDayTuple = readonly [number, number, number, number, number, number];

const SHORT_MONTHS_NL = [
  'jan', 'feb', 'mrt', 'apr', 'mei', 'jun',
  'jul', 'aug', 'sep', 'okt', 'nov', 'dec'
];

const FULL_MONTHS_NL = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december'
];

const FIXED_HOLIDAY_MMDD = new Set(['01-01', '05-01', '07-21', '08-15', '11-01', '11-11']);

function roundToQuarterHour(hours: number): number {
  return Math.round(hours * 4) / 4;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function parseIsoUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function isIsoSunday(isoDate: string): boolean {
  return parseIsoUtc(isoDate).getUTCDay() === 0;
}

function buildMonthActuals(
  year: number,
  month: number,
  rows: readonly RawDayTuple[]
): HistoricalRevenueActualDay[] {
  const mm = String(month).padStart(2, '0');
  return rows.map(([day, totalRevenue, drinkRevenue, keukenRevenue, keukenHours, zaalHours]) => {
    const dd = String(day).padStart(2, '0');
    const isoDate = `${year}-${mm}-${dd}`;
    const totalHours = Math.round((keukenHours + zaalHours) * 1000) / 1000;
    const revenuePerHourTotal = totalHours > 0 ? round2(totalRevenue / totalHours) : 0;
    const revenuePerHourKeuken = keukenHours > 0 ? round2(keukenRevenue / keukenHours) : 0;
    const revenuePerHourZaal = zaalHours > 0 ? round2(totalRevenue / zaalHours) : 0;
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
  });
}

// ============================================================================
// 2025 DAGCIJFERS (PDF p.5 t/m p.13 — april gesloten; dec 2025 blijft apart)
// ============================================================================

const RAW_2025_02: readonly RawDayTuple[] = [
  [1, 10306.3, 3080.4, 7225.9, 48.5, 51.25],
  [2, 8610.8, 2787.7, 5823.1, 45.0, 51.5],
  [3, 4604.4, 1545.0, 3059.4, 32.0, 28.75],
  [4, 3702.5, 1194.4, 2508.1, 29.5, 28.0],
  [5, 4338.1, 1530.0, 2808.1, 37.75, 33.5],
  [6, 5054.8, 1766.0, 3288.8, 36.25, 34.25],
  [7, 8347.7, 2807.0, 5540.7, 60.75, 48.25],
  [8, 9185.8, 2815.4, 6370.4, 46.5, 51.75],
  [9, 9508.6, 2930.7, 6577.9, 47.75, 52.25],
  [10, 4968.5, 1837.9, 3130.6, 34.0, 29.25],
  [11, 5066.0, 1548.9, 3517.1, 33.5, 29.5],
  [12, 5473.5, 1704.0, 3769.5, 34.75, 35.75],
  [13, 5440.2, 1786.7, 3653.5, 35.5, 35.25],
  [14, 8503.5, 2433.3, 6070.2, 45.0, 64.0],
  [15, 7075.1, 2242.6, 4832.5, 45.0, 46.25],
  [16, 7885.2, 2758.5, 5126.7, 44.75, 52.75],
  [17, 3835.4, 1213.8, 2621.6, 32.0, 28.75],
  [18, 4887.6, 1473.4, 3414.2, 30.25, 29.5],
  [19, 5316.9, 1734.1, 3582.8, 32.25, 34.5],
  [20, 5652.6, 1893.6, 3759.0, 36.0, 35.75],
  [21, 8275.1, 2831.3, 5443.8, 46.75, 48.5],
  [22, 8746.5, 2784.2, 5962.3, 47.75, 48.75],
  [23, 11535.3, 3738.8, 7796.5, 52.5, 65.0],
  [24, 3306.5, 1198.2, 2108.3, 31.0, 28.25],
  [25, 6249.8, 2118.5, 4131.3, 34.5, 30.75],
  [26, 6463.2, 2362.9, 4100.3, 31.5, 37.75],
  [27, 6142.4, 2148.6, 3993.8, 43.75, 36.0],
  [28, 10124.2, 3248.5, 6875.7, 50.25, 61.0]
];

const RAW_2025_03: readonly RawDayTuple[] = [
  [1, 8021.3, 2405.4, 5615.9, 49.25, 47.75],
  [2, 11042.1, 3386.1, 7656.0, 51.5, 60.0],
  [3, 6079.8, 1897.4, 4182.4, 37.5, 37.0],
  [4, 5808.3, 1893.6, 3914.7, 42.75, 40.75],
  [5, 6783.1, 2160.1, 4623.0, 41.0, 40.25],
  [6, 7576.9, 2789.4, 4787.5, 48.25, 53.5],
  [7, 8760.5, 2918.9, 5841.6, 56.5, 55.75],
  [8, 11467.0, 3748.8, 7718.2, 46.5, 80.0],
  [9, 11560.4, 3822.4, 7738.0, 62.0, 74.5],
  [10, 4485.6, 1653.1, 2832.5, 35.75, 30.0],
  [11, 4266.3, 1448.8, 2817.5, 36.25, 32.5],
  [12, 5300.8, 1575.3, 3725.5, 37.5, 35.0],
  [13, 7166.3, 2381.8, 4784.5, 47.0, 37.75],
  [14, 6932.0, 2311.8, 4620.2, 56.5, 50.25],
  [15, 9543.4, 2903.2, 6640.2, 57.0, 57.25],
  [16, 10522.4, 3402.5, 7119.9, 51.5, 63.5],
  [17, 4033.8, 1475.5, 2558.3, 31.75, 29.25],
  [18, 4067.1, 1435.0, 2632.1, 30.5, 29.25],
  [19, 6238.8, 2333.0, 3905.8, 42.25, 41.5],
  [20, 6040.3, 2053.5, 3986.8, 42.0, 40.75],
  [21, 9236.0, 3042.0, 6194.0, 58.75, 67.0],
  [22, 9451.3, 2713.8, 6737.5, 54.75, 57.25],
  [23, 10180.9, 3172.6, 7008.3, 60.25, 70.75],
  [24, 4103.7, 1508.6, 2595.1, 31.0, 28.75],
  [25, 4963.0, 1644.4, 3318.6, 32.75, 30.5],
  [26, 5368.7, 1658.2, 3710.5, 43.0, 37.0],
  [27, 5639.5, 1958.8, 3680.7, 41.25, 37.25],
  [28, 7788.8, 2646.0, 5142.8, 56.5, 49.0],
  [29, 9816.2, 2777.7, 7038.5, 51.25, 59.75],
  [30, 8979.9, 2791.0, 6188.9, 51.25, 55.75],
  [31, 4685.8, 1465.9, 3219.9, 31.75, 30.0]
];

const RAW_2025_05: readonly RawDayTuple[] = [
  [1, 13950.8, 4994.3, 8956.5, 55.25, 71.25],
  [2, 9180.9, 3510.3, 5670.6, 60.5, 71.0],
  [3, 6880.3, 2226.6, 4653.7, 42.0, 51.75],
  [4, 8763.0, 2791.4, 5971.6, 47.0, 56.75],
  [5, 5268.8, 1903.6, 3365.2, 30.5, 34.5],
  [6, 4385.9, 1643.4, 2742.5, 34.0, 30.75],
  [7, 6631.8, 2206.5, 4425.3, 41.0, 36.75],
  [8, 7576.9, 2608.4, 4968.5, 43.25, 39.0],
  [9, 9072.3, 2860.6, 6211.7, 56.75, 63.5],
  [10, 9278.4, 2848.5, 6429.9, 53.75, 48.25],
  [11, 16206.2, 4872.6, 11333.6, 58.0, 76.75],
  [12, 5486.3, 1946.9, 3539.4, 42.25, 35.5],
  [13, 6841.6, 2492.0, 4349.6, 40.75, 36.5],
  [14, 6563.9, 2180.6, 4383.3, 39.0, 29.0],
  [15, 6666.4, 2277.4, 4389.0, 41.0, 39.0],
  [16, 9439.2, 3182.7, 6256.5, 51.0, 52.25],
  [17, 8655.0, 2940.2, 5714.8, 50.75, 53.0],
  [18, 10770.9, 3336.8, 7434.1, 46.75, 58.0],
  [19, 5359.2, 1920.0, 3439.2, 35.5, 36.75],
  [20, 7009.0, 2593.3, 4415.7, 39.0, 38.25],
  [21, 6528.4, 2314.8, 4213.6, 39.0, 30.0],
  [22, 6919.5, 2269.2, 4650.3, 45.0, 51.0],
  [23, 10019.1, 3020.7, 6998.4, 55.75, 57.5],
  [24, 9912.3, 3213.3, 6699.0, 49.75, 59.25],
  [25, 8721.7, 2829.6, 5892.1, 49.75, 60.0],
  [26, 5502.3, 2071.9, 3430.4, 32.0, 30.75],
  [27, 6014.0, 1977.2, 4036.8, 34.5, 36.0],
  [28, 8022.0, 2647.5, 5374.5, 43.5, 37.25],
  [29, 11649.4, 3610.4, 8039.0, 57.5, 71.25],
  [30, 10587.1, 3473.7, 7113.4, 55.75, 61.0],
  [31, 8966.7, 3196.2, 5770.5, 52.75, 59.0]
];

const RAW_2025_06: readonly RawDayTuple[] = [
  [1, 8275.6, 3121.0, 5154.6, 49.75, 69.25],
  [2, 5759.2, 2089.2, 3670.0, 38.25, 33.5],
  [3, 6801.1, 2274.9, 4526.2, 39.75, 36.25],
  [4, 5836.9, 1996.6, 3840.3, 36.5, 43.5],
  [5, 4942.2, 1828.7, 3113.5, 39.5, 37.25],
  [6, 8802.4, 2910.9, 5891.5, 57.75, 50.75],
  [7, 9158.1, 2915.9, 6242.2, 45.0, 42.0],
  [8, 11181.8, 3452.7, 7729.1, 48.0, 68.5],
  [9, 11045.2, 3735.9, 7309.3, 52.25, 68.0],
  [10, 5737.0, 2056.0, 3681.0, 42.25, 34.75],
  [11, 7466.5, 2806.9, 4659.6, 40.0, 51.0],
  [12, 11080.9, 4223.0, 6857.9, 51.5, 63.5],
  [13, 9940.1, 3677.7, 6262.4, 54.25, 73.75],
  [14, 8352.5, 3146.9, 5205.6, 50.5, 60.5],
  [15, 6057.6, 2471.0, 3586.6, 41.75, 114.25],
  [16, 5504.5, 2158.7, 3345.8, 38.25, 39.0],
  [17, 6995.0, 2523.7, 4471.3, 42.75, 54.25],
  [18, 8296.7, 2494.9, 5801.8, 41.25, 52.0],
  [19, 8199.5, 3342.5, 4857.0, 48.0, 126.5],
  [20, 11065.9, 3643.7, 7422.2, 55.0, 83.25],
  [21, 7990.0, 2690.0, 5300.0, 53.0, 71.25],
  [22, 9641.6, 3074.2, 6567.4, 48.0, 132.0],
  [23, 6411.1, 1990.0, 4421.1, 32.0, 44.0],
  [24, 8344.1, 2565.6, 5778.5, 47.0, 52.0],
  [25, 9804.2, 3279.9, 6524.3, 46.5, 71.0],
  [26, 10596.0, 2839.3, 7756.7, 47.75, 56.25],
  [27, 12831.7, 3545.5, 9286.2, 60.5, 67.25],
  [28, 9506.6, 2800.0, 6706.6, 59.0, 73.75],
  [29, 12919.4, 4077.8, 8841.6, 58.0, 80.75],
  [30, 11471.8, 3838.4, 7633.4, 49.75, 58.75]
];

const RAW_2025_07: readonly RawDayTuple[] = [
  [1, 7376.6, 2370.6, 5006.0, 45.0, 58.5],
  [2, 10480.0, 3280.2, 7199.8, 46.5, 72.5],
  [3, 11018.1, 3180.1, 7838.0, 59.25, 69.0],
  [4, 13197.0, 4018.8, 9178.2, 52.25, 75.75],
  [5, 8164.2, 2478.5, 5685.7, 62.75, 69.75],
  [6, 10147.3, 3137.6, 7009.7, 47.75, 62.0],
  [7, 7506.7, 2640.8, 4865.9, 33.5, 61.75],
  [8, 9433.7, 2739.7, 6694.0, 47.0, 55.25],
  [9, 9626.0, 3284.5, 6341.5, 42.5, 67.0],
  [10, 12568.8, 4039.4, 8529.4, 60.75, 73.75],
  [11, 12664.8, 3881.8, 8783.0, 56.75, 81.0],
  [12, 11646.7, 3576.6, 8070.1, 58.0, 73.75],
  [13, 16585.8, 5661.0, 10924.8, 60.25, 99.25],
  [14, 7099.9, 2343.2, 4756.7, 34.25, 63.5],
  [15, 8095.4, 2575.9, 5519.5, 44.0, 54.75],
  [16, 11043.2, 3144.5, 7898.7, 47.0, 62.25],
  [17, 10192.9, 3261.2, 6931.7, 55.25, 73.25],
  [18, 11722.0, 3944.3, 7777.7, 56.75, 79.75],
  [19, 9357.5, 3158.3, 6199.2, 58.25, 68.75],
  [20, 10916.4, 3190.3, 7726.1, 55.75, 78.5],
  [21, 13168.5, 3991.6, 9176.9, 46.75, 91.5],
  [22, 6481.7, 2167.4, 4314.3, 39.0, 43.0],
  [23, 9103.5, 2985.3, 6118.2, 43.75, 47.0],
  [24, 9021.9, 2905.0, 6116.9, 52.5, 62.25],
  [25, 9297.7, 2897.0, 6400.7, 54.0, 62.0],
  [26, 10364.3, 3194.9, 7169.4, 51.25, 63.5],
  [27, 10586.4, 3430.9, 7155.5, 44.25, 70.25],
  [28, 7508.9, 2158.9, 5350.0, 43.25, 38.0],
  [29, 8299.3, 2508.7, 5790.6, 41.75, 50.0],
  [30, 9776.3, 3068.2, 6708.1, 46.25, 60.0],
  [31, 9977.8, 3039.6, 6938.2, 46.25, 61.5]
];

const RAW_2025_08: readonly RawDayTuple[] = [
  [1, 10412.7, 3006.3, 7406.4, 54.75, 57.25],
  [2, 10448.1, 3064.6, 7383.5, 51.25, 55.5],
  [3, 13209.4, 4234.8, 8974.6, 54.75, 63.5],
  [4, 7284.3, 2607.9, 4676.4, 40.5, 51.5],
  [5, 7201.4, 2123.6, 5077.8, 39.5, 45.5],
  [6, 10303.3, 3305.7, 6997.6, 46.0, 60.5],
  [7, 10047.5, 3182.1, 6865.4, 52.0, 54.5],
  [8, 10956.5, 3200.1, 7756.4, 56.25, 63.0],
  [9, 8863.0, 2763.6, 6099.4, 56.75, 52.0],
  [10, 13195.0, 4346.1, 8848.9, 58.0, 72.75],
  [11, 8672.9, 2892.8, 5780.1, 40.25, 53.5],
  [12, 7353.9, 2737.6, 4616.3, 40.25, 46.75],
  [13, 9058.5, 2980.5, 6078.0, 45.25, 42.25],
  [14, 9173.5, 3660.9, 5512.6, 50.75, 47.25],
  [15, 11583.3, 4266.2, 7317.1, 55.25, 73.0],
  [16, 8688.5, 2777.5, 5911.0, 48.0, 48.25],
  [17, 15562.7, 4882.4, 10680.3, 57.25, 68.0],
  [18, 8693.9, 3003.4, 5690.5, 32.0, 46.25],
  [19, 8339.0, 2892.2, 5446.8, 46.75, 53.0],
  [20, 9457.6, 2788.2, 6669.4, 44.25, 42.75],
  [21, 9374.6, 3011.2, 6363.4, 44.0, 57.25],
  [22, 8266.2, 2489.9, 5776.3, 50.75, 47.5],
  [23, 8932.7, 2628.7, 6304.0, 48.25, 51.5],
  [24, 12192.3, 3711.1, 8481.2, 57.25, 68.0],
  [25, 8753.4, 3044.9, 5708.5, 41.25, 51.0],
  [26, 8720.8, 2872.4, 5848.4, 41.25, 52.5],
  [27, 8506.1, 2655.0, 5851.1, 44.25, 57.0],
  [28, 8559.9, 2709.2, 5850.7, 46.0, 60.75],
  [29, 10120.0, 3134.3, 6985.7, 48.75, 64.0],
  [30, 8629.9, 2667.0, 5962.9, 44.0, 52.5],
  [31, 9366.2, 2941.9, 6424.3, 52.0, 59.25]
];

// September 2025: PDF p.11 bevat de eerste week (01-09 t/m 07-09-2025)
const RAW_2025_09: readonly RawDayTuple[] = [
  [1, 6339.7, 2153.9, 4185.8, 32.0, 34.0],
  [2, 6494.0, 2057.1, 4436.9, 34.75, 44.5],
  [3, 7693.5, 2671.0, 5022.5, 39.25, 46.25],
  [4, 6725.5, 2280.5, 4445.0, 39.75, 44.75],
  [5, 11289.4, 3607.8, 7681.6, 55.75, 60.75],
  [6, 10358.2, 3213.8, 7144.4, 52.25, 65.5],
  [7, 11829.5, 3688.3, 8141.2, 56.0, 74.5]
];

const RAW_2025_10: readonly RawDayTuple[] = [
  [1, 5755.7, 2049.0, 3706.7, 38.5, 39.75],
  [2, 8252.5, 2933.2, 5319.3, 36.5, 35.5],
  [3, 7441.0, 2274.7, 5166.3, 44.0, 50.5],
  [4, 8217.2, 2322.9, 5894.3, 52.5, 53.25],
  [5, 10382.5, 3188.1, 7194.4, 56.75, 66.5],
  [6, 4687.1, 1580.3, 3106.8, 34.75, 34.75],
  [7, 3340.5, 1189.9, 2150.6, 31.0, 29.5],
  [8, 5955.9, 2096.3, 3859.6, 39.0, 37.25],
  [9, 6326.8, 2052.9, 4273.9, 38.75, 42.75],
  [10, 9288.7, 2968.7, 6320.0, 44.5, 47.5],
  [11, 9764.5, 2893.8, 6870.7, 49.5, 60.0],
  [12, 11585.6, 3893.0, 7692.6, 56.25, 64.75],
  [13, 4588.4, 1604.8, 2983.6, 30.5, 28.75],
  [14, 5513.8, 1831.8, 3682.0, 30.25, 29.5],
  [15, 6264.3, 1913.4, 4350.9, 37.75, 35.25],
  [16, 6433.9, 2247.1, 4186.8, 39.0, 36.25],
  [17, 8790.3, 2651.4, 6138.9, 46.5, 56.0],
  [18, 10660.4, 3487.7, 7172.7, 51.0, 56.5],
  [19, 12245.6, 3983.6, 8262.0, 53.0, 67.25],
  [20, 4544.4, 1649.7, 2894.7, 31.25, 30.5],
  [21, 7234.8, 2102.7, 5132.1, 35.75, 36.25],
  [22, 5558.2, 1889.0, 3669.2, 41.0, 35.25],
  [23, 6859.9, 2267.6, 4592.3, 30.5, 38.5],
  [24, 10382.0, 3215.1, 7166.9, 48.0, 56.5],
  [25, 8687.9, 2580.5, 6107.4, 52.75, 50.0],
  [26, 10573.2, 3503.2, 7070.0, 53.0, 63.5],
  [27, 6990.3, 2269.9, 4720.4, 38.0, 41.0],
  [28, 5943.5, 1783.0, 4160.5, 40.75, 37.0],
  [29, 7115.0, 1993.8, 5121.2, 41.5, 41.75],
  [30, 8537.1, 2601.2, 5935.9, 45.0, 47.0],
  [31, 6910.1, 2180.2, 4729.9, 41.0, 51.0]
];

const RAW_2025_11: readonly RawDayTuple[] = [
  [1, 9360.9, 3481.7, 5879.2, 42.75, 68.5],
  [2, 10658.0, 3379.7, 7278.3, 44.5, 65.5],
  [3, 5650.1, 1889.6, 3760.5, 39.0, 31.0],
  [4, 6080.9, 1850.8, 4230.1, 35.75, 32.0],
  [5, 5067.7, 1651.2, 3416.5, 38.5, 34.75],
  [6, 5787.0, 2026.0, 3761.0, 38.5, 35.5],
  [7, 9274.7, 2999.5, 6275.2, 44.25, 47.25],
  [8, 9823.9, 3034.8, 6789.1, 43.25, 50.75],
  [9, 11203.5, 3685.5, 7518.0, 48.5, 69.25],
  [10, 10282.3, 3185.7, 7096.6, 44.5, 50.25],
  [11, 13034.5, 3966.2, 9068.3, 48.25, 77.25],
  [12, 5292.0, 1691.8, 3600.2, 38.25, 31.75],
  [13, 4800.8, 1925.2, 2875.6, 40.0, 35.25],
  [14, 7756.4, 2710.1, 5046.3, 44.5, 47.5],
  [15, 8948.7, 2664.7, 6284.0, 41.5, 47.75],
  [16, 7785.5, 2693.2, 5092.3, 43.5, 60.0],
  [17, 4712.7, 1608.6, 3104.1, 29.75, 30.0],
  [18, 4131.7, 1347.1, 2784.6, 31.5, 29.25],
  [19, 5545.6, 2058.2, 3487.4, 32.0, 31.25],
  [20, 4103.0, 1508.0, 2595.0, 30.75, 29.5],
  [21, 9385.3, 3063.8, 6321.5, 45.0, 49.5],
  [22, 9786.7, 3092.0, 6694.7, 43.5, 47.5],
  [23, 9382.1, 3129.5, 6252.6, 53.0, 58.0],
  [24, 4692.0, 1684.7, 3007.3, 31.25, 29.0],
  [25, 4668.2, 1599.3, 3068.9, 30.75, 28.0],
  [26, 6195.4, 2044.2, 4151.2, 30.25, 34.5],
  [27, 7565.8, 2419.5, 5146.3, 35.25, 49.25],
  [28, 7913.8, 2368.0, 5545.8, 43.75, 44.75],
  [29, 8260.9, 2463.2, 5797.7, 48.25, 44.0],
  [30, 10856.1, 3181.0, 7675.1, 47.75, 51.75]
];

// ============================================================================
// 2026 DAGCIJFERS (PDF p.16 t/m p.61 — april gesloten; december 2026 UITGESLOTEN!)
// ============================================================================

const RAW_2026_02: readonly RawDayTuple[] = [
  [1, 9674.1, 3220.6, 6453.5, 53.75, 51.0],
  [2, 5404.0, 1813.8, 3590.2, 33.25, 23.0],
  [3, 6018.3, 2193.3, 3825.0, 33.75, 26.25],
  [4, 7114.4, 2607.4, 4507.0, 33.0, 29.25],
  [5, 6077.3, 2244.9, 3832.4, 41.0, 32.5],
  [6, 7873.1, 2603.8, 5269.3, 54.5, 35.25],
  [7, 9289.3, 2892.8, 6396.5, 53.75, 47.0],
  [8, 10622.1, 3533.1, 7089.0, 57.75, 59.25],
  [9, 5379.8, 2033.2, 3346.6, 32.0, 26.0],
  [10, 6109.4, 2064.8, 4044.6, 32.25, 19.25],
  [11, 6362.0, 2151.1, 4210.9, 35.0, 29.5],
  [12, 5995.8, 2047.5, 3948.3, 35.75, 30.75],
  [13, 7065.4, 2417.4, 4648.0, 49.0, 37.25],
  [14, 9612.8, 2987.9, 6624.9, 56.5, 50.0],
  [15, 10334.9, 3221.5, 7113.4, 52.75, 59.5],
  [16, 6212.6, 2128.3, 4084.3, 42.25, 31.75],
  [17, 5651.2, 1652.4, 3998.8, 37.25, 31.0],
  [18, 7066.1, 2476.6, 4589.5, 41.5, 35.0],
  [19, 8181.7, 2737.0, 5444.7, 42.5, 47.0],
  [20, 8880.8, 2756.7, 6124.1, 56.0, 43.25],
  [21, 9591.6, 3101.6, 6490.0, 53.5, 50.25],
  [22, 10168.7, 3198.4, 6970.3, 51.5, 63.75],
  [23, 5354.6, 1912.6, 3442.0, 33.75, 34.25],
  [24, 5729.4, 2268.6, 3460.8, 29.75, 24.25],
  [25, 8679.6, 2655.1, 6024.5, 42.0, 30.5],
  [26, 8569.2, 3019.3, 5549.9, 44.0, 36.75],
  [27, 11526.2, 3677.3, 7848.9, 57.0, 40.75],
  [28, 9191.3, 2933.6, 6257.7, 54.25, 41.0]
];

const RAW_2026_03: readonly RawDayTuple[] = [
  [1, 11686.2, 3835.5, 7850.7, 55.0, 65.5],
  [2, 5826.8, 2228.8, 3598.0, 33.75, 37.0],
  [3, 6862.6, 2233.5, 4629.1, 38.25, 41.0],
  [4, 7130.1, 2244.0, 4886.1, 40.5, 43.75],
  [5, 8626.0, 2858.8, 5767.2, 46.5, 38.5],
  [6, 8978.4, 2754.8, 6223.6, 54.75, 53.25],
  [7, 11072.4, 3260.0, 7812.4, 59.25, 55.75],
  [8, 11438.6, 4038.3, 7400.3, 57.75, 69.75],
  [9, 6047.1, 2230.9, 3816.2, 34.5, 35.75],
  [10, 5804.6, 1837.2, 3967.4, 38.25, 33.5],
  [11, 5393.5, 1462.7, 3930.8, 39.0, 40.5],
  [12, 7622.3, 2687.8, 4934.5, 43.0, 49.25],
  [13, 10431.5, 3248.0, 7183.5, 47.5, 59.5],
  [14, 9706.6, 3119.2, 6587.4, 47.0, 53.5],
  [15, 10748.1, 3389.2, 7358.9, 57.25, 65.25],
  [16, 5425.7, 2066.4, 3359.3, 33.0, 30.0],
  [17, 6839.1, 2134.5, 4704.6, 32.75, 30.5],
  [18, 6168.7, 2043.2, 4125.5, 40.75, 38.75],
  [19, 7173.8, 2512.7, 4661.1, 45.5, 42.0],
  [20, 8771.6, 3080.1, 5691.5, 52.0, 48.75],
  [21, 9775.9, 2922.5, 6853.4, 56.25, 49.75],
  [22, 11570.0, 3689.7, 7880.3, 59.75, 66.75],
  [23, 6121.0, 2363.7, 3757.3, 33.5, 30.0],
  [24, 5358.5, 2004.2, 3354.3, 33.25, 32.75],
  [25, 5472.7, 2005.6, 3467.1, 36.5, 37.75],
  [26, 6217.5, 2139.0, 4078.5, 40.5, 34.25],
  [27, 10577.4, 3473.5, 7103.9, 53.0, 54.5],
  [28, 9290.5, 2937.5, 6353.0, 53.5, 53.0],
  [29, 10334.8, 3554.9, 6779.9, 47.5, 63.5],
  [30, 5219.9, 2080.0, 3139.9, 31.25, 32.75],
  [31, 6536.5, 2219.8, 4316.7, 35.0, 32.5]
];

const RAW_2026_05: readonly RawDayTuple[] = [
  [1, 16082.8, 5180.3, 10902.5, 60.25, 80.0],
  [2, 11036.7, 3794.0, 7242.7, 56.5, 65.5],
  [3, 8997.4, 2997.9, 5999.5, 47.25, 54.25],
  [4, 4911.8, 1770.7, 3141.1, 33.25, 32.75],
  [5, 5248.3, 1621.6, 3626.7, 41.0, 32.75],
  [6, 6323.6, 1940.1, 4383.5, 43.5, 33.5],
  [7, 7410.0, 2172.3, 5237.7, 45.25, 39.25],
  [8, 9194.9, 2785.2, 6409.7, 58.5, 55.0],
  [9, 10515.9, 3329.4, 7186.5, 55.75, 57.5],
  [10, 12536.0, 3601.0, 8935.0, 58.25, 70.0],
  [11, 4143.4, 1624.8, 2518.6, 32.25, 34.75],
  [12, 6231.7, 1834.4, 4397.3, 47.0, 38.25],
  [13, 8774.0, 2709.5, 6064.5, 45.0, 52.25],
  [14, 12889.4, 3941.7, 8947.7, 59.0, 73.0],
  [15, 7019.8, 2157.7, 4862.1, 58.25, 57.25],
  [16, 8750.6, 2612.2, 6138.4, 51.75, 57.5],
  [17, 8482.4, 2932.1, 5550.3, 43.0, 54.0],
  [18, 4811.9, 1788.4, 3023.5, 31.75, 31.0],
  [19, 4532.2, 1552.4, 2979.8, 34.0, 33.25],
  [20, 5454.7, 1790.2, 3664.5, 40.0, 42.0],
  [21, 5604.9, 2073.9, 3531.0, 44.0, 48.5],
  [22, 8816.6, 3117.2, 5699.4, 57.0, 68.75],
  [23, 7055.5, 2749.9, 4305.6, 49.75, 55.75],
  [24, 11345.9, 3966.9, 7379.0, 53.5, 71.75],
  [25, 14015.0, 4838.6, 9176.4, 58.0, 72.25],
  [26, 6937.8, 2616.8, 4321.0, 37.5, 45.0],
  [27, 7831.4, 2524.1, 5307.3, 44.5, 49.5],
  [28, 11796.6, 3764.1, 8032.5, 49.0, 71.75],
  [29, 9883.3, 3552.5, 6330.8, 56.5, 58.25],
  [30, 5849.0, 1977.4, 3871.6, 52.25, 51.75],
  [31, 8985.5, 3392.1, 5593.4, 46.25, 84.0]
];

// Juni 2026 (PDF p.31–32): 30 chronologische rijen 01-06-2026 t/m 30-06-2026
// (de datumkolom in het bronbestand startte per vergissing op 05-06 en herhaalde 27–30 juni;
//  de 30 rijen komen exact overeen met 1 t/m 30 juni 2026 incl. vr/za/zo-pieken)
const RAW_2026_06: readonly RawDayTuple[] = [
  [1, 5993.8, 2026.7, 3967.1, 38.5, 38.5],
  [2, 4981.0, 1472.5, 3508.5, 31.5, 31.0],
  [3, 5978.7, 1997.4, 3981.3, 44.0, 46.25],
  [4, 7050.5, 3542.0, 3508.5, 39.0, 75.5],
  [5, 9357.9, 3056.2, 6301.7, 56.0, 51.5],
  [6, 9916.4, 2901.3, 7015.1, 51.0, 43.0],
  [7, 7876.3, 3117.1, 4759.2, 49.0, 94.0],
  [8, 5350.6, 1902.0, 3448.6, 37.0, 31.25],
  [9, 6393.8, 1905.0, 4488.8, 28.5, 34.5],
  [10, 5828.2, 1940.0, 3888.2, 40.25, 29.5],
  [11, 6887.3, 2264.1, 4623.2, 34.0, 36.75],
  [12, 8961.6, 2831.7, 6129.9, 45.75, 51.5],
  [13, 5821.8, 2880.7, 2941.1, 50.25, 50.0],
  [14, 13235.2, 3925.2, 9310.0, 48.5, 71.25],
  [15, 4921.1, 1731.5, 3189.6, 39.0, 32.5],
  [16, 7552.2, 2451.2, 5101.0, 41.0, 36.75],
  [17, 7467.4, 2590.8, 4876.6, 43.75, 52.75],
  [18, 6046.5, 2223.3, 3823.2, 49.25, 46.5],
  [19, 9394.9, 3186.4, 6208.5, 53.5, 68.0],
  [20, 7663.8, 2789.7, 4874.1, 51.0, 64.0],
  [21, 10156.7, 3596.0, 6560.7, 53.75, 80.5],
  [22, 5578.8, 2043.5, 3535.3, 39.25, 38.25],
  [23, 9070.1, 2870.7, 6199.4, 42.25, 45.0],
  [24, 8207.6, 2830.8, 5376.8, 46.5, 52.0],
  [25, 5998.1, 2155.5, 3842.6, 43.0, 51.75],
  [26, 7138.2, 2784.0, 4354.2, 49.0, 54.25],
  [27, 8123.8, 2973.3, 5150.5, 46.0, 55.0],
  [28, 11628.2, 3757.6, 7870.6, 57.75, 80.25],
  [29, 10695.6, 3492.1, 7203.5, 54.5, 47.25],
  [30, 13437.6, 3861.7, 9575.9, 57.0, 55.0]
];

const RAW_2026_07: readonly RawDayTuple[] = [
  [1, 11640.8, 3299.8, 8341.0, 56.75, 55.25],
  [2, 9489.1, 2531.3, 6957.8, 56.25, 56.75],
  [3, 12521.9, 3728.0, 8793.9, 57.0, 67.5],
  [4, 11739.6, 3798.5, 7941.1, 55.75, 65.25],
  [5, 11205.6, 3800.6, 7405.0, 52.5, 73.0],
  [6, 8158.6, 2650.7, 5507.9, 47.75, 56.0],
  [7, 9430.1, 2990.6, 6439.5, 46.0, 50.0],
  [8, 9798.4, 3268.3, 6530.1, 52.0, 61.0],
  [9, 11414.0, 3268.0, 8146.0, 53.5, 57.5],
  [10, 9183.7, 2904.5, 6279.2, 45.75, 48.25],
  [11, 10314.1, 3347.5, 6966.6, 52.25, 62.75],
  [12, 12420.7, 3972.9, 8447.8, 52.25, 81.0],
  [13, 9480.9, 2805.0, 6675.9, 46.5, 53.75],
  [14, 7774.6, 2459.8, 5314.8, 52.25, 55.25],
  [15, 10780.3, 3310.2, 7470.1, 51.5, 68.0],
  [16, 8967.8, 2957.9, 6009.9, 52.5, 63.75],
  [17, 10552.3, 3097.1, 7455.2, 53.75, 71.25],
  [18, 9231.2, 2767.7, 6463.5, 49.0, 68.5],
  [19, 12757.0, 3848.8, 8908.2, 54.0, 76.75],
  [20, 10805.1, 3306.3, 7498.8, 55.0, 65.25],
  [21, 16939.4, 4916.5, 12022.9, 59.75, 97.5],
  [22, 7553.2, 2406.7, 5146.5, 50.0, 60.0],
  [23, 8359.3, 2672.4, 5686.9, 49.5, 57.25],
  [24, 8863.6, 2849.2, 6014.4, 52.0, 65.5],
  [25, 9811.0, 3401.3, 6409.7, 50.0, 63.25],
  [26, 10475.4, 3044.3, 7431.1, 54.75, 72.25],
  [27, 8556.3, 2797.3, 5759.0, 47.25, 52.75],
  [28, 10775.2, 3476.7, 7298.5, 47.5, 59.0],
  [29, 9651.0, 3413.5, 6237.5, 50.5, 59.25],
  [30, 9399.9, 2955.8, 6444.1, 47.25, 59.0],
  [31, 11170.4, 3425.7, 7744.7, 62.5, 77.25]
];

const RAW_2026_08: readonly RawDayTuple[] = [
  [1, 14678.4, 4529.5, 10148.9, 48.0, 74.25],
  [2, 13475.2, 4485.6, 8989.6, 62.25, 85.25],
  [3, 8468.1, 2899.3, 5568.8, 48.25, 52.5],
  [4, 10035.0, 3393.9, 6641.1, 49.5, 57.25],
  [5, 10156.5, 3250.7, 6905.8, 49.0, 61.25],
  [6, 9245.0, 3014.5, 6230.5, 53.0, 62.0],
  [7, 11927.3, 3825.7, 8101.6, 56.25, 71.5],
  [8, 11165.6, 3607.5, 7558.1, 48.505, 74.25],
  [9, 10473.3, 3271.3, 7202.0, 54.5, 81.0],
  [10, 9160.1, 3100.5, 6059.6, 49.75, 57.0],
  [11, 9847.3, 3272.7, 6574.6, 48.75, 58.0],
  [12, 6766.5, 2500.3, 4266.2, 44.0, 58.25],
  [13, 8856.4, 3097.7, 5758.7, 32.5, 64.25],
  [14, 9628.2, 3431.2, 6197.0, 76.75, 80.0],
  [15, 11712.1, 3529.2, 8182.9, 56.0, 80.0],
  [16, 15157.5, 4728.5, 10429.0, 61.75, 97.5],
  [17, 9162.7, 2868.6, 6294.1, 43.75, 53.25],
  [18, 9635.7, 2865.6, 6770.1, 50.75, 58.5],
  [19, 11207.5, 3348.4, 7859.1, 54.5, 61.25],
  [20, 8834.5, 2943.6, 5890.9, 52.5, 61.75],
  [21, 10903.4, 3312.9, 7590.5, 56.0, 64.0],
  [22, 9623.9, 2735.8, 6888.1, 48.005, 55.25],
  [23, 11593.7, 3817.3, 7776.4, 52.0, 78.25],
  [24, 9133.7, 2916.6, 6217.1, 48.0, 55.5],
  [25, 9546.0, 2891.7, 6654.3, 50.25, 57.75],
  [26, 10922.4, 3334.1, 7588.3, 51.0, 64.75],
  [27, 8301.9, 2738.0, 5563.9, 50.25, 60.25],
  [28, 9450.6, 2764.3, 6686.3, 55.0, 55.5],
  [29, 8958.7, 2860.8, 6097.9, 52.75, 58.75],
  [30, 10658.7, 3366.5, 7292.2, 56.75, 72.0],
  [31, 8742.9, 2407.8, 6335.1, 42.5, 45.5]
];

const RAW_2026_09: readonly RawDayTuple[] = [
  [1, 6720.6, 2099.8, 4620.8, 39.5, 32.75],
  [2, 5804.2, 1857.5, 3946.7, 39.75, 53.75],
  [3, 6120.9, 1849.5, 4271.4, 44.0, 48.5],
  [4, 9911.9, 2884.8, 7027.1, 52.75, 40.75],
  [5, 9561.3, 2854.2, 6707.1, 47.5, 61.25],
  [6, 13099.6, 4155.1, 8944.5, 54.5, 74.5],
  [7, 8600.6, 2815.3, 5785.3, 45.25, 42.0],
  [8, 5781.1, 1743.6, 4037.5, 37.0, 31.0],
  [9, 8014.0, 2680.2, 5333.8, 42.75, 54.5],
  [10, 7236.3, 2424.4, 4811.9, 42.75, 46.25],
  [11, 8730.2, 2659.7, 6070.5, 49.5, 42.5],
  [12, 10300.2, 3400.3, 6899.9, 56.0, 57.0],
  [13, 10823.5, 3283.3, 7540.2, 53.25, 56.75],
  [14, 4640.7, 1721.6, 2919.1, 37.5, 23.0],
  [15, 7661.1, 2580.3, 5080.8, 39.0, 33.0],
  [16, 5941.2, 1795.5, 4145.7, 40.0, 35.75],
  [17, 6779.1, 1999.6, 4779.5, 40.5, 34.0],
  [18, 9155.0, 2815.8, 6339.2, 49.25, 49.25],
  [19, 8872.3, 2525.5, 6346.8, 46.0, 54.75],
  [20, 10995.9, 3311.5, 7684.4, 45.0, 53.5],
  [21, 5915.9, 2191.8, 3724.1, 34.75, 32.0],
  [22, 6532.0, 1996.9, 4535.1, 32.0, 33.0],
  [23, 5930.8, 2142.2, 3788.6, 38.0, 38.5],
  [24, 6921.8, 2444.4, 4477.4, 43.0, 37.75],
  [25, 9663.5, 3219.2, 6444.3, 51.75, 49.75],
  [26, 10719.2, 3131.8, 7587.4, 45.0, 57.0],
  [27, 11819.2, 3604.3, 8214.9, 51.75, 66.25],
  [28, 5933.0, 2184.3, 3748.7, 31.25, 29.75],
  [29, 6316.5, 2308.6, 4007.9, 36.0, 26.5],
  [30, 6995.2, 2501.7, 4493.5, 40.75, 32.5]
];

const RAW_2026_10: readonly RawDayTuple[] = [
  [1, 6847.6, 2393.2, 4454.4, 47.0, 35.0],
  [2, 9848.5, 2980.1, 6868.4, 59.5, 47.5],
  [3, 8747.0, 2760.4, 5986.6, 48.0, 49.75],
  [4, 12785.6, 3824.6, 8961.0, 58.25, 68.5],
  [5, 5563.1, 1874.3, 3688.8, 32.75, 33.25],
  [6, 5409.6, 1828.6, 3581.0, 32.0, 34.0],
  [7, 7168.4, 2428.8, 4739.6, 38.5, 36.25],
  [8, 6721.2, 1956.4, 4764.8, 42.25, 37.75],
  [9, 7424.2, 2380.8, 5043.4, 47.0, 53.25],
  [10, 8547.6, 2718.7, 5828.9, 51.0, 50.0],
  [11, 11265.5, 3398.8, 7866.7, 50.5, 63.5],
  [12, 4692.6, 1761.3, 2931.3, 30.75, 33.75],
  [13, 5336.0, 1827.0, 3509.0, 30.0, 34.0],
  [14, 6046.9, 1847.6, 4199.3, 39.5, 40.0],
  [15, 5642.6, 2026.5, 3616.1, 38.5, 35.0],
  [16, 9897.4, 2985.4, 6912.0, 52.5, 52.0],
  [17, 10546.9, 3263.7, 7283.2, 48.75, 57.0],
  [18, 8912.1, 2940.0, 5972.1, 57.25, 66.5],
  [19, 4700.1, 1607.8, 3092.3, 34.5, 29.25],
  [20, 5414.7, 1819.2, 3595.5, 31.5, 33.75],
  [21, 6462.2, 2140.1, 4322.1, 36.75, 40.75],
  [22, 6847.4, 1935.9, 4911.5, 42.0, 37.75],
  [23, 6794.9, 1894.6, 4900.3, 53.75, 43.5],
  [24, 11309.9, 3416.7, 7893.2, 47.0, 57.75],
  [25, 9560.7, 2824.0, 6736.7, 56.75, 53.75],
  [26, 5203.8, 1743.0, 3460.8, 34.5, 30.75],
  [27, 6267.7, 1900.1, 4367.6, 44.5, 37.0],
  [28, 6446.2, 1922.5, 4523.7, 44.0, 38.5],
  [29, 7604.8, 2541.2, 5063.6, 42.75, 33.25],
  [30, 9219.9, 2663.1, 6556.8, 53.5, 49.0],
  [31, 10812.8, 3578.0, 7234.8, 54.5, 55.75]
];

const RAW_2026_11: readonly RawDayTuple[] = [
  [1, 12735.4, 4049.0, 8686.4, 59.75, 70.5],
  [2, 8060.2, 2419.7, 5640.5, 36.75, 35.75],
  [3, 6191.8, 1808.5, 4383.3, 34.5, 33.75],
  [4, 7903.4, 2199.6, 5703.8, 50.75, 37.25],
  [5, 8091.8, 2266.7, 5825.1, 44.0, 35.75],
  [6, 10096.1, 3190.5, 6905.6, 56.0, 59.75],
  [7, 9286.0, 2767.5, 6518.5, 54.75, 58.5],
  [8, 12225.9, 3546.8, 8679.1, 60.5, 65.75],
  [9, 5844.4, 2188.9, 3655.5, 35.25, 35.5],
  [10, 7607.1, 2310.0, 5297.1, 52.5, 37.75],
  [11, 11215.9, 3301.0, 7914.9, 51.75, 72.25],
  [12, 4961.2, 1660.0, 3301.2, 36.0, 33.0],
  [13, 8781.5, 2675.6, 6105.9, 55.25, 49.5],
  [14, 10200.4, 3080.5, 7119.9, 50.5, 51.5],
  [15, 8531.6, 2734.3, 5797.3, 52.25, 56.25],
  [16, 4079.1, 1460.3, 2618.8, 33.5, 32.75],
  [17, 4000.1, 1329.6, 2670.5, 32.75, 32.0],
  [18, 6430.6, 1977.7, 4452.9, 33.0, 34.75],
  [19, 6806.1, 2279.7, 4526.4, 43.25, 43.75],
  [20, 8289.1, 2513.7, 5775.4, 50.5, 42.75],
  [21, 8109.1, 2597.1, 5512.0, 43.0, 44.25],
  [22, 11090.7, 3529.5, 7561.2, 47.5, 61.0],
  [23, 5839.4, 2100.3, 3739.1, 33.25, 29.0],
  [24, 4859.3, 1611.6, 3247.7, 30.5, 28.5],
  [25, 5293.5, 1548.7, 3744.8, 34.0, 34.5],
  [26, 8053.5, 2538.5, 5515.0, 35.0, 40.5],
  [27, 7786.7, 2162.1, 5624.6, 35.0, 49.75],
  [28, 10420.1, 3265.8, 7154.3, 31.75, 47.5],
  [29, 7777.2, 2354.5, 5422.7, 42.5, 56.25],
  [30, 4672.4, 1729.3, 2943.1, 33.75, 29.5]
];

export const HISTORICAL_ACTUALS_2025: HistoricalRevenueActualDay[] = [
  ...JANUARY_2025_ACTUALS,
  ...buildMonthActuals(2025, 2, RAW_2025_02),
  ...buildMonthActuals(2025, 3, RAW_2025_03),
  ...buildMonthActuals(2025, 5, RAW_2025_05),
  ...buildMonthActuals(2025, 6, RAW_2025_06),
  ...buildMonthActuals(2025, 7, RAW_2025_07),
  ...buildMonthActuals(2025, 8, RAW_2025_08),
  ...buildMonthActuals(2025, 9, RAW_2025_09),
  ...buildMonthActuals(2025, 10, RAW_2025_10),
  ...buildMonthActuals(2025, 11, RAW_2025_11)
];

export const HISTORICAL_ACTUALS_2026: HistoricalRevenueActualDay[] = [
  ...JANUARY_2026_ACTUALS,
  ...buildMonthActuals(2026, 2, RAW_2026_02),
  ...buildMonthActuals(2026, 3, RAW_2026_03),
  ...buildMonthActuals(2026, 5, RAW_2026_05),
  ...buildMonthActuals(2026, 6, RAW_2026_06),
  ...buildMonthActuals(2026, 7, RAW_2026_07),
  ...buildMonthActuals(2026, 8, RAW_2026_08),
  ...buildMonthActuals(2026, 9, RAW_2026_09),
  ...buildMonthActuals(2026, 10, RAW_2026_10),
  ...buildMonthActuals(2026, 11, RAW_2026_11)
];

export const HISTORICAL_ACTUALS_2025_BY_DATE: Record<string, HistoricalRevenueActualDay> =
  HISTORICAL_ACTUALS_2025.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, HistoricalRevenueActualDay>);

export const HISTORICAL_ACTUALS_2026_BY_DATE: Record<string, HistoricalRevenueActualDay> =
  HISTORICAL_ACTUALS_2026.reduce((acc, item) => {
    acc[item.isoDate] = item;
    return acc;
  }, {} as Record<string, HistoricalRevenueActualDay>);

function isBelgianMothersDay(isoDate: string): boolean {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (m !== 5) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCDay() === 0 && d >= 8 && d <= 14;
}

/**
 * Zoekt de best vergelijkbare dag in een referentiejaar (2025 of 2026) voor een doeldag:
 * 1. Vaste feestdagen (1/5, 21/7, 15/8, 1/11, 11/11)
 * 2. Beweeglijke feestdagen (O.L.H. Hemelvaart, Brugdag Hemelvaart, Pinksteren, Pinkstermaandag) & Moederdag (2e zo van mei)
 * 3. Belgische schoolvakanties (zelfde dag-index in dezelfde schoolvakantie, bvb. Krokusvakantie of Herfstvakantie)
 * 4. Zelfde maand + zelfde weekdag zo dicht mogelijk bij dezelfde kalenderdag (bij voorkeur zelfde niet-feestdag/niet-vakantie profiel)
 */
function findComparableDayInYear(
  targetIsoDate: string,
  refYear: 2025 | 2026,
  allRefDays: HistoricalRevenueActualDay[],
  refByDate: Record<string, HistoricalRevenueActualDay>
): HistoricalRevenueActualDay | null {
  const targetDate = parseIsoUtc(targetIsoDate);
  const targetMonth = targetDate.getUTCMonth() + 1;
  const targetDayNum = targetDate.getUTCDate();
  const targetWeekday = targetDate.getUTCDay();
  const targetInfo = getBelgianHolidayInfoForDate(targetIsoDate);
  const mmdd = targetIsoDate.slice(5);

  // 1. Vaste feestdag
  if (FIXED_HOLIDAY_MMDD.has(mmdd)) {
    const exact = refByDate[`${refYear}-${mmdd}`];
    if (exact) return exact;
  }

  // 2. Moederdag (2e zondag van mei in België)
  if (isBelgianMothersDay(targetIsoDate)) {
    const matchMothersDay = allRefDays.find(d => isBelgianMothersDay(d.isoDate));
    if (matchMothersDay) return matchMothersDay;
  }

  // 3. Beweeglijke feestdag met identieke naam (Hemelvaart, Brugdag, Pinksteren, Pinkstermaandag)
  if (targetInfo.publicHolidayName) {
    const samePublicHoliday = allRefDays.find(
      d => getBelgianHolidayInfoForDate(d.isoDate).publicHolidayName === targetInfo.publicHolidayName
    );
    if (samePublicHoliday) return samePublicHoliday;
  }

  // 4. Belgische schoolvakantie (krokus, herfst, zomer) op exact dezelfde dag-index binnen die vakantie
  if (targetInfo.schoolHoliday && targetInfo.schoolHolidayDayIndex !== undefined) {
    const holidayKey = targetInfo.schoolHoliday.key;
    if (holidayKey === 'krokus' || holidayKey === 'herfst') {
      const sameHolidayDay = allRefDays.find(d => {
        const info = getBelgianHolidayInfoForDate(d.isoDate);
        return (
          info.schoolHoliday?.key === holidayKey &&
          info.schoolHolidayDayIndex === targetInfo.schoolHolidayDayIndex
        );
      });
      if (sameHolidayDay) return sameHolidayDay;
    }
  }

  // 5. Zelfde maand & zelfde weekdag
  const sameMonthCandidates = allRefDays.filter(d => {
    const dt = parseIsoUtc(d.isoDate);
    return dt.getUTCMonth() + 1 === targetMonth && dt.getUTCDay() === targetWeekday;
  });

  if (sameMonthCandidates.length === 0) return null;

  // September 2025 bevat enkel 1 t/m 7 september in het bronbestand:
  // vermijd dat dagen na 7 september naar de eerste week van september 2025 worden gekoppeld
  if (refYear === 2025 && targetMonth === 9 && targetDayNum > 7) {
    return null;
  }

  const targetIsSpecial = Boolean(targetInfo.publicHolidayName) || isBelgianMothersDay(targetIsoDate);

  // Scoreer kandidaten: voorkeur voor zelfde vakantie-/feestdagstatus en dichtste kalenderdag
  const scored = sameMonthCandidates.map(cand => {
    const candInfo = getBelgianHolidayInfoForDate(cand.isoDate);
    const candDayNum = parseInt(cand.isoDate.slice(8), 10);
    const candIsSpecial = Boolean(candInfo.publicHolidayName) || isBelgianMothersDay(cand.isoDate);
    let penalty = Math.abs(candDayNum - targetDayNum);
    if (candIsSpecial !== targetIsSpecial) penalty += 100;
    if (candInfo.isSchoolHoliday !== targetInfo.isSchoolHoliday) penalty += 30;
    return { cand, penalty };
  });

  scored.sort((a, b) => a.penalty - b.penalty);
  return scored[0]?.cand || null;
}

function buildMultiYearForecastEntry(
  targetIsoDate: string,
  actual2025: HistoricalRevenueActualDay | null,
  actual2026: HistoricalRevenueActualDay | null
): December2026DayForecast | null {
  // Veiligheidscheck: raak december 2026 NOOIT aan!
  if (targetIsoDate.startsWith('2026-12-')) return null;
  if (!actual2025 && !actual2026) return null;

  const isSun = isIsoSunday(targetIsoDate);
  const holidayInfo = getBelgianHolidayInfoForDate(targetIsoDate);
  const targetMonth = parseInt(targetIsoDate.slice(5, 7), 10);
  const shortMonth = SHORT_MONTHS_NL[targetMonth - 1];
  const keukenNorm = isSun ? 140 : 124;
  const zaalNorm = 162;

  const holidayNote = isBelgianMothersDay(targetIsoDate)
    ? 'Moederdag'
    : holidayInfo.publicHolidayName && holidayInfo.schoolHoliday
    ? `${holidayInfo.publicHolidayName} • ${holidayInfo.schoolHoliday.name}`
    : holidayInfo.publicHolidayName || undefined;

  // Geval A: zowel 2025 als 2026 referentiedag beschikbaar (gecombineerd gemiddelde voor 2027)
  if (actual2025 && actual2026) {
    const avgKeukenHours = roundToQuarterHour((actual2025.keukenHours + actual2026.keukenHours) / 2);
    const avgZaalHours = roundToQuarterHour((actual2025.zaalHours + actual2026.zaalHours) / 2);
    const avgTotalHours = round2(avgKeukenHours + avgZaalHours);

    const combinedTotalRevenue = actual2025.totalRevenue + actual2026.totalRevenue;
    const combinedKeukenRevenue = actual2025.keukenRevenue + actual2026.keukenRevenue;
    const combinedTotalHours = actual2025.totalHours + actual2026.totalHours;
    const combinedKeukenHours = actual2025.keukenHours + actual2026.keukenHours;
    const combinedZaalHours = actual2025.zaalHours + actual2026.zaalHours;

    const avgRevPerHourTotal = round2(combinedTotalRevenue / combinedTotalHours);
    const avgRevPerHourKeuken = round2(combinedKeukenRevenue / combinedKeukenHours);
    const avgRevPerHourZaal = round2(combinedTotalRevenue / combinedZaalHours);

    const averageTotalRevenue = round2(combinedTotalRevenue / 2);
    const averageKeukenRevenue = round2(combinedKeukenRevenue / 2);

    const predictedKeukenHours = roundToQuarterHour(averageKeukenRevenue / keukenNorm);
    const predictedZaalHours = roundToQuarterHour(averageTotalRevenue / zaalNorm);
    const predictedTotalHours = round2(predictedKeukenHours + predictedZaalHours);

    const label2025Short = formatIsoDateShortNl(actual2025.isoDate);
    const label2026Short = formatIsoDateShortNl(actual2026.isoDate);
    const label2025Full = formatIsoDateFullNl(actual2025.isoDate);
    const label2026Full = formatIsoDateFullNl(actual2026.isoDate);

    const day25Num = parseInt(actual2025.isoDate.slice(8), 10);
    const day26Num = parseInt(actual2026.isoDate.slice(8), 10);
    const m25 = parseInt(actual2025.isoDate.slice(5, 7), 10);
    const m26 = parseInt(actual2026.isoDate.slice(5, 7), 10);
    const shortDayName = label2026Short.split(' ')[0];

    const comparableShortCombined =
      m25 === m26
        ? day25Num === day26Num
          ? `${day25Num} ${SHORT_MONTHS_NL[m26 - 1]} '25/'26`
          : `${shortDayName} ${day25Num}/${day26Num} ${SHORT_MONTHS_NL[m26 - 1]} '25/'26`
        : `${day25Num} ${SHORT_MONTHS_NL[m25 - 1]} / ${day26Num} ${SHORT_MONTHS_NL[m26 - 1]}`;

    const suffix = holidayNote ? ` (${holidayNote})` : '';
    const comparableFullCombined = `${label2025Short} & ${label2026Short}${suffix}`;

    const multiYearReference: MultiYearComparableReference = {
      year2025: actual2025,
      year2026: actual2026,
      label2025Short,
      label2026Short,
      label2025Full,
      label2026Full,
      averageTotalRevenue,
      averageKeukenRevenue
    };

    return {
      isoDate: targetIsoDate,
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
      holidayNote,
      referenceShortTag: "'25/'26",
      referencePeriodLabel: `${shortMonth} 2025 & 2026`,
      multiYearReference
    };
  }

  // Geval B: enkel één referentiejaar beschikbaar (bvb. 8–30 sep 2027 o.b.v. sep 2026)
  const single = (actual2026 || actual2025)!;
  const refYearShort = single.isoDate.startsWith('2026-') ? "'26" : "'25";
  const refYearFull = single.isoDate.slice(0, 4);
  const predictedKeukenHours = roundToQuarterHour(single.keukenRevenue / keukenNorm);
  const predictedZaalHours = roundToQuarterHour(single.totalRevenue / zaalNorm);
  const predictedTotalHours = round2(predictedKeukenHours + predictedZaalHours);
  const suffix = holidayNote ? ` (${holidayNote})` : '';

  return {
    isoDate: targetIsoDate,
    predictedKeukenHours,
    predictedZaalHours,
    predictedTotalHours,
    comparable2025IsoDate: single.isoDate,
    comparable2025LabelShort: formatIsoDateShortNl(single.isoDate),
    comparable2025LabelFull: `${formatIsoDateFullNl(single.isoDate)}${suffix}`,
    comparable2025KeukenHours: round2(single.keukenHours),
    comparable2025ZaalHours: round2(single.zaalHours),
    comparable2025TotalHours: round2(single.totalHours),
    comparable2025StatusTotal: single.statusTotal,
    comparable2025StatusKeuken: single.statusKeuken,
    comparable2025StatusZaal: single.statusZaal,
    comparable2025RevenuePerHourTotal: single.revenuePerHourTotal,
    comparable2025RevenuePerHourKeuken: single.revenuePerHourKeuken,
    comparable2025RevenuePerHourZaal: single.revenuePerHourZaal,
    isSchoolHoliday: holidayInfo.isSchoolHoliday,
    schoolHolidayLabel: holidayInfo.schoolHoliday?.name,
    holidayNote,
    referenceShortTag: refYearShort,
    referencePeriodLabel: `${shortMonth} ${refYearFull}`,
    singleYearRevenue: {
      year: single.isoDate.startsWith('2026-') ? 2026 : 2025,
      isoDate: single.isoDate,
      labelShort: formatIsoDateShortNl(single.isoDate),
      totalRevenue: single.totalRevenue,
      keukenRevenue: single.keukenRevenue,
      drinkRevenue: single.drinkRevenue
    }
  };
}

/**
 * Bouwt een dagrecord voor een exacte 2026-datum (jan t/m nov 2026, excl. april & dec 2026)
 * op basis van de werkelijk gewerkte uren uit het PDF-overzicht van 2026, met de
 * vergelijkbare 2025-dag als extra referentie waar beschikbaar.
 */
function buildDirect2026Entry(
  actual2026: HistoricalRevenueActualDay,
  comparable2025: HistoricalRevenueActualDay | null
): December2026DayForecast | null {
  // Veiligheidscheck: raak december 2026 NOOIT aan!
  if (actual2026.isoDate.startsWith('2026-12-')) return null;

  const isSun = isIsoSunday(actual2026.isoDate);
  const holidayInfo = getBelgianHolidayInfoForDate(actual2026.isoDate);
  const monthNum = parseInt(actual2026.isoDate.slice(5, 7), 10);
  const shortMonth = SHORT_MONTHS_NL[monthNum - 1];
  const keukenNorm = isSun ? 140 : 124;
  const zaalNorm = 162;

  const predictedKeukenHours = roundToQuarterHour(actual2026.keukenRevenue / keukenNorm);
  const predictedZaalHours = roundToQuarterHour(actual2026.totalRevenue / zaalNorm);
  const predictedTotalHours = round2(predictedKeukenHours + predictedZaalHours);

  const holidayNote = isBelgianMothersDay(actual2026.isoDate)
    ? 'Moederdag'
    : holidayInfo.publicHolidayName && holidayInfo.schoolHoliday
    ? `${holidayInfo.publicHolidayName} • ${holidayInfo.schoolHoliday.name}`
    : holidayInfo.publicHolidayName || undefined;

  const suffix = holidayNote ? ` (${holidayNote})` : '';
  const label2026Short = formatIsoDateShortNl(actual2026.isoDate);
  const label2026Full = formatIsoDateFullNl(actual2026.isoDate);

  const multiYearReference: MultiYearComparableReference | undefined = comparable2025
    ? {
        year2025: comparable2025,
        year2026: actual2026,
        label2025Short: formatIsoDateShortNl(comparable2025.isoDate),
        label2026Short,
        label2025Full: formatIsoDateFullNl(comparable2025.isoDate),
        label2026Full,
        averageTotalRevenue: round2((comparable2025.totalRevenue + actual2026.totalRevenue) / 2),
        averageKeukenRevenue: round2((comparable2025.keukenRevenue + actual2026.keukenRevenue) / 2)
      }
    : undefined;

  return {
    isoDate: actual2026.isoDate,
    predictedKeukenHours,
    predictedZaalHours,
    predictedTotalHours,
    comparable2025IsoDate: actual2026.isoDate,
    comparable2025LabelShort: label2026Short,
    comparable2025LabelFull: `${label2026Full}${suffix}`,
    comparable2025KeukenHours: round2(actual2026.keukenHours),
    comparable2025ZaalHours: round2(actual2026.zaalHours),
    comparable2025TotalHours: round2(actual2026.totalHours),
    comparable2025StatusTotal: actual2026.statusTotal,
    comparable2025StatusKeuken: actual2026.statusKeuken,
    comparable2025StatusZaal: actual2026.statusZaal,
    comparable2025RevenuePerHourTotal: actual2026.revenuePerHourTotal,
    comparable2025RevenuePerHourKeuken: actual2026.revenuePerHourKeuken,
    comparable2025RevenuePerHourZaal: actual2026.revenuePerHourZaal,
    isSchoolHoliday: holidayInfo.isSchoolHoliday,
    schoolHolidayLabel: holidayInfo.schoolHoliday?.name,
    holidayNote,
    referenceShortTag: "'26",
    referencePeriodLabel: `${shortMonth} 2026`,
    multiYearReference,
    singleYearRevenue: multiYearReference
      ? undefined
      : {
          year: 2026,
          isoDate: actual2026.isoDate,
          labelShort: label2026Short,
          totalRevenue: actual2026.totalRevenue,
          keukenRevenue: actual2026.keukenRevenue,
          drinkRevenue: actual2026.drinkRevenue
        }
  };
}

function generateAllHistoricalForecastsByDate(): Record<string, December2026DayForecast> {
  const result: Record<string, December2026DayForecast> = {};

  // 1. Directe dagcijfers voor 2026 (jan t/m nov 2026 — april gesloten, december 2026 uitgesloten!)
  for (const actual2026 of HISTORICAL_ACTUALS_2026) {
    if (actual2026.isoDate.startsWith('2026-12-')) continue;
    const comparable2025 = findComparableDayInYear(
      actual2026.isoDate,
      2025,
      HISTORICAL_ACTUALS_2025,
      HISTORICAL_ACTUALS_2025_BY_DATE
    );
    const entry = buildDirect2026Entry(actual2026, comparable2025);
    if (entry) {
      result[entry.isoDate] = entry;
    }
  }

  // 2. Prognose- & referentiedata voor 2027 (feb t/m nov 2027 — april gesloten, jan 2027 blijft in january2027Forecast.ts)
  const target2027Months = [2, 3, 5, 6, 7, 8, 9, 10, 11];
  for (const month of target2027Months) {
    const daysInMonth = new Date(Date.UTC(2027, month, 0)).getUTCDate();
    const mm = String(month).padStart(2, '0');
    for (let day = 1; day <= daysInMonth; day++) {
      const dd = String(day).padStart(2, '0');
      const targetIso = `2027-${mm}-${dd}`;
      const match2025 = findComparableDayInYear(
        targetIso,
        2025,
        HISTORICAL_ACTUALS_2025,
        HISTORICAL_ACTUALS_2025_BY_DATE
      );
      const match2026 = findComparableDayInYear(
        targetIso,
        2026,
        HISTORICAL_ACTUALS_2026,
        HISTORICAL_ACTUALS_2026_BY_DATE
      );
      const entry = buildMultiYearForecastEntry(targetIso, match2025, match2026);
      if (entry) {
        result[entry.isoDate] = entry;
      }
    }
  }

  return result;
}

export const HISTORICAL_2025_2026_FORECAST_BY_DATE: Record<string, December2026DayForecast> =
  generateAllHistoricalForecastsByDate();

export interface BuiltInHistoricalMonthSummary {
  month: number;
  label: string;
  targetDescription: string;
  days2025: number;
  days2026: number;
  totalHours2025: number;
  totalHours2026: number;
}

export const BUILT_IN_HISTORICAL_MONTHS_SUMMARY: BuiltInHistoricalMonthSummary[] = [
  1, 2, 3, 5, 6, 7, 8, 9, 10, 11
].map(month => {
  const mm = String(month).padStart(2, '0');
  const d25 = HISTORICAL_ACTUALS_2025.filter(d => d.isoDate.startsWith(`2025-${mm}-`));
  const d26 = HISTORICAL_ACTUALS_2026.filter(d => d.isoDate.startsWith(`2026-${mm}-`));
  const sum25 = round2(d25.reduce((s, x) => s + x.totalHours, 0));
  const sum26 = round2(d26.reduce((s, x) => s + x.totalHours, 0));
  const name = FULL_MONTHS_NL[month - 1];
  const capitalized = name.charAt(0).toUpperCase() + name.slice(1);
  return {
    month,
    label: `${capitalized} 2025 & 2026`,
    targetDescription:
      month === 9
        ? `Standaard ingebouwd (1–7 sep '25 + vol. sep '26) → ${name} 2026 & 2027`
        : `Standaard ingebouwd → ${name} 2026 & 2027`,
    days2025: d25.length,
    days2026: d26.length,
    totalHours2025: sum25,
    totalHours2026: sum26
  };
});
