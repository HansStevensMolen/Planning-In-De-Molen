import React from 'react';
import {
  ArrowLeftRight,
  BellRing,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  UserCheck,
  X
} from 'lucide-react';
import { Department, Notice } from '../types';
import { AppLanguage, getDeptLabel } from '../utils/i18n';

interface ManagerAlertsPanelProps {
  alerts: Notice[];
  lang: AppLanguage;
  onInspectAlert: (alert: Notice) => void;
  onDismissAlert: (noticeId: string) => void;
  onDismissAll: (noticeIds: string[]) => void;
}

function formatAlertTime(alert: Notice, lang: AppLanguage): string {
  if (alert.createdAt) {
    try {
      const dt = new Date(alert.createdAt);
      const today = new Date();
      const isSameDay =
        dt.getFullYear() === today.getFullYear() &&
        dt.getMonth() === today.getMonth() &&
        dt.getDate() === today.getDate();
      const timeStr = dt.toLocaleTimeString(lang === 'en' ? 'en-GB' : 'nl-BE', {
        hour: '2-digit',
        minute: '2-digit'
      });
      if (isSameDay) {
        return lang === 'en' ? `Today ${timeStr}` : `Vandaag ${timeStr}`;
      }
      const dateStr = dt.toLocaleDateString(lang === 'en' ? 'en-GB' : 'nl-BE', {
        day: '2-digit',
        month: '2-digit'
      });
      return `${dateStr} ${timeStr}`;
    } catch {
      // fallback below
    }
  }
  return alert.date || '';
}

export default function ManagerAlertsPanel({
  alerts,
  lang,
  onInspectAlert,
  onDismissAlert,
  onDismissAll
}: ManagerAlertsPanelProps) {
  if (!alerts || alerts.length === 0) return null;

  const t = (nl: string, en: string) => (lang === 'en' ? en : nl);

  const getAlertMeta = (alert: Notice) => {
    switch (alert.managerAlertType) {
      case 'open_shift_claimed':
        return {
          label: t('Open shift ingenomen', 'Open shift claimed'),
          ctaLabel: t('Bekijk in rooster', 'View on schedule'),
          cardClass: 'bg-emerald-50/90 border-emerald-300',
          iconWrapClass: 'bg-emerald-600 text-white',
          badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
          ctaClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
          icon: <CheckCircle2 size={16} />
        };
      case 'shift_swapped':
        return {
          label: t('Shiftwissel tussen collega’s', 'Peer shift swap'),
          ctaLabel: t('Bekijk in rooster', 'View on schedule'),
          cardClass: 'bg-indigo-50/90 border-indigo-300',
          iconWrapClass: 'bg-indigo-600 text-white',
          badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300',
          ctaClass: 'bg-indigo-600 hover:bg-indigo-700 text-white',
          icon: <ArrowLeftRight size={16} />
        };
      case 'open_shift_signup':
        return {
          label: t('Kandidaat open shift', 'Open shift candidate'),
          ctaLabel: t('Bekijk & wijs toe', 'Review & assign'),
          cardClass: 'bg-amber-50/90 border-amber-300',
          iconWrapClass: 'bg-amber-600 text-white',
          badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
          ctaClass: 'bg-amber-600 hover:bg-amber-700 text-white',
          icon: <UserCheck size={16} />
        };
      default:
        return {
          label: t('Nieuw ruilverzoek', 'New swap request'),
          ctaLabel: t('Naar ruilverzoeken', 'Open swaps'),
          cardClass: 'bg-orange-50/90 border-orange-300',
          iconWrapClass: 'bg-orange-600 text-white',
          badgeClass: 'bg-orange-100 text-orange-950 border-orange-300',
          ctaClass: 'bg-orange-600 hover:bg-orange-700 text-white',
          icon: <ArrowLeftRight size={16} />
        };
    }
  };

  return (
    <section
      aria-label={t('Belangrijke roostermeldingen voor beheerder', 'Important schedule alerts for manager')}
      className="bg-white border-2 border-orange-300 rounded-2xl shadow-sm overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* Header */}
      <div className="px-4 py-2.5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <BellRing size={15} />
          </span>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-black tracking-tight flex items-center gap-2 flex-wrap">
              <span>
                {t('Nieuwe meldingen van het team', 'New team schedule alerts')}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-orange-500 text-white text-[10px] font-black tabular-nums">
                {alerts.length}
              </span>
            </h3>
          </div>
        </div>

        {alerts.length > 1 && (
          <button
            type="button"
            onClick={() => onDismissAll(alerts.map(a => a.id))}
            className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
          >
            <CheckCheck size={13} />
            <span>{t('Alles als gelezen markeren', 'Mark all read')}</span>
          </button>
        )}
      </div>

      {/* Alert items */}
      <div className="p-3 space-y-2.5">
        {alerts.map(alert => {
          const meta = getAlertMeta(alert);
          const dept: Department | null =
            alert.department === 'keuken' || alert.department === 'zaal' ? alert.department : null;

          return (
            <div
              key={alert.id}
              className={`rounded-xl border p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${meta.cardClass}`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 shadow-2xs ${meta.iconWrapClass}`}>
                  {meta.icon}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-black uppercase tracking-tight ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                    {dept && (
                      <span className="text-[10px] font-bold text-slate-700">
                        {getDeptLabel(dept, lang)}
                      </span>
                    )}
                    {alert.weekNumber && (
                      <span className="text-[10px] font-bold text-slate-600 tabular-nums inline-flex items-center gap-0.5">
                        <Calendar size={10} />
                        <span>Week {alert.weekNumber}</span>
                      </span>
                    )}
                    <span className="text-[10px] font-medium text-slate-500 tabular-nums">
                      • {formatAlertTime(alert, lang)}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-black text-slate-900 leading-snug">
                    {alert.title}
                  </p>
                  <p className="text-xs text-slate-700 font-medium leading-relaxed">
                    {alert.content}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => onInspectAlert(alert)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap shadow-2xs active:scale-95 ${meta.ctaClass}`}
                >
                  {meta.ctaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => onDismissAlert(alert.id)}
                  className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                  title={t('Markeer als gelezen', 'Mark as read')}
                >
                  <Check size={13} className="text-emerald-600" />
                  <span>{t('Gelezen', 'Read')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDismissAlert(alert.id)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-white/70 transition cursor-pointer sm:hidden"
                  aria-label={t('Sluiten', 'Close')}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
