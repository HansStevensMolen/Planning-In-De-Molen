import React, { useState, useEffect } from 'react';
import { Employee, Shift, Department } from '../types';
import { 
  generateWhatsAppUrl, 
  generateWhatsAppMessageText,
  generateTeamWhatsAppSummary, 
  getShareableAppUrl,
  PUBLIC_APP_URL,
  generateMailtoUrl, 
  generateIcsCalendarContent, 
  downloadIcsFile,
  generateOutlookWebUrl,
  generateGoogleCalendarUrl,
  exportEmployeeToAppleCalendar,
  exportEmployeeToGoogleCalendarICS,
  exportEmployeeToOutlook
} from '../utils/notificationUtils';
import { 
  Send, 
  Calendar as CalendarIcon, 
  Mail, 
  MessageSquare, 
  Check, 
  Copy, 
  Download, 
  ExternalLink, 
  X, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  Smartphone,
  Share2,
  Users,
  Filter,
  CheckCheck,
  CheckSquare,
  Bell,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { sortEmployeesByFirstName } from '../utils/employeeSortUtils';
import { CURRENT_WEEK_NUMBER, getWeekMeta, getAutoActiveWeeks } from '../utils/weekUtils';
import { EmployeeAvailability, Notice, AppSettings } from '../types';
import { 
  checkUpcomingAvailabilityReminders, 
  generateAvailabilityReminderWhatsAppUrl,
  createAvailabilityReminderNotice,
  createGroupAvailabilityReminderNotice
} from '../utils/availabilityReminderUtils';

interface NotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  shifts: Shift[];
  weekNumber: number;
  availableWeeks?: number[];
  availabilities?: EmployeeAvailability[];
  appSettings?: AppSettings;
  onMarkNotified: (employeeIds: string[], type: 'email' | 'whatsapp' | 'both') => void;
  onPostNotice?: (notice: Omit<Notice, 'id' | 'date'>) => void;
  onUpdateAppSettings?: (settings: Partial<AppSettings>) => void;
  initialDepartment?: 'all' | Department;
}

