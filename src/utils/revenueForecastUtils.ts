import { Department, Shift } from '../types';
import {
  ALL_FORECAST_BY_DATE,
  DECEMBER_2025_ACTUALS_BY_DATE,
  December2026DayForecast,
  HoursPerformanceStatus,
  formatEuroRounded,
  getDecember2026DayForecast,
  resolveWeekDayIsoDate
} from './december2026Forecast';
import {
  HISTORICAL_ACTUALS_2025,
  HISTORICAL_ACTUALS_2025_BY_DATE,
  HISTORICAL_ACTUALS_2026,
  HISTORICAL_ACTUALS_2026_BY_DATE
} from './historicalWorkedHours2025_2026';
import {
  HistoricalRevenueActualDay,
  classifyKeukenRevenuePerHour,
  classifyTotalRevenuePerHour,
  classifyZaalRevenuePerHour
} from './january2027Forecast';
import { getCustomDayForecastByIsoDate } from './customHistoricalForecast';
import {
  BelgianDayHolidayInfo,
  formatIsoDateFullNl,
  formatIsoDateShortNl,
  getBelgianHolidayInfoForDate
} from './belgianSchoolHolidays';
import { safeStorage } from './safeStorage';
import { getShiftDepartment } from './accessControl';
import { calculateNetWorkedHours, resolveShiftClockTimes } from './workedHoursUtils';

export type RevenueScenarioPreset = 'basis' | 'regen' | 'mooi_weer' | 'topdag';

export interface RevenueScenarioMeta {
  id: RevenueScenarioPreset;
  label: string;
  shortLabel: string;
  pct: number;
  description: string;
}

export const REVENUE_SCENARIO_PRESETS: RevenueScenarioMeta[] = [
  {
    id: 'regen',
    label: 'Slecht weer / regen (-12%)',
    shortLabel: 'Slecht weer (-12%)',
    pct: -12,
    description: 'Terras gesloten of aanhoudende regen'
  },
  {
    id: 'basis',
    label: 'Basisprognose (0%)',
    shortLabel: 'Basis (0%)',
    pct: 0,
    description: 'Historische referentie 2025–2026 + groeitrend'
  },
  {
    id: 'mooi_weer',
    label: 'Mooi terrasweer (+12%)',
    shortLabel: 'Terrasweer (+12%)',
    pct: 12,
    description: 'Zonnig en warm, terras volledig open'
  },
  {
    id: 'topdag',
    label: 'Topdag / evenement (+20%)',
    shortLabel: 'Topdag (+20%)',
    pct: 20,
    description: 'Feestdag, grote groepen of drukke vakantiepiek'
  }
];

export interface DailyRevenueManualOverride {
  isoDate: string;
  /** Handmatig ingestelde totale omzet in euro (optioneel) */
  customTotalRevenue?: number;
  /** Handmatige procentuele correctie bovenop basismodel (-50 tot +80) */
  adjustmentPct?: number;
  /** Optionele toelichting van de beheerder (bvb. 'Groepsreservatie 45p') */
  note?: string;
  updatedAt: number;
}

export interface RevenueReferencePoint {
  year: 2025 | 2026;
  isoDate: string;
  labelShort: string;
  totalRevenue: number;
  keukenRevenue: number;
  drinkRevenue: number;
  keukenHours: number;
  zaalHours: number;
  totalHours: number;
}

export interface DailyRevenueForecast {
  isoDate: string;
  dayOfWeek: number; // 0 = Ma .. 6 = Zo
  isSunday: boolean;
  isClosedMonth: boolean;
  hasData: boolean;
  /** Basisvoorspelling (zonder scenario- of handmatige correctie) */
  baseTotalRevenue: number;
  baseKeukenRevenue: number;
  baseDrinkRevenue: number;
  /** Definitieve voorspelling (inclusief eventuele dag-override of scenario-correctie) */
  predictedTotalRevenue: number;
  predictedKeukenRevenue: number;
  predictedDrinkRevenue: number;
  /** Realistische bandbreedte (onder- en bovengrens) */
  minTotalRevenue: number;
  maxTotalRevenue: number;
  /** Aandeel keuken & drank in % */
  keukenSharePct: number;
  drinkSharePct: number;
  /** Toegepaste trendfactoren t.o.v. historische basis */
  trendPctTotal: number;
  trendPctKeuken: number;
  trendPctDrink: number;
  /** Effectief toegepaste correctie (%) door scenario of dag-override */
  appliedAdjustmentPct: number;
  /** Aanbevolen uren op basis van de voorspelde omzet en eigen omzet/uur basisnormen */
  recommendedKeukenHours: number;
  recommendedZaalHours: number;
  recommendedTotalHours: number;
  /** Referentiegegevens uit 2025 & 2026 */
  reference2025: RevenueReferencePoint | null;
  reference2026: RevenueReferencePoint | null;
  comparableLabelShort: string;
  comparableLabelFull: string;
  /** Korte toelichting van de berekeningsmethode */
  methodSummary: string;
  holidayInfo: BelgianDayHolidayInfo;
  holidayNote?: string;
  manualOverride?: DailyRevenueManualOverride;
}

