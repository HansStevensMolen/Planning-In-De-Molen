import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  BellRing,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  MessageSquare,
  Mail,
  PenLine,
  Copy,
  Check,
  Bell,
  ExternalLink,
  Clock
} from 'lucide-react';
import { AppSettings, Department, Employee, EmployeeAvailability, Shift, WeekMeta } from '../types';
import {
  CURRENT_WEEK_NUMBER,
  SPECIAL_DAYS_WEEK_NUMBER,
  getEffectiveEmployeeAvailability,
  isWeekAvailabilityLocked
} from '../utils/weekUtils';
import {
  AppLanguage,
  formatShiftRangeDisplay,
  getDeptLabel,
  getLocalizedDayDateInfo,
  getLocalizedWeekLabel,
  getStatuutLabel
} from '../utils/i18n';
import { getEmployeeDepartment, getShiftDepartment } from '../utils/accessControl';
import { deduplicateEmployees, sortEmployeesByFirstName } from '../utils/employeeSortUtils';
import { getShareableAppUrl } from '../utils/notificationUtils';
import { buildWhatsAppWebShareUrl } from '../utils/whatsappNotificationUtils';

export type FollowUpTab = 'beschikbaarheid' | 'bevestigingen';

interface ManagerFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab: FollowUpTab;
  selectedWeek: number;
  nextOpenAvailWeek: number | null;
  activeWeeks: WeekMeta[];
  employees: Employee[];
  shifts: Shift[];
  availabilities: EmployeeAvailability[];
  appSettings?: AppSettings;
  initialDepartment?: Department | 'alles';
  isKitchenMode?: boolean;
  lang: AppLanguage;
  onOpenEnterAvailability: (emp: Employee, weekNumber: number) => void;
  onConfirmShifts: (shiftIds: string[]) => void;
  onRemindShifts: (shiftsToRemind: Shift[]) => void;
  onPostNotice?: (
    title: string,
    content: string,
    category: 'planning' | 'wijziging' | 'algemeen',
    department: Department | 'all'
  ) => void;
}