export default function NotificationModal({
  isOpen,
  onClose,
  employees,
  shifts,
  weekNumber,
  availableWeeks,
  availabilities = [],
  appSettings,
  onMarkNotified,
  onPostNotice,
  onUpdateAppSettings,
  initialDepartment = 'all'
}: NotificationModalProps) {
  const [selectedWeek, setSelectedWeek] = useState<number>(weekNumber);
  const [activeTab, setActiveTab] = useState<'individual' | 'team_whatsapp' | 'outlook_calendar' | 'availability_reminders'>('individual');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>(initialDepartment);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [batchSuccessMessage, setBatchSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setSelectedWeek(weekNumber);
  }, [weekNumber]);

  useEffect(() => {
    if (isOpen) {
      setDeptFilter(initialDepartment);
    }
  }, [isOpen, initialDepartment]);

  if (!isOpen) return null;

  // Active weeks to pick from
  const activeWeeksMeta = getAutoActiveWeeks(CURRENT_WEEK_NUMBER, availableWeeks || [], shifts);
  const currentWeekMeta = getWeekMeta(selectedWeek);

  // Filter published shifts for selected week
  const publishedShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedWeek && s.status === 'published');
  
  // Get all employees that actually have at least 1 shift scheduled
  const scheduledEmployeeIds = Array.from(new Set(publishedShifts.map(s => s.employeeId)));
  const scheduledEmployees = employees.filter(e => scheduledEmployeeIds.includes(e.id));

  // Filter by selected department if needed
  const displayEmployees = sortEmployeesByFirstName(
    scheduledEmployees.filter(e => {
      if (deptFilter === 'all') return true;
      return (e.department || 'zaal') === deptFilter;
    })
  );

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2500);
  };

  const handleDownloadAllIcs = (calendarType: 'google' | 'apple' | 'outlook' | 'universal' = 'universal') => {
    // Generate combined .ics for all scheduled employees
    let combinedContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//In De Molen//Personeelsplanning//NL',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      `X-WR-CALNAME:Volledig Werkrooster In De Molen - Week ${selectedWeek}`
    ];

    displayEmployees.forEach(emp => {
      const singleIcs = generateIcsCalendarContent(emp, publishedShifts, selectedWeek);
      const eventsOnly = singleIcs.split('\r\n').filter(line => 
        !line.startsWith('BEGIN:VCALENDAR') && 
        !line.startsWith('VERSION:') && 
        !line.startsWith('PRODID:') && 
        !line.startsWith('CALSCALE:') && 
        !line.startsWith('METHOD:') && 
        !line.startsWith('X-WR-CALNAME:') && 
        !line.startsWith('END:VCALENDAR')
      );
      combinedContent.push(...eventsOnly);
    });

    combinedContent.push('END:VCALENDAR');
    const filename = calendarType === 'google'
      ? `InDeMolen_Google_Agenda_Week${selectedWeek}.ics`
      : calendarType === 'apple'
      ? `InDeMolen_Apple_Agenda_Week${selectedWeek}.ics`
      : calendarType === 'outlook'
      ? `InDeMolen_Outlook_Week${selectedWeek}.ics`
      : `InDeMolen_Rooster_Week${selectedWeek}_AlleMedewerkers.ics`;
    downloadIcsFile(filename, combinedContent.join('\r\n'));
  };

  const handleBatchNotify = (method: 'email' | 'whatsapp' | 'both') => {
    const ids = displayEmployees.map(e => e.id);
    onMarkNotified(ids, method);
    setBatchSuccessMessage(`Notificaties gemarkeerd als verzonden naar ${ids.length} medewerkers!`);
    setTimeout(() => setBatchSuccessMessage(null), 3500);
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 animate-[fadeIn_0.2s_ease-out] cursor-pointer"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border-2 border-orange-200 overflow-hidden my-4 text-left cursor-default"
      >
        
        {/* Header */}
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition cursor-pointer"
          >
            <X size={18} />
          </button>

          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shadow-inner">
              <Share2 size={24} className="text-white" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-orange-100">
                Communicatie & Notificatie Hub • Week {selectedWeek} ({currentWeekMeta.dateRange})
              </span>
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight">
                Personeel Informeren (WhatsApp, Google, Apple, Outlook & E-mail)
              </h2>
            </div>
          </div>
          <p className="text-xs text-orange-100 mt-2 max-w-2xl font-medium">
            Kies hieronder van welke week je de planning wilt verzenden. Laat medewerkers met één klik weten wanneer ze ingepland staan via WhatsApp, Google/Apple/Outlook Agenda of e-mail.
          </p>
        </div>

        {/* Week Selector Bar - Kies van welke week je de shiften stuurt */}
        <div className="bg-amber-50/90 border-b-2 border-amber-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
              <CalendarIcon size={14} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-black text-amber-950 uppercase tracking-tight">Kies de Week om te verzenden:</span>
                <span className="text-[11px] font-black text-amber-800 bg-amber-200/80 px-2 py-0.2 rounded-md border border-amber-300">
                  Week {selectedWeek}
                </span>
              </div>
              <p className="text-[11px] text-amber-900 font-medium">
                {currentWeekMeta.label} • {currentWeekMeta.dateRange} ({publishedShifts.length} gepubliceerde {publishedShifts.length === 1 ? 'shift' : 'shiften'})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeWeeksMeta.map(w => {
              const isSel = selectedWeek === w.weekNumber;
              const count = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === w.weekNumber && s.status === 'published').length;
              return (
                <button
                  key={w.weekNumber}
                  type="button"
                  onClick={() => setSelectedWeek(w.weekNumber)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                    isSel
                      ? 'bg-amber-600 text-white shadow-md ring-2 ring-amber-300 scale-[1.02]'
                      : 'bg-white text-slate-700 hover:bg-amber-100/70 border border-amber-200'
                  }`}
                >
                  <span>Week {w.weekNumber}</span>
                  <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${isSel ? 'bg-amber-800 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sub Navigation */}
        <div className="bg-orange-50/70 border-b border-orange-100 p-2 flex flex-wrap gap-2 justify-between items-center">
          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => setActiveTab('individual')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'individual'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-orange-100/50'
              }`}
            >
              <Smartphone size={14} />
              <span>Per Medewerker (WhatsApp & Mail)</span>
            </button>
            <button
              onClick={() => setActiveTab('team_whatsapp')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'team_whatsapp'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-orange-100/50'
              }`}
            >
              <MessageSquare size={14} />
              <span>WhatsApp Groepsbericht</span>
            </button>
            <button
              onClick={() => setActiveTab('outlook_calendar')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'outlook_calendar'
                  ? 'bg-orange-500 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-orange-100/50'
              }`}
            >
              <CalendarIcon size={14} />
              <span>Agenda (Google, Apple & Outlook)</span>
            </button>
            <button
              onClick={() => setActiveTab('availability_reminders')}
              className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'availability_reminders'
                  ? 'bg-amber-600 text-white shadow-sm ring-1 ring-amber-400'
                  : 'bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100 font-black'
              }`}
            >
              <Bell size={14} className={activeTab === 'availability_reminders' ? 'text-white' : 'text-amber-600'} />
              <span>Beschikbaarheid Herinneringen (Woensdag)</span>
            </button>
          </div>

          {/* Department filter */}
          <div className="flex items-center gap-1 text-xs">
            <Filter size={12} className="text-slate-400" />
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value as any)}
              className="bg-white border border-orange-200 rounded-xl px-2.5 py-1 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="all">Alle afdelingen ({scheduledEmployees.length})</option>
              <option value="zaal">🍽️ Zaal ({scheduledEmployees.filter(e => (e.department || 'zaal') === 'zaal').length})</option>
              <option value="keuken">🍳 Keuken ({scheduledEmployees.filter(e => e.department === 'keuken').length})</option>
            </select>
          </div>
        </div>

        {batchSuccessMessage && (
          <div className="bg-emerald-50 border-b border-emerald-200 text-emerald-800 px-6 py-2.5 text-xs font-extrabold flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>{batchSuccessMessage}</span>
          </div>
        )}

        {/* Tab 1: Per Medewerker overzicht */}
        {activeTab === 'individual' && (
          <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4">
            
            {/* Clickable link banner */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-lg">📱</span>
                <div>
                  <span className="font-extrabold text-emerald-950">Klikbare portaallink voor medewerkers:</span>
                  <span className="block font-mono text-[11px] text-emerald-700 select-all">{getShareableAppUrl()}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopy(getShareableAppUrl(), 'app_url')}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition shrink-0 cursor-pointer"
              >
                {copiedText === 'app_url' ? <Check size={13} className="text-white" /> : <Copy size={13} />}
                <span>{copiedText === 'app_url' ? 'Gekopieerd!' : 'Kopieer Link'}</span>
              </button>
            </div>

            {/* Quick Bulk Action bar */}
            <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-black uppercase tracking-tight text-amber-950">
                  ⚡ Snelle Batch Notificatie (Week {selectedWeek})
                </h4>
                <p className="text-[11px] text-amber-800 font-medium">
                  Markeer alle {displayEmployees.length} getoonde medewerkers als genotificeerd in het systeemlogboek:
                </p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleBatchNotify('both')}
                  className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-sm transition active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCheck size={14} />
                  <span>Notificeer Allen</span>
                </button>
              </div>
            </div>

            {/* List of employees */}
            <div className="space-y-2.5">
              {displayEmployees.length === 0 ? (
                <div className="text-center py-8 text-slate-400 font-bold text-xs">
                  Geen medewerkers ingepland voor Week {selectedWeek} ({deptFilter === 'all' ? 'alle afdelingen' : deptFilter}).
                </div>
              ) : (
                displayEmployees.map(emp => {
                  const empShifts = publishedShifts.filter(s => s.employeeId === emp.id);
                  const isAcknowledged = empShifts.length > 0 && empShifts.every(s => s.acknowledged);
                  const waUrl = generateWhatsAppUrl(emp, publishedShifts, selectedWeek, getShareableAppUrl());
                  const mailtoUrl = generateMailtoUrl(emp, publishedShifts, selectedWeek, getShareableAppUrl());
                  const isKitchen = emp.department === 'keuken';

                  return (
                    <div
                      key={emp.id}
                      className="bg-slate-50 hover:bg-orange-50/30 border border-slate-200 rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 transition"
                    >
                      <div className="flex items-center space-x-3 min-w-[200px]">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center font-black text-xs text-white uppercase shadow-sm border border-white"
                          style={{ backgroundColor: emp.color }}
                        >
                          {emp.name.split(' ').map(n => n[0]).join('')}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-xs text-slate-800">{emp.name}</span>
                            <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md ${
                              isKitchen ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                            }`}>
                              {isKitchen ? 'Keuken' : 'Zaal'}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                            <span>📞 {emp.phone || 'Geen nummer'}</span>
                            <span>✉️ {emp.email || 'Geen mail'}</span>
                          </div>
                        </div>
                      </div>

                      {/* Shifts info & status badge */}
                      <div className="flex items-center gap-3">
                        <div className="text-left md:text-right">
                          <span className="text-xs font-black text-orange-600 block">
                            {empShifts.length} dienst(en)
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {empShifts
                              .slice()
                              .sort((a, b) => Number(a.day) - Number(b.day))
                              .map(s => ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'][Number(s.day)])
                              .join(', ')}
                          </span>
                        </div>

                        <div>
                          {isAcknowledged ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <Check size={11} className="stroke-[3]" /> Akkoord
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock size={11} /> Te Bevestigen
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Direct action buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {/* WhatsApp button */}
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-sm active:scale-95"
                          title="Open WhatsApp chat met vooringevuld werkrooster en klikbare link"
                        >
                          <Smartphone size={13} />
                          <span>WhatsApp</span>
                        </a>

                        {/* Copy WhatsApp message button */}
                        <button
                          type="button"
                          onClick={() => {
                            const text = generateWhatsAppMessageText(emp, publishedShifts, selectedWeek, getShareableAppUrl());
                            handleCopy(text, emp.id);
                          }}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          title="Kopieer WhatsApp bericht inclusief klikbare link naar klembord"
                        >
                          {copiedText === emp.id ? <Check size={13} className="text-emerald-600 stroke-[3]" /> : <Copy size={13} />}
                          <span>{copiedText === emp.id ? 'Gekopieerd!' : 'Kopieer'}</span>
                        </button>

                        {/* Email button */}
                        <a
                          href={mailtoUrl}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-sm active:scale-95"
                          title="Open e-mail met vooringevuld rooster"
                        >
                          <Mail size={13} />
                          <span>E-mail</span>
                        </a>

                        {/* Calendar .ics download */}
                        <button
                          type="button"
                          onClick={() => {
                            const ics = generateIcsCalendarContent(emp, publishedShifts, selectedWeek);
                            downloadIcsFile(`InDeMolen_${emp.name.replace(/\s+/g, '_')}_Week${selectedWeek}.ics`, ics);
                          }}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          title="Download kalenderbestand (.ics) - compatibel met Google Agenda, Apple Agenda en Outlook"
                        >
                          <Download size={13} />
                          <span className="hidden sm:inline">Agenda (.ics)</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
        )}

        {/* Tab 2: WhatsApp Team Group message */}
        {activeTab === 'team_whatsapp' && (
          <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase text-slate-700">
                  Kies afdeling voor groepsbericht:
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDeptFilter('zaal')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      deptFilter === 'zaal' ? 'bg-orange-500 text-white' : 'bg-white text-slate-600 border'
                    }`}
                  >
                    🍽️ Zaal Groep
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeptFilter('keuken')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      deptFilter === 'keuken' ? 'bg-orange-500 text-white' : 'bg-white text-slate-600 border'
                    }`}
                  >
                    🍳 Keuken Groep
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeptFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      deptFilter === 'all' ? 'bg-orange-500 text-white' : 'bg-white text-slate-600 border'
                    }`}
                  >
                    Alles Samen
                  </button>
                </div>
              </div>

              {/* Message preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed shadow-inner max-h-72 overflow-y-auto">
                {generateTeamWhatsAppSummary(
                  employees,
                  publishedShifts,
                  selectedWeek,
                  deptFilter === 'all' ? 'alles' : deptFilter,
                  getShareableAppUrl()
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-[11px] text-slate-500">
                  💡 Tip: Kopieer dit bericht en plak het direct in jullie WhatsApp team-groep! Bevat de klikbare app link.
                </p>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const msg = generateTeamWhatsAppSummary(
                        employees,
                        publishedShifts,
                        selectedWeek,
                        deptFilter === 'all' ? 'alles' : deptFilter,
                        getShareableAppUrl()
                      );
                      handleCopy(msg, 'team_msg');
                    }}
                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-md transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    {copiedText === 'team_msg' ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedText === 'team_msg' ? 'Gekopieerd!' : 'Kopieer voor WhatsApp'}</span>
                  </button>

                  <a
                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                      generateTeamWhatsAppSummary(
                        employees,
                        publishedShifts,
                        selectedWeek,
                        deptFilter === 'all' ? 'alles' : deptFilter,
                        getShareableAppUrl()
                      )
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-md transition flex items-center gap-1.5"
                  >
                    <ExternalLink size={14} />
                    <span>Open in WhatsApp</span>
                  </a>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Tab 3: Calendar Integrations (Google, Apple & Outlook) */}
        {activeTab === 'outlook_calendar' && (
          <div className="p-6 max-h-[60vh] overflow-y-auto space-y-5">
            
            {/* Intro banner */}
            <div className="bg-gradient-to-r from-orange-50 via-amber-50 to-blue-50 border-2 border-orange-200 rounded-2xl p-5">
              <div className="flex items-center space-x-3 text-slate-800">
                <CalendarIcon size={26} className="text-orange-600 shrink-0" />
                <div>
                  <h4 className="font-extrabold text-sm uppercase tracking-tight text-slate-900">Agenda Koppelingen: Google Agenda, Apple Agenda & Outlook</h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Alle werkdiensten van Eet-staminée In De Molen worden geëxporteerd via het universele <strong>.ics (iCalendar)</strong> formaat. Dit formaat wordt native ondersteund door zowel <strong>Google Agenda (Gmail)</strong>, <strong>Apple Agenda (iOS & Mac)</strong> als <strong>Microsoft Outlook</strong>.
                  </p>
                </div>
              </div>
            </div>

            {/* 3 Dedicated Calendar Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Card 1: Google Agenda (Gmail) */}
              <div className="bg-white border-2 border-red-100 hover:border-red-300 rounded-2xl p-4.5 shadow-sm space-y-3 text-left transition flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🔴</span>
                      <h5 className="text-xs font-black uppercase text-slate-900 tracking-tight">Google Agenda (Gmail)</h5>
                    </div>
                    <span className="text-[9px] font-bold bg-red-50 text-red-700 px-2 py-0.5 rounded-full border border-red-200">Gmail / Android</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Importeer alle shifts in je Google Agenda. Zichtbaar op Android, iPhone (Google Calendar app) en browser.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadAllIcs('google')}
                    className="w-full px-3 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Download size={14} />
                    <span>Download voor Google Agenda</span>
                  </button>

                  <a
                    href="https://calendar.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="w-full px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-[11px] font-bold tracking-tight transition flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={13} />
                    <span>Open Google Agenda Web</span>
                  </a>
                </div>
              </div>

              {/* Card 2: Apple Agenda (iPhone / iPad / Mac) */}
              <div className="bg-white border-2 border-slate-200 hover:border-slate-400 rounded-2xl p-4.5 shadow-sm space-y-3 text-left transition flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🍏</span>
                      <h5 className="text-xs font-black uppercase text-slate-900 tracking-tight">Apple Agenda</h5>
                    </div>
                    <span className="text-[9px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-300">iPhone / Mac</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Op iPhone, iPad of Mac opent dit bestand direct de native Apple Agenda app met automatische herinneringen 1 uur vooraf.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadAllIcs('apple')}
                    className="w-full px-3 py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Download size={14} />
                    <span>Download voor Apple Agenda</span>
                  </button>
                  <div className="text-[10px] text-slate-400 font-medium text-center">
                    Tik op iPhone/Mac op "Voeg alle toe"
                  </div>
                </div>
              </div>

              {/* Card 3: Microsoft Outlook */}
              <div className="bg-white border-2 border-blue-100 hover:border-blue-300 rounded-2xl p-4.5 shadow-sm space-y-3 text-left transition flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">🔷</span>
                      <h5 className="text-xs font-black uppercase text-slate-900 tracking-tight">Microsoft Outlook</h5>
                    </div>
                    <span className="text-[9px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200">Outlook 365</span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Geschikt voor Outlook desktop, Outlook voor Mac en Outlook Web. Synchroniseert shifts direct naar je agenda.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadAllIcs('outlook')}
                    className="w-full px-3 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Download size={14} />
                    <span>Download voor Outlook</span>
                  </button>

                  <a
                    href="https://outlook.live.com/calendar/"
                    target="_blank"
                    rel="noreferrer"
                    className="w-full px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-[11px] font-bold tracking-tight transition flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink size={13} />
                    <span>Open Outlook Web Agenda</span>
                  </a>
                </div>
              </div>

            </div>

            {/* Instruction block for Staff & Manager */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-left">
              <h5 className="text-xs font-black text-slate-800 uppercase tracking-tight">Hoe werkt de agenda koppeling voor medewerkers?</h5>
              <ul className="text-xs text-slate-600 space-y-2 font-medium">
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 font-bold">1.</span>
                  <span>Medewerkers kunnen in hun <strong>Personeelsportaal</strong> met 1 klik hun persoonlijke diensten exporteren naar <strong>Google Agenda</strong>, <strong>Apple Agenda</strong> of <strong>Outlook</strong>.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 font-bold">2.</span>
                  <span>Op <strong>Apple apparaten (iPhone/Mac)</strong> opent het bestand automatisch de ingebouwde Agenda-app.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 font-bold">3.</span>
                  <span>Voor <strong>Google Agenda (Gmail)</strong> kunnen medewerkers een individuele shift direct openen in Google Calendar of het volledige weekbestand importeren.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-orange-500 font-bold">4.</span>
                  <span>Elke shift bevat de afdeling (Zaal/Keuken), start- en eindtijd, restaurantlocatie en een <strong>automatische herinnering 1 uur vooraf</strong>.</span>
                </li>
              </ul>
            </div>

          </div>
        )}

        {/* 4. BESCHIKBAARHEID HERINNERINGEN (WOENSDAG - 2 WEKEN VOORAF) */}
        {activeTab === 'availability_reminders' && (() => {
          const reminderCheck = checkUpcomingAvailabilityReminders(employees, availabilities, appSettings);
          const {
            targetWeekNumber,
            targetWeekMeta,
            isReminderDay,
            reminderDayName,
            missingEmployees,
            submittedEmployees,
            alreadyRunToday,
            lastRunDate
          } = reminderCheck;

          const handleSendSingleReminder = (emp: Employee) => {
            if (onPostNotice) {
              const notice = createAvailabilityReminderNotice(emp, targetWeekNumber);
              onPostNotice(notice);
            }
            setBatchSuccessMessage(`🔔 Notificatie geplaatst voor ${emp.name} voor Week ${targetWeekNumber}!`);
            setTimeout(() => setBatchSuccessMessage(null), 3500);
          };

          const handleSendAllMissingReminders = () => {
            if (missingEmployees.length === 0) return;

            // 1. Post group notice
            if (onPostNotice) {
              const groupNotice = createGroupAvailabilityReminderNotice(
                missingEmployees.length,
                targetWeekNumber,
                'Hans Stevens',
                deptFilter === 'keuken' ? 'keuken' : deptFilter === 'zaal' ? 'zaal' : 'all'
              );
              onPostNotice(groupNotice);

              // 2. Post personal notices to each missing employee
              missingEmployees.forEach(emp => {
                const singleNotice = createAvailabilityReminderNotice(emp, targetWeekNumber);
                onPostNotice(singleNotice);
              });
            }

            // 3. Mark in AppSettings that it has run today
            const todayStr = new Date().toISOString().split('T')[0];
            if (onUpdateAppSettings) {
              onUpdateAppSettings({
                lastAutoReminderRunDate: todayStr,
                lastAutoReminderSentCount: missingEmployees.length,
                lastAutoReminderTimestamp: Date.now()
              });
            }

            setBatchSuccessMessage(`✅ Herinneringsnotificaties succesvol verzonden naar alle ${missingEmployees.length} medewerkers voor Week ${targetWeekNumber}!`);
            setTimeout(() => setBatchSuccessMessage(null), 4000);
          };

          return (
            <div className="p-6 space-y-5 text-left max-h-[68vh] overflow-y-auto">
              
              {/* Info banner explaining the 2-week Wednesday schedule rule */}
              <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100/70 border-2 border-amber-300 rounded-3xl p-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-600 text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
                      📅
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black uppercase tracking-tight text-amber-950">
                          Automatische Beschikbaarheids-Herinnering
                        </span>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                          2 Weken Vooraf (Elke {reminderDayName})
                        </span>
                      </div>
                      <h4 className="text-base font-black text-slate-900 mt-0.5">
                        Planning wordt 2 weken vooraf op woensdag opgesteld: <span className="text-orange-600">Week {targetWeekNumber} ({targetWeekMeta.dateRange})</span>
                      </h4>
                      <p className="text-xs text-slate-600 font-medium mt-1">
                        Medewerkers die hun beschikbaarheid voor Week {targetWeekNumber} nog niet hebben ingevuld ontvangen automatisch een melding op het personeelsportaal en WhatsApp-koppeling.
                      </p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-end gap-1.5 shrink-0">
                    <span className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-xl border ${
                      isReminderDay 
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300' 
                        : 'bg-slate-100 text-slate-700 border-slate-300'
                    }`}>
                      {isReminderDay ? `🎯 Vandaag is ${reminderDayName}! (Planningsdag)` : `Vandaag: ${new Date().toLocaleDateString('nl-BE', { weekday: 'long' })}`}
                    </span>
                    {alreadyRunToday && (
                      <span className="text-[10px] text-emerald-700 font-bold bg-white px-2 py-0.5 rounded-lg border border-emerald-200">
                        ✓ Vandaag al uitgevoerd ({lastRunDate})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Statistics & Quick Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-2xl border-2 border-slate-200 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wide text-slate-500">Doelweek planning</div>
                  <div className="text-2xl font-black text-slate-800 mt-1">Week {targetWeekNumber}</div>
                  <div className="text-[11px] font-bold text-slate-600 truncate mt-0.5">{targetWeekMeta.dateRange}</div>
                </div>

                <div className="bg-rose-50/70 p-4 rounded-2xl border-2 border-rose-200 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wide text-rose-700">Nog Niet Ingevuld</div>
                  <div className="text-2xl font-black text-rose-900 mt-1">{missingEmployees.length} <span className="text-xs font-semibold">collega's</span></div>
                  <div className="text-[11px] font-bold text-rose-700 truncate mt-0.5">Vereisen herinneringsnotificatie</div>
                </div>

                <div className="bg-emerald-50/70 p-4 rounded-2xl border-2 border-emerald-200 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wide text-emerald-700">Al Ingevuld</div>
                  <div className="text-2xl font-black text-emerald-900 mt-1">{submittedEmployees.length} <span className="text-xs font-semibold">collega's</span></div>
                  <div className="text-[11px] font-bold text-emerald-700 truncate mt-0.5">Klaar voor inplanning</div>
                </div>
              </div>

              {/* Batch reminder action button */}
              {missingEmployees.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border-2 border-orange-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h5 className="text-xs font-black uppercase text-slate-800 tracking-tight">
                      Herinner alle {missingEmployees.length} openstaande collega's tegelijk
                    </h5>
                    <p className="text-xs text-slate-500">
                      Plaatst direct een officiële oproep op het medewerkersprikbord én een gerichte notificatie naar elke medewerker.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendAllMissingReminders}
                    className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Bell size={14} className="stroke-[2.5]" />
                    <span>Verstuur Herinnering naar Allen ({missingEmployees.length})</span>
                  </button>
                </div>
              )}

              {/* List of missing employees */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-black uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                    <AlertTriangle size={13} className="text-amber-500" />
                    <span>Medewerkers die nog moeten invullen voor Week {targetWeekNumber} ({missingEmployees.length})</span>
                  </h5>
                </div>

                {missingEmployees.length === 0 ? (
                  <div className="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-6 text-center text-emerald-900">
                    <p className="text-base font-black">🎉 Geweldig nieuws!</p>
                    <p className="text-xs font-medium mt-1">
                      Alle medewerkers hebben hun beschikbaarheid voor Week {targetWeekNumber} reeds ingevuld of hebben een vaste wekelijkse herhaling.
                    </p>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border-2 border-slate-200 overflow-hidden divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {missingEmployees.map(emp => {
                      const waUrl = generateAvailabilityReminderWhatsAppUrl(emp, targetWeekNumber);
                      return (
                        <div key={emp.id} className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-slate-50 transition">
                          <div className="flex items-center gap-3 min-w-0">
                            <div 
                              className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-2xs"
                              style={{ backgroundColor: emp.color }}
                            >
                              {emp.name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-xs text-slate-900 truncate">{emp.name}</span>
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-slate-100 text-slate-700">
                                  {emp.statuut}
                                </span>
                                <span className="text-[10px] font-bold text-slate-400 capitalize">
                                  {emp.department}
                                </span>
                              </div>
                              <p className="text-[11px] text-rose-600 font-semibold mt-0.5">
                                Nog geen opgave ontvangen voor Week {targetWeekNumber}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                            <button
                              type="button"
                              onClick={() => handleSendSingleReminder(emp)}
                              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1 transition active:scale-95 cursor-pointer"
                              title="Plaats notificatie op personeelsportaal"
                            >
                              <Bell size={12} className="text-amber-600" />
                              <span>Portaal Notificatie</span>
                            </button>

                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1 transition active:scale-95 shadow-2xs"
                              title="Stuur directe WhatsApp herinnering"
                            >
                              <MessageSquare size={12} />
                              <span>WhatsApp</span>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

            </div>
          );
        })()}

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-bold">
            Eet-staminée In De Molen • Notificatiesysteem
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold uppercase transition cursor-pointer"
          >
            Sluiten
          </button>
        </div>

      </div>
    </div>
  );
}