export interface PeriodRevenueForecastSummary {
  daysCount: number;
  openDaysCount: number;
  predictedTotalRevenue: number;
  predictedKeukenRevenue: number;
  predictedDrinkRevenue: number;
  minTotalRevenue: number;
  maxTotalRevenue: number;
  recommendedKeukenHours: number;
  recommendedZaalHours: number;
  recommendedTotalHours: number;
  ref2025Total: number;
  ref2025Keuken: number;
  ref2025Days: number;
  ref2026Total: number;
  ref2026Keuken: number;
  ref2026Days: number;
  vs2025Pct: number | null;
  vs2026Pct: number | null;
  overriddenDaysCount: number;
}

export interface PlannedVsForecastHoursCheck {
  plannedKeukenHours: number;
  plannedZaalHours: number;
  plannedTotalHours: number;
  projectedRevPerHourTotal: number | null;
  projectedRevPerHourKeuken: number | null;
  projectedRevPerHourZaal: number | null;
  statusTotal: HoursPerformanceStatus | null;
  statusKeuken: HoursPerformanceStatus | null;
  statusZaal: HoursPerformanceStatus | null;
}

const STORAGE_KEY_OVERRIDES = 'indemolen_revenue_forecast_overrides_v1';

/**
 * Exacte omzetcijfers december 2025 (PDF p. 14) voor directe fallback-berekening
 * (o.a. voor december 2027 en verdere toekomst).
 */
const DECEMBER_2025_REVENUE_MAP: Record<string, { total: number; drink: number; keuken: number }> = {
  '2025-12-01': { total: 4816.3, drink: 1662.2, keuken: 3154.1 },
  '2025-12-02': { total: 4280.4, drink: 1469.4, keuken: 2811.0 },
  '2025-12-03': { total: 6718.7, drink: 2404.0, keuken: 4314.7 },
  '2025-12-04': { total: 6414.6, drink: 2092.8, keuken: 4321.8 },
  '2025-12-05': { total: 9847.5, drink: 2971.5, keuken: 6876.0 },
  '2025-12-06': { total: 6322.6, drink: 2059.0, keuken: 4263.6 },
  '2025-12-07': { total: 7877.6, drink: 2509.5, keuken: 5368.1 },
  '2025-12-08': { total: 4010.7, drink: 1367.1, keuken: 2643.6 },
  '2025-12-09': { total: 5065.9, drink: 1831.8, keuken: 3234.1 },
  '2025-12-10': { total: 5306.3, drink: 1878.8, keuken: 3427.5 },
  '2025-12-11': { total: 6665.0, drink: 2173.8, keuken: 4491.2 },
  '2025-12-12': { total: 7796.3, drink: 2515.3, keuken: 5281.0 },
  '2025-12-13': { total: 8610.4, drink: 2655.5, keuken: 5954.9 },
  '2025-12-14': { total: 8633.2, drink: 2797.9, keuken: 5835.3 },
  '2025-12-15': { total: 5353.4, drink: 1943.3, keuken: 3410.1 },
  '2025-12-16': { total: 4707.1, drink: 1714.5, keuken: 2992.6 },
  '2025-12-17': { total: 7766.9, drink: 2465.7, keuken: 5301.2 },
  '2025-12-18': { total: 8242.1, drink: 2732.6, keuken: 5509.5 },
  '2025-12-19': { total: 8503.7, drink: 2511.6, keuken: 5992.1 },
  '2025-12-20': { total: 10371.8, drink: 3285.8, keuken: 7086.0 },
  '2025-12-21': { total: 9843.5, drink: 3224.0, keuken: 6619.5 },
  '2025-12-22': { total: 8609.1, drink: 2544.6, keuken: 6064.5 },
  '2025-12-23': { total: 8667.7, drink: 2894.9, keuken: 5772.8 },
  '2025-12-24': { total: 1139.7, drink: 532.6, keuken: 607.1 },
  '2025-12-25': { total: 4415.9, drink: 1627.8, keuken: 2788.1 },
  '2025-12-26': { total: 5802.9, drink: 1966.4, keuken: 3836.5 },
  '2025-12-27': { total: 9229.7, drink: 3094.7, keuken: 6135.0 },
  '2025-12-28': { total: 10146.8, drink: 3677.3, keuken: 6469.5 },
  '2025-12-29': { total: 8204.4, drink: 2520.0, keuken: 5684.4 },
  '2025-12-30': { total: 6991.1, drink: 2529.1, keuken: 4462.0 },
  '2025-12-31': { total: 1356.9, drink: 887.9, keuken: 469.0 }
};

const DECEMBER_2025_FULL_ACTUALS: HistoricalRevenueActualDay[] = Object.entries(
  DECEMBER_2025_REVENUE_MAP
).map(([isoDate, rev]) => {
  const act = DECEMBER_2025_ACTUALS_BY_DATE[isoDate];
  return {
    isoDate,
    totalRevenue: rev.total,
    drinkRevenue: rev.drink,
    keukenRevenue: rev.keuken,
    keukenHours: act?.keukenHours ?? 0,
    zaalHours: act?.zaalHours ?? 0,
    totalHours: act?.totalHours ?? 0,
    revenuePerHourTotal: act?.revenuePerHourTotal ?? 0,
    revenuePerHourKeuken: act?.revenuePerHourKeuken ?? 0,
    revenuePerHourZaal: act?.revenuePerHourZaal ?? 0,
    statusTotal: act?.statusTotal ?? 'sufficient',
    statusKeuken: act?.statusKeuken ?? 'sufficient',
    statusZaal: act?.statusZaal ?? 'sufficient'
  };
});

