import { Notice, Shift, Employee, Department } from '../types';
import { getShareableAppUrl, cleanBelgianPhoneNumber } from './notificationUtils';
import { getWeekMeta, getDayDateInfo, isSpecialDaysWeek } from './weekUtils';
import { formatShiftRangeDisplay } from './i18n';

const SETTINGS_KEY_GROUP_LINK = 'in_de_molen_whatsapp_group_link';
const SETTINGS_KEY_MESSENGER_LINK = 'in_de_molen_messenger_link';
const SETTINGS_KEY_AUTO_PROMPT = 'in_de_molen_whatsapp_auto_prompt';

export function getStoredWhatsAppGroupLink(): string {
  try {
    return localStorage.getItem(SETTINGS_KEY_GROUP_LINK) || '';
  } catch {
    return '';
  }
}

export function setStoredWhatsAppGroupLink(link: string): void {
  try {
    localStorage.setItem(SETTINGS_KEY_GROUP_LINK, link.trim());
  } catch (e) {
    console.warn('Could not store whatsapp group link', e);
  }
}

export function getStoredMessengerLink(): string {
  try {
    return localStorage.getItem(SETTINGS_KEY_MESSENGER_LINK) || '';
  } catch {
    return '';
  }
}

export function setStoredMessengerLink(link: string): void {
  try {
    localStorage.setItem(SETTINGS_KEY_MESSENGER_LINK, link.trim());
  } catch (e) {
    console.warn('Could not store messenger link', e);
  }
}

/**
 * Builds a direct Facebook Messenger link (to a group, user or web chat)
 */
export function buildMessengerUrl(customLinkOrUsername?: string): string {
  if (customLinkOrUsername && customLinkOrUsername.trim()) {
    const raw = customLinkOrUsername.trim();
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return raw;
    }
    // Clean username from facebook.com/username
    const cleaned = raw.replace(/^https?:\/\/(www\.)?facebook\.com\//i, '').replace(/\/$/, '');
    return `https://m.me/${cleaned}`;
  }
  
  const stored = getStoredMessengerLink();
  if (stored) {
    return stored;
  }
  
  return 'https://www.messenger.com/';
}

export function isAutoWhatsAppPromptEnabled(): boolean {
  try {
    const val = localStorage.getItem(SETTINGS_KEY_AUTO_PROMPT);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setAutoWhatsAppPromptEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SETTINGS_KEY_AUTO_PROMPT, enabled ? 'true' : 'false');
  } catch (e) {
    console.warn('Could not store whatsapp auto prompt setting', e);
  }
}

/**
 * Generate standard WhatsApp web / mobile send URL with prefilled text
 */
export function buildWhatsAppWebShareUrl(text: string, targetPhone?: string): string {
  const intlPhone = targetPhone ? cleanBelgianPhoneNumber(targetPhone) : '';
  const textEncoded = encodeURIComponent(text);

  if (intlPhone && intlPhone.length >= 8) {
    return `https://api.whatsapp.com/send?phone=${intlPhone}&text=${textEncoded}`;
  }

  return `https://api.whatsapp.com/send?text=${textEncoded}`;
}

/**
 * Generates WhatsApp message for a schedule update or publish event
 * Dagen worden altijd chronologisch in volgorde getoond (Maandag t/m Zondag).
 * Ondertekend door Hans.
 */
