import { Department } from '../types';
import { AppLanguage } from './i18n';

/**
 * Availability time helpers for Eet-staminée In De Molen
 * Openingsuren:
 * - Weekdagen (Maandag t/m Donderdag): Open (11u30) tot Sluit (01u00) — beginuren vanaf 11u00 (Zaal)
 * - Vrijdag en Zaterdag: Open (11u30) tot Sluit (02u00) — beginuren vanaf 11u00 (Zaal)
 * - Zondag en Feestdagen: Open (10u00) tot Sluit (0u00) — beginuren vanaf 9u30 (Zaal)
 *
 * Keuken shiften (elke dag):
 * - De hele dag, vanaf 12u00, vanaf 14u00, vanaf 16u00 of vanaf 18u00 (+ Anders)
 *
 * Studenten < 18 jaar:
 * - Mogen niet na 23u00 werken (geen Sluit / Hulpsluit)
 * - Mogen niet langer dan 8u per dag werken
 */

export interface QuickPreset {
  label: string;
  start: string;
  end: string;
  badge?: string;
  description?: string;
}

export interface KitchenAvailabilityChoice {
  value: string;
  nlLabel: string;
  enLabel: string;
  isWholeDay?: boolean;
}

/**
 * Returns the day-specific Sluit option label.
 * - Weekdagen (0..3): 'Sluit (01u00)'
 * - Vrijdag & Zaterdag (4..5): 'Sluit (02u00)'
 * - Zondag (6) & Feestdagen: 'Sluit (0u00)'
 */
export const getSluitOptionLabel = (day: number, isSpecialDays = false): string => {
  if (isSpecialDays) {
    if (day === 2 || day === 4) return '17u00';
    if (day === 6) return 'Sluit (02u00)'; // Nieuwjaarsweekend (za 2 jan)
    return 'Sluit (0u00)'; // Feestdagen tot 0u00
  }
  if (day === 4 || day === 5) return 'Sluit (02u00)';
  if (day === 6) return 'Sluit (0u00)';
  return 'Sluit (01u00)';
};

/**
 * Returns the day-specific Open option label.
 */
export const getOpenOptionLabel = (day: number, isSpecialDays = false): string => {
  if (isSpecialDays) {
    return day === 6 ? 'Open (11u30)' : 'Open (10u00)';
  }
  return day === 6 ? 'Open (10u00)' : 'Open (11u30)';
};

/**
 * Returns structured choices for Kitchen ("Ik ben beschikbaar... / I'm available...")
 * and Manager kitchen shift presets:
 * De hele dag, vanaf 12u00, vanaf 14u00, vanaf 16u00, vanaf 18u00.
 */
export const getKitchenAvailabilityFormChoices = (
  day: number,
  isSpecialDays = false,
  isEarlyClose15 = false
): KitchenAvailabilityChoice[] => {
  const closesAt15 = isEarlyClose15 || (isSpecialDays && (day === 2 || day === 4));
  if (closesAt15) {
    return [
      {
        value: 'Open (10u00)',
        nlLabel: 'De hele dag (tot 15u00)',
        enLabel: 'Whole day (until 15:00)',
        isWholeDay: true
      },
      {
        value: '10u00',
        nlLabel: 'Vanaf 10u00',
        enLabel: 'From 10:00'
      },
      {
        value: '11u00',
        nlLabel: 'Vanaf 11u00',
        enLabel: 'From 11:00'
      },
      {
        value: '12u00',
        nlLabel: 'Vanaf 12u00',
        enLabel: 'From 12:00'
      },
      {
        value: '13u00',
        nlLabel: 'Vanaf 13u00',
        enLabel: 'From 1:00 PM'
      }
    ];
  }

  const wholeDayVal = getOpenOptionLabel(day, isSpecialDays);
  const choices: KitchenAvailabilityChoice[] = [
    {
      value: wholeDayVal,
      nlLabel: 'De hele dag',
      enLabel: 'The whole day',
      isWholeDay: true
    },
    {
      value: '12u00',
      nlLabel: 'Vanaf 12u00',
      enLabel: 'From 12:00'
    },
    {
      value: '14u00',
      nlLabel: 'Vanaf 14u00',
      enLabel: 'From 2:00 PM'
    },
    {
      value: '16u00',
      nlLabel: 'Vanaf 16u00',
      enLabel: 'From 4:00 PM'
    },
    {
      value: '18u00',
      nlLabel: 'Vanaf 18u00',
      enLabel: 'From 6:00 PM'
    }
  ];

  return choices;
};