const ALL_2025_ACTUALS: HistoricalRevenueActualDay[] = [
  ...HISTORICAL_ACTUALS_2025,
  ...DECEMBER_2025_FULL_ACTUALS
];

const ALL_2025_BY_DATE: Record<string, HistoricalRevenueActualDay> = ALL_2025_ACTUALS.reduce(
  (acc, d) => {
    acc[d.isoDate] = d;
    return acc;
  },
  {} as Record<string, HistoricalRevenueActualDay>
);

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function roundToQuarterHour(hours: number): number {
  return Math.round(hours * 4) / 4;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function parseIsoUtc(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** 0 = maandag .. 6 = zondag */
function getIsoMondayIndex(isoDate: string): number {
  const utcDay = parseIsoUtc(isoDate).getUTCDay();
  return (utcDay + 6) % 7;
}

/**
 * Berekent de reële jaar-op-jaar omzettrend (2025 -> 2026) over alle volledig vergelijkbare maanden
 * (jan, feb, mrt, mei, jun, jul, aug, okt, nov — excl. april gesloten & sep met onvolledig 2025).
 */
interface GrowthProfile {
  overallKeukenGrowth: number; // bvb. 0.043 (+4,3%)
  overallDrinkGrowth: number; // bvb. 0.030 (+3,0%)
  overallTotalGrowth: number; // bvb. 0.039 (+3,9%)
  byMonthKeuken: Record<number, number>;
  byMonthDrink: Record<number, number>;
}

const COMPUTED_GROWTH_PROFILE: GrowthProfile = (() => {
  const comparableMonths = [1, 2, 3, 5, 6, 7, 8, 10, 11];
  let sum25Keuken = 0;
  let sum26Keuken = 0;
  let sum25Drink = 0;
  let sum26Drink = 0;
  const byMonthKeuken: Record<number, number> = {};
  const byMonthDrink: Record<number, number> = {};

  for (const m of comparableMonths) {
    const mm = String(m).padStart(2, '0');
    const d25 = HISTORICAL_ACTUALS_2025.filter(d => d.isoDate.startsWith(`2025-${mm}-`));
    const d26 = HISTORICAL_ACTUALS_2026.filter(d => d.isoDate.startsWith(`2026-${mm}-`));
    if (d25.length >= 25 && d26.length >= 25) {
      const k25 = d25.reduce((s, x) => s + x.keukenRevenue, 0);
      const k26 = d26.reduce((s, x) => s + x.keukenRevenue, 0);
      const dr25 = d25.reduce((s, x) => s + x.drinkRevenue, 0);
      const dr26 = d26.reduce((s, x) => s + x.drinkRevenue, 0);
      sum25Keuken += k25;
      sum26Keuken += k26;
      sum25Drink += dr25;
      sum26Drink += dr26;
      byMonthKeuken[m] = k25 > 0 ? (k26 - k25) / k25 : 0;
      byMonthDrink[m] = dr25 > 0 ? (dr26 - dr25) / dr25 : 0;
    }
  }

  const overallKeukenGrowth = sum25Keuken > 0 ? (sum26Keuken - sum25Keuken) / sum25Keuken : 0.04;
  const overallDrinkGrowth = sum25Drink > 0 ? (sum26Drink - sum25Drink) / sum25Drink : 0.03;
  const sum25Total = sum25Keuken + sum25Drink;
  const sum26Total = sum26Keuken + sum26Drink;
  const overallTotalGrowth = sum25Total > 0 ? (sum26Total - sum25Total) / sum25Total : 0.038;

  return {
    overallKeukenGrowth,
    overallDrinkGrowth,
    overallTotalGrowth,
    byMonthKeuken,
    byMonthDrink
  };
})();

export function getOverallYoYGrowthProfile() {
  return {
    totalPct: round2(COMPUTED_GROWTH_PROFILE.overallTotalGrowth * 100),
    keukenPct: round2(COMPUTED_GROWTH_PROFILE.overallKeukenGrowth * 100),
    drinkPct: round2(COMPUTED_GROWTH_PROFILE.overallDrinkGrowth * 100)
  };
}

/**
 * Zoekt de meest vergelijkbare dag in een historisch jaar (2025 of 2026) wanneer een toekomstige datum
 * (zoals december 2027 of een datum in 2028) nog niet vooraf in ALL_FORECAST_BY_DATE staat.
 */
function findFallbackComparableActual(
  targetIsoDate: string,
  sourceYear: 2025 | 2026
): HistoricalRevenueActualDay | null {
  const pool = sourceYear === 2025 ? ALL_2025_ACTUALS : HISTORICAL_ACTUALS_2026;
  const byDate = sourceYear === 2025 ? ALL_2025_BY_DATE : HISTORICAL_ACTUALS_2026_BY_DATE;

  const mmdd = targetIsoDate.slice(5);
  const fixedHolidays = new Set(['01-01', '05-01', '07-21', '08-15', '11-01', '11-11', '12-24', '12-25', '12-26', '12-31']);
  if (fixedHolidays.has(mmdd)) {
    const exact = byDate[`${sourceYear}-${mmdd}`];
    if (exact) return exact;
  }

  const targetDate = parseIsoUtc(targetIsoDate);
  const targetDow = targetDate.getUTCDay();
  const targetMonth = targetDate.getUTCMonth() + 1;
  const targetDay = targetDate.getUTCDate();
  const targetHoliday = getBelgianHolidayInfoForDate(targetIsoDate);

  const candidates = pool.filter(d => {
    const dt = parseIsoUtc(d.isoDate);
    if (dt.getUTCDay() !== targetDow) return false;
    const m = dt.getUTCMonth() + 1;
    return m === targetMonth || (targetMonth === 12 && m === 12);
  });

  if (candidates.length === 0) return null;

  let best = candidates[0];
  let bestScore = Infinity;

  for (const cand of candidates) {
    const cDay = parseInt(cand.isoDate.slice(8), 10);
    const cMmdd = cand.isoDate.slice(5);
    const cHol = getBelgianHolidayInfoForDate(cand.isoDate);
    let score = Math.abs(cDay - targetDay);
    if (cHol.isSchoolHoliday !== targetHoliday.isSchoolHoliday) score += 12;
    if (fixedHolidays.has(cMmdd) && !fixedHolidays.has(mmdd)) score += 25;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }

  return best;
}

export function getStoredRevenueOverrides(): Record<string, DailyRevenueManualOverride> {
  try {
    const raw = safeStorage.getItem(STORAGE_KEY_OVERRIDES);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
    return {};
  } catch {
    return {};
  }
}

export function saveDailyRevenueOverride(override: DailyRevenueManualOverride): Record<string, DailyRevenueManualOverride> {
  const all = getStoredRevenueOverrides();
  all[override.isoDate] = { ...override, updatedAt: Date.now() };
  safeStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(all));
  return all;
}

export function deleteDailyRevenueOverride(isoDate: string): Record<string, DailyRevenueManualOverride> {
  const all = getStoredRevenueOverrides();
  delete all[isoDate];
  safeStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify(all));
  return all;
}