export function generateScheduleUpdateWhatsAppText(params: {
  weekNumber: number;
  shiftsCount?: number;
  shifts?: Shift[];
  employees?: Employee[];
  department?: Department | 'alles';
  appUrl?: string;
  notes?: string;
  lang?: 'nl' | 'en';
}): string {
  const { weekNumber, shiftsCount, shifts, employees, department, appUrl, notes, lang = 'nl' } = params;
  const meta = getWeekMeta(weekNumber);
  const effectiveAppUrl = appUrl || getShareableAppUrl();
  const dateRangeStr = meta?.dateRange ? ` (${meta.dateRange})` : '';

  if (lang === 'en') {
    const deptTitle = department === 'keuken' ? '🍳 KITCHEN' : department === 'zaal' ? '🍽️ FRONT OF HOUSE' : 'SCHEDULE';
    let msg = `📋 *SCHEDULE WEEK ${weekNumber}${dateRangeStr} — ${deptTitle}*\n`;
    msg += `══════════════════════════\n\n`;
    msg += `Hi team! 👋\n\n`;
    msg += `Here is the work schedule for *Week ${weekNumber}*${dateRangeStr}.\n\n`;
    if (notes) {
      msg += `ℹ️ *Notes:* ${notes}\n\n`;
    }
    if (shifts && shifts.length > 0 && employees && employees.length > 0) {
      const DAYS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      const filteredShifts = shifts.filter(s => {
        if (s.status !== 'published') return false;
        if (!department || department === 'alles') return true;
        const emp = employees.find(e => e.id === s.employeeId);
        const shiftDept = s.department || emp?.department || 'zaal';
        return shiftDept === department;
      });

      DAYS_EN.forEach((dayName, dayIndex) => {
        const dayShifts = filteredShifts
          .filter(s => Number(s.day) === dayIndex)
          .sort((a, b) => {
            const timeA = (a.startTime || '00:00').replace(':', '');
            const timeB = (b.startTime || '00:00').replace(':', '');
            return parseInt(timeA, 10) - parseInt(timeB, 10);
          });
        const dateInfo = getDayDateInfo(weekNumber, dayIndex);
        msg += `📅 *${dayName.toUpperCase()} (${dateInfo.shortDate})*\n`;
        if (dayShifts.length === 0) {
          msg += `  _No shifts scheduled_\n\n`;
        } else {
          dayShifts.forEach(s => {
            const emp = employees.find(e => e.id === s.employeeId);
            const name = emp ? emp.name : 'Staff member';
            const roleBadge = emp?.experience === 'Verantwoordelijke' ? ' ⭐' : '';
            const deptKey = (s.department || emp?.department || 'zaal') as Department;
            const deptLabel = deptKey === 'keuken' ? '🍳 Kitchen' : '🍽️ Floor';
            const timeRange = formatShiftRangeDisplay(s.startTime, s.endTime, 'en', deptKey);
            msg += `  • ${name}${roleBadge}: ${timeRange} (${deptLabel})${s.notes ? ` [${s.notes}]` : ''}\n`;
          });
          msg += `\n`;
        }
      });
      msg += `📊 *Total:* ${filteredShifts.length} shift(s)\n\n`;
    } else if (shiftsCount && shiftsCount > 0) {
      msg += `📊 *Scheduled shifts:* ${shiftsCount}\n\n`;
    }
    msg += `📱 *View your hours & confirm your shifts in the staff portal:*\n`;
    msg += `👉 ${effectiveAppUrl}\n\n`;
    msg += `⚠️ _Please review your shifts ASAP and mark them as 'Seen' in the app._\n`;
    msg += `Questions or want to swap a shift? Use the swap board in the portal!\n\n`;
    msg += `See you soon! 🍻\nBest,\nHans`;
    return msg;
  }

  const deptTitle = department === 'keuken' ? '🍳 KEUKEN' : department === 'zaal' ? '🍽️ ZAAL' : 'PLANNING';

  let msg = `📋 *ROOSTER WEEK ${weekNumber}${dateRangeStr} — ${deptTitle}*\n`;
  msg += `══════════════════════════\n\n`;
  msg += `Hallo team! 👋\n\n`;
  msg += `Hier is de werkplanning voor *Week ${weekNumber}*${dateRangeStr}.\n\n`;

  if (notes) {
    msg += `ℹ️ *Toelichting:* ${notes}\n\n`;
  }

  // Dagen ALTIJD in strikte chronologische volgorde: Maandag (0) t/m Zondag (6)
  if (shifts && shifts.length > 0 && employees && employees.length > 0) {
    const DAYS_NL = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
    
    const filteredShifts = shifts.filter(s => {
      if (s.status !== 'published') return false;
      if (!department || department === 'alles') return true;
      const emp = employees.find(e => e.id === s.employeeId);
      const shiftDept = s.department || emp?.department || 'zaal';
      return shiftDept === department;
    });

    DAYS_NL.forEach((dayName, dayIndex) => {
      const dayShifts = filteredShifts
        .filter(s => Number(s.day) === dayIndex)
        .sort((a, b) => {
          const timeA = (a.startTime || '00:00').replace(':', '');
          const timeB = (b.startTime || '00:00').replace(':', '');
          return parseInt(timeA, 10) - parseInt(timeB, 10);
        });

      const dateInfo = getDayDateInfo(weekNumber, dayIndex);
      msg += `📅 *${dayName.toUpperCase()} (${dateInfo.shortDate})*\n`;

      if (dayShifts.length === 0) {
        msg += `  _Geen diensten gepland_\n\n`;
      } else {
        dayShifts.forEach(s => {
          const emp = employees.find(e => e.id === s.employeeId);
          const name = emp ? emp.name : 'Medewerker';
          const roleBadge = emp?.experience === 'Verantwoordelijke' ? ' ⭐' : '';
          const deptKey = (s.department || emp?.department || 'zaal') as Department;
          const deptLabel = deptKey === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal';
          const timeRange = formatShiftRangeDisplay(s.startTime, s.endTime, 'nl', deptKey);
          msg += `  • ${name}${roleBadge}: ${timeRange} (${deptLabel})${s.notes ? ` [${s.notes}]` : ''}\n`;
        });
        msg += `\n`;
      }
    });

    msg += `📊 *Totaal:* ${filteredShifts.length} dienst(en)\n\n`;
  } else if (shiftsCount && shiftsCount > 0) {
    msg += `📊 *Aantal ingeplande diensten:* ${shiftsCount}\n\n`;
  }

  msg += `📱 *Bekijk direct jouw uren & bevestig je diensten in het portaal:*\n`;
  msg += `👉 ${effectiveAppUrl}\n\n`;
  msg += `⚠️ _Gelieve je diensten z.s.m. te bekijken en in de app aan te duiden als 'Gezien'._\n`;
  msg += `Heb je vragen of wens je onderling te ruilen? Gebruik de ruilfunctie in het portaal!\n\n`;
  msg += `Tot snel op de vloer! 🍻\nGroeten,\nHans`;

  return msg;
}

