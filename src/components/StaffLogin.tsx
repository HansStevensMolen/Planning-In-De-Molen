import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, KeyRound, AlertCircle, Delete, ArrowRight, Plus } from 'lucide-react';
import { Employee } from '../types';
import InDeMolenLogo from './InDeMolenLogo';
import { sortEmployeesByFirstName, deduplicateEmployees } from '../utils/employeeSortUtils';
import { safeStorage } from '../utils/safeStorage';
import { useLanguage } from '../contexts/LanguageContext';
import { getDeptLabel, getStatuutLabel, AppMode } from '../utils/i18n';
import { canAppearInStaffLoginForMode, isScheduleViewerRole } from '../utils/accessControl';

interface StaffLoginProps {
  employees: Employee[];
  appMode?: AppMode;
  onLoginSuccess: (employee: Employee, rememberMe: boolean) => void;
  onSwitchToManager?: () => void;
  onRegisterNewEmployee?: () => void;
}

export default function StaffLogin({
  employees,
  appMode: propAppMode,
  onLoginSuccess,
  onRegisterNewEmployee
}: StaffLoginProps) {
  const { lang, setLang, t, appMode: ctxAppMode } = useLanguage();
  const effectiveAppMode = propAppMode || ctxAppMode;

  const sortedEmployees = sortEmployeesByFirstName(
    deduplicateEmployees(
      employees.filter(e => canAppearInStaffLoginForMode(e, effectiveAppMode))
    )
  );

  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>(() => {
    const storageKey = effectiveAppMode === 'keuken' ? 'cafe_last_kitchen_staff_hint_id' : 'cafe_last_staff_hint_id';
    const lastHint = safeStorage.getItem(storageKey);
    if (lastHint && sortedEmployees.some(e => e.id === lastHint)) {
      return lastHint;
    }
    return sortedEmployees[0]?.id || '';
  });

  const [pin, setPin] = useState<string>('');
  const [showPin, setShowPin] = useState<boolean>(false);
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const employeeIdsSignature = sortedEmployees.map(e => e.id).join(',');

  useEffect(() => {
    if (!sortedEmployees.some(e => e.id === selectedEmployeeId)) {
      const storageKey = effectiveAppMode === 'keuken' ? 'cafe_last_kitchen_staff_hint_id' : 'cafe_last_staff_hint_id';
      const lastHint = safeStorage.getItem(storageKey);
      const nextId = (lastHint && sortedEmployees.some(e => e.id === lastHint))
        ? lastHint
        : (sortedEmployees[0]?.id || '');
      setSelectedEmployeeId(nextId);
      setPin('');
      setErrorMsg(null);
    }
  }, [effectiveAppMode, employeeIdsSignature, selectedEmployeeId]);

  const selectedEmployee = sortedEmployees.find(e => e.id === selectedEmployeeId);

  const handleKeypadPress = (digit: string) => {
    if (pin.length < 6) {
      const newPin = pin + digit;
      setPin(newPin);
      setErrorMsg(null);
      if (newPin.length === 4 && selectedEmployee) {
        validateAndLogin(newPin, selectedEmployee);
      }
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
    setErrorMsg(null);
  };

  const handleClearPin = () => {
    setPin('');
    setErrorMsg(null);
  };

  const validateAndLogin = (pinToTest: string, emp: Employee) => {
    setIsSubmitting(true);
    const expectedPin = emp.pin || '1234';

    if (pinToTest.trim() === expectedPin.trim()) {
      const storageKey = effectiveAppMode === 'keuken' ? 'cafe_last_kitchen_staff_hint_id' : 'cafe_last_staff_hint_id';
      safeStorage.setItem(storageKey, emp.id);
      setErrorMsg(null);
      setTimeout(() => {
        onLoginSuccess(emp, rememberMe);
        setIsSubmitting(false);
      }, 150);
    } else {
      setIsSubmitting(false);
      setErrorMsg(
        t(
          'Onjuiste pincode. Standaard is de pincode 1234, tenzij je deze eerder hebt gewijzigd. Vraag Hans bij verlies.',
          'Incorrect PIN. Default PIN is 1234 unless you changed it previously. Ask Hans if forgotten.'
        )
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) {
      setErrorMsg(
        t(
          'Selecteer eerst jouw naam in de lijst of voeg jezelf toe als nieuwe medewerker.',
          'Please select your name from the list first or add yourself as a new staff member.'
        )
      );
      return;
    }
    if (!pin.trim()) {
      setErrorMsg(t('Voer jouw 4-cijferige pincode in.', 'Enter your 4-digit PIN code.'));
      return;
    }
    validateAndLogin(pin, selectedEmployee);
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-3 sm:p-6 font-sans">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border-2 border-orange-200/80 overflow-hidden text-left relative">
        
        {/* Banner Header with Café In De Molen Branding */}
        <div className={`p-6 text-white relative ${
          effectiveAppMode === 'keuken'
            ? 'bg-gradient-to-r from-amber-600 via-orange-600 to-amber-500'
            : 'bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500'
        }`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-[10px] font-black uppercase tracking-widest bg-white/20 px-2.5 py-1 rounded-full border border-white/25">
              {effectiveAppMode === 'keuken'
                ? t('🍳 Keukenpersoneel Portaal', '🍳 Kitchen Staff Portal')
                : t('🔒 Beveiligde Toegang', '🔒 Secure Access')}
            </span>
            {/* Language quick switcher right inside login banner */}
            <div className="bg-black/20 p-0.5 rounded-xl flex items-center border border-white/20">
              <button
                type="button"
                onClick={() => setLang('nl')}
                className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                  lang === 'nl' ? 'bg-white text-slate-900 shadow-xs' : 'text-white/90 hover:text-white'
                }`}
              >
                🇳🇱 NL
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-white/90 hover:text-white'
                }`}
              >
                🇬🇧 EN
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center shadow-inner border border-white/25 shrink-0">
                <Lock size={22} className="stroke-[2.5]" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-orange-100">
                  In De Molen {effectiveAppMode === 'keuken' ? `• ${t('Keuken', 'Kitchen')}` : ''}
                </span>
                <h2 className="text-xl font-black uppercase tracking-tight">
                  {effectiveAppMode === 'keuken'
                    ? t('Keukenportaal Login', 'Kitchen Portal Login')
                    : t('Personeelsportaal Login', 'Staff Portal Login')}
                </h2>
              </div>
            </div>
            <div className="bg-white p-1 rounded-xl shadow-xs shrink-0 border border-orange-200">
              <InDeMolenLogo className="w-20 h-11" />
            </div>
          </div>
          <p className="text-xs text-orange-100 font-medium leading-relaxed">
            {t(
              'Kies jouw naam en voer je persoonlijke 4-cijferige pincode in. Zo kan niemand anders in jouw beschikbaarheid rommelen.',
              'Choose your name and enter your personal 4-digit PIN so nobody else can edit your availability or shifts.'
            )}
          </p>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">

          {/* 1. Select Staff Member */}
          <div className="space-y-1.5">
            <label htmlFor="staff-select-employee" className="text-xs font-black text-slate-700 uppercase tracking-tight block">
              {t('1. Kies wie je bent:', '1. Select your name:')}
            </label>

            {sortedEmployees.length === 0 ? (
              <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 text-center space-y-2.5">
                <p className="text-xs font-bold text-amber-950">
                  {effectiveAppMode === 'keuken'
                    ? t(
                        'Er staan nog geen keukenmedewerkers in de lijst. Voeg jezelf hieronder toe om direct te starten!',
                        'There are no kitchen staff members added yet. Add yourself below to get started!'
                      )
                    : t(
                        'Geen actieve medewerkers gevonden. Voeg jezelf hieronder toe.',
                        'No active staff members found. Add yourself below.'
                      )}
                </p>
                {onRegisterNewEmployee && (
                  <button
                    type="button"
                    onClick={onRegisterNewEmployee}
                    className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs uppercase rounded-xl shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus size={14} className="stroke-[3]" />
                    <span>
                      {effectiveAppMode === 'keuken'
                        ? t('Jezelf toevoegen (Keuken)', 'Add Yourself (Kitchen)')
                        : t('Nieuwe medewerker toevoegen', 'Add new staff member')}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="relative">
                  <select
                    id="staff-select-employee"
                    value={selectedEmployeeId}
                    onChange={(e) => {
                      setSelectedEmployeeId(e.target.value);
                      setPin('');
                      setErrorMsg(null);
                    }}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 rounded-2xl p-3.5 text-sm font-bold text-slate-800 focus:outline-none transition cursor-pointer appearance-none pr-10"
                  >
                    {sortedEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {isScheduleViewerRole(emp)
                          ? `${emp.name} (${t('Alleen planning • Zaal & Keuken', 'Schedule only • Floor & Kitchen')})`
                          : `${emp.name} (${getDeptLabel(emp.department, lang)} • ${getStatuutLabel(emp.statuut, lang)})`}
                      </option>
                    ))}
                  </select>
                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 font-bold text-xs">
                    ▼
                  </div>
                </div>

                {/* Selected Employee Preview Chip */}
                {selectedEmployee && (
                  <div className="flex items-center space-x-3 p-2.5 bg-orange-50/60 rounded-2xl border border-orange-200/70 mt-2">
                    <div 
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-white text-xs uppercase shadow-xs shrink-0"
                      style={{ backgroundColor: selectedEmployee.color || '#ea580c' }}
                    >
                      {selectedEmployee.avatarUrl ? (
                        <img src={selectedEmployee.avatarUrl} alt={selectedEmployee.name} className="w-full h-full object-cover rounded-xl" />
                      ) : (
                        selectedEmployee.name.split(' ').map(n => n[0]).join('')
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-black text-slate-800 truncate">{selectedEmployee.name}</div>
                      <div className="text-[10px] font-semibold text-slate-500">
                        {isScheduleViewerRole(selectedEmployee)
                          ? t('Alleen planning bekijken • Zaal & Keuken', 'View schedule only • Floor & Kitchen')
                          : `${getDeptLabel(selectedEmployee.department, lang, true)} • ${getStatuutLabel(selectedEmployee.statuut, lang)}`}
                      </div>
                    </div>
                    <div className="px-2 py-0.5 bg-white border border-orange-200 rounded-lg text-[10px] font-bold text-orange-700">
                      {t('Geselecteerd ✓', 'Selected ✓')}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* 2. 4-Digit PIN Code Input */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label htmlFor="staff-pin-input" className="text-xs font-black text-slate-700 uppercase tracking-tight flex items-center gap-1.5">
                <KeyRound size={14} className="text-orange-600" />
                <span>{t('2. Jouw 4-cijferige pincode:', '2. Your 4-digit PIN:')}</span>
              </label>
              <button
                id="staff-toggle-pin-visibility-btn"
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="text-[11px] font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1 cursor-pointer"
              >
                {showPin ? <EyeOff size={13} /> : <Eye size={13} />}
                <span>{showPin ? t('Verberg', 'Hide') : t('Toon', 'Show')}</span>
              </button>
            </div>

            <div className="relative">
              <input
                id="staff-pin-input"
                type={showPin ? 'text' : 'password'}
                maxLength={6}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="current-password"
                placeholder="••••"
                value={pin}
                onChange={(e) => {
                  const val = e.target.value.replace(/[^0-9]/g, '');
                  setPin(val);
                  setErrorMsg(null);
                  if (val.length === 4 && selectedEmployee) {
                    validateAndLogin(val, selectedEmployee);
                  }
                }}
                className="w-full tracking-[0.4em] text-center text-2xl font-black bg-slate-50 border-2 border-slate-200 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 rounded-2xl p-3 text-slate-800 focus:outline-none transition"
              />
            </div>

            {/* Visual Indicator of Entered Digits */}
            <div className="flex justify-center space-x-2.5 py-1">
              {[0, 1, 2, 3].map(idx => (
                <div 
                  key={idx}
                  className={`w-3 h-3 rounded-full transition-all duration-150 ${
                    idx < pin.length 
                      ? 'bg-orange-500 scale-110 shadow-xs ring-2 ring-orange-200' 
                      : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Quick On-Screen Touch Numpad */}
          <div className="grid grid-cols-3 gap-2 max-w-[280px] mx-auto pt-1">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digit => (
              <button
                key={digit}
                id={`staff-keypad-${digit}`}
                type="button"
                onClick={() => handleKeypadPress(digit)}
                className="h-11 bg-slate-100 hover:bg-orange-50 active:bg-orange-100 active:scale-95 text-slate-800 hover:text-orange-950 font-black text-base rounded-xl border border-slate-200 hover:border-orange-300 transition duration-100 flex items-center justify-center cursor-pointer shadow-xs"
              >
                {digit}
              </button>
            ))}
            <button
              id="staff-keypad-clear"
              type="button"
              onClick={handleClearPin}
              className="h-11 bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-500 font-bold text-xs rounded-xl border border-slate-200 transition flex items-center justify-center cursor-pointer uppercase"
              title={t('Wissen', 'Clear')}
            >
              C
            </button>
            <button
              id="staff-keypad-0"
              type="button"
              onClick={() => handleKeypadPress('0')}
              className="h-11 bg-slate-100 hover:bg-orange-50 active:bg-orange-100 active:scale-95 text-slate-800 hover:text-orange-950 font-black text-base rounded-xl border border-slate-200 hover:border-orange-300 transition duration-100 flex items-center justify-center cursor-pointer shadow-xs"
            >
              0
            </button>
            <button
              id="staff-keypad-backspace"
              type="button"
              onClick={handleBackspace}
              className="h-11 bg-slate-50 hover:bg-slate-100 active:scale-95 text-slate-600 font-bold rounded-xl border border-slate-200 transition flex items-center justify-center cursor-pointer"
              title={t('Wissen', 'Backspace')}
            >
              <Delete size={16} />
            </button>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 flex items-start space-x-2 text-xs text-rose-800 font-semibold animate-shake">
              <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Remember Me Checkbox */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center space-x-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
              <input
                id="staff-remember-me-checkbox"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 border-slate-300 cursor-pointer"
              />
              <span>{t('Onthoud mij op dit apparaat', 'Remember me on this device')}</span>
            </label>
          </div>

          {/* Action Login Button */}
          <button
            id="staff-submit-login-btn"
            type="submit"
            disabled={isSubmitting || !pin || !selectedEmployee}
            className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] disabled:opacity-50 text-white font-black text-sm uppercase tracking-wider rounded-2xl shadow-md transition duration-150 flex items-center justify-center space-x-2 cursor-pointer"
          >
            <span>{t('Inloggen op Portaal', 'Sign In to Portal')}</span>
            <ArrowRight size={16} className="stroke-[2.5]" />
          </button>

          {/* 3. New Staff Member Callout Banner */}
          {onRegisterNewEmployee && sortedEmployees.length > 0 && (
            <div className="pt-2 border-t border-slate-100 text-center space-y-2">
              <p className="text-[11px] text-slate-500 font-medium">
                {t('Staat je naam er nog niet tussen?', 'Not in the list yet?')}
              </p>
              <button
                id="staff-register-self-btn"
                type="button"
                onClick={onRegisterNewEmployee}
                className="w-full py-2.5 bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 font-black text-xs uppercase tracking-wider rounded-xl transition duration-150 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} className="stroke-[3]" />
                <span>
                  {effectiveAppMode === 'keuken'
                    ? t('Nieuwe keukenmedewerker toevoegen', 'Add new kitchen staff')
                    : t('Nieuwe medewerker toevoegen', 'Add new staff member')}
                </span>
              </button>
            </div>
          )}

          {/* First Login & Helper Hint */}
          <p className="text-[11px] text-slate-500 text-center font-medium">
            {lang === 'en' ? (
              <>Default PIN is <strong className="text-slate-700">1234</strong>. You can change it after signing in.</>
            ) : (
              <>Standaard pincode is <strong className="text-slate-700">1234</strong>. Aanpassen kan na het inloggen.</>
            )}
          </p>

        </form>

      </div>
    </div>
  );
}