/**
 * Quick end-time options for kitchen shifts on early-close days (24/12 & 31/12: kitchen closes at 15u00).
 */
export const getKitchenEarlyCloseEndTimes = (): string[] => ['15u00', '14u30', '14u00', '15u30', '16u00'];

/**
 * Formats a start time option label depending on department & language.
 * For Kitchen: displays 'De hele dag' / 'The whole day' for Open, and 'Vanaf ...' / 'From ...' for hours.
 */
export const formatStartTimeOptionLabel = (
  value: string,
  department?: Department,
  lang: AppLanguage = 'nl'
): string => {
  if (department === 'keuken') {
    const lower = (value || '').toLowerCase();
    if (lower.startsWith('open')) {
      return lang === 'en' ? 'The whole day' : 'De hele dag';
    }
    if (value === '12u00') return lang === 'en' ? 'From 12:00' : 'Vanaf 12u00';
    if (value === '14u00') return lang === 'en' ? 'From 2:00 PM' : 'Vanaf 14u00';
    if (value === '16u00') return lang === 'en' ? 'From 4:00 PM' : 'Vanaf 16u00';
    if (value === '18u00') return lang === 'en' ? 'From 6:00 PM' : 'Vanaf 18u00';
  }
  return value;
};

/**
 * Returns available start time options for a given day (optionally scoped by department).
 * 0 = Monday, ..., 6 = Sunday.
 */
export const getBeginTimes = (day: number, department?: Department): string[] => {
  if (department === 'keuken') {
    return getKitchenAvailabilityFormChoices(day, false).map(c => c.value);
  }
  if (day === 6) {
    // Zondag (Zaal): 9u30 en Open (10u00)
    return ['Open (10u00)', '9u30', '10u00', '12u00', '14u00', '16u00', '17u00', '18u00'];
  }
  // Weekdagen en Zaterdag (Zaal): 11u00 en Open (11u30)
  return ['Open (11u30)', '11u00', '11u30', '12u00', '14u00', '16u00', '17u00', '18u00'];
};

/**
 * Opties voor de 'Speciale dagen' (Feestdagen & Eindejaar)
 * - Zon- en feestdagen: 9u30 en Open (10u00) en Sluit (0u00)
 * - Zaterdag (Nieuwjaarsweekend za 2 jan): 11u00 en Open (11u30) en Sluit (02u00)
 */
export const getSpecialDayBeginTimes = (dayIndex: number, department?: Department): string[] => {
  if (department === 'keuken') {
    return getKitchenAvailabilityFormChoices(dayIndex, true).map(c => c.value);
  }
  switch (dayIndex) {
    case 0: // Allerheiligen (zo 1 nov 2026 - feestdag)
      return ['Open (10u00)', '9u30', '10u00', '12u00', '13u00', '14u00', '16u00', '18u00'];
    case 1: // Wapenstilstand (wo 11 nov 2026 - feestdag)
      return ['Open (10u00)', '9u30', '10u00', '11u00', '12u00', '13u00', '14u00', '16u00', '18u00'];
    case 2: // Kerstavond (do 24 dec 2026 - dicht 17u00)
      return ['Open (10u00)', '9u30', '10u00', '11u30', '12u00', '14u00'];
    case 3: // Kerstmis (vr 25 dec 2026 - feestdag)
      return ['Open (10u00)', '9u30', '10u00', '11u30', '12u00', '14u00', '16u00', '18u00'];
    case 4: // Oudejaarsavond (do 31 dec 2026 - dicht 17u00)
      return ['Open (10u00)', '9u30', '10u00', '11u30', '12u00', '14u00'];
    case 5: // Nieuwjaar (vr 1 jan 2027 - feestdag)
      return ['Open (10u00)', '9u30', '10u00', '11u30', '12u00', '14u00', '16u00', '18u00'];
    case 6: // Nieuwjaarsweekend (za 2 jan 2027 - zaterdag)
      return ['Open (11u30)', '11u00', '11u30', '12u00', '14u00', '16u00', '18u00'];
    default:
      return ['Open (10u00)', '9u30', '10u00', '12u00', '14u00', '16u00', '18u00'];
  }
};

/**
 * Eindtijden voor de 'Speciale dagen'
 * Feestdagen sluiten om 0u00 (uitgezonderd Kerstavond & Oudejaarsavond 17u00, en zaterdag 2 jan 02u00)
 */
