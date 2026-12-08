import * as XLSX from 'xlsx';
import type { December2026DayForecast, HoursPerformanceStatus } from './december2026Forecast';
import { getBelgianHolidayInfoForDate } from './belgianSchoolHolidays';

function computeISOWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

export interface CustomHistoricalDay {
  isoDate: string; // YYYY-MM-DD
  totalRevenue: number;
  drinkRevenue: number;
  kitchenRevenue: number;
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

export interface CustomHistoricalMonthDataset {
  id: string; // e.g. "2026-02"
  year: number;
  month: number; // 1..12
  label: string; // e.g. "februari 2026"
  fileName: string;
  importedAt: number;
  days: CustomHistoricalDay[];
  totalRevenue: number;
  totalKeukenHours: number;
  totalZaalHours: number;
  totalHours: number;
}

const STORAGE_KEY = 'in_de_molen_custom_historical_months_v1';

const MONTHS_NL = [
  'januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december'
];

const MONTHS_SHORT_NL = [
  'jan', 'feb', 'mrt', 'apr', 'mei', 'jun',
  'jul', 'aug', 'sep', 'okt', 'nov', 'dec'
];

const DAYS_SHORT_MON0 = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];
const DAYS_FULL_MON0 = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

const FIXED_HOLIDAY_MMDD = new Set([
  '01-01', '05-01', '07-21', '08-15', '11-01', '11-11', '12-24', '12-25', '12-26', '12-31'
]);

const NORM_TOTAL_BASE = 86;
const NORM_TOTAL_LOW = 78;
const NORM_TOTAL_HIGH = 94;
const NORM_ZAAL_BASE = 162;
const NORM_ZAAL_LOW = 148;
const NORM_ZAAL_HIGH = 180;

function roundQuarter(val: number): number {
  return Math.round(val * 4) / 4;
}

function roundTwo(val: number): number {
  return Math.round(val * 100) / 100;
}

function getMondayIndex(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (dt.getUTCDay() + 6) % 7;
}

export function evaluateMetricStatus(
  value: number,
  low: number,
  base: number,
  high: number
): HoursPerformanceStatus {
  if (!Number.isFinite(value) || value <= 0) return 'sufficient';
  if (value < low) return 'too_many';
  if (value < base) return 'attention';
  if (value <= high) return 'sufficient';
  return 'too_few';
}

export function evaluateDayPerformanceStatuses(
  isoDate: string,
  revPerHourTotal: number,
  revPerHourKeuken: number,
  revPerHourZaal: number
): {
  statusTotal: HoursPerformanceStatus;
  statusKeuken: HoursPerformanceStatus;
  statusZaal: HoursPerformanceStatus;
} {
  const isSunday = getMondayIndex(isoDate) === 6;
  return {
    statusTotal: evaluateMetricStatus(revPerHourTotal, NORM_TOTAL_LOW, NORM_TOTAL_BASE, NORM_TOTAL_HIGH),
    statusKeuken: evaluateMetricStatus(
      revPerHourKeuken,
      isSunday ? 115 : 105,
      isSunday ? 140 : 124,
      isSunday ? 155 : 136
    ),
    statusZaal: evaluateMetricStatus(revPerHourZaal, NORM_ZAAL_LOW, NORM_ZAAL_BASE, NORM_ZAAL_HIGH)
  };
}

function parseBelgianNumber(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (raw === null || raw === undefined) return NaN;
  const cleaned = String(raw)
    .replace(/[€$£\s\u00A0]/g, '')
    .trim();
  if (!cleaned) return NaN;

  // Handle European format like 4.569,80 or 31,25 vs English 4,569.80 or 31.25
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  let normalized = cleaned;
  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    normalized = cleaned.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) ? num : NaN;
}

