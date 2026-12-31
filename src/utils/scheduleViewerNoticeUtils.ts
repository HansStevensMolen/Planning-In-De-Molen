import { Notice } from '../types';

/**
 * Determines whether a notice represents a real planning swap/reassignment ("wissel in de planning")
 * that a read-only schedule viewer (like Patrick Verdrengh) should receive.
 *
 * Strictly EXCLUDES:
 * - Open shift announcements / open shift fills / open shift candidates / freed-shift invites
 * - Availability reminders
 * - Pending swap requests (only completed/approved swaps or direct manager reassignments are shown)
 * - General announcements / schedule publication broadcasts
 */
export function isPlanningSwapNoticeForViewer(notice: Notice, viewerId: string): boolean {
  if (!notice) return false;

  const id = (notice.id || '').toLowerCase();
  const title = (notice.title || '').toLowerCase();
  const content = (notice.content || '').toLowerCase();

  // Never show open-shift or availability-reminder notifications
  if (
    notice.managerAlertType === 'open_shift_signup' ||
    notice.managerAlertType === 'open_shift_claimed' ||
    notice.managerAlertType === 'swap_requested' ||
    id.startsWith('notice_open_') ||
    id.startsWith('notice_freed_') ||
    id.startsWith('notice_avail_') ||
    id.startsWith('notice_reminder_') ||
    title.includes('openstaande dienst') ||
    title.includes('open dienst') ||
    title.includes('open shift') ||
    title.includes('kandidaat voor open') ||
    title.includes('beschikbaarheid') ||
    content.includes('opengesteld als open dienst')
  ) {
    return false;
  }

  // 1. Direct colleague-to-colleague shift swap alert (already logged with managerAlertType === 'shift_swapped')
  if (notice.managerAlertType === 'shift_swapped' || id.startsWith('notice_mgr_swapped_')) {
    return true;
  }

  // 2. Dedicated manager-executed shift swap notice targeted to this schedule viewer
  if (id.startsWith('notice_viewer_swap_')) {
    return !notice.targetEmployeeId || notice.targetEmployeeId === viewerId;
  }

  // 3. Manager-approved shift swap broadcast (handleApproveSwap when !req.isOpenShift)
  if (
    id.startsWith('notice_swap_') &&
    !id.startsWith('notice_swap_done_') &&
    !notice.targetEmployeeId &&
    notice.category === 'wijziging'
  ) {
    return true;
  }

  return false;
}

/**
 * Returns all planning-swap notices visible to a schedule viewer, sorted newest first.
 */
export function getPlanningSwapNoticesForViewer(notices: Notice[], viewerId: string): Notice[] {
  return notices
    .filter((n) => isPlanningSwapNoticeForViewer(n, viewerId))
    .sort((a, b) => {
      const tsA = a.createdAt || Date.parse(a.date || '') || 0;
      const tsB = b.createdAt || Date.parse(b.date || '') || 0;
      return tsB - tsA;
    });
}