export const getSpecialDayEndTimes = (
  dayIndex: number,
  _startTime?: string,
  isMinorStudent = false,
  department?: Department
): string[] => {
  // Kerstavond (24/12) & Oudejaarsavond (31/12): keuken sluit om 15u00, zaak (zaal) sluit om 17u00!
  if (dayIndex === 2 || dayIndex === 4) {
    if (department === 'keuken') {
      return ['15u00', '14u30', '14u00'];
    }
    return ['17u00'];
  }

  if (isMinorStudent) {
    return ['23u00', '22u00', '21u00', '18u00'];
  }

  const sluitLabel = getSluitOptionLabel(dayIndex, true);

  // Allerheiligen & Wapenstilstand
  if (dayIndex === 0 || dayIndex === 1) {
    return [sluitLabel, 'Hulpsluit', '23u00', '21u00', '18u00'];
  }

  // Kerstmis, Nieuwjaar, Nieuwjaarsweekend
  return [sluitLabel, 'Hulpsluit', '23u00', '18u00'];
};

/**
 * Returns available end time options for a given day and start time.
 * If isMinorStudent is true, hides Sluit and Hulpsluit.
 */
export const getEndTimes = (day: number, startTime?: string, isMinorStudent = false): string[] => {
  const isSunday = day === 6;
  const start = (startTime || 'Open').toLowerCase();
  const times: string[] = [];

  // Minor students (<18) may NOT work after 23:00!
  if (isMinorStudent) {
    times.push('23u00');
    times.push('22u00');
    times.push('21u00');
    times.push('18u00');
    return times;
  }

  // Eindopties voor meerderjarigen met exact sluitingsuur
  times.push(getSluitOptionLabel(day, false));
  times.push('Hulpsluit');

  // Vaste vertrektijden
  times.push('23u00');
  if (isSunday) {
    times.push('21u00');
  }

  // Vroegere vertrektijd indien men voor 16u00 begint
  const isLateStart = start.includes('16') || start.includes('17') || start.includes('18');
  if (!isLateStart) {
    times.push('18u00');
  }

  return times;
};

/**
 * Normalizes input time strings to match current day-specific options:
 * 'open' / 'de hele dag' / 'the whole day' -> 'Open (11u30)' or 'Open (10u00)'
 * 'sluit' -> 'Sluit (01u00)' / 'Sluit (02u00)' / 'Sluit (0u00)'
 * 'vanaf 16u00' / '16:00' -> '16u00'
 */
export const normalizeAvailabilityTime = (
  val?: string,
  day?: number,
  isSpecialDays = false
): string => {
  if (!val) return '';
  let trimmed = val.trim();
  let lower = trimmed.toLowerCase();

  if (
    lower === 'de hele dag' ||
    lower === 'hele dag' ||
    lower === 'the whole day' ||
    lower === 'whole day' ||
    lower === 'open' ||
    lower.startsWith('open (')
  ) {
    if (day !== undefined) {
      return getOpenOptionLabel(day, isSpecialDays);
    }
    if (lower === 'open (10u00)') return 'Open (10u00)';
    if (lower === 'open (11u30)') return 'Open (11u30)';
    return 'Open';
  }

  if (lower === 'sluit' || lower.startsWith('sluit (')) {
    if (day !== undefined) {
      return getSluitOptionLabel(day, isSpecialDays);
    }
    return 'Sluit';
  }

  if (lower === 'hulpsluit') return 'Hulpsluit';

  // Strip 'vanaf ' or 'from ' prefixes
  if (lower.startsWith('vanaf ')) {
    trimmed = trimmed.slice(6).trim();
    lower = trimmed.toLowerCase();
  } else if (lower.startsWith('from ')) {
    trimmed = trimmed.slice(5).trim();
    lower = trimmed.toLowerCase();
  }

  if (lower === '09u30' || lower === '09:30' || lower === '9:30') return '9u30';
  if (lower === '10:00') return '10u00';
  if (lower === '11:00') return '11u00';
  if (lower === '11:30') return '11u30';
  if (lower === '12:00' || lower === '12h00') return '12u00';
  if (lower === '14:00' || lower === '2h00 pm' || lower === '2:00 pm') return '14u00';
  if (lower === '16:00' || lower === '4h00 pm' || lower === '4:00 pm') return '16u00';
  if (lower === '18:00' || lower === '6h00 pm' || lower === '6:00 pm') return '18u00';

  const hmMatch = lower.match(/^(\d{1,2}):(\d{2})$/);
  if (hmMatch) {
    return `${parseInt(hmMatch[1], 10)}u${hmMatch[2]}`;
  }
  return trimmed;
};

/**
 * Common quick presets for fast 1-click availability filling
 */