function parseIsoDateFromCell(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;

  // Excel serial date number
  if (typeof raw === 'number' && raw > 30000 && raw < 70000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getFullYear();
    const m = String(raw.getMonth() + 1).padStart(2, '0');
    const d = String(raw.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const text = String(raw).trim();
  if (!text) return null;

  // YYYY-MM-DD
  const isoMatch = text.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 2020 && y <= 2035 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD-MM-YYYY or "woensdag 01-01-2025" or DD/MM/YYYY
  const dmyMatch = text.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (y >= 2020 && y <= 2035 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

function normalizeHeader(cell: unknown): string {
  return String(cell ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export async function parseHistoricalMonthlyFile(file: File): Promise<CustomHistoricalMonthDataset[]> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Geen tabblad gevonden in het geüploade bestand.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '' });
  if (!rows || rows.length < 2) {
    throw new Error('Het bestand bevat te weinig rijen om dagcijfers uit te lezen.');
  }

  // Locate header row
  let headerRowIdx = -1;
  let colDate = -1;
  let colTotalRev = -1;
  let colDrinkRev = -1;
  let colKitchenRev = -1;
  let colKitchenHrs = -1;
  let colZaalHrs = -1;
  let colTotalHrs = -1;

  for (let r = 0; r < Math.min(rows.length, 12); r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const headers = row.map(normalizeHeader);
    const dateIdx = headers.findIndex(h => h === 'datum' || h.includes('datum') || h === 'date');
    const kitchenHrsIdx = headers.findIndex(
      h => (h.includes('uren') || h.includes('uur')) && h.includes('keuken') && !h.includes('omzet') && !h.includes('inkomsten')
    );
    const zaalHrsIdx = headers.findIndex(
      h => (h.includes('uren') || h.includes('uur')) && (h.includes('zaal') || h.includes('overig')) && !h.includes('omzet') && !h.includes('inkomsten')
    );

    if (dateIdx !== -1 && (kitchenHrsIdx !== -1 || zaalHrsIdx !== -1)) {
      headerRowIdx = r;
      colDate = dateIdx;
      colKitchenHrs = kitchenHrsIdx;
      colZaalHrs = zaalHrsIdx;
      colTotalRev = headers.findIndex(
        h => (h.includes('totale inkomsten') || (h.includes('totaal') && h.includes('inkomsten')) || h.includes('totale omzet')) && !h.includes('uur')
      );
      colDrinkRev = headers.findIndex(h => h.includes('drank'));
      colKitchenRev = headers.findIndex(
        h => h.includes('keuken') && (h.includes('inkomsten') || h.includes('omzet')) && !h.includes('uur')
      );
      colTotalHrs = headers.findIndex(
        h => h.includes('totaal') && (h.includes('gewerkt') || h.includes('uren')) && !h.includes('omzet') && !h.includes('inkomsten')
      );
      break;
    }
  }

  // Fallback positional layout matching standard Horeca Inkomsten per Gewerkt Uur export
  if (headerRowIdx === -1) {
    for (let r = 0; r < Math.min(rows.length, 10); r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      if (parseIsoDateFromCell(row[0])) {
        headerRowIdx = r - 1;
        colDate = 0;
        colTotalRev = 1;
        colDrinkRev = 2;
        colKitchenRev = 3;
        colKitchenHrs = 4;
        colZaalHrs = 5;
        colTotalHrs = 6;
        break;
      }
    }
  }

  if (colDate === -1) {
    throw new Error(
      'Kon de kolommen (Datum, Gewerkt Uren Keuken, Gewerkt Uren Zaal) niet automatisch herkennen. Gebruik het Horeca Inkomsten per Gewerkt Uur CSV- of Excel-formaat.'
    );
  }

  const groupedByMonth = new Map<string, CustomHistoricalDay[]>();

  for (let r = Math.max(0, headerRowIdx + 1); r < rows.length; r++) {
    const row = rows[r];
    if (!Array.isArray(row) || row.length === 0) continue;

    const firstCellLower = normalizeHeader(row[colDate]);
    if (firstCellLower.includes('totaal') || firstCellLower.includes('gemiddeld')) continue;

    const isoDate = parseIsoDateFromCell(row[colDate]);
    if (!isoDate) continue;

    const keukenHrsRaw = colKitchenHrs >= 0 ? parseBelgianNumber(row[colKitchenHrs]) : 0;
    const zaalHrsRaw = colZaalHrs >= 0 ? parseBelgianNumber(row[colZaalHrs]) : 0;
    const totalHrsRaw = colTotalHrs >= 0 ? parseBelgianNumber(row[colTotalHrs]) : NaN;

    const keukenHours = Number.isFinite(keukenHrsRaw) && keukenHrsRaw >= 0 ? roundTwo(keukenHrsRaw) : 0;
    const zaalHours = Number.isFinite(zaalHrsRaw) && zaalHrsRaw >= 0 ? roundTwo(zaalHrsRaw) : 0;
    const totalHours =
      Number.isFinite(totalHrsRaw) && totalHrsRaw > 0
        ? roundTwo(totalHrsRaw)
        : roundTwo(keukenHours + zaalHours);

    if (totalHours <= 0 && keukenHours <= 0 && zaalHours <= 0) continue;

    const totalRevRaw = colTotalRev >= 0 ? parseBelgianNumber(row[colTotalRev]) : NaN;
    const drinkRevRaw = colDrinkRev >= 0 ? parseBelgianNumber(row[colDrinkRev]) : NaN;
    const kitchenRevRaw = colKitchenRev >= 0 ? parseBelgianNumber(row[colKitchenRev]) : NaN;

    const drinkRevenue = Number.isFinite(drinkRevRaw) && drinkRevRaw >= 0 ? roundTwo(drinkRevRaw) : 0;
    const kitchenRevenue = Number.isFinite(kitchenRevRaw) && kitchenRevRaw >= 0 ? roundTwo(kitchenRevRaw) : 0;
    const totalRevenue =
      Number.isFinite(totalRevRaw) && totalRevRaw >= 0
        ? roundTwo(totalRevRaw)
        : roundTwo(drinkRevenue + kitchenRevenue);

    const revenuePerHourTotal = totalHours > 0 && totalRevenue > 0 ? roundTwo(totalRevenue / totalHours) : 0;
    const revenuePerHourKeuken = keukenHours > 0 && kitchenRevenue > 0 ? roundTwo(kitchenRevenue / keukenHours) : 0;
    const revenuePerHourZaal = zaalHours > 0 && totalRevenue > 0 ? roundTwo(totalRevenue / zaalHours) : 0;

    const statuses = evaluateDayPerformanceStatuses(
      isoDate,
      revenuePerHourTotal,
      revenuePerHourKeuken,
      revenuePerHourZaal
    );

    const monthKey = isoDate.slice(0, 7); // YYYY-MM
    const list = groupedByMonth.get(monthKey) || [];
    // Deduplicate same date inside same file
    const existingIdx = list.findIndex(d => d.isoDate === isoDate);
    const dayObj: CustomHistoricalDay = {
      isoDate,
      totalRevenue,
      drinkRevenue,
      kitchenRevenue,
      keukenHours,
      zaalHours,
      totalHours,
      revenuePerHourTotal,
      revenuePerHourKeuken,
      revenuePerHourZaal,
      ...statuses
    };
    if (existingIdx >= 0) {
      list[existingIdx] = dayObj;
    } else {
      list.push(dayObj);
    }
    groupedByMonth.set(monthKey, list);
  }

  const datasets: CustomHistoricalMonthDataset[] = [];
  for (const [monthKey, days] of groupedByMonth.entries()) {
    days.sort((a, b) => a.isoDate.localeCompare(b.isoDate));
    const [yearStr, monthStr] = monthKey.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const totalRevenue = roundTwo(days.reduce((sum, d) => sum + d.totalRevenue, 0));
    const totalKeukenHours = roundTwo(days.reduce((sum, d) => sum + d.keukenHours, 0));
    const totalZaalHours = roundTwo(days.reduce((sum, d) => sum + d.zaalHours, 0));
    const totalHours = roundTwo(days.reduce((sum, d) => sum + d.totalHours, 0));

    datasets.push({
      id: monthKey,
      year,
      month,
      label: `${MONTHS_NL[month - 1] || monthStr} ${year}`,
      fileName: file.name,
      importedAt: Date.now(),
      days,
      totalRevenue,
      totalKeukenHours,
      totalZaalHours,
      totalHours
    });
  }

  if (datasets.length === 0) {
    throw new Error('Geen geldige dagregels met datum en gewerkte uren gevonden in dit bestand.');
  }

  return datasets.sort((a, b) => a.id.localeCompare(b.id));
}

// In-memory cache invalidated whenever storage is mutated
let cachedMonths: CustomHistoricalMonthDataset[] | null = null;
let cachedForecastByDate: Record<string, December2026DayForecast> | null = null;
let cachedWeekNumbers: number[] | null = null;

export function getStoredCustomHistoricalMonths(): CustomHistoricalMonthDataset[] {
  if (cachedMonths) return cachedMonths;
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedMonths = [];
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedMonths = parsed;
      return parsed;
    }
  } catch {
    // ignore corrupted localStorage
  }
  cachedMonths = [];
  return [];
}

function invalidateCache() {
  cachedMonths = null;
  cachedForecastByDate = null;
  cachedWeekNumbers = null;
}

export function saveCustomHistoricalMonths(newDatasets: CustomHistoricalMonthDataset[]): CustomHistoricalMonthDataset[] {
  const existing = getStoredCustomHistoricalMonths();
  const map = new Map<string, CustomHistoricalMonthDataset>();
  existing.forEach(ds => map.set(ds.id, ds));
  newDatasets.forEach(ds => map.set(ds.id, ds));
  const merged = Array.from(map.values()).sort((a, b) => a.id.localeCompare(b.id));

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // ignore quota errors
    }
  }
  invalidateCache();
  cachedMonths = merged;
  return merged;
}