export function clearAllRevenueOverrides(): Record<string, DailyRevenueManualOverride> {
  safeStorage.setItem(STORAGE_KEY_OVERRIDES, JSON.stringify({}));
  return {};
}

function toRefPoint(year: 2025 | 2026, day: HistoricalRevenueActualDay): RevenueReferencePoint {
  return {
    year,
    isoDate: day.isoDate,
    labelShort: formatIsoDateShortNl(day.isoDate),
    totalRevenue: day.totalRevenue,
    keukenRevenue: day.keukenRevenue,
    drinkRevenue: day.drinkRevenue,
    keukenHours: day.keukenHours,
    zaalHours: day.zaalHours,
    totalHours: day.totalHours
  };
}

/**
 * Berekent de volledige omzetvoorspelling voor een specifieke kalenderdatum (YYYY-MM-DD).
 * - Houdt rekening met weekdag, Belgische feestdagen & schoolvakanties, en de historische 2025–2026 cijfers.
 * - April wordt correct herkend als jaarlijkse sluitingsmaand (€0).
 * - December 2026 gebruikt exact de novembertrend (+7,7% keuken, -1,1% drank) op de gematchte dec 2025 dag
 *   conform het PDF-model, zonder de december 2026 werkuren te wijzigen.
 * - Ondersteunt optionele globale scenario-correctie (%) én handmatige dag-overschrijvingen van de beheerder.
 */
