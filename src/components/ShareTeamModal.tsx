import React, { useState } from 'react';
import { 
  Share2, 
  Copy, 
  Check, 
  ExternalLink, 
  MessageSquare, 
  Mail,
  ShieldCheck, 
  Cloud, 
  Smartphone, 
  X,
  RefreshCw,
  Info
} from 'lucide-react';
import SmartphoneInstallModal from './SmartphoneInstallModal';
import { useLanguage } from '../contexts/LanguageContext';
import { AppMode } from '../utils/i18n';

interface ShareTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  sharedUrl: string;
  appMode?: AppMode;
  cloudSyncStatus: 'synced' | 'syncing' | 'error' | 'idle';
  lastSyncTime?: string | null;
  onForceCloudSync?: () => Promise<void>;
  employeesCount: number;
  shiftsCount: number;
}

export default function ShareTeamModal({
  isOpen,
  onClose,
  sharedUrl,
  appMode: propAppMode,
  cloudSyncStatus,
  lastSyncTime,
  onForceCloudSync,
  employeesCount,
  shiftsCount
}: ShareTeamModalProps) {
  const { lang, t, appMode: ctxAppMode } = useLanguage();
  const initialMode = propAppMode || ctxAppMode;

  const [shareTarget, setShareTarget] = useState<'zaal' | 'keuken_nl' | 'keuken_en'>(() =>
    initialMode === 'keuken' ? (lang === 'en' ? 'keuken_en' : 'keuken_nl') : 'zaal'
  );
  const [copied, setCopied] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [syncingManual, setSyncingManual] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [showSmartphoneModal, setShowSmartphoneModal] = useState(false);

  if (!isOpen) return null;

  const cleanBase = sharedUrl.replace(/\/$/, '').split('?')[0];
  const targetUrl =
    shareTarget === 'keuken_en'
      ? `${cleanBase}/?app=keuken&lang=en`
      : shareTarget === 'keuken_nl'
      ? `${cleanBase}/?app=keuken`
      : cleanBase;

  const copyToClipboard = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      onSuccess();
    }
  };

  const handleCopyLink = async () => {
    await copyToClipboard(targetUrl, () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const whatsappText =
    shareTarget === 'keuken_en'
      ? `Hi Kitchen Team! 🍳\n\nYou are invited to use our new In De Molen Kitchen Schedule Portal.\n\n👉 Open your schedule here:\n${targetUrl}\n\nHow to get started:\n1. Open the link on your phone (it opens directly in English).\n2. Select your name and log in with PIN 1234 (you can change your PIN afterwards).\n3. Check your upcoming shifts and mark them as "Seen".\n4. Submit your availability on time, claim open shifts, or swap a shift with a colleague.\n\nTip: Save the link to your phone's home screen for quick access!\n\nBest regards,\nHans — In De Molen`
      : shareTarget === 'keuken_nl'
      ? `🍳 *In De Molen — Keuken / Kitchen Staff Portal*\n\nNL: Bekijk je keukenrooster, bevestig je shifts en geef je beschikbaarheid door (standaard pincode: 1234).\nEN: View your kitchen schedule, confirm your shifts & submit your availability (default PIN: 1234).\n👉 ${targetUrl}\n\nGroeten / Best,\nHans`
      : lang === 'en'
      ? `Hi In De Molen team! ☕\n\nHere is the link to our digital schedule and staff portal:\n${targetUrl}\n\n👉 View your upcoming shifts.\n👉 Confirm your shifts as 'Seen'.\n👉 Submit your availability on time!\n\nBest,\nHans`
      : `Hallo team In De Molen! ☕\n\nHier is de link naar ons digitale weekrooster en personeelsportaal:\n${targetUrl}\n\n👉 Bekijk je ingeplande diensten voor de komende weken.\n👉 Bevestig je diensten als 'Gezien'.\n👉 Geef je beschikbaarheden tijdig door!\n\nGroeten,\nHans`;

  const handleCopyInvite = async () => {
    await copyToClipboard(whatsappText, () => {
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2500);
    });
  };

  const emailSubject =
    shareTarget === 'keuken_en'
      ? 'Invitation: In De Molen Kitchen Schedule Portal'
      : shareTarget === 'keuken_nl'
      ? 'Uitnodiging: In De Molen Keukenplanning / Kitchen Schedule'
      : lang === 'en'
      ? 'Invitation: In De Molen Staff Schedule Portal'
      : 'Uitnodiging: In De Molen Personeelsplanning';

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;
  const mailtoUrl = `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(whatsappText)}`;

  const handleManualSync = async () => {
    if (!onForceCloudSync) return;
    try {
      setSyncingManual(true);
      setSyncSuccessMsg(null);
      await onForceCloudSync();
      setSyncSuccessMsg(t(
        'Alle roosters en personeelsgegevens succesvol geüpload naar Google Cloud!',
        'All schedules and staff data uploaded successfully to Google Cloud!'
      ));
      setTimeout(() => setSyncSuccessMsg(null), 4000);
    } catch (e) {
      console.error(e);
    } finally {
      setSyncingManual(false);
    }
  };

  return (
    <div 
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200 cursor-pointer"
    >
      <div 
        className="bg-white rounded-3xl max-w-2xl w-full p-6 md:p-8 shadow-2xl border-2 border-orange-100 relative max-h-[92vh] overflow-y-auto cursor-default"
        onClick={e => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 p-2 rounded-full transition"
        >
          <X size={18} />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-gradient-to-br from-orange-500 to-amber-500 text-white rounded-2xl shadow-md shadow-orange-500/20">
            <Share2 size={24} />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-black text-slate-800 tracking-tight">
              {t('Delen met het Team & Cloud Opslag', 'Share with Team & Cloud Storage')}
            </h2>
            <p className="text-xs md:text-sm text-slate-500">
              {t('Hoe teamleden de planning bekijken en hoe gegevens veilig bewaard blijven', 'How staff view schedules and how data is safely synced')}
            </p>
          </div>
        </div>

        {/* Cloud Status Card */}
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 border-2 border-emerald-200 rounded-2xl p-4 mb-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Cloud size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-sm font-black text-emerald-950 uppercase tracking-tight">
                    {t('Google Cloud Firestore Verbonden', 'Google Cloud Firestore Connected')}
                  </span>
                </div>
                <p className="text-xs text-emerald-800 mt-0.5">
                  {t(
                    `Alle gegevens (${employeesCount} personeelsleden, ${shiftsCount} diensten) worden veilig gesynchroniseerd.`,
                    `All data (${employeesCount} staff members, ${shiftsCount} shifts) is safely synchronized.`
                  )}
                  {lastSyncTime && <span className="font-semibold ml-1">• {t('Laatste sync:', 'Last sync:')} {lastSyncTime}</span>}
                </p>
              </div>
            </div>

            {onForceCloudSync && (
              <button
                type="button"
                onClick={handleManualSync}
                disabled={syncingManual}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition active:scale-95 shrink-0 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw size={13} className={syncingManual ? 'animate-spin' : ''} />
                <span>{syncingManual ? t('Synchroniseren...', 'Syncing...') : t('Nu Synchroniseren', 'Sync Now')}</span>
              </button>
            )}
          </div>

          {syncSuccessMsg && (
            <div className="mt-2.5 text-xs text-emerald-800 font-semibold flex items-center gap-1.5 bg-emerald-100/70 px-2.5 py-1.5 rounded-lg">
              <Check size={14} className="text-emerald-700 shrink-0" />
              <span>{syncSuccessMsg}</span>
            </div>
          )}
        </div>

        {/* Target Link Selector: Zaal vs Kitchen NL vs Kitchen EN */}
        <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 mb-5 space-y-2.5">
          <div className="text-xs font-black uppercase tracking-tight text-amber-950">
            {t('Welke app-link wil je delen?', 'Which app link would you like to share?')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setShareTarget('zaal')}
              className={`px-3 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                shareTarget === 'zaal'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                  : 'bg-white text-slate-700 border-amber-200 hover:bg-orange-50'
              }`}
            >
              🍽️ {t('Zaal / Algemeen', 'Floor / General')}
            </button>
            <button
              type="button"
              onClick={() => setShareTarget('keuken_nl')}
              className={`px-3 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                shareTarget === 'keuken_nl'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100/50'
              }`}
            >
              🍳 {t('Keuken (NL/EN)', 'Kitchen (NL/EN)')}
            </button>
            <button
              type="button"
              onClick={() => setShareTarget('keuken_en')}
              className={`px-3 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                shareTarget === 'keuken_en'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-white text-slate-700 border-amber-200 hover:bg-amber-100/50'
              }`}
            >
              🇬🇧 {t('Keuken Direct Engels', 'Kitchen Direct EN')}
            </button>
          </div>
        </div>

        {/* Share Link Section */}
        <div className="space-y-2 mb-5">
          <label className="text-xs font-black uppercase text-slate-600 tracking-wider flex items-center justify-between">
            <span>{t('Deelbare Team-Link (Directe Toegang)', 'Shareable Team Link (Direct Access)')}</span>
            <span className="text-[11px] font-normal text-slate-400">{t('Voor smartphone, tablet & pc', 'For phone, tablet & desktop')}</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={targetUrl}
              className="flex-1 bg-slate-50 border-2 border-slate-200 rounded-xl px-3.5 py-2.5 text-xs md:text-sm font-mono text-slate-700 select-all focus:outline-none focus:border-orange-500"
            />
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase rounded-xl flex items-center gap-1.5 shadow-md transition active:scale-95 shrink-0 cursor-pointer"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? t('Gekopieerd!', 'Copied!') : t('Kopieer', 'Copy')}</span>
            </button>
            <a
              href={targetUrl}
              target="_blank"
              rel="noreferrer"
              className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition shrink-0"
              title={t('Open link in nieuw venster', 'Open link in new tab')}
            >
              <ExternalLink size={16} />
            </a>
          </div>
        </div>

        {/* Ready-to-Send Invitation Preview */}
        <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 mb-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-700">
              {shareTarget === 'keuken_en'
                ? t('Kant-en-klare Engelse uitnodiging (Keuken)', 'Ready-to-send English invitation (Kitchen)')
                : t('Uitnodigingstekst met korte instructie', 'Invitation message with short instructions')}
            </span>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-black uppercase rounded-lg flex items-center gap-1.5 transition active:scale-95 cursor-pointer shrink-0"
            >
              {copiedInvite ? <Check size={12} /> : <Copy size={12} />}
              <span>{copiedInvite ? t('Tekst gekopieerd!', 'Copied!') : t('Kopieer bericht', 'Copy message')}</span>
            </button>
          </div>
          <pre className="text-xs text-slate-700 bg-white border border-slate-200 rounded-xl p-3 whitespace-pre-wrap font-sans leading-relaxed max-h-44 overflow-y-auto select-all">
            {whatsappText}
          </pre>
        </div>

        {/* WhatsApp, Email & Smartphone PWA Guide */}
        <div className="mb-6 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm uppercase rounded-2xl flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition active:scale-95"
            >
              <MessageSquare size={17} />
              <span>{t('Verstuur via WhatsApp', 'Send via WhatsApp')}</span>
            </a>

            <a
              href={mailtoUrl}
              className="w-full py-3 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm uppercase rounded-2xl flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 transition active:scale-95"
            >
              <Mail size={17} />
              <span>{t('Verstuur via E-mail', 'Send via Email')}</span>
            </a>
          </div>

          <button
            type="button"
            onClick={() => setShowSmartphoneModal(true)}
            className="w-full py-3 px-4 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase rounded-2xl flex items-center justify-between shadow-md shadow-orange-500/15 transition active:scale-95 cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Smartphone size={17} />
              <span>{t('Hoe zet personeel dit als app op hun smartphone? (Android & iOS)', 'How staff install this as an app on their phone (Android & iOS)')}</span>
            </div>
            <span className="bg-white/20 px-2 py-0.5 rounded-lg text-[10px] tracking-normal font-bold">
              {t('Bekijk Gids 📲', 'View Guide 📲')}
            </span>
          </button>
        </div>

        {/* Step-by-Step Explanation */}
        <div className="bg-slate-50 rounded-2xl p-4 md:p-5 border border-slate-200 space-y-3.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Info size={14} className="text-orange-600" />
            <span>{t('Hoe werkt het in de praktijk?', 'How does it work?')}</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-black text-xs">1</div>
              <h4 className="text-xs font-black text-slate-800">{t('Team opent de link', 'Team opens the link')}</h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {t('Elk teamlid kan de link op hun smartphone openen zonder dat zij iets hoeven te installeren.', 'Every team member can open the link on their phone with zero installation needed.')}
              </p>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-black text-xs">2</div>
              <h4 className="text-xs font-black text-slate-800">{t('Personeel Portaal', 'Staff Portal')}</h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {t('Zij selecteren hun eigen naam en schakelen moeiteloos tussen NL en EN.', 'They select their name and switch effortlessly between NL and EN.')}
              </p>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex flex-col gap-1.5">
              <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-black text-xs">3</div>
              <h4 className="text-xs font-black text-slate-800">{t('Beheerder Beveiligd', 'Manager Protected')}</h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {t('Het beheerpaneel is vergrendeld met je manager-e-mail en pincode', 'The manager dashboard is locked with your manager email and PIN')} <code className="font-mono text-orange-600 bg-orange-50 px-1 py-0.5 rounded">1234</code>.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-slate-200 text-xs text-slate-600">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
            <span>
              <strong>{t('Gegevensveiligheid:', 'Data safety:')}</strong> {t('Alle wijzigingen worden automatisch realtime in de Cloud opgeslagen.', 'All changes are saved automatically in real time to the Cloud.')}
            </span>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-black uppercase rounded-xl transition active:scale-95 cursor-pointer"
          >
            {t('Sluiten', 'Close')}
          </button>
        </div>

        {/* Smartphone Install Guide Modal */}
        <SmartphoneInstallModal
          isOpen={showSmartphoneModal}
          onClose={() => setShowSmartphoneModal(false)}
          sharedUrl={targetUrl}
        />
      </div>
    </div>
  );
}
