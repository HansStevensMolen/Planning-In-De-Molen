import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Send,
  Copy,
  Check,
  Mail,
  MessageSquare,
  Bell,
  Calendar as CalendarIcon,
  Clock,
  Users,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Megaphone,
  ChevronDown,
  ChevronUp,
  ExternalLink
} from 'lucide-react';
import { Department, Employee, Shift, WeekMeta } from '../types';
import {
  CURRENT_WEEK_NUMBER,
  SPECIAL_DAYS_WEEK_NUMBER,
  getWeekOrderWeight
} from '../utils/weekUtils';
import {
  AppLanguage,
  formatShiftRangeDisplay,
  getDeptLabel,
  getLocalizedDayDateInfo,
  getLocalizedWeekLabel
} from '../utils/i18n';
import { getEmployeeDepartment, getShiftDepartment } from '../utils/accessControl';
import { deduplicateEmployees, sortEmployeesByFirstName } from '../utils/employeeSortUtils';
import { getShareableAppUrl } from '../utils/notificationUtils';
import { buildMessengerUrl, buildWhatsAppWebShareUrl } from '../utils/whatsappNotificationUtils';
import { stripOpenShiftPromoNote } from '../utils/openShiftNoteUtils';

interface SendOpenShiftsModalProps {
  isOpen: boolean;
  onClose: () => void;
  shifts: Shift[];
  employees: Employee[];
  activeWeeks: WeekMeta[];
  initialWeek: number;
  initialDepartment?: Department | 'alles';
  isKitchenMode?: boolean;
  lang: AppLanguage;
  onPostNotice?: (
    title: string,
    content: string,
    category: 'planning' | 'wijziging' | 'algemeen',
    department: Department | 'all'
  ) => void;
  onPublishDraftOpenShifts?: (weekNumbers: number[], department?: Department) => void;
}

