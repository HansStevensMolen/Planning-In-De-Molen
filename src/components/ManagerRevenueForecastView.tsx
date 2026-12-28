import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Download,
  Edit3,
  FileText,
  RotateCcw,
  Sun,
  TrendingUp,
  X
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Department, Employee, Shift } from '../types';
import {
  AVAILABLE_WEEKS,
  CURRENT_WEEK_NUMBER,
  DAYS_SHORT_NL,
  MONTHS_NL,
  SPECIAL_DAYS_WEEK_NUMBER,
  getWeekMeta,
  getWeekOrderWeight
} from '../utils/weekUtils';
import {
  FORECAST_WEEK_NUMBERS,
  HOURS_PERFORMANCE_META,
  HoursPerformanceStatus,
  getCustomForecastWeekNumbers
} from '../utils/december2026Forecast';
import {
  DailyRevenueForecast,
  DailyRevenueManualOverride,
  PlannedVsForecastHoursCheck,
  REVENUE_SCENARIO_PRESETS,
  RevenueScenarioPreset,
  clearAllRevenueOverrides,
  deleteDailyRevenueOverride,
  evaluatePlannedHoursAgainstForecast,
  formatEuroExact,
  formatEuroRounded,
  getMonthRevenueForecasts,
  getOverallYoYGrowthProfile,
  getStoredRevenueOverrides,
  getWeekRevenueForecasts,
  saveDailyRevenueOverride,
  summarizeRevenueForecasts
} from '../utils/revenueForecastUtils';
import { classifyKeukenRevenuePerHour, classifyTotalRevenuePerHour, classifyZaalRevenuePerHour } from '../utils/january2027Forecast';

interface ManagerRevenueForecastViewProps {
  shifts: Shift[];
  employees?: Employee[];
  initialWeekNumber?: number;
  isKitchenMode?: boolean;
  onOverridesChanged?: () => void;
}

interface MonthOption {
  key: string; // YYYY-MM
  year: number;
  month: number; // 1..12
  label: string;
}

const MONTH_OPTIONS: MonthOption[] = [
  // December 2026 + volledig 2027 (prognoseperiode) + terugblik 2026
  ...[
    { year: 2026, month: 12 },
    { year: 2027, month: 1 },
    { year: 2027, month: 2 },
    { year: 2027, month: 3 },
    { year: 2027, month: 4 },
    { year: 2027, month: 5 },
    { year: 2027, month: 6 },
    { year: 2027, month: 7 },
    { year: 2027, month: 8 },
    { year: 2027, month: 9 },
    { year: 2027, month: 10 },
    { year: 2027, month: 11 },
    { year: 2027, month: 12 },
    { year: 2026, month: 1 },
    { year: 2026, month: 2 },
    { year: 2026, month: 3 },
    { year: 2026, month: 5 },
    { year: 2026, month: 6 },
    { year: 2026, month: 7 },
    { year: 2026, month: 8 },
    { year: 2026, month: 9 },
    { year: 2026, month: 10 },
    { year: 2026, month: 11 }
  ].map(({ year, month }) => {
    const rawName = MONTHS_NL[month - 1];
    const capName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    return {
      key: `${year}-${String(month).padStart(2, '0')}`,
      year,
      month,
      label: `${capName} ${year}`
    };
  })
];

function formatShortNlDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayIdx = (dt.getUTCDay() + 6) % 7;
  const shortMonths = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  return `${DAYS_SHORT_NL[dayIdx]} ${d} ${shortMonths[m - 1]}`;
}

function getStatusTextClass(status: HoursPerformanceStatus | null): string {
  if (!status) return 'text-slate-500';
  if (status === 'sufficient') return 'text-emerald-700';
  if (status === 'attention') return 'text-amber-700';
  if (status === 'too_few') return 'text-rose-700';
  return 'text-red-700';
}

function getStatusReadableLabel(status: HoursPerformanceStatus | null): string {
  if (!status) return 'Geen uren gepland';
  if (status === 'sufficient') return 'Op doel';
  if (status === 'attention') return 'Aandachtszone';
  if (status === 'too_few') return 'Hoge werkdruk';
  return 'Overbezetting';
}

