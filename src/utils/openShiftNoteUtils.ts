import { Shift } from '../types';

const OPEN_SHIFT_PROMO_NOTE_REGEX =
  /(?:openstaande\s+(?:shift|dienst)\s*:\s*wie\s+kan\s+er\s+inspringen\??(?:\s*schrijf\s+je\s+direct\s+in!?)?|open\s+shift\s*:\s*who\s+can\s+cover\??(?:\s*(?:sign\s+up\s+now|claim\s+it\s+right\s+away)!?)?)/gi;

/**
 * Verwijdert de standaard openstaande-shift oproeptekst uit een shift-opmerking
 * (met behoud van eventuele andere eigen opmerkingen).
 */
export function stripOpenShiftPromoNote(notes?: string): string {
  if (!notes) return '';
  return notes
    .replace(OPEN_SHIFT_PROMO_NOTE_REGEX, '')
    .replace(/\s*[•|\-—]+\s*$/g, '')
    .replace(/^\s*[•|\-—]+\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Schoont reeds ingenomen/toegewezen shifts op die nog de standaard open-shift tekst bevatten.
 * Openstaande shifts zelf blijven onaangeroerd.
 */
export function sanitizeClaimedOpenShiftNotes(shifts: Shift[]): { shifts: Shift[]; changedCount: number } {
  let changedCount = 0;
  const cleaned = shifts.map((shift) => {
    const isStillOpen = Boolean(shift.isOpenShift || !shift.employeeId || shift.employeeId === 'open_shift');
    if (isStillOpen || !shift.notes) return shift;
    const nextNotes = stripOpenShiftPromoNote(shift.notes);
    if (nextNotes !== shift.notes) {
      changedCount += 1;
      return {
        ...shift,
        notes: nextNotes
      };
    }
    return shift;
  });
  return { shifts: cleaned, changedCount };
}