/**
 * Generates WhatsApp message for 6-weeks schedule update
 */
export function generateSixWeeksUpdateWhatsAppText(targetWeeks: number[], appUrl?: string, lang: 'nl' | 'en' = 'nl'): string {
  const effectiveAppUrl = appUrl || getShareableAppUrl();
  const firstWeek = targetWeeks[0];
  const lastWeek = targetWeeks[targetWeeks.length - 1];

  if (lang === 'en') {
    let msg = `📅 *6-WEEK SCHEDULE PUBLISHED!*\n`;
    msg += `*In De Molen*\n`;
    msg += `══════════════════════════\n\n`;
    msg += `Hi everyone! 👋\n\n`;
    msg += `The schedule for the next 6 weeks (*Week ${firstWeek} to Week ${lastWeek}*) is now live in our staff portal!\n\n`;
    msg += `📱 *Open the app to view your shifts:*\n`;
    msg += `👉 ${effectiveAppUrl}\n\n`;
    msg += `💡 *Tip:* You can sync your shifts to Google, Apple, or Outlook Calendar in 1 click.\n\n`;
    msg += `Best,\nHans`;
    return msg;
  }

  let msg = `📅 *6 WEKEN PLANNING GEPUBLICEERD!*\n`;
  msg += `*In De Molen*\n`;
  msg += `══════════════════════════\n\n`;
  msg += `Hallo iedereen! 👋\n\n`;
  msg += `De planning voor de komende 6 weken (*Week ${firstWeek} t/m Week ${lastWeek}*) staat officieel live in ons personeelsportaal!\n\n`;
  msg += `📱 *Open de app om je shifts te bekijken:*\n`;
  msg += `👉 ${effectiveAppUrl}\n\n`;
  msg += `💡 *Tip:* Je kunt je diensten met 1 klik synchroniseren naar je Google, Apple of Outlook agenda.\n\n`;
  msg += `Groeten,\nHans`;

  return msg;
}

/**
 * Generates WhatsApp message for a bulletin notice (mededeling)
 */
export function generateNoticeWhatsAppText(notice: Notice, appUrl?: string, lang: 'nl' | 'en' = 'nl'): string {
  const effectiveAppUrl = appUrl || getShareableAppUrl();
  const categoryEmoji = 
    notice.category === 'belangrijk' ? '🚨' :
    notice.category === 'planning' ? '📅' :
    notice.category === 'wijziging' ? '🔄' : '📢';

  if (lang === 'en') {
    let msg = `${categoryEmoji} *NEW NOTICE: ${notice.title.toUpperCase()}*\n`;
    msg += `*In De Molen*\n`;
    msg += `══════════════════════════\n\n`;
    msg += `${notice.content}\n\n`;
    msg += `──────────────────────────\n`;
    msg += `👤 *Posted by:* ${notice.author}\n`;
    msg += `📅 *Date:* ${notice.date}\n\n`;
    msg += `📱 *Reply & read more in the staff portal:*\n`;
    msg += `👉 ${effectiveAppUrl}\n\n`;
    msg += `Best, Hans`;
    return msg;
  }

  let msg = `${categoryEmoji} *NIEUW BERICHT: ${notice.title.toUpperCase()}*\n`;
  msg += `*In De Molen*\n`;
  msg += `══════════════════════════\n\n`;
  msg += `${notice.content}\n\n`;
  msg += `──────────────────────────\n`;
  msg += `👤 *Geplaatst door:* ${notice.author}\n`;
  msg += `📅 *Datum:* ${notice.date}\n\n`;
  msg += `📱 *Reageer & lees meer in het personeelsportaal:*\n`;
  msg += `👉 ${effectiveAppUrl}\n\n`;
  msg += `Groeten, Hans`;

  return msg;
}

