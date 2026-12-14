import React, { useState, useEffect } from 'react';
import { Bell, X, Calendar, ChevronRight, ArrowLeftRight, CheckCircle2, UserCheck } from 'lucide-react';
import { Notice } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface InAppNotificationBannerProps {
  latestNotice: Notice | null;
  employeeId?: string;
  employeeName?: string;
  isManagerAlert?: boolean;
  onViewNotice?: (notice: Notice) => void;
  onViewSchedule?: () => void;
  onDismissNotice?: (notice: Notice) => void;
}

export default function InAppNotificationBanner({
  latestNotice,
  employeeId,
  employeeName,
  isManagerAlert = false,
  onViewNotice,
  onViewSchedule,
  onDismissNotice
}: InAppNotificationBannerProps) {
  const { t } = useLanguage();
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  const storageKey = `dismissed_notice_id_${employeeId || 'guest'}`;

  useEffect(() => {
    setDismissedId(null);
  }, [employeeId]);

  useEffect(() => {
    if (!latestNotice) {
      setIsVisible(false);
      return;
    }

    if (latestNotice.targetEmployeeId && latestNotice.targetEmployeeId !== employeeId) {
      setIsVisible(false);
      return;
    }

    try {
      const storedDismissed = sessionStorage.getItem(storageKey);
      if (storedDismissed === latestNotice.id) {
        setIsVisible(false);
        return;
      }
    } catch {
      // ignore
    }

    if (dismissedId !== latestNotice.id) {
      setIsVisible(true);
    }
  }, [latestNotice, dismissedId, employeeId, storageKey]);

  if (!isVisible || !latestNotice) return null;

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsVisible(false);
    setDismissedId(latestNotice.id);
    try {
      sessionStorage.setItem(storageKey, latestNotice.id);
    } catch {
      // ignore
    }
    if (onDismissNotice) {
      onDismissNotice(latestNotice);
    }
  };

  const isPlanning = latestNotice.category === 'planning' || latestNotice.category === 'wijziging';
  const alertType = latestNotice.managerAlertType;

  const getBannerMeta = () => {
    if (isManagerAlert || alertType) {
      if (alertType === 'open_shift_claimed') {
        return {
          tag: t('Open shift ingenomen', 'Open shift claimed'),
          tagColor: 'text-emerald-300',
          borderColor: 'border-emerald-400/70',
          iconBg: 'from-emerald-500 to-teal-500',
          icon: <CheckCircle2 size={18} className="text-white" />
        };
      }
      if (alertType === 'shift_swapped') {
        return {
          tag: t('Shiftwissel tussen collega’s', 'Peer shift swap'),
          tagColor: 'text-indigo-300',
          borderColor: 'border-indigo-400/70',
          iconBg: 'from-indigo-500 to-violet-500',
          icon: <ArrowLeftRight size={18} className="text-white" />
        };
      }
      if (alertType === 'open_shift_signup') {
        return {
          tag: t('Kandidaat open shift', 'Open shift candidate'),
          tagColor: 'text-amber-300',
          borderColor: 'border-amber-400/70',
          iconBg: 'from-amber-500 to-orange-500',
          icon: <UserCheck size={18} className="text-white" />
        };
      }
      if (alertType === 'swap_requested') {
        return {
          tag: t('Nieuw ruilverzoek', 'New swap request'),
          tagColor: 'text-orange-300',
          borderColor: 'border-orange-400/70',
          iconBg: 'from-orange-500 to-amber-500',
          icon: <ArrowLeftRight size={18} className="text-white" />
        };
      }
    }
    return {
      tag: isPlanning ? t('Rooster Update', 'Schedule Update') : t('Nieuw Bericht', 'New Notice'),
      tagColor: 'text-orange-400',
      borderColor: 'border-orange-500/40',
      iconBg: 'from-orange-500 to-amber-500',
      icon: isPlanning ? (
        <Calendar size={18} className="text-white animate-pulse" />
      ) : (
        <Bell size={18} className="text-white animate-bounce" />
      )
    };
  };

  const meta = getBannerMeta();

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40 w-full max-w-xl px-3 animate-in slide-in-from-top-4 duration-300">
      <div 
        onClick={() => {
          setIsVisible(false);
          setDismissedId(latestNotice.id);
          try {
            sessionStorage.setItem(storageKey, latestNotice.id);
          } catch {
            // ignore
          }
          if (isManagerAlert && onViewNotice) {
            onViewNotice(latestNotice);
          } else if (isPlanning && onViewSchedule) {
            onViewSchedule();
          } else if (onViewNotice) {
            onViewNotice(latestNotice);
          }
        }}
        className={`bg-slate-900/95 text-white p-3 sm:p-3.5 rounded-2xl shadow-xl border-2 ${meta.borderColor} backdrop-blur-md flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-900 transition group`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-tr ${meta.iconBg} flex items-center justify-center shrink-0 shadow-md`}>
            {meta.icon}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`text-[10px] font-black uppercase tracking-wider ${meta.tagColor}`}>
                {meta.tag}
              </span>
              {employeeName && (
                <span className="text-[10px] font-bold text-slate-300 truncate">
                  • {t('Voor', 'For')} {employeeName}
                </span>
              )}
            </div>
            <p className="text-xs font-bold text-white truncate group-hover:text-orange-200 transition">
              {latestNotice.title}
            </p>
            {(isManagerAlert || alertType) && latestNotice.content && (
              <p className="text-[11px] text-slate-300 truncate mt-0.5">
                {latestNotice.content}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold text-orange-300 hidden sm:inline-flex items-center gap-0.5">
            <span>{t('Bekijken', 'View')}</span>
            <ChevronRight size={13} />
          </span>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition cursor-pointer"
            aria-label={t('Sluiten', 'Close')}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