export function getDailyRevenueForecast(
  isoDate: string,
  options?: {
    scenarioPct?: number;
    overrides?: Record<string, DailyRevenueManualOverride>;
  }
): DailyRevenueForecast {
  const dayOfWeek = getIsoMondayIndex(isoDate);
  const isSunday = dayOfWeek === 6;
  const targetYear = parseInt(isoDate.slice(0, 4), 10);
  const targetMonth = parseInt(isoDate.slice(5, 7), 10);
  const holidayInfo = getBelgianHolidayInfoForDate(isoDate);
  const overrides = options?.overrides ?? getStoredRevenueOverrides();
  const manualOverride = overrides[isoDate];
  const scenarioPct = options?.scenarioPct ?? 0;

  // April is de jaarlijkse sluitingsmaand van In de Molen
  if (targetMonth === 4) {
    return {
      isoDate,
      dayOfWeek,
      isSunday,
      isClosedMonth: true,
      hasData: false,
      baseTotalRevenue: 0,
      baseKeukenRevenue: 0,
      baseDrinkRevenue: 0,
      predictedTotalRevenue: 0,
      predictedKeukenRevenue: 0,
      predictedDrinkRevenue: 0,
      minTotalRevenue: 0,
      maxTotalRevenue: 0,
      keukenSharePct: 0,
      drinkSharePct: 0,
      trendPctTotal: 0,
      trendPctKeuken: 0,
      trendPctDrink: 0,
      appliedAdjustmentPct: 0,
      recommendedKeukenHours: 0,
      recommendedZaalHours: 0,
      recommendedTotalHours: 0,
      reference2025: null,
      reference2026: null,
      comparableLabelShort: 'Gesloten (april)',
      comparableLabelFull: 'Jaarlijkse sluiting in april',
      methodSummary: 'Jaarlijks verlof — zaak gesloten in april',
      holidayInfo,
      holidayNote: holidayInfo.publicHolidayName || undefined,
      manualOverride
    };
  }

  const matchedForecast: December2026DayForecast | null =
    getCustomDayForecastByIsoDate(isoDate) || ALL_FORECAST_BY_DATE[isoDate] || null;

  let ref2025: RevenueReferencePoint | null = null;
  let ref2026: RevenueReferencePoint | null = null;
  let comparableLabelShort = '';
  let comparableLabelFull = '';
  let holidayNote = matchedForecast?.holidayNote || holidayInfo.publicHolidayName || undefined;

  if (matchedForecast?.multiYearReference) {
    const mr = matchedForecast.multiYearReference;
    ref2025 = toRefPoint(2025, mr.year2025);
    ref2026 = toRefPoint(2026, mr.year2026);
    comparableLabelShort = matchedForecast.comparable2025LabelShort;
    comparableLabelFull = matchedForecast.comparable2025LabelFull;
  } else if (matchedForecast?.singleYearRevenue) {
    const s = matchedForecast.singleYearRevenue;
    const point: RevenueReferencePoint = {
      year: s.year,
      isoDate: s.isoDate,
      labelShort: s.labelShort,
      totalRevenue: s.totalRevenue,
      keukenRevenue: s.keukenRevenue,
      drinkRevenue: s.drinkRevenue,
      keukenHours: matchedForecast.comparable2025KeukenHours,
      zaalHours: matchedForecast.comparable2025ZaalHours,
      totalHours: matchedForecast.comparable2025TotalHours
    };
    if (s.year === 2025) ref2025 = point;
    else ref2026 = point;
    comparableLabelShort = matchedForecast.comparable2025LabelShort;
    comparableLabelFull = matchedForecast.comparable2025LabelFull;
  } else {
    // Fallback voor verdere toekomstige datums (bvb. december 2027 of 2028)
    const f25 = findFallbackComparableActual(isoDate, 2025);
    const f26 = findFallbackComparableActual(isoDate, 2026);
    if (f25) ref2025 = toRefPoint(2025, f25);
    if (f26) ref2026 = toRefPoint(2026, f26);
    if (ref2025 && ref2026) {
      comparableLabelShort = `${ref2025.labelShort} & ${ref2026.labelShort}`;
      comparableLabelFull = `${formatIsoDateFullNl(ref2025.isoDate)} & ${formatIsoDateFullNl(ref2026.isoDate)}`;
    } else if (ref2026) {
      comparableLabelShort = ref2026.labelShort;
      comparableLabelFull = formatIsoDateFullNl(ref2026.isoDate);
    } else if (ref2025) {
      comparableLabelShort = ref2025.labelShort;
      comparableLabelFull = formatIsoDateFullNl(ref2025.isoDate);
    }
  }

  if (!ref2025 && !ref2026) {
    return {
      isoDate,
      dayOfWeek,
      isSunday,
      isClosedMonth: false,
      hasData: false,
      baseTotalRevenue: 0,
      baseKeukenRevenue: 0,
      baseDrinkRevenue: 0,
      predictedTotalRevenue: 0,
      predictedKeukenRevenue: 0,
      predictedDrinkRevenue: 0,
      minTotalRevenue: 0,
      maxTotalRevenue: 0,
      keukenSharePct: 0,
      drinkSharePct: 0,
      trendPctTotal: 0,
      trendPctKeuken: 0,
      trendPctDrink: 0,
      appliedAdjustmentPct: 0,
      recommendedKeukenHours: 0,
      recommendedZaalHours: 0,
      recommendedTotalHours: 0,
      reference2025: null,
      reference2026: null,
      comparableLabelShort: 'Geen referentie',
      comparableLabelFull: 'Geen historische referentiedata beschikbaar',
      methodSummary: 'Geen historische data voor deze periode',
      holidayInfo,
      holidayNote,
      manualOverride
    };
  }

  let baseKeuken = 0;
  let baseDrink = 0;
  let trendKeuken = 0;
  let trendDrink = 0;
  let methodSummary = '';

  const isExactDec2026 = targetYear === 2026 && targetMonth === 12;

  if (isExactDec2026 && ref2025) {
    // Exact PDF p.66 model voor december 2026: december 2025 referentiedag + novembertrend (+7,7% keuken, -1,1% drank)
    trendKeuken = 0.077;
    trendDrink = -0.011;
    baseKeuken = round2(ref2025.keukenRevenue * (1 + trendKeuken));
    baseDrink = round2(ref2025.drinkRevenue * (1 + trendDrink));
    methodSummary = `Dec 2025 (${ref2025.labelShort}) + recente trend (+7,7% keuken / -1,1% drank)`;
  } else if (ref2025 && ref2026) {
    // Als het een reeds gerealiseerde 2026-datum is (jan–nov 2026), toon gewogen referentie met 2026-anker
    // Voor 2027+: 60% 2026 + 40% 2025 (dempt eenmalige weerpieken) + gedempte jaar-op-jaar groeitrend
    const weightedKeuken = ref2026.keukenRevenue * 0.6 + ref2025.keukenRevenue * 0.4;
    const weightedDrink = ref2026.drinkRevenue * 0.6 + ref2025.drinkRevenue * 0.4;

    if (targetYear >= 2027) {
      const yearsAhead = targetYear - 2026;
      const monthK = COMPUTED_GROWTH_PROFILE.byMonthKeuken[targetMonth] ?? COMPUTED_GROWTH_PROFILE.overallKeukenGrowth;
      const monthD = COMPUTED_GROWTH_PROFILE.byMonthDrink[targetMonth] ?? COMPUTED_GROWTH_PROFILE.overallDrinkGrowth;
      // Blend 50% maandtrend + 50% jaartrend en demp zodat extremen realistisch blijven
      const annualK = clamp((monthK * 0.4 + COMPUTED_GROWTH_PROFILE.overallKeukenGrowth * 0.6) * 0.5, -0.03, 0.06);
      const annualD = clamp((monthD * 0.4 + COMPUTED_GROWTH_PROFILE.overallDrinkGrowth * 0.6) * 0.5, -0.03, 0.05);
      trendKeuken = Math.pow(1 + annualK, yearsAhead) - 1;
      trendDrink = Math.pow(1 + annualD, yearsAhead) - 1;
      baseKeuken = round2(weightedKeuken * (1 + trendKeuken));
      baseDrink = round2(weightedDrink * (1 + trendDrink));
      methodSummary = `Gewogen 60% '26 / 40% '25 + groeitrend (${trendKeuken >= 0 ? '+' : ''}${round2(trendKeuken * 100)}% keuken)`;
    } else {
      // Historische 2026-dag (terugblik/vergelijking): gebruik werkelijke 2026-omzet als anker
      baseKeuken = round2(ref2026.keukenRevenue);
      baseDrink = round2(ref2026.drinkRevenue);
      trendKeuken = ref2025.keukenRevenue > 0 ? (ref2026.keukenRevenue - ref2025.keukenRevenue) / ref2025.keukenRevenue : 0;
      trendDrink = ref2025.drinkRevenue > 0 ? (ref2026.drinkRevenue - ref2025.drinkRevenue) / ref2025.drinkRevenue : 0;
      methodSummary = `Gerealiseerd 2026 (${ref2026.labelShort}) t.o.v. 2025 (${ref2025.labelShort})`;
    }
  } else {
    const single = (ref2026 || ref2025)!;
    const yearsAhead = Math.max(0, targetYear - single.year);
    const annualK = clamp(COMPUTED_GROWTH_PROFILE.overallKeukenGrowth * 0.65, -0.02, 0.05);
    const annualD = clamp(COMPUTED_GROWTH_PROFILE.overallDrinkGrowth * 0.65, -0.02, 0.04);
    trendKeuken = yearsAhead > 0 ? Math.pow(1 + annualK, yearsAhead) - 1 : 0;
    trendDrink = yearsAhead > 0 ? Math.pow(1 + annualD, yearsAhead) - 1 : 0;
    baseKeuken = round2(single.keukenRevenue * (1 + trendKeuken));
    baseDrink = round2(single.drinkRevenue * (1 + trendDrink));
    methodSummary = `${single.year} referentie (${single.labelShort})${yearsAhead > 0 ? ` + jaartrend` : ''}`;
  }

  const baseTotal = round2(baseKeuken + baseDrink);
  const keukenRatio = baseTotal > 0 ? baseKeuken / baseTotal : 0.67;

  // Scenario- of handmatige correctie toepassen
  let predictedTotal = baseTotal;
  let predictedKeuken = baseKeuken;
  let predictedDrink = baseDrink;
  let appliedAdjustmentPct = scenarioPct;

  if (manualOverride && typeof manualOverride.customTotalRevenue === 'number' && manualOverride.customTotalRevenue >= 0) {
    predictedTotal = round2(manualOverride.customTotalRevenue);
    predictedKeuken = round2(predictedTotal * keukenRatio);
    predictedDrink = round2(predictedTotal - predictedKeuken);
    appliedAdjustmentPct = baseTotal > 0 ? round2(((predictedTotal - baseTotal) / baseTotal) * 100) : 0;
  } else {
    const effectivePct =
      manualOverride && typeof manualOverride.adjustmentPct === 'number'
        ? manualOverride.adjustmentPct
        : scenarioPct;
    appliedAdjustmentPct = effectivePct;
    const factor = 1 + effectivePct / 100;
    predictedKeuken = round2(baseKeuken * factor);
    predictedDrink = round2(baseDrink * factor);
    predictedTotal = round2(predictedKeuken + predictedDrink);
  }

  // Bandbreedte berekenen (gebaseerd op historische spreiding 2025 vs 2026, minimaal ±7%, maximaal ±18%)
  let spreadRatio = 0.1;
  if (ref2025 && ref2026 && (ref2025.totalRevenue + ref2026.totalRevenue) > 0) {
    const avgHist = (ref2025.totalRevenue + ref2026.totalRevenue) / 2;
    const halfDiff = Math.abs(ref2026.totalRevenue - ref2025.totalRevenue) / 2;
    spreadRatio = clamp(halfDiff / avgHist, 0.07, 0.18);
  }
  const minTotalRevenue = round2(predictedTotal * (1 - spreadRatio));
  const maxTotalRevenue = round2(predictedTotal * (1 + spreadRatio));

  // Aanbevolen uren volgens officiële basisnormen In de Molen:
  // Keuken: €124/u (ma–za), €140/u (zondag) • Zaal: €162/u
  const keukenNorm = isSunday ? 140 : 124;
  const zaalNorm = 162;
  const recommendedKeukenHours = roundToQuarterHour(predictedKeuken / keukenNorm);
  const recommendedZaalHours = roundToQuarterHour(predictedTotal / zaalNorm);
  const recommendedTotalHours = round2(recommendedKeukenHours + recommendedZaalHours);

  const histAnchorTotal =
    ref2025 && ref2026
      ? ref2026.totalRevenue * 0.6 + ref2025.totalRevenue * 0.4
      : (ref2026 || ref2025)!.totalRevenue;

  const trendPctTotal =
    histAnchorTotal > 0 ? round2(((baseTotal - histAnchorTotal) / histAnchorTotal) * 100) : 0;

  return {
    isoDate,
    dayOfWeek,
    isSunday,
    isClosedMonth: false,
    hasData: true,
    baseTotalRevenue: baseTotal,
    baseKeukenRevenue: baseKeuken,
    baseDrinkRevenue: baseDrink,
    predictedTotalRevenue: predictedTotal,
    predictedKeukenRevenue: predictedKeuken,
    predictedDrinkRevenue: predictedDrink,
    minTotalRevenue,
    maxTotalRevenue,
    keukenSharePct: predictedTotal > 0 ? Math.round((predictedKeuken / predictedTotal) * 100) : 0,
    drinkSharePct: predictedTotal > 0 ? Math.round((predictedDrink / predictedTotal) * 100) : 0,
    trendPctTotal,
    trendPctKeuken: round2(trendKeuken * 100),
    trendPctDrink: round2(trendDrink * 100),
    appliedAdjustmentPct,
    recommendedKeukenHours,
    recommendedZaalHours,
    recommendedTotalHours,
    reference2025: ref2025,
    reference2026: ref2026,
    comparableLabelShort,
    comparableLabelFull,
    methodSummary,
    holidayInfo,
    holidayNote,
    manualOverride
  };
}

