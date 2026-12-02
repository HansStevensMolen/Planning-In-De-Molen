import React, { useMemo, useState } from 'react';
import { ManagerWorkLogEntry } from '../types';
import {
  Clock,
  Pause,
  Play,
  Plus,
  Edit3,
  Trash2,
  Download,
  Calendar,
  TrendingUp,
  CheckCircle2,
  X
} from 'lucide-react';
import { CURRENT_WEEK_NUMBER, getDateOfISOWeek } from '../utils/weekUtils';

interface ManagerAppTimeTrackerProps {
  logs: ManagerWorkLogEntry[];
  todayDateStr: string;
  isTimerPaused: boolean;
  isActivelyTracking: boolean;
  onTogglePause: () => void;
  onSaveLog: (entry: ManagerWorkLogEntry) => void;
  onDeleteLog: (logId: string) => void;
}

export function formatDurationCompact(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return `${hours}u ${mins.toString().padStart(2, '0')}m`;
  }
  if (mins > 0) {
    return `${mins}m ${remSec.toString().padStart(2, '0')}s`;
  }
  return `${remSec}s`;
}

export function formatDurationDetailed(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  return `${hours}u ${mins.toString().padStart(2, '0')}m ${remSec.toString().padStart(2, '0')}s`;
}

export function getLocalDateStr(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getISOWeekFromDate(dateStr: string): number {
  const parsed = new Date(`${dateStr}T12:00:00`);
  if (isNaN(parsed.getTime())) return CURRENT_WEEK_NUMBER;
  const target = new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

function formatDutchDateLabel(dateStr: string): string {
  const parsed = new Date(`${dateStr}T12:00:00`);
  if (isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('nl-BE', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export default function ManagerAppTimeTracker({
  logs,
  todayDateStr,
  isTimerPaused,
  isActivelyTracking,
  onTogglePause,
  onSaveLog,
  onDeleteLog
}: ManagerAppTimeTrackerProps) {
  const [editingEntry, setEditingEntry] = useState<{
    date: string;
    minutesInput: string;
    notes: string;
    existing?: ManagerWorkLogEntry;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const sortedLogs = useMemo(() => {
    return [...logs].sort((a, b) => b.date.localeCompare(a.date));
  }, [logs]);

  const todayEntry = useMemo(() => {
    return logs.find(l => l.date === todayDateStr) || null;
  }, [logs, todayDateStr]);

  const stats = useMemo(() => {
    const todaySeconds = todayEntry?.totalSeconds || 0;
    const currentWeekNumber = getISOWeekFromDate(todayDateStr);
    const weekSeconds = logs
      .filter(l => l.weekNumber === currentWeekNumber)
      .reduce((sum, l) => sum + (l.totalSeconds || 0), 0);
    const totalSecondsAll = logs.reduce((sum, l) => sum + (l.totalSeconds || 0), 0);
    const activeDays = logs.filter(l => l.totalSeconds > 0).length;
    const avgPerDaySeconds = activeDays > 0 ? Math.round(totalSecondsAll / activeDays) : 0;

    return {
      todaySeconds,
      weekSeconds,
      totalSecondsAll,
      activeDays,
      avgPerDaySeconds,
      currentWeekNumber
    };
  }, [logs, todayEntry, todayDateStr]);

  const showNotice = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const openManualModal = (entry?: ManagerWorkLogEntry) => {
    if (entry) {
      setEditingEntry({
        date: entry.date,
        minutesInput: String(Math.round(entry.totalSeconds / 60)),
        notes: entry.notes || '',
        existing: entry
      });
    } else {
      const existingToday = logs.find(l => l.date === todayDateStr);
      setEditingEntry({
        date: todayDateStr,
        minutesInput: existingToday ? String(Math.round(existingToday.totalSeconds / 60)) : '30',
        notes: existingToday?.notes || '',
        existing: existingToday
      });
    }
  };

  const handleSaveManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;

    const mins = parseFloat(editingEntry.minutesInput.replace(',', '.'));
    if (isNaN(mins) || mins < 0) return;

    const totalSeconds = Math.round(mins * 60);
    const dateStr = editingEntry.date;
    const weekNumber = getISOWeekFromDate(dateStr);
    const now = Date.now();
    const existing = editingEntry.existing || logs.find(l => l.date === dateStr);

    const payload: ManagerWorkLogEntry = {
      id: existing?.id || `mwl_${dateStr}`,
      date: dateStr,
      weekNumber,
      managerName: existing?.managerName || 'Hans Stevens',
      totalSeconds,
      sessionsCount: existing?.sessionsCount ? existing.sessionsCount : 1,
      firstActiveAt: existing?.firstActiveAt || now,
      lastActiveAt: now,
      notes: editingEntry.notes.trim() || undefined,
      updatedAt: now
    };

    onSaveLog(payload);
    setEditingEntry(null);
    showNotice(`Tijd voor ${formatDutchDateLabel(dateStr)} opgeslagen (${formatDurationCompact(totalSeconds)}).`);
  };

  const handleQuickAddMinutes = (addMins: number) => {
    const now = Date.now();
    const existing = todayEntry;
    const nextSeconds = (existing?.totalSeconds || 0) + addMins * 60;
    const payload: ManagerWorkLogEntry = {
      id: existing?.id || `mwl_${todayDateStr}`,
      date: todayDateStr,
      weekNumber: getISOWeekFromDate(todayDateStr),
      managerName: existing?.managerName || 'Hans Stevens',
      totalSeconds: nextSeconds,
      sessionsCount: existing?.sessionsCount || 1,
      firstActiveAt: existing?.firstActiveAt || now,
      lastActiveAt: now,
      notes: existing?.notes,
      updatedAt: now
    };
    onSaveLog(payload);
    showNotice(`+${addMins} minuten toegevoegd aan vandaag.`);
  };

  const handleExportCSV = () => {
    const headers = ['Datum', 'Weeknummer', 'Minuten', 'Uren (decimaal)', 'Geformatteerd', 'Sessies', 'Notitie'];
    const rows = sortedLogs.map(l => {
      const mins = Math.round(l.totalSeconds / 60);
      const decHours = (l.totalSeconds / 3600).toFixed(2);
      return [
        l.date,
        `W${l.weekNumber}`,
        mins,
        decHours,
        `"${formatDurationDetailed(l.totalSeconds)}"`,
        l.sessionsCount || 1,
        `"${(l.notes || '').replace(/"/g, '""')}"`
      ].join(';');
    });
    const csv = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `beheerder_apptijd_${todayDateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-3xl border-2 border-slate-200/90 shadow-sm p-4 sm:p-6 space-y-5 font-sans">
      {toastMsg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-950 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{toastMsg}</span>
          </span>
          <button type="button" onClick={() => setToastMsg(null)} className="p-1 text-emerald-700 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header + Live Timer Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shrink-0">
            <Clock size={21} className="stroke-[2.5]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-tight">
                Mijn App-Werktijd (Beheerder)
              </h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  isTimerPaused
                    ? 'bg-slate-100 text-slate-700 border-slate-300'
                    : isActivelyTracking
                    ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    : 'bg-amber-100 text-amber-900 border-amber-300'
                }`}
              >
                {isTimerPaused ? 'Gepauzeerd' : isActivelyTracking ? 'Timer Actief' : 'Stand-by'}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Telt automatisch terwijl je als beheerder actief bent in de app (pauzeert automatisch bij inactiviteit of sluiten).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              isTimerPaused
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
            }`}
          >
            {isTimerPaused ? <Play size={14} /> : <Pause size={14} />}
            <span>{isTimerPaused ? 'Hervat Timer' : 'Pauzeer Timer'}</span>
          </button>

          <button
            type="button"
            onClick={() => openManualModal()}
            className="min-h-[44px] px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus size={14} />
            <span>Tijd Toevoegen / Aanpassen</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="min-h-[44px] px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download size={14} />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-gradient-to-br from-orange-50 to-amber-50/70 p-4 rounded-2xl border border-orange-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-orange-900">
            Vandaag Actief
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {formatDurationDetailed(stats.todaySeconds)}
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleQuickAddMinutes(15)}
              className="px-2 py-1 rounded-lg bg-white hover:bg-orange-100 border border-orange-200 text-[10px] font-black text-orange-800 cursor-pointer"
            >
              +15m
            </button>
            <button
              type="button"
              onClick={() => handleQuickAddMinutes(30)}
              className="px-2 py-1 rounded-lg bg-white hover:bg-orange-100 border border-orange-200 text-[10px] font-black text-orange-800 cursor-pointer"
            >
              +30m
            </button>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-600">
            Deze Week (W{stats.currentWeekNumber})
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {formatDurationCompact(stats.weekSeconds)}
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">
            {(stats.weekSeconds / 3600).toFixed(2)} uur decimaal
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800">
            Totaal Alle Dagen
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-700 mt-1 tabular-nums">
            {formatDurationCompact(stats.totalSecondsAll)}
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">
            Over {stats.activeDays} {stats.activeDays === 1 ? 'dag' : 'dagen'}
          </div>
        </div>

        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-600">
            Gemiddeld per Dag
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums">
            {formatDurationCompact(stats.avgPerDaySeconds)}
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">
            Automatisch + handmatig
          </div>
        </div>
      </div>

      {/* History List: Mobile Cards (< md) & Desktop Table (md+) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black uppercase tracking-tight text-slate-800 flex items-center gap-1.5">
            <Calendar size={15} className="text-orange-500" />
            <span>Dagboek App-Werktijd</span>
          </h4>
          <span className="text-[11px] text-slate-500 font-medium">
            {sortedLogs.length} {sortedLogs.length === 1 ? 'dag' : 'dagen'} geregistreerd
          </span>
        </div>

        {sortedLogs.length === 0 ? (
          <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
            Nog geen app-werktijd opgeslagen. De timer start automatisch zodra je in het Beheerder-portaal werkt.
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="md:hidden space-y-2.5">
              {sortedLogs.map(log => {
                const isToday = log.date === todayDateStr;
                return (
                  <div
                    key={log.id}
                    className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                      isToday ? 'bg-orange-50/70 border-orange-300' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-900">
                          {formatDutchDateLabel(log.date)}
                        </span>
                        {isToday && (
                          <span className="px-1.5 py-0.5 bg-orange-500 text-white rounded text-[9px] font-black uppercase">
                            Vandaag
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 font-semibold flex items-center gap-2">
                        <span>Week {log.weekNumber}</span>
                        <span>•</span>
                        <span>{log.sessionsCount || 1} sessie(s)</span>
                      </div>
                      {log.notes && (
                        <p className="text-[11px] italic text-slate-600 truncate">{log.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-black text-slate-900 tabular-nums">
                        {formatDurationCompact(log.totalSeconds)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openManualModal(log)}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 hover:bg-orange-100 text-slate-700 flex items-center justify-center cursor-pointer"
                        title="Tijd bewerken"
                      >
                        <Edit3 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteLog(log.id)}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center cursor-pointer"
                        title="Verwijder dagrecord"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Datum</th>
                    <th className="py-3 px-3">Week</th>
                    <th className="py-3 px-3">Actieve Tijd</th>
                    <th className="py-3 px-3 text-right">Uren (dec.)</th>
                    <th className="py-3 px-3 text-center">Sessies</th>
                    <th className="py-3 px-3">Notitie</th>
                    <th className="py-3 px-4 text-right">Acties</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedLogs.map(log => {
                    const isToday = log.date === todayDateStr;
                    return (
                      <tr key={log.id} className={isToday ? 'bg-orange-50/40' : 'hover:bg-slate-50'}>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{formatDutchDateLabel(log.date)}</span>
                            {isToday && (
                              <span className="px-1.5 py-0.5 bg-orange-500 text-white rounded text-[9px] font-black uppercase">
                                Vandaag
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-600">W{log.weekNumber}</td>
                        <td className="py-3 px-3 font-mono font-black text-slate-900 tabular-nums">
                          {formatDurationDetailed(log.totalSeconds)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-700 tabular-nums">
                          {(log.totalSeconds / 3600).toFixed(2)} u
                        </td>
                        <td className="py-3 px-3 text-center text-slate-600 font-semibold">
                          {log.sessionsCount || 1}
                        </td>
                        <td className="py-3 px-3 text-slate-500 italic max-w-[220px] truncate">
                          {log.notes || '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openManualModal(log)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-orange-100 text-slate-700 cursor-pointer"
                              title="Bewerk tijd"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteLog(log.id)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                              title="Verwijder record"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Modal: Manual Time Adjustment / Add */}
      {editingEntry && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-orange-200 overflow-hidden animate-in fade-in duration-150 max-h-[92dvh] overflow-y-auto">
            <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-black uppercase tracking-tight">
                  App-Werktijd Aanpassen
                </h3>
                <p className="text-xs text-orange-100">
                  Voorbereidingstijd of correctie ingeven
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveManual} className="p-5 space-y-4 text-xs pb-safe">
              <div>
                <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                  Datum
                </label>
                <input
                  type="date"
                  required
                  value={editingEntry.date}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    const match = logs.find(l => l.date === nextDate);
                    setEditingEntry({
                      date: nextDate,
                      minutesInput: match ? String(Math.round(match.totalSeconds / 60)) : editingEntry.minutesInput,
                      notes: match?.notes || editingEntry.notes,
                      existing: match
                    });
                  }}
                  className="w-full min-h-[44px] border-2 border-slate-200 rounded-xl px-3 py-2 font-bold text-slate-800 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div>
                <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                  Totaal gewerkte minuten op deze dag
                </label>
                <input
                  type="number"
                  min="0"
                  max="1440"
                  step="1"
                  required
                  value={editingEntry.minutesInput}
                  onChange={(e) => setEditingEntry({ ...editingEntry, minutesInput: e.target.value })}
                  className="w-full min-h-[44px] border-2 border-orange-300 bg-orange-50/40 rounded-xl px-3 py-2 font-black text-slate-900 focus:outline-none focus:border-orange-500"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[15, 30, 45, 60, 90, 120].map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setEditingEntry({ ...editingEntry, minutesInput: String(preset) })}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-orange-100 text-slate-800 font-bold text-[11px] cursor-pointer"
                    >
                      {preset}m
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-black uppercase text-slate-600 mb-1 text-[10px]">
                  Notitie (Optioneel)
                </label>
                <input
                  type="text"
                  value={editingEntry.notes}
                  onChange={(e) => setEditingEntry({ ...editingEntry, notes: e.target.value })}
                  placeholder="Bijv. Weekrooster opgemaakt, uren nagekeken..."
                  className="w-full min-h-[44px] border-2 border-slate-200 rounded-xl px-3 py-2 font-medium text-slate-800 focus:outline-none focus:border-orange-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEntry(null)}
                  className="flex-1 min-h-[44px] py-2.5 border-2 border-slate-200 hover:bg-slate-50 text-slate-600 font-black uppercase rounded-xl transition cursor-pointer"
                >
                  Annuleren
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-black uppercase rounded-xl shadow-md transition cursor-pointer"
                >
                  Opslaan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