export default function SendOpenShiftsModal({
  isOpen,
  onClose,
  shifts,
  employees,
  activeWeeks,
  initialWeek,
  initialDepartment = 'alles',
  isKitchenMode = false,
  lang,
  onPostNotice,
  onPublishDraftOpenShifts
}: SendOpenShiftsModalProps) {
  const t = (nl: string, en: string) => (lang === 'en' ? en : nl);

  const [weekScope, setWeekScope] = useState<'all' | number>('all');
  const [deptFilter, setDeptFilter] = useState<Department | 'alles'>(
    isKitchenMode ? 'keuken' : initialDepartment
  );
  const [msgLang, setMsgLang] = useState<AppLanguage>(lang);
  const [excludedShiftIds, setExcludedShiftIds] = useState<Set<string>>(new Set());
  const [customMessage, setCustomMessage] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [copiedEmails, setCopiedEmails] = useState(false);
  const [noticePostedMsg, setNoticePostedMsg] = useState<string | null>(null);
  const [showIndividualStaff, setShowIndividualStaff] = useState(false);

  // Sync defaults whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;
    const nextDept = isKitchenMode ? 'keuken' : initialDepartment;
    setDeptFilter(nextDept);
    setMsgLang(nextDept === 'keuken' ? 'en' : lang);
    setExcludedShiftIds(new Set());
    setCustomMessage(null);
    setNoticePostedMsg(null);
    setShowIndividualStaff(false);

    // Default to selected week if it has open shifts, otherwise all active weeks
    const hasOpenInInitialWeek = shifts.some(
      s =>
        (s.isOpenShift || s.employeeId === 'open_shift') &&
        (s.weekNumber || CURRENT_WEEK_NUMBER) === initialWeek &&
        (isKitchenMode
          ? getShiftDepartment(s, employees) === 'keuken'
          : initialDepartment === 'alles' || getShiftDepartment(s, employees) === initialDepartment)
    );
    setWeekScope(hasOpenInInitialWeek ? initialWeek : 'all');
  }, [isOpen, initialWeek, initialDepartment, isKitchenMode, lang]);

  const activeWeekNumbers = useMemo(
    () => new Set(activeWeeks.map(w => w.weekNumber)),
    [activeWeeks]
  );

  // All open shifts in active weeks matching department filter
  const allMatchingOpenShifts = useMemo(() => {
    const effectiveDept: Department | 'alles' = isKitchenMode ? 'keuken' : deptFilter;
    return shifts
      .filter(s => {
        const isOpen = Boolean(s.isOpenShift || s.employeeId === 'open_shift');
        if (!isOpen) return false;
        const wNum = s.weekNumber || CURRENT_WEEK_NUMBER;
        if (!activeWeekNumbers.has(wNum) && wNum !== initialWeek) return false;
        if (effectiveDept !== 'alles' && getShiftDepartment(s, employees) !== effectiveDept) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const wa = getWeekOrderWeight(a.weekNumber || CURRENT_WEEK_NUMBER);
        const wb = getWeekOrderWeight(b.weekNumber || CURRENT_WEEK_NUMBER);
        if (wa !== wb) return wa - wb;
        if (a.day !== b.day) return a.day - b.day;
        return (a.startTime || '').localeCompare(b.startTime || '');
      });
  }, [shifts, employees, activeWeekNumbers, initialWeek, deptFilter, isKitchenMode]);

  // Distinct weeks that currently have open shifts (sorted chronologically)
  const weeksWithOpenShifts = useMemo(() => {
    const counts = new Map<number, number>();
    allMatchingOpenShifts.forEach(s => {
      const w = s.weekNumber || CURRENT_WEEK_NUMBER;
      counts.set(w, (counts.get(w) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort(([a], [b]) => getWeekOrderWeight(a) - getWeekOrderWeight(b))
      .map(([weekNumber, count]) => ({ weekNumber, count }));
  }, [allMatchingOpenShifts]);

  // Shifts matching both department AND chosen weekScope
  const scopedOpenShifts = useMemo(() => {
    if (weekScope === 'all') return allMatchingOpenShifts;
    return allMatchingOpenShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === weekScope);
  }, [allMatchingOpenShifts, weekScope]);

  // Shifts actually checked/included in the outgoing overview
  const includedShifts = useMemo(
    () => scopedOpenShifts.filter(s => !excludedShiftIds.has(s.id)),
    [scopedOpenShifts, excludedShiftIds]
  );

  const draftIncludedShifts = useMemo(
    () => includedShifts.filter(s => s.status === 'draft'),
    [includedShifts]
  );

  // Target staff recipients (matching department, excluding manager emp1)
  const targetEmployees = useMemo(() => {
    const effectiveDept: Department | 'alles' = isKitchenMode ? 'keuken' : deptFilter;
    const unique = deduplicateEmployees(employees).filter(e => e.id !== 'emp1' && e.id !== 'open_shift');
    const filtered =
      effectiveDept === 'alles'
        ? unique
        : unique.filter(e => getEmployeeDepartment(e) === effectiveDept);
    return sortEmployeesByFirstName(filtered);
  }, [employees, deptFilter, isKitchenMode]);

  const recipientEmails = useMemo(
    () =>
      Array.from(
        new Set(
          targetEmployees
            .map(e => (e.email || '').trim())
            .filter(email => email.includes('@'))
        )
      ),
    [targetEmployees]
  );

  // Build clean portal link tailored to department & message language
  const portalUrl = useMemo(() => {
    const base = getShareableAppUrl().replace(/\/$/, '').split('?')[0];
    const effectiveDept: Department | 'alles' = isKitchenMode ? 'keuken' : deptFilter;
    if (effectiveDept === 'keuken') {
      return msgLang === 'en' ? `${base}/?app=keuken&lang=en` : `${base}/?app=keuken`;
    }
    return msgLang === 'en' ? `${base}/?lang=en` : base;
  }, [deptFilter, isKitchenMode, msgLang]);

  // Generate clean, scannable overview message
  const generatedMessage = useMemo(() => {
    const isMsgEn = msgLang === 'en';
    const effectiveDept: Department | 'alles' = isKitchenMode ? 'keuken' : deptFilter;
    const deptHeader =
      effectiveDept === 'keuken'
        ? isMsgEn
          ? '🍳 Kitchen'
          : '🍳 Keuken'
        : effectiveDept === 'zaal'
        ? isMsgEn
          ? '🍽️ Front of House'
          : '🍽️ Zaal'
        : isMsgEn
        ? '🍽️ Front of House & 🍳 Kitchen'
        : '🍽️ Zaal & 🍳 Keuken';

    if (includedShifts.length === 0) {
      return isMsgEn
        ? `Hi team! There are currently no open shifts selected.`
        : `Hallo team! Er zijn momenteel geen open shiften geselecteerd.`;
    }

    // Group shifts by weekNumber in chronological order
    const grouped = new Map<number, Shift[]>();
    includedShifts.forEach(s => {
      const w = s.weekNumber || CURRENT_WEEK_NUMBER;
      const list = grouped.get(w) || [];
      list.push(s);
      grouped.set(w, list);
    });

    const lines: string[] = [];
    if (isMsgEn) {
      lines.push(`📢 *OPEN SHIFTS — IN DE MOLEN (${deptHeader})*`);
      lines.push('');
      lines.push(
        `Hi team! We still have *${includedShifts.length} open shift${includedShifts.length === 1 ? '' : 's'}* available. Can anyone help out?`
      );
      lines.push('');
    } else {
      lines.push(`📢 *OPENSTAANDE SHIFTEN — IN DE MOLEN (${deptHeader})*`);
      lines.push('');
      lines.push(
        `Hallo team! Er ${includedShifts.length === 1 ? 'staat nog *1 open shift*' : `staan nog *${includedShifts.length} open shiften*`} vrij. Wie kan er inspringen?`
      );
      lines.push('');
    }

    Array.from(grouped.entries())
      .sort(([a], [b]) => getWeekOrderWeight(a) - getWeekOrderWeight(b))
      .forEach(([wNum, wShifts]) => {
        const locWeek = getLocalizedWeekLabel(wNum, msgLang);
        const weekHeading =
          wNum === SPECIAL_DAYS_WEEK_NUMBER
            ? isMsgEn
              ? '⭐ *Special Days / Holidays*'
              : '⭐ *Speciale dagen / Feestdagen*'
            : `📅 *${locWeek.label}* (${locWeek.dateRange})`;
        lines.push(weekHeading);

        wShifts.forEach(s => {
          const shiftDept = getShiftDepartment(s, employees);
          const dayInfo = getLocalizedDayDateInfo(wNum, s.day, msgLang);
          const range = formatShiftRangeDisplay(s.startTime, s.endTime, msgLang, shiftDept);
          const deptTag =
            effectiveDept === 'alles'
              ? ` • ${shiftDept === 'keuken' ? (isMsgEn ? '🍳 Kitchen' : '🍳 Keuken') : (isMsgEn ? '🍽️ Floor' : '🍽️ Zaal')}`
              : '';
          const cleanedNote = stripOpenShiftPromoNote(s.notes);
          const noteSuffix = cleanedNote ? ` — _${cleanedNote}_` : '';
          const dayLabel =
            wNum === SPECIAL_DAYS_WEEK_NUMBER && dayInfo.title
              ? `${dayInfo.title} (${dayInfo.shortDate})`
              : `${dayInfo.dayNameShort} ${dayInfo.shortDate}`;
          lines.push(`• *${dayLabel}*: ${range}${deptTag}${noteSuffix}`);
        });
        lines.push('');
      });

    if (isMsgEn) {
      lines.push(`👉 Claim a shift directly in the staff portal (Swap Board / Open Shifts):`);
      lines.push(portalUrl);
      lines.push('');
      lines.push('Thanks in advance!\nHans — In De Molen');
    } else {
      lines.push(`👉 Schrijf je direct in via het personeelsportaal (bij Open Shiften):`);
      lines.push(portalUrl);
      lines.push('');
      lines.push('Alvast bedankt!\nHans — In De Molen');
    }

    return lines.join('\n');
  }, [includedShifts, employees, deptFilter, isKitchenMode, msgLang, portalUrl]);

  const effectiveMessage = customMessage !== null ? customMessage : generatedMessage;

  const emailSubject = useMemo(() => {
    const isMsgEn = msgLang === 'en';
    const effectiveDept: Department | 'alles' = isKitchenMode ? 'keuken' : deptFilter;
    const deptSuffix =
      effectiveDept === 'keuken'
        ? isMsgEn
          ? ' (Kitchen)'
          : ' (Keuken)'
        : effectiveDept === 'zaal'
        ? isMsgEn
          ? ' (Front of House)'
          : ' (Zaal)'
        : '';
    return isMsgEn
      ? `Open Shifts (${includedShifts.length}) — In De Molen${deptSuffix}`
      : `Openstaande shiften (${includedShifts.length}) — In De Molen${deptSuffix}`;
  }, [msgLang, deptFilter, isKitchenMode, includedShifts.length]);

  const mailtoUrl = useMemo(() => {
    const bccParam = recipientEmails.length > 0 ? `bcc=${encodeURIComponent(recipientEmails.join(','))}&` : '';
    // Strip WhatsApp markdown asterisks/underscores for clean plain-text email
    const plainBody = effectiveMessage.replace(/\*([^*]+)\*/g, '$1').replace(/_([^_]+)_/g, '$1');
    return `mailto:?${bccParam}subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(plainBody)}`;
  }, [recipientEmails, emailSubject, effectiveMessage]);

  const whatsappUrl = useMemo(() => buildWhatsAppWebShareUrl(effectiveMessage), [effectiveMessage]);
  const messengerUrl = useMemo(() => buildMessengerUrl(), []);

  if (!isOpen) return null;

  const copyText = async (text: string, onDone: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onDone();
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      onDone();
    }
  };

  const handleToggleShift = (shiftId: string) => {
    setCustomMessage(null);
    setExcludedShiftIds(prev => {
      const next = new Set(prev);
      if (next.has(shiftId)) next.delete(shiftId);
      else next.add(shiftId);
      return next;
    });
  };

  const handleSelectAll = () => {
    setCustomMessage(null);
    setExcludedShiftIds(new Set());
  };

  const handlePostInAppNotice = () => {
    if (!onPostNotice || includedShifts.length === 0) return;
    const effectiveDept: Department | 'alles' = isKitchenMode ? 'keuken' : deptFilter;
    const noticeDept: Department | 'all' = effectiveDept === 'alles' ? 'all' : effectiveDept;
    const title =
      msgLang === 'en'
        ? `📢 ${includedShifts.length} Open Shift${includedShifts.length === 1 ? '' : 's'} Available — Sign Up Now!`
        : `📢 ${includedShifts.length} Openstaande Shift${includedShifts.length === 1 ? '' : 'en'} — Wie kan inspringen?`;
    const plainContent = effectiveMessage.replace(/\*([^*]+)\*/g, '$1').replace(/_([^_]+)_/g, '$1');
    onPostNotice(title, plainContent, 'planning', noticeDept);
    setNoticePostedMsg(
      t(
        'Overzicht geplaatst op het prikbord in het personeelsportaal! Medewerkers zien het meteen.',
        'Overview posted to the staff portal notice board! Staff can see it immediately.'
      )
    );
    setTimeout(() => setNoticePostedMsg(null), 5000);
  };

  const handlePublishDrafts = () => {
    if (!onPublishDraftOpenShifts || draftIncludedShifts.length === 0) return;
    const weeks = Array.from(new Set(draftIncludedShifts.map(s => s.weekNumber || CURRENT_WEEK_NUMBER)));
    const effectiveDept = isKitchenMode ? 'keuken' : deptFilter === 'alles' ? undefined : deptFilter;
    onPublishDraftOpenShifts(weeks, effectiveDept);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200 cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border-2 border-amber-300 overflow-hidden text-left animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col cursor-default"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white p-5 sm:p-6 relative shrink-0 shadow-md">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition cursor-pointer"
            title={t('Sluiten', 'Close')}
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner shrink-0">
              <Megaphone size={24} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-100 bg-white/20 px-2.5 py-0.5 rounded-full">
                  {t('Open Shiften Delen', 'Share Open Shifts')}
                </span>
                <span className="bg-white text-amber-900 text-[10px] font-black uppercase px-2 py-0.5 rounded-full shadow-2xs tabular-nums">
                  {includedShifts.length} {t('geselecteerd', 'selected')}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight mt-1 text-white">
                {t('Overzicht Open Shiften Verzenden', 'Send Open Shifts Overview')}
              </h2>
            </div>
          </div>
          <p className="text-xs text-amber-50 mt-2 font-medium max-w-xl">
            {t(
              'Verstuur in één klik een overzicht van alle openstaande shiften (met directe inschrijflink) via WhatsApp, e-mail, Messenger of het prikbord.',
              'Send a clear overview of all open shifts (with direct sign-up link) via WhatsApp, email, Messenger, or the staff portal notice board.'
            )}
          </p>
        </div>

        {/* Success Toast */}
        {noticePostedMsg && (
          <div className="bg-emerald-50 border-b border-emerald-300 px-5 py-3 text-xs text-emerald-900 font-bold flex items-center gap-2 shrink-0">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{noticePostedMsg}</span>
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Step 1: Filters (Department, Week Scope, Message Language) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
            {/* Department filter */}
            {!isKitchenMode && (
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-black uppercase tracking-wide text-slate-500 block">
                  {t('Afdeling', 'Department')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(['alles', 'zaal', 'keuken'] as const).map(d => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDeptFilter(d);
                        setCustomMessage(null);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                        deptFilter === d
                          ? 'bg-orange-500 text-white border-orange-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {d === 'alles'
                        ? t('Alles', 'All')
                        : d === 'zaal'
                        ? '🍽️ Zaal'
                        : '🍳 Keuken'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Message Language */}
            <div className="space-y-1.5">
              <span className="text-[10.5px] font-black uppercase tracking-wide text-slate-500 block">
                {t('Taal van het bericht', 'Message language')}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMsgLang('nl');
                    setCustomMessage(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                    msgLang === 'nl'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  🇳🇱 Nederlands
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMsgLang('en');
                    setCustomMessage(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                    msgLang === 'en'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  🇬🇧 English
                </button>
              </div>
            </div>

            {/* Week Scope */}
            <div className="sm:col-span-2 space-y-1.5 pt-1 border-t border-slate-200/80">
              <span className="text-[10.5px] font-black uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                <CalendarIcon size={12} className="text-orange-600" />
                <span>{t('Periode / Weken', 'Period / Weeks')}</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setWeekScope('all');
                    setCustomMessage(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                    weekScope === 'all'
                      ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                  }`}
                >
                  {t(`Alle weken (${allMatchingOpenShifts.length})`, `All weeks (${allMatchingOpenShifts.length})`)}
                </button>
                {weeksWithOpenShifts.map(({ weekNumber, count }) => (
                  <button
                    key={weekNumber}
                    type="button"
                    onClick={() => {
                      setWeekScope(weekNumber);
                      setCustomMessage(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer border ${
                      weekScope === weekNumber
                        ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                    }`}
                  >
                    {weekNumber === SPECIAL_DAYS_WEEK_NUMBER
                      ? `⭐ ${t('Speciale dagen', 'Special days')} (${count})`
                      : `W${weekNumber} (${count})`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 2: Select Open Shifts */}
          {scopedOpenShifts.length === 0 ? (
            <div className="bg-amber-50/60 border-2 border-dashed border-amber-300 rounded-2xl p-6 text-center space-y-1.5">
              <p className="text-sm font-black text-amber-950">
                {t('Geen open shiften gevonden voor deze selectie', 'No open shifts found for this selection')}
              </p>
              <p className="text-xs text-amber-900/80">
                {t(
                  'Zet eerst een shift open in het weekrooster (via "+ Open Dienst" of door een dienst open te stellen), of kies hierboven "Alle weken" / een andere afdeling.',
                  'Open a shift on the schedule first (via "+ Open Shift"), or choose "All weeks" / another department above.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black uppercase tracking-wide text-slate-800">
                  {t('1. Open shiften in dit overzicht', '1. Open shifts included')} ({includedShifts.length}/{scopedOpenShifts.length})
                </span>
                {excludedShiftIds.size > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="text-[11px] font-bold text-orange-700 hover:underline cursor-pointer"
                  >
                    {t('Alles selecteren', 'Select all')}
                  </button>
                )}
              </div>

              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {scopedOpenShifts.map(s => {
                  const wNum = s.weekNumber || CURRENT_WEEK_NUMBER;
                  const shiftDept = getShiftDepartment(s, employees);
                  const dayInfo = getLocalizedDayDateInfo(wNum, s.day, lang);
                  const isChecked = !excludedShiftIds.has(s.id);
                  const cleanedNote = stripOpenShiftPromoNote(s.notes);

                  return (
                    <label
                      key={s.id}
                      className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border transition cursor-pointer ${
                        isChecked
                          ? 'bg-amber-50/90 border-amber-300 text-slate-900'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleShift(s.id)}
                          className="w-4 h-4 accent-orange-500 rounded cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap text-xs font-black">
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-white border border-amber-200 text-amber-900">
                              {wNum === SPECIAL_DAYS_WEEK_NUMBER ? '⭐ Speciaal' : `W${wNum}`}
                            </span>
                            <span>
                              {wNum === SPECIAL_DAYS_WEEK_NUMBER && dayInfo.title
                                ? `${dayInfo.title} (${dayInfo.shortDate})`
                                : `${dayInfo.dayNameShort} ${dayInfo.shortDate}`}
                            </span>
                            <span className="text-orange-700 inline-flex items-center gap-1">
                              <Clock size={11} />
                              {formatShiftRangeDisplay(s.startTime, s.endTime, lang, shiftDept)}
                            </span>
                          </div>
                          {cleanedNote && (
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">{cleanedNote}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {s.status === 'draft' && (
                          <span className="text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
                            {t('Concept', 'Draft')}
                          </span>
                        )}
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-700">
                          {shiftDept === 'keuken' ? '🍳' : '🍽️'} {getDeptLabel(shiftDept, lang)}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>

              {draftIncludedShifts.length > 0 && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle size={15} className="text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>{draftIncludedShifts.length}</strong>{' '}
                      {t(
                        'open shift(en) staan nog in Concept. Publiceer ze eerst zodat medewerkers zich direct kunnen inschrijven.',
                        'open shift(s) are still in Draft. Publish them first so staff can claim them immediately.'
                      )}
                    </span>
                  </div>
                  {onPublishDraftOpenShifts && (
                    <button
                      type="button"
                      onClick={handlePublishDrafts}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[11px] uppercase shrink-0 cursor-pointer transition"
                    >
                      {t('Publiceer nu', 'Publish now')}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Live Editable Message Preview */}
          {includedShifts.length > 0 && (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-black uppercase tracking-wide text-slate-800">
                    {t('2. Berichtvoorbeeld (aanpasbaar)', '2. Message preview (editable)')}
                  </label>
                  {customMessage !== null && (
                    <button
                      type="button"
                      onClick={() => setCustomMessage(null)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-orange-700 cursor-pointer"
                    >
                      <RotateCcw size={11} />
                      <span>{t('Herstel standaardtekst', 'Reset default text')}</span>
                    </button>
                  )}
                </div>
                <textarea
                  rows={8}
                  value={effectiveMessage}
                  onChange={e => setCustomMessage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-2xl p-3.5 text-xs text-slate-800 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              {/* Step 4: Send Actions */}
              <div className="space-y-3">
                <span className="text-xs font-black uppercase tracking-wide text-slate-800 block">
                  {t('3. Verstuur naar het personeel', '3. Send to staff')}
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* WhatsApp Group / Share */}
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-tight shadow-sm transition active:scale-[0.99]"
                  >
                    <MessageSquare size={16} />
                    <span>{t('Verstuur via WhatsApp', 'Send via WhatsApp')}</span>
                    <ExternalLink size={12} className="opacity-80" />
                  </a>

                  {/* In-App Notice Board */}
                  {onPostNotice && (
                    <button
                      type="button"
                      onClick={handlePostInAppNotice}
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-tight shadow-sm transition active:scale-[0.99] cursor-pointer"
                    >
                      <Bell size={16} />
                      <span>{t('Plaats in Personeelsapp', 'Post in Staff Portal')}</span>
                    </button>
                  )}

                  {/* Email (BCC all recipients) */}
                  <a
                    href={mailtoUrl}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase tracking-tight shadow-sm transition active:scale-[0.99]"
                  >
                    <Mail size={15} />
                    <span>
                      {t('Verstuur via E-mail', 'Send via Email')}
                      {recipientEmails.length > 0 ? ` (${recipientEmails.length} BCC)` : ''}
                    </span>
                  </a>

                  {/* Copy message */}
                  <button
                    type="button"
                    onClick={() =>
                      copyText(effectiveMessage, () => {
                        setCopiedMsg(true);
                        setTimeout(() => setCopiedMsg(false), 2500);
                      })
                    }
                    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl font-black text-xs uppercase tracking-tight border transition cursor-pointer ${
                      copiedMsg
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                    }`}
                  >
                    {copiedMsg ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                    <span>
                      {copiedMsg
                        ? t('Gekopieerd!', 'Copied!')
                        : t('Kopieer Overzicht', 'Copy Overview')}
                    </span>
                  </button>
                </div>

                {/* Secondary quick actions: Messenger + Copy Emails */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={messengerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        copyText(effectiveMessage, () => {
                          setCopiedMsg(true);
                          setTimeout(() => setCopiedMsg(false), 2500);
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold transition"
                    >
                      <Send size={12} />
                      <span>{t('Kopieer & Open Messenger', 'Copy & Open Messenger')}</span>
                    </a>

                    {recipientEmails.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          copyText(recipientEmails.join(', '), () => {
                            setCopiedEmails(true);
                            setTimeout(() => setCopiedEmails(false), 2500);
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer"
                      >
                        {copiedEmails ? <Check size={12} className="text-emerald-600" /> : <Mail size={12} />}
                        <span>
                          {copiedEmails
                            ? t('E-mailadressen gekopieerd!', 'Emails copied!')
                            : t(`Kopieer ${recipientEmails.length} e-mailadressen`, `Copy ${recipientEmails.length} emails`)}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Toggle individual staff list */}
                  <button
                    type="button"
                    onClick={() => setShowIndividualStaff(prev => !prev)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-orange-700 cursor-pointer"
                  >
                    <Users size={13} />
                    <span>
                      {t(
                        `Individueel versturen (${targetEmployees.length})`,
                        `Send individually (${targetEmployees.length})`
                      )}
                    </span>
                    {showIndividualStaff ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>

                {/* Expandable individual staff contact rows */}
                {showIndividualStaff && (
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1.5 max-h-48 overflow-y-auto">
                    {targetEmployees.map(emp => {
                      const hasPhone = Boolean(emp.phone && emp.phone.trim());
                      const hasEmail = Boolean(emp.email && emp.email.includes('@'));
                      const plainBody = effectiveMessage
                        .replace(/\*([^*]+)\*/g, '$1')
                        .replace(/_([^_]+)_/g, '$1');

                      return (
                        <div
                          key={emp.id}
                          className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-slate-800 truncate block">{emp.name}</span>
                            <span className="text-[10.5px] text-slate-500">
                              {getEmployeeDepartment(emp) === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
                              {emp.phone ? ` • ${emp.phone}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {hasPhone && (
                              <a
                                href={buildWhatsAppWebShareUrl(effectiveMessage, emp.phone)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-black text-[10.5px] transition"
                              >
                                WhatsApp
                              </a>
                            )}
                            {hasEmail && (
                              <a
                                href={`mailto:${encodeURIComponent(emp.email!)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(plainBody)}`}
                                className="px-2.5 py-1 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-900 font-black text-[10.5px] transition"
                              >
                                E-mail
                              </a>
                            )}
                            {!hasPhone && !hasEmail && (
                              <span className="text-[10px] text-slate-400 italic">
                                {t('Geen contactgegevens', 'No contact info')}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500 font-medium">
            {t(
              'Medewerkers kunnen via de link direct een open shift overnemen.',
              'Staff can claim any open shift directly via the link.'
            )}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs uppercase tracking-tight transition cursor-pointer"
          >
            {t('Sluiten', 'Close')}
          </button>
        </div>
      </div>
    </div>
  );
}