export function deleteCustomHistoricalMonth(id: string): CustomHistoricalMonthDataset[] {
  const remaining = getStoredCustomHistoricalMonths().filter(ds => ds.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
    } catch {
      // ignore
    }
  }
  invalidateCache();
  cachedMonths = remaining;
  return remaining;
}

function findComparableDayInDataset(
  targetIsoDate: string,
  dataset: CustomHistoricalMonthDataset
): CustomHistoricalDay | null {
  if (!dataset.days.length) return null;
  const targetMmDd = targetIsoDate.slice(5);
  const targetDayNum = Number(targetIsoDate.slice(8, 10));
  const targetWeekday = getMondayIndex(targetIsoDate);

  // 1. Exact fixed holiday date match (e.g. 01-01, 05-01, 12-25)
  if (FIXED_HOLIDAY_MMDD.has(targetMmDd)) {
    const fixedMatch = dataset.days.find(d => d.isoDate.slice(5) === targetMmDd);
    if (fixedMatch) return fixedMatch;
  }

  // 2. Same weekday closest to target day-of-month, preferring same school-holiday status
  const targetHoliday = getBelgianHolidayInfoForDate(targetIsoDate).isSchoolHoliday;
  const sameWeekday = dataset.days.filter(d => getMondayIndex(d.isoDate) === targetWeekday);
  if (sameWeekday.length > 0) {
    sameWeekday.sort((a, b) => {
      const aHol = getBelgianHolidayInfoForDate(a.isoDate).isSchoolHoliday === targetHoliday ? 0 : 1;
      const bHol = getBelgianHolidayInfoForDate(b.isoDate).isSchoolHoliday === targetHoliday ? 0 : 1;
      if (aHol !== bHol) return aHol - bHol;
      const aDiff = Math.abs(Number(a.isoDate.slice(8, 10)) - targetDayNum);
      const bDiff = Math.abs(Number(b.isoDate.slice(8, 10)) - targetDayNum);
      return aDiff - bDiff;
    });
    return sameWeekday[0];
  }

  // 3. Fallback: closest calendar day
  const sorted = [...dataset.days].sort(
    (a, b) =>
      Math.abs(Number(a.isoDate.slice(8, 10)) - targetDayNum) -
      Math.abs(Number(b.isoDate.slice(8, 10)) - targetDayNum)
  );
  return sorted[0] || null;
}