/**
 * Handige helper voor een week + dagindex (0 = Ma .. 6 = Zo), o.a. voor de tijdlijnen.
 */
export function getWeekDayRevenueForecast(
  weekNumber: number,
  dayIndex: number,
  options?: {
    scenarioPct?: number;
    overrides?: Record<string, DailyRevenueManualOverride>;
  }
): DailyRevenueForecast | null {
  const isoDate = resolveWeekDayIsoDate(weekNumber, dayIndex);
  if (!isoDate) return null;
  return getDailyRevenueForecast(isoDate, options);
}

/**
 * Geeft alle 7 dagvoorspellingen voor een ISO-week.
 */
export function getWeekRevenueForecasts(
  weekNumber: number,
  options?: {
    scenarioPct?: number;
    overrides?: Record<string, DailyRevenueManualOverride>;
  }
): DailyRevenueForecast[] {
  const overrides = options?.overrides ?? getStoredRevenueOverrides();
  const list: DailyRevenueForecast[] = [];
  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const isoDate = resolveWeekDayIsoDate(weekNumber, dayIdx);
    if (!isoDate) continue;
    list.push(getDailyRevenueForecast(isoDate, { ...options, overrides }));
  }
  return list;
}

/**
 * Geeft alle dagvoorspellingen voor een volledige kalendermaand (month = 1..12).
 */
