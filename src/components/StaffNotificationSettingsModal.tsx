import React, { useState, useEffect } from 'react';
import { 
  X, 
  Bell, 
  Check, 
  Sparkles, 
  Phone, 
  Mail, 
  MessageCircle, 
  Cloud, 
  Save, 
  AlertCircle, 
  BellRing, 
  RotateCcw,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Smartphone
} from 'lucide-react';
import { 
  Employee, 
  EmployeeNotificationPreferences, 
  getDefaultNotificationPreferences 
} from '../types';
import { 
  saveEmployeeNotificationPreferencesToCloud, 
  fetchEmployeeNotificationPreferencesFromCloud,
  subscribeToEmployeeNotificationPreferences,
  formatDutchDateTime
} from '../services/firebase';
import { 
  isPushNotificationSupported, 
  getPushNotificationPermission, 
  requestPushNotificationPermission 
} from '../utils/shiftAlarmUtils';

export interface StaffNotificationSettingsModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  employee: Employee | null;
  onOpenEditProfile?: () => void;
  onSuccessNotification?: (msg: string) => void;
  inline?: boolean;
}

export const StaffNotificationSettingsModal: React.FC<StaffNotificationSettingsModalProps> = ({
  isOpen = true,
  onClose,
  employee,
  onOpenEditProfile,
  onSuccessNotification,
  inline = false
}) => {
  const [prefs, setPrefs] = useState<EmployeeNotificationPreferences>(() => 
    getDefaultNotificationPreferences(employee?.id || '')
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [testSent, setTestSent] = useState<boolean>(false);
  const [pushPerm, setPushPerm] = useState<string>(() => getPushNotificationPermission());

  // Load preferences from Firestore on mount or when employee changes
  useEffect(() => {
    if (!employee?.id) return;
    let isMounted = true;
    setIsLoading(true);
    setPrefs(getDefaultNotificationPreferences(employee.id));

    fetchEmployeeNotificationPreferencesFromCloud(employee.id)
      .then((data) => {
        if (isMounted) {
          setPrefs(data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.warn('Failed to load notification preferences:', err);
        if (isMounted) {
          setPrefs(getDefaultNotificationPreferences(employee.id));
          setIsLoading(false);
        }
      });

    // Also attach real-time listener
    const unsubscribe = subscribeToEmployeeNotificationPreferences(employee.id, (cloudPrefs) => {
      if (isMounted && cloudPrefs) {
        setPrefs(cloudPrefs);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [employee?.id]);

  if ((!inline && !isOpen) || !employee) return null;

  const handleToggle = (key: keyof Omit<EmployeeNotificationPreferences, 'employeeId' | 'updatedAt' | 'formattedDate'>) => {
    setPrefs(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
    setSaveSuccess(false);
  };

  const handleSelectAll = (enable: boolean) => {
    setPrefs(prev => ({
      ...prev,
      whatsappNewShifts: enable,
      whatsappShiftChanges: enable,
      whatsappFreedShifts: enable,
      whatsappReminders24h: enable,
      emailNewShifts: enable,
      emailShiftChanges: enable,
      emailSwapUpdates: enable,
      pushUrgentReminders: enable,
      pushOpenShifts: enable
    }));
    setSaveSuccess(false);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const ok = await saveEmployeeNotificationPreferencesToCloud(prefs);
      if (ok) {
        setSaveSuccess(true);
        if (onSuccessNotification) {
          onSuccessNotification('🔔 Notificatievoorkeuren succesvol opgeslagen in Firestore Cloud!');
        }
        setTimeout(() => setSaveSuccess(false), 4000);
      }
    } catch (e) {
      console.error('Error saving notification preferences:', e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTest = () => {
    setTestSent(true);
    setTimeout(() => setTestSent(false), 5000);
  };

  const hasPhone = Boolean(employee.phone && employee.phone.trim().length > 0);
  const hasEmail = Boolean(employee.email && employee.email.trim().length > 0);

  const modalBody = (
    <div 
      className={`bg-white rounded-3xl border-2 border-orange-100 overflow-hidden text-left flex flex-col ${
        inline 
          ? 'shadow-md w-full' 
          : 'shadow-2xl max-w-2xl w-full my-auto animate-in zoom-in-95 duration-200 max-h-[92vh]'
      }`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 p-5 sm:p-6 text-white relative shrink-0">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition cursor-pointer"
            title={inline ? "Terug naar planning" : "Sluiten"}
          >
            <X size={18} />
          </button>
        )}

        <div className="flex items-center gap-3.5 pr-8">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shrink-0 shadow-inner border border-white/30">
              <BellRing size={24} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-wider bg-white/25 px-2.5 py-0.5 rounded-full">
                  Persoonlijke Instellingen
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-emerald-500/30 text-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-400/40">
                  <Cloud size={10} />
                  <span>Firestore Cloud</span>
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-black uppercase tracking-tight text-white mt-1">
                Notificatievoorkeuren beheren
              </h3>
              <p className="text-xs text-white/90 font-medium">
                Kies voor {employee.name} hoe en wanneer je alerts ontvangt van Café In De Molen.
              </p>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 space-y-6 overflow-y-auto">

          {/* Contactgegevens verificatie balk */}
          <div className="bg-orange-50/70 rounded-2xl p-4 border border-orange-200 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-tight text-orange-950 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-orange-600" />
                <span>Gekoppelde Contactgegevens voor Meldingen:</span>
              </span>
              {onOpenEditProfile && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenEditProfile();
                  }}
                  className="text-xs font-bold text-orange-700 hover:text-orange-900 underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Gegevens aanpassen</span>
                  <ExternalLink size={11} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-orange-100">
                <Phone size={14} className="text-emerald-600 shrink-0" />
                <div className="truncate">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">WhatsApp / GSM:</span>
                  <span className="font-extrabold text-slate-800">
                    {hasPhone ? employee.phone : <span className="text-amber-600 italic">Geen GSM ingevuld</span>}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-orange-100">
                <Mail size={14} className="text-blue-600 shrink-0" />
                <div className="truncate">
                  <span className="text-[10px] text-slate-500 block uppercase font-bold">E-mailadres:</span>
                  <span className="font-extrabold text-slate-800">
                    {hasEmail ? employee.email : <span className="text-amber-600 italic">Geen e-mailadres ingevuld</span>}
                  </span>
                </div>
              </div>
            </div>

            {(!hasPhone || !hasEmail) && (
              <p className="text-[11px] text-amber-800 font-semibold flex items-center gap-1.5 bg-amber-50 p-2 rounded-xl border border-amber-200">
                <AlertCircle size={13} className="shrink-0 text-amber-600" />
                <span>
                  Tip: Vul je GSM en e-mailadres aan via 'Mijn Gegevens' zodat de beheerder je rechtstreeks kan bereiken!
                </span>
              </p>
            )}
          </div>

          {/* Snelknoppen: Alles Aan / Alles Uit */}
          <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
            <span className="text-xs font-black uppercase text-slate-700 tracking-wider">
              Kanalen &amp; Meldingstypen:
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectAll(true)}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              >
                Alles Inschakelen
              </button>
              <button
                type="button"
                onClick={() => handleSelectAll(false)}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              >
                Alles Uitschakelen
              </button>
            </div>
          </div>

          {/* 1. WHATSAPP MELDINGEN */}
          <div className="bg-white rounded-2xl border-2 border-emerald-100 p-4 sm:p-5 space-y-3.5 shadow-2xs">
            <div className="flex items-center gap-2.5 border-b border-emerald-50 pb-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                <MessageCircle size={17} />
              </div>
              <div>
                <h4 className="font-black text-sm text-slate-900 uppercase tracking-tight flex items-center gap-2">
                  <span>WhatsApp Meldingen</span>
                  <span className="text-[9px] font-black uppercase px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Aanbevolen
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 font-medium">
                  Directe WhatsApp-berichten naar je smartphone via Café In De Molen
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {/* Item 1: Nieuwe diensten */}
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-emerald-50/50 transition cursor-pointer border border-transparent hover:border-emerald-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur WhatsApp voor nieuwe diensten
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Ontvang een WhatsApp-overzicht zodra je bent ingepland voor een nieuwe week of dienst.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.whatsappNewShifts}
                  onChange={() => handleToggle('whatsappNewShifts')}
                  className="w-5 h-5 mt-0.5 accent-emerald-600 rounded cursor-pointer shrink-0"
                />
              </label>

              {/* Item 2: Wijzigingen */}
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-emerald-50/50 transition cursor-pointer border border-transparent hover:border-emerald-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur WhatsApp voor wijzigingen &amp; annuleringen
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Krijg direct bericht als een van je diensten van starttijd verandert of geannuleerd wordt.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.whatsappShiftChanges}
                  onChange={() => handleToggle('whatsappShiftChanges')}
                  className="w-5 h-5 mt-0.5 accent-emerald-600 rounded cursor-pointer shrink-0"
                />
              </label>

              {/* Item 3: Vrijgekomen diensten */}
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-emerald-50/50 transition cursor-pointer border border-transparent hover:border-emerald-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur WhatsApp bij vrijgekomen diensten (inspringen)
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Krijg een seintje zodra een collega afmeldt op een dag waarop jij beschikbaar bent.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.whatsappFreedShifts}
                  onChange={() => handleToggle('whatsappFreedShifts')}
                  className="w-5 h-5 mt-0.5 accent-emerald-600 rounded cursor-pointer shrink-0"
                />
              </label>

              {/* Item 4: 24u herinnering */}
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-emerald-50/50 transition cursor-pointer border border-transparent hover:border-emerald-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur WhatsApp herinnering 24u vóór aanvang dienst
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Automatische herinnering 1 dag op voorhand zodat je je shift nooit vergeet.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.whatsappReminders24h}
                  onChange={() => handleToggle('whatsappReminders24h')}
                  className="w-5 h-5 mt-0.5 accent-emerald-600 rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
          </div>

          {/* 2. E-MAIL MELDINGEN */}
          <div className="bg-white rounded-2xl border-2 border-blue-100 p-4 sm:p-5 space-y-3.5 shadow-2xs">
            <div className="flex items-center gap-2.5 border-b border-blue-50 pb-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                <Mail size={17} />
              </div>
              <div>
                <h4 className="font-black text-sm text-slate-900 uppercase tracking-tight flex items-center gap-2">
                  <span>E-mail Notificaties</span>
                  <span className="text-[9px] font-black uppercase px-2 py-0.2 rounded-full bg-blue-100 text-blue-800 border border-blue-300">
                    Overzichtelijk
                  </span>
                </h4>
                <p className="text-[11px] text-slate-500 font-medium">
                  Officiële bevestigingen en weekoverzichten naar je mailbox
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {/* Item 1: Nieuwe weekplanning */}
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-blue-50/50 transition cursor-pointer border border-transparent hover:border-blue-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur e-mail voor nieuwe diensten / nieuw weekrooster
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Ontvang het weekrooster inclusief datums en uren in je mailbox zodra Hans het publiceert.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.emailNewShifts}
                  onChange={() => handleToggle('emailNewShifts')}
                  className="w-5 h-5 mt-0.5 accent-blue-600 rounded cursor-pointer shrink-0"
                />
              </label>

              {/* Item 2: Wijzigingen via mail */}
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-blue-50/50 transition cursor-pointer border border-transparent hover:border-blue-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur e-mail voor wijzigingen in de planning
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Ontvang een schriftelijke update wanneer jouw ingeplande uren worden aangepast.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.emailShiftChanges}
                  onChange={() => handleToggle('emailShiftChanges')}
                  className="w-5 h-5 mt-0.5 accent-blue-600 rounded cursor-pointer shrink-0"
                />
              </label>

              {/* Item 3: Ruilverzoeken */}
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-blue-50/50 transition cursor-pointer border border-transparent hover:border-blue-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur e-mail bij updates van ruilverzoeken
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Blijf op de hoogte wanneer een collega je shift overneemt of Hans je ruilverzoek goedkeurt.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.emailSwapUpdates}
                  onChange={() => handleToggle('emailSwapUpdates')}
                  className="w-5 h-5 mt-0.5 accent-blue-600 rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
          </div>

          {/* 3. PUSH- & BROWSERNOTIFICATIES */}
          <div className="bg-white rounded-2xl border-2 border-indigo-100 p-4 sm:p-5 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between gap-2 flex-wrap border-b border-indigo-50 pb-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
                  <Smartphone size={17} />
                </div>
                <div>
                  <h4 className="font-black text-sm text-slate-900 uppercase tracking-tight flex items-center gap-2">
                    <span>Smartphone Push &amp; Browser Alerts</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Schermnotificaties op je smartphone of computer
                  </p>
                </div>
              </div>

              {isPushNotificationSupported() && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await requestPushNotificationPermission();
                    setPushPerm(res);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer flex items-center gap-1.5 ${
                    pushPerm === 'granted'
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                  }`}
                >
                  <Bell size={12} />
                  <span>{pushPerm === 'granted' ? '✓ Toestemming Actief' : 'Toestemming Vragen'}</span>
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-indigo-50/50 transition cursor-pointer border border-transparent hover:border-indigo-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur push-notificatie voor diensten &lt; 24 uur &amp; &lt; 1 uur
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Toont een interactief alarm op je toestel zodat je tijdig aanwezig bent bij In De Molen.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.pushUrgentReminders}
                  onChange={() => handleToggle('pushUrgentReminders')}
                  className="w-5 h-5 mt-0.5 accent-indigo-600 rounded cursor-pointer shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl hover:bg-indigo-50/50 transition cursor-pointer border border-transparent hover:border-indigo-100">
                <div className="space-y-0.5">
                  <span className="text-xs font-extrabold text-slate-800 block">
                    Stuur push-notificatie bij openstaande diensten
                  </span>
                  <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                    Meldt direct wanneer een openstaande dienst kan worden ingevuld door wie dat wil.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.pushOpenShifts}
                  onChange={() => handleToggle('pushOpenShifts')}
                  className="w-5 h-5 mt-0.5 accent-indigo-600 rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
          </div>

          {/* Testbericht & Cloud Status Box */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <Cloud size={16} className="text-orange-500 shrink-0" />
              <div>
                <span className="font-black text-slate-800 block">Opslagstatus Firestore:</span>
                <span className="text-[11px] text-slate-500">
                  {prefs.formattedDate ? `Laatst bijgewerkt: ${prefs.formattedDate}` : 'Nog niet gesynchroniseerd'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSendTest}
              className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
            >
              <Sparkles size={12} className="text-amber-500" />
              <span>{testSent ? '✓ Voorbeeld verzonden' : 'Stuur Testnotificatie'}</span>
            </button>
          </div>

          {testSent && (
            <div className="bg-emerald-50 text-emerald-950 p-3 rounded-xl border border-emerald-300 text-xs font-bold animate-in fade-in flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>
                Testnotificatie gegenereerd! Je voorkeuren worden gebruikt voor alle geautomatiseerde berichten van In De Molen.
              </span>
            </div>
          )}

          {saveSuccess && (
            <div className="bg-emerald-100 text-emerald-950 p-3.5 rounded-2xl border-2 border-emerald-400 text-xs font-black animate-in fade-in flex items-center gap-2">
              <Check size={18} className="text-emerald-700 stroke-[3] shrink-0" />
              <span>Je notificatievoorkeuren zijn succesvol bewaard in Google Cloud Firestore!</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs transition cursor-pointer"
          >
            Sluiten
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-md transition active:scale-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Opslaan in Firestore...</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>Voorkeuren Opslaan in Cloud ✓</span>
              </>
            )}
          </button>
        </div>
      </div>
  );

  if (inline) {
    return (
      <div className="w-full animate-in fade-in py-1">
        {modalBody}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs font-sans overflow-y-auto animate-in fade-in">
      {modalBody}
    </div>
  );
};

export default StaffNotificationSettingsModal;