export const getQuickAvailabilityPresets = (day: number, isMinor = false, lang: 'nl' | 'en' = 'nl'): QuickPreset[] => {
  const isSunday = day === 6;
  const openLabel = getOpenOptionLabel(day, false);
  const sluitLabel = getSluitOptionLabel(day, false);
  const isEn = lang === 'en';

  if (isMinor) {
    // Presets strictly within legal bounds: max 8h, ending at or before 23:00
    return [
      {
        label: '16u00 - 23u00',
        start: '16u00',
        end: '23u00',
        badge: isEn ? '🌙 Evening (Max 23:00)' : '🌙 Avond (Max 23u)',
        description: isEn ? '7h evening shift (-18 labor law compliant)' : '7 uur avonddienst (conform -18 wetgeving)'
      },
      {
        label: '17u00 - 23u00',
        start: '17u00',
        end: '23u00',
        badge: isEn ? '⚡ Short Evening' : '⚡ Kort Avond',
        description: isEn ? '6h evening shift (until 23:00)' : '6 uur avonddienst (tot 23u00)'
      },
      {
        label: isSunday ? '10u00 - 18u00' : '11u30 - 18u00',
        start: isSunday ? '10u00' : '11u30',
        end: '18u00',
        badge: isEn ? '☀️ Day Shift' : '☀️ Dagdienst',
        description: isEn
          ? (isSunday ? '8h day shift (10:00 to 18:00)' : '6.5h day shift (11:30 to 18:00)')
          : (isSunday ? '8 uur dagdienst (10:00 tot 18:00)' : '6.5 uur dagdienst (11:30 tot 18:00)')
      }
    ];
  }

  return [
    {
      label: `${openLabel} - ${sluitLabel}`,
      start: openLabel,
      end: sluitLabel,
      badge: isEn ? '✨ Full Day' : '✨ Volledig',
      description: isEn
        ? (isSunday ? 'From 10:00 until 00:00' : `From 11:30 until ${day === 4 || day === 5 ? '02:00' : '01:00'}`)
        : (isSunday ? 'Vanaf 10u00 tot 0u00' : `Vanaf 11u30 tot ${day === 4 || day === 5 ? '02u00' : '01u00'}`)
    },
    {
      label: `${openLabel} - Hulpsluit`,
      start: openLabel,
      end: 'Hulpsluit',
      badge: isEn ? '🌓 Pre-close' : '🌓 Hulpsluit',
      description: isEn ? 'From opening until pre-close (00:00)' : 'Vanaf opening tot hulpsluiting (0u00)'
    },
    {
      label: `16u00 - ${sluitLabel}`,
      start: '16u00',
      end: sluitLabel,
      badge: isEn ? '🌙 Evening' : '🌙 Avond',
      description: isEn
        ? `From 16:00 until ${day === 4 || day === 5 ? '02:00' : isSunday ? '00:00' : '01:00'}`
        : `Vanaf 16:00 tot ${day === 4 || day === 5 ? '02u00' : isSunday ? '0u00' : '01u00'}`
    },
    {
      label: '16u00 - Hulpsluit',
      start: '16u00',
      end: 'Hulpsluit',
      badge: isEn ? '⚡ Assist' : '⚡ Hulp',
      description: isEn ? 'From 16:00 until pre-close (00:00)' : 'Vanaf 16:00 tot hulpsluiting (0u00)'
    },
    {
      label: '16u00 - 23u00',
      start: '16u00',
      end: '23u00',
      badge: isEn ? '🕐 Until 23:00' : '🕐 Tot 23u',
      description: isEn ? 'Fixed evening shift until 23:00' : 'Vaste avondshift tot 23:00'
    },
    {
      label: isSunday ? '9u30 - 18u00' : '11u00 - 18u00',
      start: isSunday ? '9u30' : '11u00',
      end: '18u00',
      badge: isEn ? '☀️ Early Day Shift' : '☀️ Vroege Dagshift',
      description: isEn
        ? (isSunday ? '09:30 to 18:00 day shift' : '11:00 to 18:00 day shift')
        : (isSunday ? '9u30 tot 18u00 dagdienst' : '11u00 tot 18u00 dagdienst')
    },
    {
      label: `18u00 - ${sluitLabel}`,
      start: '18u00',
      end: sluitLabel,
      badge: isEn ? '🍸 Late' : '🍸 Laat',
      description: isEn
        ? `From 18:00 until ${day === 4 || day === 5 ? '02:00' : isSunday ? '00:00' : '01:00'}`
        : `Vanaf 18:00 tot ${day === 4 || day === 5 ? '02u00' : isSunday ? '0u00' : '01u00'}`
    }
  ];
};