export function getMonthRevenueForecasts(
  year: number,
  month: number,
  options?: {
    scenarioPct?: number;
    overrides?: Record<string, DailyRevenueManualOverride>;
  }
): DailyRevenueForecast[] {
  const overrides = options?.overrides ?? getStoredRevenueOverrides();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, '0');
  const list: DailyRevenueForecast[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dd = String(day).padStart(2, '0');
    list.push(getDailyRevenueForecast(`${year}-${mm}-${dd}`, { ...options, overrides }));
  }
  return list;
}

/**
 * Sommeert een reeks dagvoorspellingen (week of maand) tot een compact overzicht.
 */
export function summarizeRevenueForecasts(days: DailyRevenueForecast[]): PeriodRevenueForecastSummary {
  let openDaysCount = 0;
  let predictedTotalRevenue = 0;
  let predictedKeukenRevenue = 0;
  let predictedDrinkRevenue = 0;
  let minTotalRevenue = 0;
  let maxTotalRevenue = 0;
  let recommendedKeukenHours = 0;
  let recommendedZaalHours = 0;
  let recommendedTotalHours = 0;
  let ref2025Total = 0;
  let ref2025Keuken = 0;
  let ref2025Days = 0;
  let ref2026Total = 0;
  let ref2026Keuken = 0;
  let ref2026Days = 0;
  let overriddenDaysCount = 0;

  for (const d of days) {
    if (d.hasData && !d.isClosedMonth) {
      openDaysCount += 1;
      predictedTotalRevenue += d.predictedTotalRevenue;
      predictedKeukenRevenue += d.predictedKeukenRevenue;
      predictedDrinkRevenue += d.predictedDrinkRevenue;
      minTotalRevenue += d.minTotalRevenue;
      maxTotalRevenue += d.maxTotalRevenue;
      recommendedKeukenHours += d.recommendedKeukenHours;
      recommendedZaalHours += d.recommendedZaalHours;
      recommendedTotalHours += d.recommendedTotalHours;
    }
    if (d.reference2025) {
      ref2025Days += 1;
      ref2025Total += d.reference2025.totalRevenue;
      ref2025Keuken += d.reference2025.keukenRevenue;
    }
    if (d.reference2026) {
      ref2026Days += 1;
      ref2026Total += d.reference2026.totalRevenue;
      ref2026Keuken += d.reference2026.keukenRevenue;
    }
    if (d.manualOverride) {
      overriddenDaysCount += 1;
    }
  }

  predictedTotalRevenue = round2(predictedTotalRevenue);
  predictedKeukenRevenue = round2(predictedKeukenRevenue);
  predictedDrinkRevenue = round2(predictedDrinkRevenue);
  minTotalRevenue = round2(minTotalRevenue);
  maxTotalRevenue = round2(maxTotalRevenue);
  recommendedKeukenHours = round2(recommendedKeukenHours);
  recommendedZaalHours = round2(recommendedZaalHours);
  recommendedTotalHours = round2(recommendedTotalHours);
  ref2025Total = round2(ref2025Total);
  ref2025Keuken = round2(ref2025Keuken);
  ref2026Total = round2(ref2026Total);
  ref2026Keuken = round2(ref2026Keuken);

  const vs2025Pct =
    ref2025Days > 0 && ref2025Days === openDaysCount && ref2025Total > 0
      ? round2(((predictedTotalRevenue - ref2025Total) / ref2025Total) * 100)
      : null;

  const vs2026Pct =
    ref2026Days > 0 && ref2026Days === openDaysCount && ref2026Total > 0
      ? round2(((predictedTotalRevenue - ref2026Total) / ref2026Total) * 100)
      : null;

  return {
    daysCount: days.length,
    openDaysCount,
    predictedTotalRevenue,
    predictedKeukenRevenue,
    predictedDrinkRevenue,
    minTotalRevenue,
    maxTotalRevenue,
    recommendedKeukenHours,
    recommendedZaalHours,
    recommendedTotalHours,
    ref2025Total,
    ref2025Keuken,
    ref2025Days,
    ref2026Total,
    ref2026Keuken,
    ref2026Days,
    vs2025Pct,
    vs2026Pct,
    overriddenDaysCount
  };
}

