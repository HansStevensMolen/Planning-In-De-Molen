import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ShieldCheck
} from 'lucide-react';
import { AppLanguage } from '../utils/i18n';

interface ManagerActionStripProps {
  lang: AppLanguage;
  selectedWeek: number;
  nextOpenAvailWeek: number | null;
  pendingSwapsCount: number;
  missingAvailCount: number;
  unconfirmedPublishedCount: number;
  draftShiftsCount: number;
  overtimeAlertCount: number;
  minorAlertCount: number;
  onGoToSwaps: () => void;
  onGoToAvailability: () => void;
  onGoToPlanning: () => void;
  onOpenWeeklyHours: () => void;
  onOpenPrePublishCheck: () => void;
}

export default function ManagerActionStrip({
  lang,
  selectedWeek,
  nextOpenAvailWeek,
  pendingSwapsCount,
  missingAvailCount,
  unconfirmedPublishedCount,
  draftShiftsCount,
  overtimeAlertCount,
  minorAlertCount,
  onGoToSwaps,
  onGoToAvailability,
  onGoToPlanning,
  onOpenWeeklyHours,
  onOpenPrePublishCheck
}: ManagerActionStripProps) {
  const t = (nl: string, en: string) => (lang === 'en' ? en : nl);

  const totalAlerts = overtimeAlertCount + minorAlertCount;

  const items: Array<{
    key: string;
    label: string;
    count: number;
    tone: 'rose' | 'amber' | 'orange' | 'indigo';
    icon: React.ReactNode;
    onClick: () => void;
  }> = [];

  if (pendingSwapsCount > 0) {
    items.push({
      key: 'swaps',
      label: t(
        pendingSwapsCount === 1 ? 'ruilverzoek te behandelen' : 'ruilverzoeken te behandelen',
        pendingSwapsCount === 1 ? 'swap request pending' : 'swap requests pending'
      ),
      count: pendingSwapsCount,
      tone: 'rose',
      icon: <ArrowLeftRight size={14} />,
      onClick: onGoToSwaps
    });
  }

  if (draftShiftsCount > 0) {
    items.push({
      key: 'drafts',
      label: t(
        `conceptdienst${draftShiftsCount === 1 ? '' : 'en'} in W${selectedWeek} (controleer & publiceer)`,
        `draft shift${draftShiftsCount === 1 ? '' : 's'} in W${selectedWeek} (review & publish)`
      ),
      count: draftShiftsCount,
      tone: 'orange',
      icon: <ShieldCheck size={14} />,
      onClick: onOpenPrePublishCheck
    });
  }

  if (missingAvailCount > 0 && nextOpenAvailWeek !== null) {
    items.push({
      key: 'avail',
      label: t(
        `medewerker${missingAvailCount === 1 ? '' : 's'} nog zonder beschikbaarheid (W${nextOpenAvailWeek})`,
        `staff missing availability (W${nextOpenAvailWeek})`
      ),
      count: missingAvailCount,
      tone: 'indigo',
      icon: <CalendarClock size={14} />,
      onClick: onGoToAvailability
    });
  }

  if (unconfirmedPublishedCount > 0) {
    items.push({
      key: 'unconfirmed',
      label: t(
        `dienst${unconfirmedPublishedCount === 1 ? '' : 'en'} nog niet bevestigd (W${selectedWeek})`,
        `shift${unconfirmedPublishedCount === 1 ? '' : 's'} not yet confirmed (W${selectedWeek})`
      ),
      count: unconfirmedPublishedCount,
      tone: 'amber',
      icon: <ClipboardCheck size={14} />,
      onClick: onGoToPlanning
    });
  }

  if (totalAlerts > 0) {
    const alertLabel =
      minorAlertCount > 0 && overtimeAlertCount > 0
        ? t('overuren / <18u waarschuwingen', 'overtime / <18 alerts')
        : minorAlertCount > 0
        ? t('<18 student na 23u ingepland', '<18 student past 23:00')
        : t('medewerkers met overuren (>38u)', 'staff with overtime (>38h)');
    items.push({
      key: 'alerts',
      label: alertLabel,
      count: totalAlerts,
      tone: minorAlertCount > 0 ? 'rose' : 'amber',
      icon: minorAlertCount > 0 ? <AlertTriangle size={14} /> : <Clock size={14} />,
      onClick: minorAlertCount > 0 ? onOpenPrePublishCheck : onOpenWeeklyHours
    });
  }

  if (items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2 font-semibold text-emerald-800">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <span>
            {t(
              `Actielijst voor vandaag: alles op orde voor Week ${selectedWeek}.`,
              `Today's action list: everything is on track for Week ${selectedWeek}.`
            )}
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenPrePublishCheck}
          className="text-xs font-bold text-slate-600 hover:text-orange-700 transition cursor-pointer whitespace-nowrap"
        >
          {t('Week controleren', 'Audit week')}
        </button>
      </div>
    );
  }

  const toneClasses: Record<'rose' | 'amber' | 'orange' | 'indigo', string> = {
    rose: 'bg-rose-50 hover:bg-rose-100/90 text-rose-900 border-rose-200',
    amber: 'bg-amber-50 hover:bg-amber-100/90 text-amber-950 border-amber-200',
    orange: 'bg-orange-50 hover:bg-orange-100/90 text-orange-950 border-orange-200',
    indigo: 'bg-indigo-50 hover:bg-indigo-100/90 text-indigo-950 border-indigo-200'
  };

  return (
    <section
      aria-label={t('Actielijst voor vandaag', "Today's action list")}
      className="bg-white border border-slate-200 rounded-2xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2.5"
    >
      <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 shrink-0 whitespace-nowrap">
        {t('Actielijst vandaag', 'Action list')}
      </div>
      <div className="flex flex-wrap items-center gap-2 flex-1">
        {items.map(item => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer active:scale-[0.99] ${toneClasses[item.tone]}`}
          >
            <span className="shrink-0">{item.icon}</span>
            <span className="font-black tabular-nums">{item.count}</span>
            <span className="font-semibold">{item.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