export default function ManagerFollowUpModal({
  isOpen,
  onClose,
  initialTab,
  selectedWeek,
  nextOpenAvailWeek,
  activeWeeks,
  employees,
  shifts,
  availabilities,
  appSettings,
  initialDepartment = 'alles',
  isKitchenMode = false,
  lang,
  onOpenEnterAvailability,
  onConfirmShifts,
  onRemindShifts,
  onPostNotice
}: ManagerFollowUpModalProps) {
  const t = (nl: string, en: string) => (lang === 'en' ? en : nl);

  const [activeTab, setActiveTab] = useState<FollowUpTab>(initialTab);
  const [availWeek, setAvailWeek] = useState<number>(nextOpenAvailWeek ?? selectedWeek);
  const [deptFilter, setDeptFilter] = useState<Department | 'alles'>(
    isKitchenMode ? 'keuken' : initialDepartment
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setAvailWeek(nextOpenAvailWeek ?? selectedWeek);
    setDeptFilter(isKitchenMode ? 'keuken' : initialDepartment);
    setToastMsg(null);
  }, [isOpen, initialTab, nextOpenAvailWeek, selectedWeek, initialDepartment, isKitchenMode]);

  const effectiveDept: Department | 'alles' = isKitchenMode ? 'keuken' : deptFilter;

  // All eligible staff for department filter
  const scopedStaff = useMemo(() => {
    const clean = deduplicateEmployees(employees).filter(
      e => e.id !== 'emp1' && e.id !== 'open_shift'
    );
    const byDept =
      effectiveDept === 'alles'
        ? clean
        : clean.filter(e => getEmployeeDepartment(e) === effectiveDept);
    return sortEmployeesByFirstName(byDept);
  }, [employees, effectiveDept]);

  // Open weeks available for availability check
  const openAvailWeeks = useMemo(
    () =>
      activeWeeks.filter(
        w =>
          w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER ||
          !isWeekAvailabilityLocked(w.weekNumber, CURRENT_WEEK_NUMBER, appSettings)
      ),
    [activeWeeks, appSettings]
  );

  // Missing availability staff for availWeek
  const missingAvailStaff = useMemo(
    () =>
      scopedStaff.filter(
        emp => !getEffectiveEmployeeAvailability(emp, availWeek, availabilities).availability
      ),
    [scopedStaff, availWeek, availabilities]
  );

  const submittedAvailCount = scopedStaff.length - missingAvailStaff.length;
  const availProgressPct =
    scopedStaff.length > 0 ? Math.round((submittedAvailCount / scopedStaff.length) * 100) : 100;

  // Published shifts in selectedWeek matching department
  const weekPublishedShifts = useMemo(
    () =>
      shifts.filter(s => {
        if ((s.weekNumber || CURRENT_WEEK_NUMBER) !== selectedWeek) return false;
        if (s.status !== 'published') return false;
        if (s.isOpenShift || s.employeeId === 'open_shift') return false;
        if (effectiveDept !== 'alles' && getShiftDepartment(s, employees) !== effectiveDept) {
          return false;
        }
        return true;
      }),
    [shifts, selectedWeek, effectiveDept, employees]
  );

  const unconfirmedShifts = useMemo(
    () => weekPublishedShifts.filter(s => !s.acknowledged),
    [weekPublishedShifts]
  );

  const confirmedCount = weekPublishedShifts.length - unconfirmedShifts.length;
  const confirmProgressPct =
    weekPublishedShifts.length > 0
      ? Math.round((confirmedCount / weekPublishedShifts.length) * 100)
      : 100;

  // Group unconfirmed shifts by employee
  const unconfirmedByEmployee = useMemo(() => {
    const map = new Map<string, { employee: Employee; shifts: Shift[] }>();
    unconfirmedShifts.forEach(sh => {
      const emp = employees.find(e => e.id === sh.employeeId);
      if (!emp) return;
      const existing = map.get(emp.id);
      if (existing) {
        existing.shifts.push(sh);
      } else {
        map.set(emp.id, { employee: emp, shifts: [sh] });
      }
    });
    return Array.from(map.values())
      .map(entry => ({
        ...entry,
        shifts: [...entry.shifts].sort((a, b) => a.day - b.day)
      }))
      .sort((a, b) => (a.employee.name || '').localeCompare(b.employee.name || '', 'nl'));
  }, [unconfirmedShifts, employees]);

  const getPortalLinkForEmp = (emp?: Employee) => {
    const base = getShareableAppUrl().replace(/\/$/, '').split('?')[0];
    const dept = emp ? getEmployeeDepartment(emp) : effectiveDept;
    if (dept === 'keuken') {
      return `${base}/?app=keuken&lang=en`;
    }
    return base;
  };

  const buildPersonalAvailMsg = (emp: Employee) => {
    const firstName = (emp.name || '').split(' ')[0] || emp.name;
    const isKitchenEmp = getEmployeeDepartment(emp) === 'keuken';
    const useEn = isKitchenEmp || lang === 'en';
    const wInfo = getLocalizedWeekLabel(availWeek, useEn ? 'en' : 'nl');
    const url = getPortalLinkForEmp(emp);
    if (isKitchenEmp) {
      return `Hi ${firstName},\nPlease send your days for ${wInfo.label} (${wInfo.dateRange}) here:\n${url}\nThanks, Hans`;
    }
    if (useEn) {
      return `Hi ${firstName}! 👋\n\nPlease submit your availability for ${wInfo.label} (${wInfo.dateRange}) here:\n👉 ${url}\n\nThanks!\nHans`;
    }
    return `Dag ${firstName}! 👋\n\nZou je jouw beschikbaarheid voor ${wInfo.label} (${wInfo.dateRange}) nog kunnen doorgeven in de In De Molen app?\n\n👉 ${url}\n\nAlvast bedankt!\nHans`;
  };

  const buildGroupAvailMsg = () => {
    const isKitchenScope = effectiveDept === 'keuken';
    const useEn = isKitchenScope || lang === 'en';
    const wInfo = getLocalizedWeekLabel(availWeek, useEn ? 'en' : 'nl');
    const names = missingAvailStaff.map(e => (e.name || '').split(' ')[0]).join(', ');
    const url = getPortalLinkForEmp();
    if (isKitchenScope) {
      return `Hi team,\nPlease send your days for ${wInfo.label}: ${names}.\n${url}\nThanks, Hans`;
    }
    if (useEn) {
      return `📅 *Reminder: Availability ${wInfo.label} (${wInfo.dateRange})*\n\nHi team! Please submit your availability: ${names}.\n👉 ${url}\n\nThanks!\nHans`;
    }
    return `📅 *Herinnering: Beschikbaarheid ${wInfo.label} (${wInfo.dateRange})*\n\nHallo team! We wachten nog op de beschikbaarheid van: ${names}.\n\nGeef je uren zo snel mogelijk door via de personeelsapp:\n👉 ${url}\n\nAlvast bedankt!\nHans`;
  };

  const buildPersonalConfirmMsg = (emp: Employee, empShifts: Shift[]) => {
    const firstName = (emp.name || '').split(' ')[0] || emp.name;
    const isKitchenEmp = getEmployeeDepartment(emp) === 'keuken';
    const useEn = isKitchenEmp || lang === 'en';
    const wInfo = getLocalizedWeekLabel(selectedWeek, useEn ? 'en' : 'nl');
    const url = getPortalLinkForEmp(emp);
    const shiftLines = empShifts
      .map(s => {
        const dInfo = getLocalizedDayDateInfo(selectedWeek, s.day, useEn ? 'en' : 'nl');
        const range = formatShiftRangeDisplay(
          s.startTime,
          s.endTime,
          useEn ? 'en' : 'nl',
          getShiftDepartment(s, employees)
        );
        return `• ${dInfo.dayNameShort} ${dInfo.shortDate}: ${range}`;
      })
      .join('\n');

    if (isKitchenEmp) {
      return `Hi ${firstName},\nYour shifts for ${wInfo.label}:\n${shiftLines}\n\nPlease tap Confirm here:\n${url}\nThanks, Hans`;
    }
    if (useEn) {
      return `Hi ${firstName},\nYour shift(s) for ${wInfo.label}:\n${shiftLines}\n\nPlease tap Confirm here:\n${url}\nThanks, Hans`;
    }
    return `Dag ${firstName}! 👋\n\nJe shift(en) voor ${wInfo.label} staan online. Kan je ze nog even op "Gezien" zetten in de app?\n\n${shiftLines}\n\n👉 ${url}\n\nBedankt!\nHans`;
  };

  const buildGroupConfirmMsg = () => {
    const isKitchenScope = effectiveDept === 'keuken';
    const useEn = isKitchenScope || lang === 'en';
    const wInfo = getLocalizedWeekLabel(selectedWeek, useEn ? 'en' : 'nl');
    const names = unconfirmedByEmployee.map(x => (x.employee.name || '').split(' ')[0]).join(', ');
    const url = getPortalLinkForEmp();
    if (isKitchenScope) {
      return `Hi team,\nPlease confirm your shifts for ${wInfo.label}: ${names}.\nTap Confirm here:\n${url}\nThanks, Hans`;
    }
    if (useEn) {
      return `Hi team,\nPlease confirm your shifts for ${wInfo.label}: ${names}.\nTap Confirm here:\n${url}\nThanks, Hans`;
    }
    return `✅ *Herinnering: Shiften bevestigen (${wInfo.label})*\n\nHallo team! Willen onderstaande collega's hun diensten voor ${wInfo.label} nog even bevestigen als "Gezien" in de app: ${names}?\n\n👉 ${url}\n\nAlvast bedankt!\nHans`;
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePostGroupAvailNotice = () => {
    if (!onPostNotice || missingAvailStaff.length === 0) return;
    const isKitchenScope = effectiveDept === 'keuken';
    const useEn = isKitchenScope || lang === 'en';
    const wInfo = getLocalizedWeekLabel(availWeek, useEn ? 'en' : 'nl');
    const title = isKitchenScope
      ? `Send availability: ${wInfo.label}`
      : useEn
        ? `📅 Reminder: Submit availability for ${wInfo.label}`
        : `📅 Herinnering: Beschikbaarheid doorgeven voor ${wInfo.label}`;
    const content = buildGroupAvailMsg().replace(/\*([^*]+)\*/g, '$1');
    onPostNotice(title, content, 'planning', effectiveDept === 'alles' ? 'all' : effectiveDept);
    showToast(
      t(
        `Groepsherinnering voor ${wInfo.label} geplaatst in de personeelsapp!`,
        `Group reminder for ${wInfo.label} posted to the staff portal!`
      )
    );
  };

  const handleRemindAllUnconfirmed = () => {
    if (unconfirmedShifts.length === 0) return;
    onRemindShifts(unconfirmedShifts);
    showToast(
      t(
        `Herinnering verstuurd voor ${unconfirmedShifts.length} niet-bevestigde dienst(en)!`,
        `Reminder sent for ${unconfirmedShifts.length} unconfirmed shift(s)!`
      )
    );
  };

  if (!isOpen) return null;

  const missingEmails = Array.from(
    new Set(
      missingAvailStaff
        .map(e => (e.email || '').trim())
        .filter(email => email.includes('@'))
    )
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200 cursor-pointer"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border-2 border-indigo-300 overflow-hidden text-left animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col cursor-default"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 text-white p-5 relative shrink-0 shadow-md">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition cursor-pointer"
            title={t('Sluiten', 'Close')}
          >
            <X size={18} />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shrink-0">
              <BellRing size={22} className="text-white" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-indigo-100 bg-white/20 px-2.5 py-0.5 rounded-full">
                {t('Snelle Opvolging', 'Quick Follow-Up')}
              </span>
              <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight mt-1 text-white">
                {t('Beschikbaarheden & Bevestigingen', 'Availability & Confirmations')}
              </h2>
            </div>
          </div>

          {/* Tabs */}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('beschikbaarheid')}
              className={`px-3 py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'beschikbaarheid'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <CalendarClock size={14} />
              <span>{t('Beschikbaarheid', 'Availability')}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  missingAvailStaff.length > 0
                    ? 'bg-rose-500 text-white'
                    : 'bg-emerald-500 text-white'
                }`}
              >
                {missingAvailStaff.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('bevestigingen')}
              className={`px-3 py-2.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-2 ${
                activeTab === 'bevestigingen'
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
            >
              <CheckCheck size={14} />
              <span>{t(`Bevestigingen W${selectedWeek}`, `Confirmations W${selectedWeek}`)}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  unconfirmedShifts.length > 0
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-500 text-white'
                }`}
              >
                {unconfirmedShifts.length}
              </span>
            </button>
          </div>
        </div>

        {/* Toast */}
        {toastMsg && (
          <div className="bg-emerald-50 border-b border-emerald-300 px-5 py-2.5 text-xs text-emerald-900 font-bold flex items-center gap-2 shrink-0">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Shared Dept Filter */}
          {!isKitchenMode && (
            <div className="flex items-center justify-between gap-2 flex-wrap bg-slate-50 px-3 py-2 rounded-2xl border border-slate-200">
              <span className="text-[10.5px] font-black uppercase text-slate-500">
                {t('Afdeling:', 'Department:')}
              </span>
              <div className="flex gap-1.5">
                {(['alles', 'zaal', 'keuken'] as const).map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDeptFilter(d)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-black transition cursor-pointer border ${
                      deptFilter === d
                        ? 'bg-indigo-600 text-white border-indigo-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {d === 'alles' ? t('Alles', 'All') : d === 'zaal' ? '🍽️ Zaal' : '🍳 Keuken'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* TAB 1: MISSING AVAILABILITY */}
          {activeTab === 'beschikbaarheid' && (
            <div className="space-y-4">
              {/* Week picker */}
              {openAvailWeeks.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10.5px] font-black uppercase text-slate-500 mr-1">
                    {t('Week:', 'Week:')}
                  </span>
                  {openAvailWeeks.map(w => (
                    <button
                      key={w.weekNumber}
                      type="button"
                      onClick={() => setAvailWeek(w.weekNumber)}
                      className={`px-2.5 py-1 rounded-xl text-xs font-black transition cursor-pointer border ${
                        availWeek === w.weekNumber
                          ? 'bg-orange-500 text-white border-orange-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-orange-50'
                      }`}
                    >
                      {w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER
                        ? `⭐ ${t('Speciale dagen', 'Special days')}`
                        : `W${w.weekNumber}`}
                    </button>
                  ))}
                </div>
              )}

              {/* Progress bar */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-slate-800">
                    {getLocalizedWeekLabel(availWeek, lang).label} — {submittedAvailCount}/{scopedStaff.length}{' '}
                    {t('ingediend', 'submitted')}
                  </span>
                  <span className="font-black text-indigo-700 tabular-nums">{availProgressPct}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      availProgressPct === 100 ? 'bg-emerald-500' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${availProgressPct}%` }}
                  />
                </div>
              </div>

              {missingAvailStaff.length === 0 ? (
                <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6 text-center space-y-1">
                  <CheckCircle2 size={28} className="text-emerald-600 mx-auto" />
                  <p className="text-sm font-black text-emerald-950">
                    {t('Iedereen heeft zijn beschikbaarheid doorgegeven!', 'Everyone has submitted their availability!')}
                  </p>
                  <p className="text-xs text-emerald-800">
                    {t('Je kan meteen starten met plannen.', 'You are ready to build the schedule.')}
                  </p>
                </div>
              ) : (
                <>
                  {/* Batch action buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {onPostNotice && (
                      <button
                        type="button"
                        onClick={handlePostGroupAvailNotice}
                        className="px-3 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                      >
                        <Bell size={14} />
                        <span>{t('Groepsmelding in app', 'Group in-app notice')}</span>
                      </button>
                    )}

                    <a
                      href={buildWhatsAppWebShareUrl(buildGroupAvailMsg())}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
                    >
                      <MessageSquare size={14} />
                      <span>{t('WhatsApp Groep', 'WhatsApp Group')}</span>
                      <ExternalLink size={11} className="opacity-80" />
                    </a>

                    {missingEmails.length > 0 ? (
                      <a
                        href={`mailto:?bcc=${encodeURIComponent(missingEmails.join(','))}&subject=${encodeURIComponent(
                          t(
                            `Herinnering beschikbaarheid ${getLocalizedWeekLabel(availWeek, lang).label}`,
                            `Availability reminder ${getLocalizedWeekLabel(availWeek, lang).label}`
                          )
                        )}&body=${encodeURIComponent(buildGroupAvailMsg().replace(/\*([^*]+)\*/g, '$1'))}`}
                        className="px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
                      >
                        <Mail size={14} />
                        <span>{t(`E-mail (${missingEmails.length} BCC)`, `Email (${missingEmails.length} BCC)`)}</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCopy(buildGroupAvailMsg(), 'grp_avail')}
                        className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-black text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        {copiedId === 'grp_avail' ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                        <span>{copiedId === 'grp_avail' ? t('Gekopieerd!', 'Copied!') : t('Kopieer tekst', 'Copy text')}</span>
                      </button>
                    )}
                  </div>

                  {/* Per-employee list */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-black uppercase text-slate-500">
                      {t('Nog niet ingediend', 'Still missing')} ({missingAvailStaff.length})
                    </div>
                    {missingAvailStaff.map(emp => {
                      const empDept = getEmployeeDepartment(emp);
                      const hasPhone = Boolean(emp.phone && emp.phone.trim());
                      const hasEmail = Boolean(emp.email && emp.email.includes('@'));
                      const personalMsg = buildPersonalAvailMsg(emp);

                      return (
                        <div
                          key={emp.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-3 rounded-2xl border border-slate-200 hover:border-indigo-300 transition"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="w-8 h-8 rounded-full text-white font-black text-xs flex items-center justify-center shrink-0"
                              style={{ backgroundColor: emp.color || '#ea580c' }}
                            >
                              {(emp.name || '').slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-900 truncate">{emp.name}</div>
                              <div className="text-[10.5px] text-slate-500 font-semibold">
                                {empDept === 'keuken' ? '🍳' : '🍽️'} {getDeptLabel(empDept, lang)} •{' '}
                                {getStatuutLabel(emp.statuut, lang)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                            {hasPhone && (
                              <a
                                href={buildWhatsAppWebShareUrl(personalMsg, emp.phone)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-black text-[11px] inline-flex items-center gap-1 transition"
                              >
                                <MessageSquare size={12} />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            {hasEmail && (
                              <a
                                href={`mailto:${encodeURIComponent(emp.email!)}?subject=${encodeURIComponent(
                                  t('Beschikbaarheid doorgeven — In De Molen', 'Submit availability — In De Molen')
                                )}&body=${encodeURIComponent(personalMsg)}`}
                                className="px-2.5 py-1.5 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-900 font-black text-[11px] inline-flex items-center gap-1 transition"
                              >
                                <Mail size={12} />
                                <span>E-mail</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenEnterAvailability(emp, availWeek);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-950 font-black text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                            >
                              <PenLine size={12} />
                              <span>{t('Zelf invullen', 'Fill in')}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: UNCONFIRMED SHIFTS */}
          {activeTab === 'bevestigingen' && (
            <div className="space-y-4">
              {/* Progress bar */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-black text-slate-800">
                    {getLocalizedWeekLabel(selectedWeek, lang).label} — {confirmedCount}/{weekPublishedShifts.length}{' '}
                    {t('diensten bevestigd', 'shifts confirmed')}
                  </span>
                  <span className="font-black text-emerald-700 tabular-nums">{confirmProgressPct}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      confirmProgressPct === 100 ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${confirmProgressPct}%` }}
                  />
                </div>
              </div>

              {unconfirmedByEmployee.length === 0 ? (
                <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6 text-center space-y-1">
                  <CheckCircle2 size={28} className="text-emerald-600 mx-auto" />
                  <p className="text-sm font-black text-emerald-950">
                    {weekPublishedShifts.length === 0
                      ? t(`Geen gepubliceerde diensten in Week ${selectedWeek}.`, `No published shifts in Week ${selectedWeek}.`)
                      : t('Alle gepubliceerde diensten zijn bevestigd!', 'All published shifts are confirmed!')}
                  </p>
                </div>
              ) : (
                <>
                  {/* Batch buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleRemindAllUnconfirmed}
                      className="px-3.5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                    >
                      <BellRing size={14} />
                      <span>
                        {t(
                          `Herinner iedereen in app (${unconfirmedShifts.length})`,
                          `Remind everyone in app (${unconfirmedShifts.length})`
                        )}
                      </span>
                    </button>

                    <a
                      href={buildWhatsAppWebShareUrl(buildGroupConfirmMsg())}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-xs transition"
                    >
                      <MessageSquare size={14} />
                      <span>{t('WhatsApp Groep Herinnering', 'WhatsApp Group Reminder')}</span>
                      <ExternalLink size={11} className="opacity-80" />
                    </a>
                  </div>

                  {/* Per-employee grouped cards */}
                  <div className="space-y-2.5">
                    {unconfirmedByEmployee.map(({ employee: emp, shifts: empShifts }) => {
                      const hasPhone = Boolean(emp.phone && emp.phone.trim());
                      const personalMsg = buildPersonalConfirmMsg(emp, empShifts);

                      return (
                        <div
                          key={emp.id}
                          className="bg-white p-3.5 rounded-2xl border-2 border-amber-200 space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="w-8 h-8 rounded-full text-white font-black text-xs flex items-center justify-center shrink-0"
                                style={{ backgroundColor: emp.color || '#ea580c' }}
                              >
                                {(emp.name || '').slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black text-slate-900 truncate">
                                  {emp.name}{' '}
                                  <span className="text-amber-700 font-bold">
                                    ({empShifts.length} {t('openstaand', 'pending')})
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                              {hasPhone && (
                                <a
                                  href={buildWhatsAppWebShareUrl(personalMsg, emp.phone)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-black text-[11px] inline-flex items-center gap-1 transition"
                                >
                                  <MessageSquare size={12} />
                                  <span>WhatsApp</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onRemindShifts(empShifts);
                                  showToast(
                                    t(
                                      `Herinnering gestuurd naar ${emp.name}.`,
                                      `Reminder sent to ${emp.name}.`
                                    )
                                  );
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-black text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                              >
                                <Bell size={12} />
                                <span>{t('Herinner', 'Remind')}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onConfirmShifts(empShifts.map(s => s.id));
                                  showToast(
                                    t(
                                      `Diensten van ${emp.name} gemarkeerd als bevestigd ✓`,
                                      `Shifts for ${emp.name} marked as confirmed ✓`
                                    )
                                  );
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[11px] inline-flex items-center gap-1 transition cursor-pointer"
                              >
                                <Check size={12} className="stroke-[3]" />
                                <span>{t('Bevestig', 'Confirm')}</span>
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                            {empShifts.map(s => {
                              const dInfo = getLocalizedDayDateInfo(selectedWeek, s.day, lang);
                              const dept = getShiftDepartment(s, employees);
                              return (
                                <span
                                  key={s.id}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-slate-800"
                                >
                                  <Clock size={10} className="text-amber-700" />
                                  <span>
                                    {dInfo.dayNameShort} {dInfo.shortDate}:{' '}
                                    {formatShiftRangeDisplay(s.startTime, s.endTime, lang, dept)}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end shrink-0">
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