/**
 * Generates WhatsApp message for an individual shift modification
 */
export function generateShiftModificationWhatsAppText(params: {
  employeeName: string;
  dayName: string;
  dateStr: string;
  startTime: string;
  endTime: string;
  department: string;
  weekNumber: number;
  changeType: 'aangepast' | 'toegevoegd' | 'verwijderd';
  previousSummary?: string;
  reasonNote?: string;
  appUrl?: string;
  lang?: 'nl' | 'en';
}): string {
  const {
    employeeName,
    dayName,
    dateStr,
    startTime,
    endTime,
    department,
    weekNumber,
    changeType,
    previousSummary,
    reasonNote,
    appUrl,
    lang = 'nl'
  } = params;
  const effectiveAppUrl = appUrl || getShareableAppUrl();
  const icon = changeType === 'verwijderd' ? '❌' : changeType === 'toegevoegd' ? '➕' : '🔄';
  const isSpecial = isSpecialDaysWeek(weekNumber);
  const dateDisplay = dateStr && !dayName.toLowerCase().includes(dateStr.toLowerCase())
    ? `${dayName} ${dateStr}`
    : dayName;

  const isKitchenMod = department.toLowerCase().includes('keuken') || department.toLowerCase().includes('kitchen') || !endTime;
  const formattedHours = formatShiftRangeDisplay(startTime, endTime, lang, isKitchenMod ? 'keuken' : 'zaal');

  if (lang === 'en') {
    const weekHeading = isSpecial ? 'SPECIAL DAYS' : `WEEK ${weekNumber}`;
    const weekLabel = isSpecial ? 'Special Days' : `Week ${weekNumber}`;
    const changeEn = changeType === 'verwijderd' ? 'REMOVED' : changeType === 'toegevoegd' ? 'ADDED' : 'UPDATED';
    let msg = `${icon} *CONFIRMED SHIFT ${changeEn}: ${weekHeading}*\n`;
    msg += `*In De Molen*\n`;
    msg += `══════════════════════════\n\n`;
    msg += `Hi ${employeeName},\n\n`;
    if (changeType === 'verwijderd') {
      msg += `Your confirmed shift on *${dateDisplay}* (${formattedHours}, ${department}) for *${weekLabel}* has been *${reasonNote || 'cancelled / removed'}* by the manager.\n\n`;
    } else {
      msg += `Your confirmed shift for *${weekLabel}* has been *${changeEn.toLowerCase()}* by the manager:\n`;
      if (previousSummary) {
        msg += `• *Previously:* ${previousSummary}\n`;
      }
      msg += `• *New day:* ${dateDisplay}\n`;
      msg += `• *New hours:* ${formattedHours}\n`;
      msg += `• *Department:* ${department}\n\n`;
      msg += `⚠️ _Please review this updated shift and confirm it as 'Seen' in the portal._\n\n`;
    }
    msg += `📱 *Check your current schedule in the portal:*\n`;
    msg += `👉 ${effectiveAppUrl}\n\n`;
    msg += `Best regards,\nHans`;
    return msg;
  }

  const weekHeading = isSpecial ? 'SPECIALE DAGEN' : `WEEK ${weekNumber}`;
  const weekLabel = isSpecial ? 'Speciale dagen' : `Week ${weekNumber}`;

  let msg = `${icon} *BEVESTIGDE SHIFT ${changeType.toUpperCase()}: ${weekHeading}*\n`;
  msg += `*In De Molen*\n`;
  msg += `══════════════════════════\n\n`;
  msg += `Beste ${employeeName},\n\n`;

  if (changeType === 'verwijderd') {
    msg += `Je bevestigde dienst op *${dateDisplay}* (${formattedHours}, ${department}) voor *${weekLabel}* is *${reasonNote || 'geannuleerd / verwijderd'}* door de beheerder.\n\n`;
  } else {
    msg += `Je bevestigde dienst voor *${weekLabel}* is *${changeType}* door de beheerder:\n`;
    if (previousSummary) {
      msg += `• *Voorheen:* ${previousSummary}\n`;
    }
    msg += `• *Nieuwe dag:* ${dateDisplay}\n`;
    msg += `• *Nieuwe uren:* ${formattedHours}\n`;
    msg += `• *Afdeling:* ${department}\n\n`;
    msg += `⚠️ _Gelieve deze gewijzigde dienst opnieuw te bekijken en als 'Gezien' te bevestigen in het portaal._\n\n`;
  }

  msg += `📱 *Controleer je actuele rooster in het portaal:*\n`;
  msg += `👉 ${effectiveAppUrl}\n\n`;
  msg += `Met vriendelijke groeten,\nHans`;

  return msg;
}
