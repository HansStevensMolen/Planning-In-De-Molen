import React from 'react';
import {
  CheckCircle2,
  X,
  Calendar,
  Clock,
  Sparkles,
  Printer,
  ShieldCheck,
  User,
  Coffee,
  Utensils
} from 'lucide-react';
import { Employee, DayAvailability } from '../types';
import { getDayDateInfo, getWeekMeta, isSpecialDaysWeek } from '../utils/weekUtils';
import { formatDutchDateTime } from '../services/firebase';
import { formatShiftRangeDisplay } from '../utils/i18n';
import { useLanguage } from '../contexts/LanguageContext';

const DAYS_OF_WEEK_NL = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
const DAYS_OF_WEEK_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export interface StaffAvailabilityConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: Employee;
  weekNumber: number;
  days: DayAvailability[];
  submittedAt?: number;
  isRecurring?: boolean;
  notes?: string;
}

export default function StaffAvailabilityConfirmationModal({
  isOpen,
  onClose,
  employee,
  weekNumber,
  days,
  submittedAt = Date.now(),
  isRecurring = false,
  notes
}: StaffAvailabilityConfirmationModalProps) {
  const { lang } = useLanguage();
  if (!isOpen) return null;

  const isKitchenEmp = employee.department === 'keuken';
  const useEn = isKitchenEmp || lang === 'en';
  const firstName = (employee.name || '').split(' ')[0] || employee.name;
  const weekMeta = getWeekMeta(weekNumber);
  const isSpecial = isSpecialDaysWeek(weekNumber);

  // Statistics
  const availableCount = days.filter(d => d.status === 'available').length;
  const preferredCount = days.filter(d => d.status === 'preferred').length;
  const unavailableCount = days.filter(d => d.status === 'unavailable').length;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/65 backdrop-blur-xs font-sans overflow-y-auto animate-in fade-in duration-150">
      <div 
        className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full border-2 border-emerald-300 overflow-hidden text-left flex flex-col my-auto max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Emerald Celebration Banner */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white p-5 sm:p-6 shrink-0 flex items-start justify-between gap-3 border-b-2 border-emerald-400/40">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white text-emerald-700 flex items-center justify-center font-black shadow-lg shrink-0">
              <CheckCircle2 size={28} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30">
                  {isRecurring ? (useEn ? 'Weekly schedule' : 'Vaste Beschikbaarheid 🔁') : `Week ${weekNumber}`}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-800/80 text-emerald-100">
                  {useEn ? '✓ Saved' : '✓ Veilig Opgeslagen'}
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white uppercase tracking-tight mt-1">
                {useEn ? 'Availability Saved!' : 'Beschikbaarheid Bevestigd!'}
              </h3>
              <p className="text-xs text-emerald-100 font-medium mt-0.5">
                {isRecurring
                  ? (useEn ? 'Your weekly availability is saved.' : 'Jouw vaste wekelijkse beschikbaarheid is succesvol bijgewerkt')
                  : weekMeta?.dateRange || `Week ${weekNumber}`
                }
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white p-2 rounded-xl hover:bg-white/10 transition cursor-pointer shrink-0"
            title={useEn ? 'Close' : 'Sluiten'}
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto leading-relaxed text-xs text-slate-800 pr-2">
          
          {/* Employee & Submission Details Card */}
          <div className="bg-gradient-to-r from-emerald-50/80 via-teal-50/50 to-orange-50/30 p-3.5 sm:p-4 rounded-2xl border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center shadow-xs">
                {employee.name.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black text-sm text-slate-900">{employee.name}</span>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.2 bg-emerald-100 text-emerald-900 border border-emerald-200 rounded-md flex items-center gap-1">
                    {employee.department === 'keuken' ? <Utensils size={10} /> : <Coffee size={10} />}
                    <span>{employee.department === 'keuken' ? (useEn ? 'Kitchen' : 'Keuken') : (useEn ? 'Floor' : 'Zaal')}</span>
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-medium mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <Clock size={12} className="text-emerald-600" />
                  <span>{useEn ? 'Saved:' : 'Ingediend op:'} <strong>{formatDutchDateTime(submittedAt)}</strong></span>
                </div>
              </div>
            </div>

            {/* Quick counters */}
            <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-auto flex-wrap">
              <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-950 font-black text-[11px] border border-emerald-300">
                🟢 {availableCount}x {useEn ? 'Available' : 'Beschikbaar'}
              </span>
              {preferredCount > 0 && (
                <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-950 font-black text-[11px] border border-amber-300">
                  ⭐ {preferredCount}x {useEn ? 'Preferred' : 'Voorkeur'}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-950 font-black text-[11px] border border-rose-300">
                🔴 {unavailableCount}x {useEn ? 'Off' : 'Niet'}
              </span>
            </div>
          </div>

          {/* Day by Day Overview Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-xs uppercase tracking-tight text-slate-900 flex items-center gap-1.5">
                <Calendar size={14} className="text-emerald-600" />
                <span>{useEn ? 'Your days:' : 'Overzicht van jouw ingevulde dagen:'}</span>
              </h4>
              <span className="text-[10.5px] text-slate-500 font-bold">
                {isRecurring
                  ? (useEn ? 'Weekly' : 'Wekelijks vast schema')
                  : (useEn ? `Week ${weekNumber}` : `Maandag t/m Zondag (Week ${weekNumber})`)}
              </span>
            </div>

            {/* Day list cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[...days].sort((a, b) => a.day - b.day).map((dayItem) => {
                const dayIdx = dayItem.day;
                const dayDateInfo = getDayDateInfo(weekNumber, dayIdx);
                const dayNames = useEn ? DAYS_OF_WEEK_EN : DAYS_OF_WEEK_NL;
                const dayName = isSpecial
                  ? dayDateInfo.dayNameFull
                  : (dayNames[dayIdx] || dayDateInfo.dayNameFull || `${useEn ? 'Day' : 'Dag'} ${dayIdx + 1}`);
                
                const isAvailable = dayItem.status === 'available';
                const isPreferred = dayItem.status === 'preferred';
                const isUnavailable = dayItem.status === 'unavailable';

                return (
                  <div
                    key={dayIdx}
                    className={`p-3 rounded-2xl border-2 transition duration-150 flex flex-col justify-between gap-1.5 ${
                      isPreferred
                        ? 'bg-amber-50/60 border-amber-300 text-amber-950'
                        : isAvailable
                        ? 'bg-emerald-50/60 border-emerald-250 text-emerald-950'
                        : 'bg-slate-50/80 border-slate-200 text-slate-500 opacity-90'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-xs text-slate-900 uppercase tracking-tight">
                            {dayName}
                          </span>
                          {!isRecurring && (
                            <span className="text-[10.5px] font-bold text-slate-500">
                              ({dayDateInfo.shortDate})
                            </span>
                          )}
                        </div>

                        {/* Time or Status badge */}
                        <div className="mt-1 flex items-center gap-1 flex-wrap">
                          {isUnavailable ? (
                            <span className="px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-tight bg-rose-100 text-rose-800 border border-rose-200">
                              {useEn ? '🔴 Not available' : '🔴 Niet beschikbaar'}
                            </span>
                          ) : (
                            <span className={`px-2 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-tight border flex items-center gap-1 ${
                              isPreferred 
                                ? 'bg-amber-100 text-amber-900 border-amber-300' 
                                : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            }`}>
                              <span>{isPreferred ? (useEn ? '⭐ Preferred:' : '⭐ Voorkeur:') : (useEn ? '🟢 Available:' : '🟢 Beschikbaar:')}</span>
                              <strong className="font-extrabold">
                                {formatShiftRangeDisplay(
                                  dayItem.startTime || 'Open',
                                  dayItem.endTime || (employee.department === 'keuken' ? '' : 'Sluit'),
                                  useEn ? 'en' : 'nl',
                                  employee.department || 'zaal'
                                )}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-black">
                        {isPreferred ? '⭐' : isAvailable ? '✓' : '✕'}
                      </div>
                    </div>

                    {/* Day note if entered */}
                    {dayItem.notes && dayItem.notes.trim().length > 0 && (
                      <div className="pt-1 border-t border-dashed border-slate-200/80 text-[10.5px] italic text-slate-600 flex items-start gap-1">
                        <span className="font-bold text-slate-500 not-italic">{useEn ? 'Note:' : 'Opmerking:'}</span>
                        <span>"{dayItem.notes}"</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* General Notes if any */}
          {notes && notes.trim().length > 0 && (
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
              <span className="font-black text-slate-700 block uppercase tracking-tight mb-0.5">
                {useEn ? '📝 Your note:' : '📝 Jouw Algemene Toelichting:'}
              </span>
              <p className="text-slate-800 font-medium italic">
                "{notes}"
              </p>
            </div>
          )}

          {/* Reassurance Note */}
          <div className="bg-emerald-50/80 p-3.5 rounded-2xl border border-emerald-200 flex items-start gap-2.5 text-emerald-950">
            <ShieldCheck size={18} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              {useEn ? (
                <p className="text-xs text-emerald-900 font-semibold leading-relaxed">
                  Thanks {firstName}! Hans received your availability.
                </p>
              ) : (
                <>
                  <span className="font-black text-[11px] uppercase tracking-tight block">
                    Zekerheid &amp; Vervolgstappen
                  </span>
                  <p className="text-[11px] text-emerald-900 font-medium leading-relaxed">
                    Beheerder Hans Stevens heeft jouw ingediende beschikbaarheid direct ontvangen in het planningsysteem van Café In De Molen. Zodra het definitieve rooster is opgesteld en gepubliceerd, ontvang je automatisch bericht.
                  </p>
                  <p className="text-[10px] text-emerald-800/80 font-bold pt-1">
                    ℹ️ Deze melding is eenmalig bevestigd. Je kunt je ingevulde dagen op elk moment opnieuw raadplegen via de knop 'Bekijk Ingevulde Dagen 📋' in jouw portaal.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 bg-slate-50/60 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3">
          {!isKitchenEmp ? (
            <button
              type="button"
              onClick={handlePrint}
              className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              title={useEn ? 'Print' : 'Druk deze bevestiging af of sla op als PDF'}
            >
              <Printer size={14} />
              <span>{useEn ? 'Print' : 'Afdrukken / Bewaren'}</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-8 py-2.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 size={15} />
            <span>{useEn ? 'OK / Close' : 'Begrepen & Sluiten'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