/**
 * Vergelijkt de ingeplande uren van een specifieke week/dag met de voorspelde omzet en normen.
 */
export function evaluatePlannedHoursAgainstForecast(
  forecast: DailyRevenueForecast,
  weekNumber: number,
  dayIndex: number,
  shifts: Shift[],
  includeDrafts = true
): PlannedVsForecastHoursCheck {
  let plannedKeukenHours = 0;
  let plannedZaalHours = 0;

  for (const s of shifts) {
    if ((s.weekNumber || 0) !== weekNumber || s.day !== dayIndex) continue;
    if (!includeDrafts && s.status !== 'published') continue;
    if (s.isOpenShift || s.employeeId === 'open_shift') continue;
    const dept = getShiftDepartment(s);
    const resolved = resolveShiftClockTimes(s);
    const hrs = calculateNetWorkedHours(resolved.startTime, resolved.endTime, 0, dayIndex, s.notes);
    if (dept === 'keuken') plannedKeukenHours += hrs;
    else plannedZaalHours += hrs;
  }

  plannedKeukenHours = round2(plannedKeukenHours);
  plannedZaalHours = round2(plannedZaalHours);
  const plannedTotalHours = round2(plannedKeukenHours + plannedZaalHours);

  const projectedRevPerHourTotal =
    plannedTotalHours > 0 && forecast.predictedTotalRevenue > 0
      ? round2(forecast.predictedTotalRevenue / plannedTotalHours)
      : null;
  const projectedRevPerHourKeuken =
    plannedKeukenHours > 0 && forecast.predictedKeukenRevenue > 0
      ? round2(forecast.predictedKeukenRevenue / plannedKeukenHours)
      : null;
  const projectedRevPerHourZaal =
    plannedZaalHours > 0 && forecast.predictedTotalRevenue > 0
      ? round2(forecast.predictedTotalRevenue / plannedZaalHours)
      : null;

  return {
    plannedKeukenHours,
    plannedZaalHours,
    plannedTotalHours,
    projectedRevPerHourTotal,
    projectedRevPerHourKeuken,
    projectedRevPerHourZaal,
    statusTotal: projectedRevPerHourTotal !== null ? classifyTotalRevenuePerHour(projectedRevPerHourTotal) : null,
    statusKeuken:
      projectedRevPerHourKeuken !== null
        ? classifyKeukenRevenuePerHour(projectedRevPerHourKeuken, forecast.isSunday)
        : null,
    statusZaal: projectedRevPerHourZaal !== null ? classifyZaalRevenuePerHour(projectedRevPerHourZaal) : null
  };
}

/**
 * Geeft de relevante voorspelde omzet volgens afdelingsfilter (keuken -> keukenomzet, anders totale omzet).
 */
export function getFilteredPredictedRevenue(
  forecast: DailyRevenueForecast | null | undefined,
  departmentFilter: 'all' | Department
): number {
  if (!forecast || !forecast.hasData) return 0;
  return departmentFilter === 'keuken' ? forecast.predictedKeukenRevenue : forecast.predictedTotalRevenue;
}

export function formatEuroExact(amount: number): string {
  return `€${amount.toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export { formatEuroRounded, getDecember2026DayForecast };