function buildCustomForecastIndex(): {
  byDate: Record<string, December2026DayForecast>;
  weekNumbers: number[];
} {
  if (cachedForecastByDate && cachedWeekNumbers) {
    return { byDate: cachedForecastByDate, weekNumbers: cachedWeekNumbers };
  }

  const datasets = getStoredCustomHistoricalMonths();
  const byDate: Record<string, December2026DayForecast> = {};
  const weekSet = new Set<number>();

  // Group uploaded datasets by month (1..12) so multiple years of the same month automatically combine
  const byMonth = new Map<number, CustomHistoricalMonthDataset[]>();
  datasets.forEach(ds => {
    const arr = byMonth.get(ds.month) || [];
    arr.push(ds);
    byMonth.set(ds.month, arr);
  });

  for (const [month, monthDatasets] of byMonth.entries()) {
    monthDatasets.sort((a, b) => a.year - b.year);
    const maxYear = monthDatasets[monthDatasets.length - 1].year;
    // Generate forecast for next year after latest uploaded year (e.g. 2025 -> 2026, 2026 -> 2027)
    const targetYear = maxYear + 1;
    const daysInMonth = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const isoDate = `${targetYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const matchedDays: Array<{ year: number; day: CustomHistoricalDay }> = [];

      for (const ds of monthDatasets) {
        const match = findComparableDayInDataset(isoDate, ds);
        if (match) matchedDays.push({ year: ds.year, day: match });
      }
      if (matchedDays.length === 0) continue;

      const count = matchedDays.length;
      const avgKeukenHrs = roundQuarter(matchedDays.reduce((s, x) => s + x.day.keukenHours, 0) / count);
      const avgZaalHrs = roundQuarter(matchedDays.reduce((s, x) => s + x.day.zaalHours, 0) / count);
      const avgTotalHrs = roundTwo(avgKeukenHrs + avgZaalHrs);

      const avgTotalRev = matchedDays.reduce((s, x) => s + x.day.totalRevenue, 0) / count;
      const avgKitchenRev = matchedDays.reduce((s, x) => s + x.day.kitchenRevenue, 0) / count;
      const revPerHourTotal = avgTotalHrs > 0 && avgTotalRev > 0 ? roundTwo(avgTotalRev / avgTotalHrs) : 0;
      const revPerHourKeuken = avgKeukenHrs > 0 && avgKitchenRev > 0 ? roundTwo(avgKitchenRev / avgKeukenHrs) : 0;
      const revPerHourZaal = avgZaalHrs > 0 && avgTotalRev > 0 ? roundTwo(avgTotalRev / avgZaalHrs) : 0;

      const isSunday = getMondayIndex(isoDate) === 6;
      const kitchenNorm = isSunday ? 140 : 124;

      // Norm-richturen if revenue was supplied, otherwise fall back to historical average hours
      const predictedKeukenHours =
        avgKitchenRev > 0 ? Math.max(4, roundQuarter(avgKitchenRev / kitchenNorm)) : avgKeukenHrs;
      const predictedZaalHours =
        avgTotalRev > 0 ? Math.max(4, roundQuarter(avgTotalRev / NORM_ZAAL_BASE)) : avgZaalHrs;
      const predictedTotalHours = roundTwo(predictedKeukenHours + predictedZaalHours);

      const statuses = evaluateDayPerformanceStatuses(
        isoDate,
        revPerHourTotal,
        revPerHourKeuken,
        revPerHourZaal
      );

      const holidayInfo = getBelgianHolidayInfoForDate(isoDate);
      const latest = matchedDays[matchedDays.length - 1].day;
      const shortParts = matchedDays.map(m => {
        const dNum = Number(m.day.isoDate.slice(8, 10));
        const wShort = DAYS_SHORT_MON0[getMondayIndex(m.day.isoDate)];
        return `${wShort} ${dNum} ${MONTHS_SHORT_NL[month - 1]} '${String(m.year).slice(-2)}`;
      });
      const fullParts = matchedDays.map(m => {
        const dNum = Number(m.day.isoDate.slice(8, 10));
        const wFull = DAYS_FULL_MON0[getMondayIndex(m.day.isoDate)];
        return `${wFull} ${dNum} ${MONTHS_NL[month - 1]} ${m.year}`;
      });

      const yearsTag = matchedDays.map(m => `'${String(m.year).slice(-2)}`).join('/');
      const periodLabel = `${MONTHS_SHORT_NL[month - 1]} ${matchedDays.map(m => m.year).join(' & ')}`;

      byDate[isoDate] = {
        isoDate,
        predictedKeukenHours,
        predictedZaalHours,
        predictedTotalHours,
        comparable2025IsoDate: latest.isoDate,
        comparable2025LabelShort: shortParts.join(' & '),
        comparable2025LabelFull: fullParts.join(' & '),
        comparable2025KeukenHours: avgKeukenHrs,
        comparable2025ZaalHours: avgZaalHrs,
        comparable2025TotalHours: avgTotalHrs,
        comparable2025StatusTotal: statuses.statusTotal,
        comparable2025StatusKeuken: statuses.statusKeuken,
        comparable2025StatusZaal: statuses.statusZaal,
        comparable2025RevenuePerHourTotal: revPerHourTotal,
        comparable2025RevenuePerHourKeuken: revPerHourKeuken,
        comparable2025RevenuePerHourZaal: revPerHourZaal,
        isSchoolHoliday: holidayInfo.isSchoolHoliday,
        schoolHolidayLabel: holidayInfo.schoolHoliday?.name,
        holidayNote: holidayInfo.publicHolidayName || holidayInfo.schoolHoliday?.name,
        referenceShortTag: yearsTag,
        referencePeriodLabel: periodLabel
      };

      const dt = new Date(Date.UTC(targetYear, month - 1, day));
      weekSet.add(computeISOWeekNumber(dt));
    }
  }

  cachedForecastByDate = byDate;
  cachedWeekNumbers = Array.from(weekSet);
  return { byDate, weekNumbers: cachedWeekNumbers };
}

export function getCustomDayForecastByIsoDate(isoDate: string): December2026DayForecast | null {
  if (!isoDate) return null;
  const { byDate } = buildCustomForecastIndex();
  return byDate[isoDate] || null;
}

export function getCustomForecastWeekNumbers(): number[] {
  return buildCustomForecastIndex().weekNumbers;
}