export default function ManagerRevenueForecastView({
  shifts,
  initialWeekNumber = CURRENT_WEEK_NUMBER,
  isKitchenMode = false,
  onOverridesChanged
}: ManagerRevenueForecastViewProps) {
  const [viewMode, setViewMode] = useState<'week' | 'month'>('week');
  const [selectedWeek, setSelectedWeek] = useState<number>(
    initialWeekNumber === SPECIAL_DAYS_WEEK_NUMBER ? CURRENT_WEEK_NUMBER : initialWeekNumber
  );
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('2026-12');
  const [departmentFilter, setDepartmentFilter] = useState<'all' | Department>(
    isKitchenMode ? 'keuken' : 'all'
  );
  const [scenarioPct, setScenarioPct] = useState<number>(0);
  const [includeDrafts, setIncludeDrafts] = useState<boolean>(true);
  const [overrides, setOverrides] = useState<Record<string, DailyRevenueManualOverride>>(() =>
    getStoredRevenueOverrides()
  );

  // Modal state voor handmatige dagaanpassing
  const [editingDay, setEditingDay] = useState<DailyRevenueForecast | null>(null);
  const [editMode, setEditMode] = useState<'amount' | 'pct'>('amount');
  const [editAmountInput, setEditAmountInput] = useState<string>('');
  const [editPctInput, setEditPctInput] = useState<string>('0');
  const [editNoteInput, setEditNoteInput] = useState<string>('');

  const growthProfile = useMemo(() => getOverallYoYGrowthProfile(), []);

  const availableWeeks = useMemo(() => {
    const weekSet = new Set<number>();
    AVAILABLE_WEEKS.forEach(w => {
      if (w.weekNumber !== SPECIAL_DAYS_WEEK_NUMBER) weekSet.add(w.weekNumber);
    });
    FORECAST_WEEK_NUMBERS.forEach(w => weekSet.add(w));
    getCustomForecastWeekNumbers().forEach(w => weekSet.add(w));
    weekSet.add(CURRENT_WEEK_NUMBER);
    return Array.from(weekSet).sort((a, b) => getWeekOrderWeight(a) - getWeekOrderWeight(b));
  }, []);

  const selectedMonthObj = useMemo(
    () => MONTH_OPTIONS.find(m => m.key === selectedMonthKey) || MONTH_OPTIONS[0],
    [selectedMonthKey]
  );

  const days: DailyRevenueForecast[] = useMemo(() => {
    if (viewMode === 'week') {
      return getWeekRevenueForecasts(selectedWeek, { scenarioPct, overrides });
    }
    return getMonthRevenueForecasts(selectedMonthObj.year, selectedMonthObj.month, {
      scenarioPct,
      overrides
    });
  }, [viewMode, selectedWeek, selectedMonthObj, scenarioPct, overrides]);

  const summary = useMemo(() => summarizeRevenueForecasts(days), [days]);

  // Planned hours check per day (only meaningful in week view where shifts map cleanly to week+day)
  const dayPlannedChecks: Record<string, PlannedVsForecastHoursCheck> = useMemo(() => {
    if (viewMode !== 'week') return {};
    const map: Record<string, PlannedVsForecastHoursCheck> = {};
    days.forEach((d, idx) => {
      map[d.isoDate] = evaluatePlannedHoursAgainstForecast(d, selectedWeek, idx, shifts, includeDrafts);
    });
    return map;
  }, [viewMode, days, selectedWeek, shifts, includeDrafts]);

  const weekPlannedTotals = useMemo(() => {
    if (viewMode !== 'week') return null;
    let plannedKeuken = 0;
    let plannedZaal = 0;
    let plannedTotal = 0;
    Object.values(dayPlannedChecks).forEach(c => {
      plannedKeuken += c.plannedKeukenHours;
      plannedZaal += c.plannedZaalHours;
      plannedTotal += c.plannedTotalHours;
    });
    plannedKeuken = Math.round(plannedKeuken * 100) / 100;
    plannedZaal = Math.round(plannedZaal * 100) / 100;
    plannedTotal = Math.round(plannedTotal * 100) / 100;

    const revPerHourTotal =
      plannedTotal > 0 && summary.predictedTotalRevenue > 0
        ? Math.round((summary.predictedTotalRevenue / plannedTotal) * 100) / 100
        : null;
    const revPerHourKeuken =
      plannedKeuken > 0 && summary.predictedKeukenRevenue > 0
        ? Math.round((summary.predictedKeukenRevenue / plannedKeuken) * 100) / 100
        : null;
    const revPerHourZaal =
      plannedZaal > 0 && summary.predictedTotalRevenue > 0
        ? Math.round((summary.predictedTotalRevenue / plannedZaal) * 100) / 100
        : null;

    const activeRevPerHour =
      departmentFilter === 'keuken'
        ? revPerHourKeuken
        : departmentFilter === 'zaal'
        ? revPerHourZaal
        : revPerHourTotal;

    const activeStatus: HoursPerformanceStatus | null =
      activeRevPerHour === null
        ? null
        : departmentFilter === 'keuken'
        ? classifyKeukenRevenuePerHour(activeRevPerHour, false)
        : departmentFilter === 'zaal'
        ? classifyZaalRevenuePerHour(activeRevPerHour)
        : classifyTotalRevenuePerHour(activeRevPerHour);

    return {
      plannedKeuken,
      plannedZaal,
      plannedTotal,
      activePlanned:
        departmentFilter === 'keuken'
          ? plannedKeuken
          : departmentFilter === 'zaal'
          ? plannedZaal
          : plannedTotal,
      activeRevPerHour,
      activeStatus
    };
  }, [viewMode, dayPlannedChecks, summary, departmentFilter]);

  const peakDay = useMemo(() => {
    const valid = days.filter(d => d.hasData && !d.isClosedMonth);
    if (valid.length === 0) return null;
    return valid.reduce((best, cur) => {
      const bestVal = departmentFilter === 'keuken' ? best.predictedKeukenRevenue : best.predictedTotalRevenue;
      const curVal = departmentFilter === 'keuken' ? cur.predictedKeukenRevenue : cur.predictedTotalRevenue;
      return curVal > bestVal ? cur : best;
    }, valid[0]);
  }, [days, departmentFilter]);

  const chartData = useMemo(() => {
    return days.map(d => {
      const dayNum = parseInt(d.isoDate.slice(8), 10);
      const shortLabel = viewMode === 'week' ? formatShortNlDate(d.isoDate) : `${DAYS_SHORT_NL[d.dayOfWeek]} ${dayNum}`;
      const ref25 =
        departmentFilter === 'keuken'
          ? d.reference2025?.keukenRevenue ?? null
          : d.reference2025?.totalRevenue ?? null;
      const ref26 =
        departmentFilter === 'keuken'
          ? d.reference2026?.keukenRevenue ?? null
          : d.reference2026?.totalRevenue ?? null;

      return {
        isoDate: d.isoDate,
        label: shortLabel,
        keuken: Math.round(d.predictedKeukenRevenue),
        drank: Math.round(d.predictedDrinkRevenue),
        totaal: Math.round(d.predictedTotalRevenue),
        ref2025: ref25 !== null ? Math.round(ref25) : null,
        ref2026: ref26 !== null ? Math.round(ref26) : null,
        holidayNote: d.holidayNote || d.holidayInfo.schoolHoliday?.name || '',
        hasOverride: Boolean(d.manualOverride)
      };
    });
  }, [days, viewMode, departmentFilter]);

  const activeScenarioId: RevenueScenarioPreset | null = useMemo(() => {
    const found = REVENUE_SCENARIO_PRESETS.find(p => p.pct === scenarioPct);
    return found ? found.id : null;
  }, [scenarioPct]);

  const currentWeekIdx = availableWeeks.indexOf(selectedWeek);
  const currentMonthIdx = MONTH_OPTIONS.findIndex(m => m.key === selectedMonthKey);

  const handlePrevPeriod = () => {
    if (viewMode === 'week') {
      if (currentWeekIdx > 0) setSelectedWeek(availableWeeks[currentWeekIdx - 1]);
    } else if (currentMonthIdx > 0) {
      setSelectedMonthKey(MONTH_OPTIONS[currentMonthIdx - 1].key);
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'week') {
      if (currentWeekIdx >= 0 && currentWeekIdx < availableWeeks.length - 1) {
        setSelectedWeek(availableWeeks[currentWeekIdx + 1]);
      }
    } else if (currentMonthIdx >= 0 && currentMonthIdx < MONTH_OPTIONS.length - 1) {
      setSelectedMonthKey(MONTH_OPTIONS[currentMonthIdx + 1].key);
    }
  };

  const openEditDayModal = (day: DailyRevenueForecast) => {
    setEditingDay(day);
    if (day.manualOverride?.customTotalRevenue !== undefined) {
      setEditMode('amount');
      setEditAmountInput(String(Math.round(day.manualOverride.customTotalRevenue)));
      setEditPctInput('0');
    } else if (day.manualOverride?.adjustmentPct !== undefined) {
      setEditMode('pct');
      setEditPctInput(String(day.manualOverride.adjustmentPct));
      setEditAmountInput(String(Math.round(day.predictedTotalRevenue)));
    } else {
      setEditMode('amount');
      setEditAmountInput(String(Math.round(day.predictedTotalRevenue)));
      setEditPctInput(String(scenarioPct));
    }
    setEditNoteInput(day.manualOverride?.note || '');
  };

  const handleSaveDayOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDay) return;

    if (editMode === 'amount') {
      const parsed = parseFloat(editAmountInput.replace(',', '.'));
      if (isNaN(parsed) || parsed < 0) return;
      const next = saveDailyRevenueOverride({
        isoDate: editingDay.isoDate,
        customTotalRevenue: Math.round(parsed * 100) / 100,
        note: editNoteInput.trim() || undefined,
        updatedAt: Date.now()
      });
      setOverrides(next);
    } else {
      const parsedPct = parseFloat(editPctInput.replace(',', '.'));
      if (isNaN(parsedPct)) return;
      const clampedPct = Math.max(-50, Math.min(80, Math.round(parsedPct)));
      const next = saveDailyRevenueOverride({
        isoDate: editingDay.isoDate,
        adjustmentPct: clampedPct,
        note: editNoteInput.trim() || undefined,
        updatedAt: Date.now()
      });
      setOverrides(next);
    }
    onOverridesChanged?.();
    setEditingDay(null);
  };

  const handleResetDayOverride = (isoDate: string) => {
    const next = deleteDailyRevenueOverride(isoDate);
    setOverrides(next);
    onOverridesChanged?.();
    setEditingDay(null);
  };

  const handleResetAllOverrides = () => {
    const next = clearAllRevenueOverrides();
    setOverrides(next);
    setScenarioPct(0);
    onOverridesChanged?.();
  };

  const periodTitle =
    viewMode === 'week'
      ? `Week ${selectedWeek} (${getWeekMeta(selectedWeek).dateRange})`
      : selectedMonthObj.label;

  const handleExportCSV = () => {
    const headers = [
      'Datum',
      'Dag',
      'Context',
      'Ref 2025 (€)',
      'Ref 2026 (€)',
      'Prognose Totaal (€)',
      'Prognose Keuken (€)',
      'Prognose Drank (€)',
      'Bandbreedte Min (€)',
      'Bandbreedte Max (€)',
      'Richturen Keuken',
      'Richturen Zaal',
      'Richturen Totaal',
      'Notitie'
    ];
    const fmt = (n: number) => n.toFixed(2).replace('.', ',');
    const rows = days.map(d => [
      d.isoDate,
      DAYS_SHORT_NL[d.dayOfWeek],
      d.holidayNote || d.holidayInfo.schoolHoliday?.name || '',
      d.reference2025 ? fmt(d.reference2025.totalRevenue) : '',
      d.reference2026 ? fmt(d.reference2026.totalRevenue) : '',
      fmt(d.predictedTotalRevenue),
      fmt(d.predictedKeukenRevenue),
      fmt(d.predictedDrinkRevenue),
      fmt(d.minTotalRevenue),
      fmt(d.maxTotalRevenue),
      fmt(d.recommendedKeukenHours),
      fmt(d.recommendedZaalHours),
      fmt(d.recommendedTotalHours),
      d.manualOverride?.note || ''
    ]);
    rows.push([
      'TOTAAL',
      `${summary.openDaysCount} dagen`,
      scenarioPct !== 0 ? `Scenario ${scenarioPct > 0 ? '+' : ''}${scenarioPct}%` : 'Basisprognose',
      summary.ref2025Days > 0 ? fmt(summary.ref2025Total) : '',
      summary.ref2026Days > 0 ? fmt(summary.ref2026Total) : '',
      fmt(summary.predictedTotalRevenue),
      fmt(summary.predictedKeukenRevenue),
      fmt(summary.predictedDrinkRevenue),
      fmt(summary.minTotalRevenue),
      fmt(summary.maxTotalRevenue),
      fmt(summary.recommendedKeukenHours),
      fmt(summary.recommendedZaalHours),
      fmt(summary.recommendedTotalHours),
      ''
    ]);

    const csv = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Omzetvoorspelling_${viewMode === 'week' ? `Week_${selectedWeek}` : selectedMonthKey}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`In de Molen — Dagelijkse Omzetvoorspelling (${periodTitle})`, 14, 15);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `Verwacht totaal: ${formatEuroExact(summary.predictedTotalRevenue)}  |  Keuken: ${formatEuroExact(summary.predictedKeukenRevenue)}  |  Drank: ${formatEuroExact(summary.predictedDrinkRevenue)}  |  Richturen: ${summary.recommendedTotalHours}u (${summary.recommendedKeukenHours}u keuken, ${summary.recommendedZaalHours}u zaal)`,
      14,
      21
    );

    autoTable(doc, {
      startY: 26,
      head: [[
        'Datum',
        'Context',
        'Ref 2025',
        'Ref 2026',
        'Prognose Totaal',
        'Keuken',
        'Drank',
        'Bandbreedte',
        'Richturen (K / Z)',
        'Notitie'
      ]],
      body: [
        ...days.map(d => [
          formatShortNlDate(d.isoDate),
          d.holidayNote || d.holidayInfo.schoolHoliday?.name || '—',
          d.reference2025 ? formatEuroRounded(d.reference2025.totalRevenue) : '—',
          d.reference2026 ? formatEuroRounded(d.reference2026.totalRevenue) : '—',
          formatEuroRounded(d.predictedTotalRevenue),
          formatEuroRounded(d.predictedKeukenRevenue),
          formatEuroRounded(d.predictedDrinkRevenue),
          `${formatEuroRounded(d.minTotalRevenue)} – ${formatEuroRounded(d.maxTotalRevenue)}`,
          `${d.recommendedKeukenHours}u / ${d.recommendedZaalHours}u`,
          d.manualOverride?.note || (d.appliedAdjustmentPct !== 0 ? `${d.appliedAdjustmentPct > 0 ? '+' : ''}${d.appliedAdjustmentPct}%` : '')
        ]),
        [
          'TOTAAL',
          `${summary.openDaysCount} open dagen`,
          summary.ref2025Days > 0 ? formatEuroRounded(summary.ref2025Total) : '—',
          summary.ref2026Days > 0 ? formatEuroRounded(summary.ref2026Total) : '—',
          formatEuroRounded(summary.predictedTotalRevenue),
          formatEuroRounded(summary.predictedKeukenRevenue),
          formatEuroRounded(summary.predictedDrinkRevenue),
          `${formatEuroRounded(summary.minTotalRevenue)} – ${formatEuroRounded(summary.maxTotalRevenue)}`,
          `${summary.recommendedKeukenHours}u / ${summary.recommendedZaalHours}u`,
          ''
        ]
      ],
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
      didParseCell: (data) => {
        if (data.row.index === days.length) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      }
    });

    doc.save(`Omzetvoorspelling_${viewMode === 'week' ? `Week_${selectedWeek}` : selectedMonthKey}.pdf`);
  };

  const primaryRevenue =
    departmentFilter === 'keuken' ? summary.predictedKeukenRevenue : summary.predictedTotalRevenue;
  const recommendedFilteredHours =
    departmentFilter === 'keuken'
      ? summary.recommendedKeukenHours
      : departmentFilter === 'zaal'
      ? summary.recommendedZaalHours
      : summary.recommendedTotalHours;

  const isClosedPeriod = summary.openDaysCount === 0 && days.every(d => d.isClosedMonth);

  return (
    <div className="space-y-5 font-sans">
      {/* Header & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Omzetvoorspelling per dag
            </h2>
            <p className="text-xs text-slate-500">
              Gebaseerd op gerealiseerde daginkomsten 2025–2026 ({growthProfile.totalPct >= 0 ? '+' : ''}
              {growthProfile.totalPct}% groeitrend) · weekdag-, feestdag- &amp; schoolvakantiematching · alleen zichtbaar voor beheerder
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Week vs Maand */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('week')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'week'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Weekoverzicht
              </button>
              <button
                type="button"
                onClick={() => setViewMode('month')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'month'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Maandoverzicht
              </button>
            </div>

            {/* Export buttons */}
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download size={14} className="text-slate-500 shrink-0" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <FileText size={14} className="shrink-0" />
              <span>PDF</span>
            </button>
          </div>
        </div>

        {/* Periodekiezer + Afdelingsfilter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevPeriod}
              disabled={viewMode === 'week' ? currentWeekIdx <= 0 : currentMonthIdx <= 0}
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer transition"
              aria-label="Vorige periode"
            >
              <ChevronLeft size={16} />
            </button>

            {viewMode === 'week' ? (
              <select
                aria-label="Kies week voor omzetvoorspelling"
                value={selectedWeek}
                onChange={e => setSelectedWeek(Number(e.target.value))}
                className="bg-slate-50 border border-slate-200 text-slate-900 font-semibold text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-400 cursor-pointer"
              >
                {availableWeeks.map(w => {
                  const meta = getWeekMeta(w);
                  return (
                    <option key={w} value={w}>
                      Week {w} — {meta.dateRange}
                    </option>
                  );
                })}
              </select>
            ) : (
              <select
                aria-label="Kies maand voor omzetvoorspelling"
                value={selectedMonthKey}
                onChange={e => setSelectedMonthKey(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-900 font-semibold text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-400 cursor-pointer"
              >
                <optgroup label="Prognose (dec 2026 – 2027)">
                  {MONTH_OPTIONS.filter(m => m.year === 2027 || (m.year === 2026 && m.month === 12)).map(m => (
                    <option key={m.key} value={m.key}>
                      {m.label}{m.month === 4 ? ' (Gesloten)' : ''}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Terugblik 2026">
                  {MONTH_OPTIONS.filter(m => m.year === 2026 && m.month < 12).map(m => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            )}

            <button
              type="button"
              onClick={handleNextPeriod}
              disabled={
                viewMode === 'week'
                  ? currentWeekIdx < 0 || currentWeekIdx >= availableWeeks.length - 1
                  : currentMonthIdx < 0 || currentMonthIdx >= MONTH_OPTIONS.length - 1
              }
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer transition"
              aria-label="Volgende periode"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isKitchenMode && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200">
                {(['all', 'zaal', 'keuken'] as const).map(dept => (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => setDepartmentFilter(dept)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      departmentFilter === dept
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {dept === 'all' ? 'Totaal' : dept === 'zaal' ? 'Zaal' : 'Keuken'}
                  </button>
                ))}
              </div>
            )}

            {viewMode === 'week' && (
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeDrafts}
                  onChange={e => setIncludeDrafts(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                />
                <span>Conceptshiften meerekenen</span>
              </label>
            )}
          </div>
        </div>

        {/* Scenario / Weercorrectie balk */}
        <div className="pt-3 border-t border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600 mr-1">Weer- &amp; druktescenario:</span>
            {REVENUE_SCENARIO_PRESETS.map(preset => {
              const isActive = activeScenarioId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setScenarioPct(preset.pct)}
                  title={preset.description}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {preset.id === 'regen' && <CloudRain size={13} />}
                  {(preset.id === 'mooi_weer' || preset.id === 'topdag') && <Sun size={13} />}
                  {preset.id === 'basis' && <TrendingUp size={13} />}
                  <span>{preset.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="revenue-scenario-slider" className="text-xs text-slate-500 whitespace-nowrap">
                Fijnafstelling:
              </label>
              <input
                id="revenue-scenario-slider"
                type="range"
                min={-30}
                max={30}
                step={1}
                value={scenarioPct}
                onChange={e => setScenarioPct(Number(e.target.value))}
                className="w-28 accent-slate-900 cursor-pointer"
              />
              <span className="text-xs font-bold tabular-nums text-slate-900 w-10 text-right">
                {scenarioPct > 0 ? `+${scenarioPct}%` : `${scenarioPct}%`}
              </span>
            </div>

            {(scenarioPct !== 0 || summary.overriddenDaysCount > 0) && (
              <button
                type="button"
                onClick={handleResetAllOverrides}
                className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/70 rounded-lg transition cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <RotateCcw size={12} />
                <span>Herstel basis</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Gesloten maand (April) lege staat */}
      {isClosedPeriod ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <Calendar size={28} className="mx-auto text-slate-400" />
          <h3 className="text-base font-bold text-slate-900">Jaarlijkse sluitingsmaand ({selectedMonthObj.label})</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            In zowel 2025 als 2026 was In de Molen gesloten in april (€0 omzet en 0 gewerkte uren). Kies een andere maand of week om de dagelijkse omzetvoorspelling te bekijken.
          </p>
        </div>
      ) : (
        <>
          {/* 4 KPI-samenvattingskolommen (single-elevation strip met hairlines) */}
          <div className="bg-white rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            {/* KPI 1: Verwachte omzet */}
            <div className="p-4 sm:p-5 space-y-1">
              <div className="text-xs font-medium text-slate-500">
                {departmentFilter === 'keuken' ? 'Verwachte keukenomzet' : 'Verwachte totale omzet'}
              </div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {formatEuroRounded(primaryRevenue)}
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                {departmentFilter !== 'keuken' && (
                  <span>
                    Bandbreedte {formatEuroRounded(summary.minTotalRevenue)} – {formatEuroRounded(summary.maxTotalRevenue)}
                  </span>
                )}
                {departmentFilter === 'keuken' && (
                  <span>
                    Aandeel {summary.predictedTotalRevenue > 0 ? Math.round((summary.predictedKeukenRevenue / summary.predictedTotalRevenue) * 100) : 0}% van totaal
                  </span>
                )}
              </div>
              {(summary.vs2025Pct !== null || summary.vs2026Pct !== null) && departmentFilter !== 'keuken' && (
                <div className="text-xs text-slate-600 tabular-nums pt-0.5">
                  {summary.vs2025Pct !== null && (
                    <span>
                      vs &apos;25: <strong className={summary.vs2025Pct >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        {summary.vs2025Pct >= 0 ? '+' : ''}{summary.vs2025Pct}%
                      </strong>
                    </span>
                  )}
                  {summary.vs2025Pct !== null && summary.vs2026Pct !== null && <span className="mx-1.5 text-slate-300">·</span>}
                  {summary.vs2026Pct !== null && (
                    <span>
                      vs &apos;26: <strong className={summary.vs2026Pct >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        {summary.vs2026Pct >= 0 ? '+' : ''}{summary.vs2026Pct}%
                      </strong>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* KPI 2: Keuken vs Drank */}
            <div className="p-4 sm:p-5 space-y-1">
              <div className="text-xs font-medium text-slate-500">Verdeling Keuken &amp; Drank</div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {formatEuroRounded(summary.predictedKeukenRevenue)}
                <span className="text-sm font-medium text-slate-400 mx-1.5">/</span>
                <span className="text-xl text-slate-700">{formatEuroRounded(summary.predictedDrinkRevenue)}</span>
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                Keuken {summary.predictedTotalRevenue > 0 ? Math.round((summary.predictedKeukenRevenue / summary.predictedTotalRevenue) * 100) : 0}%
                <span className="mx-1.5 text-slate-300">·</span>
                Drank {summary.predictedTotalRevenue > 0 ? Math.round((summary.predictedDrinkRevenue / summary.predictedTotalRevenue) * 100) : 0}%
              </div>
              <div className="text-xs text-slate-500 tabular-nums pt-0.5">
                Gem. per open dag: <strong className="text-slate-800">{summary.openDaysCount > 0 ? formatEuroRounded(summary.predictedTotalRevenue / summary.openDaysCount) : '€0'}</strong>
              </div>
            </div>

            {/* KPI 3: Aanbevolen uren volgens norm */}
            <div className="p-4 sm:p-5 space-y-1">
              <div className="text-xs font-medium text-slate-500">Aanbevolen richturen (basisnorm)</div>
              <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                {recommendedFilteredHours}u
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                Keuken {summary.recommendedKeukenHours}u (€124/€140)
                <span className="mx-1.5 text-slate-300">·</span>
                Zaal {summary.recommendedZaalHours}u (€162)
              </div>
              {viewMode === 'week' && weekPlannedTotals && (
                <div className="text-xs text-slate-600 tabular-nums pt-0.5">
                  Nu ingepland: <strong className="text-slate-900">{weekPlannedTotals.activePlanned}u</strong>
                  {weekPlannedTotals.activePlanned > 0 && (
                    <span className="text-slate-500">
                      {' '}({weekPlannedTotals.activePlanned - recommendedFilteredHours > 0 ? '+' : ''}
                      {Math.round((weekPlannedTotals.activePlanned - recommendedFilteredHours) * 10) / 10}u)
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* KPI 4: Verwachte omzet/uur (week) of Piekdag (maand) */}
            <div className="p-4 sm:p-5 space-y-1">
              {viewMode === 'week' && weekPlannedTotals ? (
                <>
                  <div className="text-xs font-medium text-slate-500">Verwachte omzet / gepland uur</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                    {weekPlannedTotals.activeRevPerHour !== null
                      ? `€${weekPlannedTotals.activeRevPerHour.toFixed(2)}/u`
                      : '—'}
                  </div>
                  <div className={`text-xs font-semibold ${getStatusTextClass(weekPlannedTotals.activeStatus)}`}>
                    {getStatusReadableLabel(weekPlannedTotals.activeStatus)}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums pt-0.5">
                    Norm: {departmentFilter === 'keuken' ? '€124–€140/u' : departmentFilter === 'zaal' ? '€162/u' : '€86/u (€78–€94)'}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs font-medium text-slate-500">Verwachte piekdag</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
                    {peakDay
                      ? formatEuroRounded(
                          departmentFilter === 'keuken'
                            ? peakDay.predictedKeukenRevenue
                            : peakDay.predictedTotalRevenue
                        )
                      : '—'}
                  </div>
                  <div className="text-xs text-slate-600">
                    {peakDay ? formatShortNlDate(peakDay.isoDate) : '—'}
                    {peakDay?.holidayNote ? ` · ${peakDay.holidayNote}` : ''}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums pt-0.5">
                    {summary.openDaysCount} open dagen in {selectedMonthObj.label}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Grafiek: Dagelijkse voorspelling vs. 2025 & 2026 */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Verwachte dagomzet — {periodTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  Gestapelde prognose (keuken + drank) vergeleken met de overeenkomstige dagen uit 2025 en 2026
                </p>
              </div>
              {summary.overriddenDaysCount > 0 && (
                <span className="text-xs font-medium text-amber-800">
                  {summary.overriddenDaysCount} {summary.overriddenDaysCount === 1 ? 'dag' : 'dagen'} handmatig aangepast
                </span>
              )}
            </div>

            <div className="h-[270px] sm:h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                    interval={viewMode === 'month' ? 1 : 0}
                    angle={viewMode === 'month' ? -35 : 0}
                    textAnchor={viewMode === 'month' ? 'end' : 'middle'}
                    height={viewMode === 'month' ? 48 : 28}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `€${(v / 1000).toFixed(0)}k`}
                    width={46}
                  />
                  <Tooltip
                    formatter={(value: unknown, name: string) => {
                      const num = typeof value === 'number' ? value : Number(value);
                      if (isNaN(num)) return ['—', name];
                      return [formatEuroRounded(num), name];
                    }}
                    labelFormatter={(label: string, payload) => {
                      const row = payload?.[0]?.payload;
                      const extra = row?.holidayNote ? ` · ${row.holidayNote}` : '';
                      const edited = row?.hasOverride ? ' · Aangepast' : '';
                      return `${label}${extra}${edited}`;
                    }}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.08)'
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />

                  <Bar
                    dataKey="keuken"
                    name="Prognose Keuken"
                    stackId="rev"
                    fill="#0f766e"
                    radius={departmentFilter === 'keuken' ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={42}
                  />
                  {departmentFilter !== 'keuken' && (
                    <Bar
                      dataKey="drank"
                      name="Prognose Drank"
                      stackId="rev"
                      fill="#0ea5e9"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={42}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey="ref2025"
                    name="Werkelijk 2025"
                    stroke="#94a3b8"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 2.5, fill: '#94a3b8' }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="ref2026"
                    name="Werkelijk 2026"
                    stroke="#ea580c"
                    strokeWidth={2.2}
                    dot={{ r: 3, fill: '#ea580c' }}
                    connectNulls
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Dag-voor-dag detailtabel */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Detail per dag — {periodTitle}
              </h3>
              <span className="text-xs text-slate-500">
                Klik op &lsquo;Aanpassen&rsquo; om een dag handmatig bij te sturen (bvb. groepsreservatie of event)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <th className="py-2.5 px-4 font-semibold whitespace-nowrap">Datum</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Ref 2025</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Ref 2026</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Prognose Totaal</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Keuken</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Drank</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Bandbreedte</th>
                    <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Richturen (K / Z)</th>
                    {viewMode === 'week' && (
                      <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Ingepland &amp; €/u</th>
                    )}
                    <th className="py-2.5 px-4 font-semibold text-right whitespace-nowrap">Actie</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {days.map(d => {
                    const isWeekend = d.dayOfWeek >= 4;
                    const planned = viewMode === 'week' ? dayPlannedChecks[d.isoDate] : null;
                    const activePlannedHrs = planned
                      ? departmentFilter === 'keuken'
                        ? planned.plannedKeukenHours
                        : departmentFilter === 'zaal'
                        ? planned.plannedZaalHours
                        : planned.plannedTotalHours
                      : 0;
                    const activeRevPerHr = planned
                      ? departmentFilter === 'keuken'
                        ? planned.projectedRevPerHourKeuken
                        : departmentFilter === 'zaal'
                        ? planned.projectedRevPerHourZaal
                        : planned.projectedRevPerHourTotal
                      : null;
                    const activeStatus = planned
                      ? departmentFilter === 'keuken'
                        ? planned.statusKeuken
                        : departmentFilter === 'zaal'
                        ? planned.statusZaal
                        : planned.statusTotal
                      : null;

                    return (
                      <tr
                        key={d.isoDate}
                        className={`hover:bg-slate-50/90 transition-colors ${
                          d.manualOverride ? 'bg-amber-50/40' : isWeekend ? 'bg-slate-50/30' : 'bg-white'
                        }`}
                      >
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{formatShortNlDate(d.isoDate)}</div>
                          <div className="text-[11px] text-slate-500">
                            {d.holidayNote
                              ? d.holidayNote
                              : d.holidayInfo.schoolHoliday?.name
                              ? d.holidayInfo.schoolHoliday.name
                              : d.comparableLabelShort}
                            {d.manualOverride?.note && (
                              <span className="text-amber-800 font-medium"> · {d.manualOverride.note}</span>
                            )}
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-600 whitespace-nowrap">
                          {d.reference2025
                            ? formatEuroRounded(
                                departmentFilter === 'keuken'
                                  ? d.reference2025.keukenRevenue
                                  : d.reference2025.totalRevenue
                              )
                            : '—'}
                        </td>

                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                          {d.reference2026
                            ? formatEuroRounded(
                                departmentFilter === 'keuken'
                                  ? d.reference2026.keukenRevenue
                                  : d.reference2026.totalRevenue
                              )
                            : '—'}
                        </td>

                        <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                          <div className="font-bold text-slate-900">
                            {formatEuroRounded(d.predictedTotalRevenue)}
                          </div>
                          {d.appliedAdjustmentPct !== 0 && (
                            <div
                              className={`text-[10.5px] font-medium ${
                                d.appliedAdjustmentPct > 0 ? 'text-emerald-700' : 'text-rose-700'
                              }`}
                            >
                              {d.appliedAdjustmentPct > 0 ? '+' : ''}
                              {d.appliedAdjustmentPct}%{d.manualOverride ? ' (handmatig)' : ''}
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-right tabular-nums text-teal-900 font-medium whitespace-nowrap">
                          {formatEuroRounded(d.predictedKeukenRevenue)}
                        </td>

                        <td className="py-2.5 px-3 text-right tabular-nums text-sky-900 font-medium whitespace-nowrap">
                          {formatEuroRounded(d.predictedDrinkRevenue)}
                        </td>

                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-500 whitespace-nowrap">
                          {formatEuroRounded(d.minTotalRevenue)} – {formatEuroRounded(d.maxTotalRevenue)}
                        </td>

                        <td className="py-2.5 px-3 text-right tabular-nums text-slate-700 whitespace-nowrap">
                          <span className="font-semibold text-slate-900">{d.recommendedTotalHours}u</span>
                          <span className="text-slate-400"> ({d.recommendedKeukenHours}u / {d.recommendedZaalHours}u)</span>
                        </td>

                        {viewMode === 'week' && (
                          <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                            {activePlannedHrs > 0 ? (
                              <div>
                                <span className="font-semibold text-slate-900">{activePlannedHrs}u</span>
                                {activeRevPerHr !== null && (
                                  <span className={`ml-1.5 font-semibold ${getStatusTextClass(activeStatus)}`}>
                                    €{Math.round(activeRevPerHr)}/u · {HOURS_PERFORMANCE_META[activeStatus!].shortLabel}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">0u gepland</span>
                            )}
                          </td>
                        )}

                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditDayModal(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
                          >
                            <Edit3 size={12} />
                            <span>{d.manualOverride ? 'Wijzig' : 'Aanpassen'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-900">
                    <td className="py-3 px-4 whitespace-nowrap">
                      Totaal ({summary.openDaysCount} open {summary.openDaysCount === 1 ? 'dag' : 'dagen'})
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {summary.ref2025Days > 0
                        ? formatEuroRounded(
                            departmentFilter === 'keuken' ? summary.ref2025Keuken : summary.ref2025Total
                          )
                        : '—'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {summary.ref2026Days > 0
                        ? formatEuroRounded(
                            departmentFilter === 'keuken' ? summary.ref2026Keuken : summary.ref2026Total
                          )
                        : '—'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {formatEuroRounded(summary.predictedTotalRevenue)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-teal-900 whitespace-nowrap">
                      {formatEuroRounded(summary.predictedKeukenRevenue)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-sky-900 whitespace-nowrap">
                      {formatEuroRounded(summary.predictedDrinkRevenue)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-600 font-semibold whitespace-nowrap">
                      {formatEuroRounded(summary.minTotalRevenue)} – {formatEuroRounded(summary.maxTotalRevenue)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      {summary.recommendedTotalHours}u ({summary.recommendedKeukenHours}u / {summary.recommendedZaalHours}u)
                    </td>
                    {viewMode === 'week' && weekPlannedTotals && (
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                        {weekPlannedTotals.activePlanned}u
                        {weekPlannedTotals.activeRevPerHour !== null && (
                          <span className={`ml-1.5 ${getStatusTextClass(weekPlannedTotals.activeStatus)}`}>
                            €{Math.round(weekPlannedTotals.activeRevPerHour)}/u
                          </span>
                        )}
                      </td>
                    )}
                    <td className="py-3 px-4" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Transparante toelichting berekeningsmethode */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-slate-800">Rekenmethode:</strong> Vergelijkbare weekdagen &amp; Belgische feestdagen/schoolvakanties uit 2025–2026 (60% 2026 / 40% 2025 + gedempte groeitrend; dec 2026 met +7,7% keuken &amp; -1,1% drank trend).
            </div>
            <div className="tabular-nums text-slate-500">
              Basisnormen: Totaal €86/u · Keuken €124/u (zo €140/u) · Zaal €162/u
            </div>
          </div>
        </>
      )}

      {/* Modal: Handmatige dagaanpassing */}
      {editingDay && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Omzetprognose aanpassen — {formatShortNlDate(editingDay.isoDate)}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Basismodel: {formatEuroRounded(editingDay.baseTotalRevenue)} (keuken {formatEuroRounded(editingDay.baseKeukenRevenue)} · drank {formatEuroRounded(editingDay.baseDrinkRevenue)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDay(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Sluiten"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDayOverride} className="p-5 space-y-4">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setEditMode('amount')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    editMode === 'amount' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Vast bedrag (€)
                </button>
                <button
                  type="button"
                  onClick={() => setEditMode('pct')}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    editMode === 'pct' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Procentuele correctie (%)
                </button>
              </div>

              {editMode === 'amount' ? (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Verwachte totale dagomzet (€)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    required
                    value={editAmountInput}
                    onChange={e => setEditAmountInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-bold tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-400"
                  />
                  <p className="text-[11px] text-slate-500">
                    Keuken- en drankaandeel ({editingDay.keukenSharePct}% / {editingDay.drinkSharePct}%) en aanbevolen uren worden automatisch herberekend.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Correctie op basismodel (-50% tot +80%)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={-50}
                      max={80}
                      step={5}
                      value={Number(editPctInput) || 0}
                      onChange={e => setEditPctInput(e.target.value)}
                      className="flex-1 accent-slate-900"
                    />
                    <span className="text-sm font-bold tabular-nums text-slate-900 w-14 text-right">
                      {Number(editPctInput) > 0 ? `+${editPctInput}%` : `${editPctInput}%`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Resultaat: {formatEuroRounded(editingDay.baseTotalRevenue * (1 + (Number(editPctInput) || 0) / 100))}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Reden / notitie (optioneel)
                </label>
                <input
                  type="text"
                  value={editNoteInput}
                  onChange={e => setEditNoteInput(e.target.value)}
                  placeholder="bvb. Groepsreservatie 45p, mooi terrasweer, sluiting..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-400"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                {editingDay.manualOverride ? (
                  <button
                    type="button"
                    onClick={() => handleResetDayOverride(editingDay.isoDate)}
                    className="px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                  >
                    Herstel basismodel
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDay(null)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                  >
                    Annuleren
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                  >
                    Opslaan
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
