import React, { useState, useEffect } from 'react';
import { Bell, X, Calendar, ChevronRight } from 'lucide-react';
import { Notice } from '../types';
import { useLanguage } from '../contexts/LanguageContext';

interface InAppNotificationBannerProps {
  latestNotice: Notice | null;
  employeeId?: string;
  employeeName?: string;
  onViewNotice?: (notice: Notice) => void;
  onViewSchedule?: () => void;
}

export default function InAppNotificationBanner({
  latestNotice,
  employeeId,
  employeeName,
  onViewNotice,
  onViewSchedule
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
  };

  const isPlanning = latestNotice.category === 'planning' || latestNotice.category === 'wijziging';

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40 w-full max-w-lg px-3 animate-in slide-in-from-top-4 duration-300">
      <div 
        onClick={() => {
          if (isPlanning && onViewSchedule) {
            onViewSchedule();
          } else if (onViewNotice) {
            onViewNotice(latestNotice);
          }
        }}
        className="bg-slate-900/95 text-white p-3 sm:p-3.5 rounded-2xl shadow-xl border border-orange-500/40 backdrop-blur-md flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-900 transition group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center shrink-0 shadow-md">
            {isPlanning ? (
              <Calendar size={18} className="text-white animate-pulse" />
            ) : (
              <Bell size={18} className="text-white animate-bounce" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider text-orange-400">
                {isPlanning ? t('Rooster Update', 'Schedule Update') : t('Nieuw Bericht', 'New Notice')}
              </span>
              {employeeName && (
                <span className="text-[10px] font-bold text-emerald-300 truncate">
                  • {t('Voor', 'For')} {employeeName}
                </span>
              )}
              <span className="text-[9px] text-slate-400">• {t('Zojuist', 'Just now')}</span>
            </div>
            <p className="text-xs font-bold text-white truncate group-hover:text-orange-200 transition">
              {latestNotice.title}
            </p>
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
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition"
            aria-label={t('Sluiten', 'Close')}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
