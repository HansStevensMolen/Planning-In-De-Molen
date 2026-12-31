import React, { useState } from 'react';
import { 
  Calendar as CalendarIcon, 
  Check, 
  Clock, 
  AlertTriangle, 
  Megaphone, 
  Users, 
  ArrowLeftRight, 
  Sparkles, 
  CheckCheck, 
  Phone, 
  Mail,
  User,
  Plus,
  Send,
  HelpCircle,
  TrendingUp,
  RotateCcw,
  Facebook,
  Search,
  ExternalLink,
  MessageCircle,
  X,
  PhoneCall,
  Edit3,
  Shield,
  ChevronRight,
  ChevronLeft,
  Info,
  Download,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Copy,
  Lock,
  AlarmClock,
  BellRing,
  LogOut,
  KeyRound,
  ShieldCheck,
  Archive,
  Repeat,
  Volume2,
  Bell,
  AlertOctagon,
  MoreHorizontal,
  ChefHat,
  UtensilsCrossed
} from 'lucide-react';
import { Employee, Shift, Notice, SwapRequest, EmployeeAvailability, DayAvailability, Department, RecurringAvailability, RecurringShiftPreference, RecurringFrequency, AppSettings, WorkedHoursEntry, ScheduleBackup } from '../types';
import { fetchScheduleBackupsFromCloud } from '../services/firebase';
import { computeLastScheduledMap, formatLastScheduledLabels } from '../utils/lastScheduledUtils';
import { isKitchenRelatedNotice, doesNoticeMatchDepartmentFilter, resolveNoticeDepartment } from '../utils/noticeUtils';
import {
  canInteractWithKitchenSection,
  canViewKitchenPlanning,
  getEmployeeDepartment,
  getShiftDepartment,
  isManagerRole,
  isPermanentZaalEmployee,
  isScheduleViewerRole
} from '../utils/accessControl';
import StaffProfileModal from './StaffProfileModal';
import { downloadInDeMolenPdf } from '../utils/inDeMolenPdfGenerator';
import StaffLogin from './StaffLogin';
import StaffShiftAlarmModal from './StaffShiftAlarmModal';
import OpenShiftPopUpModal from './OpenShiftPopUpModal';
import StaffNotificationSettingsModal from './StaffNotificationSettingsModal';
import StaffAvailabilityConfirmationModal from './StaffAvailabilityConfirmationModal';
import { 
  isPushNotificationSupported, 
  getPushNotificationPermission, 
  requestPushNotificationPermission, 
  sendShiftReminderNotification, 
  sendUpcomingShiftNotification,
  send1HourShiftNotification,
  hasShiftNotificationBeenSent, 
  markShiftNotificationAsSent, 
  playAlertChime, 
  PushNotificationStatus 
} from '../utils/shiftAlarmUtils';
import { 
  openWhatsAppForEmployee, 
  exportEmployeeToICS, 
  exportEmployeeToAppleCalendar, 
  exportEmployeeToGoogleCalendarICS, 
  exportEmployeeToOutlook, 
  openEmailForEmployee, 
  formatPhoneForCall, 
  formatPhoneForWhatsApp,
  generateGoogleCalendarUrl,
  generateOutlookWebUrl,
  openGoogleCalendarForShift,
  getShiftStartAndEndDates,
  parseTimeParts
} from '../utils/notificationUtils';
import { 
  AVAILABLE_WEEKS, 
  getWeekMeta, 
  isAvailabilityPastDeadline, 
  getAvailabilityDeadlineInfo, 
  isWeekAvailabilityLocked, 
  CURRENT_WEEK_NUMBER, 
  NEXT_WEEK_NUMBER, 
  getDateOfISOWeek, 
  getDayDateInfo, 
  getAutoActiveWeeks, 
  getAutoArchivedWeeks,
  SPECIAL_DAYS_WEEK_NUMBER,
  SPECIAL_DAYS_LIST,
  isSpecialDaysWeek,
  isWeekArchived,
  isWeekCurrentOrUpcoming,
  getWeekOrderWeight,
  isRecurringApplicableToWeek,
  isKitchenEarlyCloseDay,
  DAYS_SHORT_NL,
  addISOWeeks,
  getEffectiveEmployeeAvailability
} from '../utils/weekUtils';
import { sortEmployeesByFirstName, parseStartTimeToMinutes, deduplicateEmployees } from '../utils/employeeSortUtils';
import StaffHoursTracker from './StaffHoursTracker';
import StaffNextShiftHero from './StaffNextShiftHero';
import { calculateShiftDurationHours, getShiftTimingDetails, isMinorStudent, isShiftEndingAfter23, validateExtraConsecutiveDays } from '../utils/employeeAgeUtils';
import { buildWorkedHoursEntryId, resolveShiftClockTimes } from '../utils/workedHoursUtils';
import { buildMessengerUrl } from '../utils/whatsappNotificationUtils';
import { useLanguage } from '../contexts/LanguageContext';
import {
  AppLanguage,
  AppMode,
  formatShiftRangeDisplay,
  formatShiftTimeDisplay,
  getDayName,
  getDeptLabel,
  getLocalizedDayDateInfo,
  getLocalizedWeekLabel,
  getNoticeCategoryLabel,
  getShortDayName,
  getStatuutLabel,
  SPECIAL_DAYS_EN
} from '../utils/i18n';

import StaffHandbookModal from './StaffHandbookModal';

interface StaffPortalProps {
  employees: Employee[];
  shifts: Shift[];
  notices: Notice[];
  swapRequests: SwapRequest[];
  availabilities: EmployeeAvailability[];
  onAcknowledgeShift: (shiftId: string) => void;
  onAddSwapRequest: (request: Omit<SwapRequest, 'id' | 'status' | 'date'>) => void;
  onColleagueAcceptSwap?: (requestId: string, employeeId: string) => void;
  onUpdateEmployee: (employee: Employee) => void;
  onAddEmployee?: (employee: Omit<Employee, 'id'>) => Employee | void;
  onUpdateAvailability: (employeeId: string, weekNumber: number, days: DayAvailability[]) => void;
  onSignUpForOpenShift?: (swapRequestId: string, employeeId: string, employeeName: string, note?: string) => void;
  onCancelSignUpOpenShift?: (swapRequestId: string, employeeId: string) => void;
  onSelfAssignOpenShift?: (shiftId: string, employeeId: string) => void;
  onAddNoticeComment?: (
    noticeId: string,
    authorId: string,
    authorName: string,
    authorRole: 'beheerder' | 'medewerker',
    content: string
  ) => void;
  onToggleNoticeReaction?: (noticeId: string, emoji: string, employeeId: string) => void;
  appSettings?: AppSettings;
  onMarkNoticeRead?: (noticeId: string, employeeId: string) => void;
  onDismissNotice?: (noticeId: string, employeeId: string) => void;
  onMarkAllNoticesRead?: (employeeId: string) => void;
  workedHours?: WorkedHoursEntry[];
  onSaveWorkedHours?: (entry: WorkedHoursEntry) => void;
  onDeleteWorkedHours?: (entryId: string) => void;
  onAuthChange?: (employeeId: string | null) => void;
  appMode?: AppMode;
}

const DAYS_OF_WEEK = [
  'Maandag',
  'Dinsdag',
  'Woensdag',
  'Donderdag',
  'Vrijdag',
  'Zaterdag',
  'Zondag'
];

import { 
  getBeginTimes as getBeginTimesUtil, 
  getEndTimes as getEndTimesUtil,
  getSpecialDayBeginTimes,
  getSpecialDayEndTimes,
  getOpenOptionLabel,
  getSluitOptionLabel,
  normalizeAvailabilityTime,
  getKitchenAvailabilityFormChoices,
  formatStartTimeOptionLabel
} from '../utils/availabilityTimeOptions';

export const getBeginTimes = (day: number, department?: Department): string[] => getBeginTimesUtil(day, department);
export const getEndTimes = (day: number, startTime: string): string[] => getEndTimesUtil(day, startTime);


const CATEGORY_ICONS = {
  planning: '📅',
  wijziging: '🔄',
  belangrijk: '⚠️',
  algemeen: '💬'
};

const CATEGORY_COLORS = {
  planning: 'bg-blue-50 text-blue-700 border-blue-100',
  wijziging: 'bg-amber-50 text-amber-700 border-amber-100',
  belangrijk: 'bg-red-50 text-red-700 border-red-100',
  algemeen: 'bg-slate-50 text-slate-700 border-slate-100'
};

export interface Shift24HourAlert {
  shift: Shift;
  isWithin24Hours: boolean;
  isWithin1Hour?: boolean;
  isOngoing: boolean;
  timeRemainingText: string;
  dayLabel: string;
  formattedDate: string;
  totalHours: number;
}

/**
 * Calculates whether a shift starts within 24 hours, within 1 hour, or is currently ongoing,
 * providing rich Dutch countdown information for visual indicators.
 */
export const getShift24HourDetails = (
  shift: Shift,
  now: Date = new Date(),
  lang: AppLanguage = 'nl'
): Shift24HourAlert | null => {
  if (!shift.startTime) return null;

  const isEn = lang === 'en';
  const currentISOWeek = shift.weekNumber || CURRENT_WEEK_NUMBER;
  const { startDate: shiftDate, endDate } = getShiftStartAndEndDates(shift, currentISOWeek);

  const msToStart = shiftDate.getTime() - now.getTime();
  const msToEnd = endDate.getTime() - now.getTime();

  const isOngoing = msToStart <= 0 && msToEnd > 0;
  const isWithin24Hours = (msToStart > 0 && msToStart <= 24 * 60 * 60 * 1000) || isOngoing;
  const isWithin1Hour = msToStart > 0 && msToStart <= 60 * 60 * 1000;

  if (!isWithin24Hours && !isOngoing) {
    return null;
  }

  const isKitchenDept = shift.department === 'keuken';
  const endDisplay = formatShiftTimeDisplay(shift.endTime, lang);
  let timeRemainingText = '';
  if (isOngoing) {
    timeRemainingText = isKitchenDept
      ? (isEn ? 'Active now' : 'Nu actief')
      : (isEn ? `Active now (until ${endDisplay})` : `Nu actief (tot ${endDisplay})`);
  } else {
    const totalMinutes = Math.max(0, Math.floor(msToStart / (1000 * 60)));
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h === 0) {
      timeRemainingText = isEn ? `Starts in ${m} min` : `Begint over ${m} min`;
    } else if (m === 0) {
      timeRemainingText = isEn ? `Starts in ${h}h` : `Begint over ${h} uur`;
    } else {
      timeRemainingText = isEn ? `Starts in ${h}h ${m}m` : `Begint over ${h}u en ${m}m`;
    }
  }

  const durationHours = calculateShiftDurationHours(
    shift.startTime,
    shift.endTime,
    shift.day,
    shift.notes,
    currentISOWeek,
    shift.department
  );

  const isToday = shiftDate.toDateString() === now.toDateString();
  const tomorrow = new Date(now.getTime() + 86400000);
  const isTomorrow = shiftDate.toDateString() === tomorrow.toDateString();

  const baseDayLabel = isSpecialDaysWeek(currentISOWeek)
    ? ((isEn ? SPECIAL_DAYS_EN[shift.day]?.title : SPECIAL_DAYS_LIST[shift.day]?.title) || getDayName(shift.day, lang))
    : getDayName(shift.day, lang);
  let dayLabel = baseDayLabel;
  if (isToday) {
    dayLabel = isEn ? `Today (${baseDayLabel})` : `Vandaag (${baseDayLabel})`;
  } else if (isTomorrow) {
    dayLabel = isEn ? `Tomorrow (${baseDayLabel})` : `Morgen (${baseDayLabel})`;
  }

  const formattedDate = shiftDate.toLocaleDateString(isEn ? 'en-GB' : 'nl-BE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  return {
    shift,
    isWithin24Hours,
    isWithin1Hour,
    isOngoing,
    timeRemainingText,
    dayLabel,
    formattedDate,
    totalHours: durationHours
  };
};

const isShiftWithin24Hours = (dayIndex: number, startTimeStr: string, weekNumber?: number): boolean => {
  const dummyShift: Shift = {
    id: 'temp_check',
    employeeId: '',
    day: dayIndex,
    startTime: startTimeStr,
    endTime: '23:59',
    weekNumber,
    status: 'published',
    acknowledged: false,
    updatedAt: Date.now()
  };
  const details = getShift24HourDetails(dummyShift);
  return !!details?.isWithin24Hours;
};

export default function StaffPortal({
  employees,
  shifts,
  notices,
  swapRequests,
  availabilities,
  onAcknowledgeShift,
  onAddSwapRequest,
  onColleagueAcceptSwap,
  onUpdateEmployee,
  onAddEmployee,
  onUpdateAvailability,
  onSignUpForOpenShift,
  onCancelSignUpOpenShift,
  onSelfAssignOpenShift,
  onAddNoticeComment,
  onToggleNoticeReaction,
  appSettings,
  onMarkNoticeRead,
  onDismissNotice,
  onMarkAllNoticesRead,
  workedHours = [],
  onSaveWorkedHours,
  onDeleteWorkedHours,
  onAuthChange,
  appMode: propAppMode
}: StaffPortalProps) {
  const { lang, t, appMode: contextAppMode } = useLanguage();
  const activeAppMode: AppMode = propAppMode || contextAppMode;
  const isKitchenMode = activeAppMode === 'keuken';
  const isEn = lang === 'en';
  const hoursUnit = isEn ? 'h' : 'u';

  // Staff notice replies & self-assign confirmation state
  const [staffNoticeReplyText, setStaffNoticeReplyText] = useState<{ [noticeId: string]: string }>({});
  const [selfAssignConfirmShift, setSelfAssignConfirmShift] = useState<Shift | null>(null);

  // Handbook & Richtlijnen modal state
  const [showHandbookModal, setShowHandbookModal] = useState<boolean>(false);
  const [handbookInitialSection, setHandbookInitialSection] = useState<string>('all');
  const [showAllMobileUpcoming, setShowAllMobileUpcoming] = useState<boolean>(false);

  // Authenticated Staff Member ID (Personal Login with PIN)
  const [loggedInStaffId, setLoggedInStaffId] = useState<string | null>(() => {
    try {
      const local = localStorage.getItem('staff_logged_in_id');
      if (local && employees.some(e => e.id === local)) return local;
      const session = sessionStorage.getItem('staff_logged_in_id');
      if (session && employees.some(e => e.id === session)) return session;
    } catch {
      // ignore storage errors
    }
    return null;
  });

  // Notify parent when authenticated staff ID changes
  React.useEffect(() => {
    if (onAuthChange) {
      onAuthChange(loggedInStaffId);
    }
  }, [loggedInStaffId, onAuthChange]);

  // Keep loggedInStaffId in sync if the list of employees changes or a non-authorized Zaal staff member is in kitchen mode
  React.useEffect(() => {
    if (!loggedInStaffId) return;
    const emp = employees.find(e => e.id === loggedInStaffId);
    const invalidForKitchen = isKitchenMode && emp && !canViewKitchenPlanning(emp);
    if (!emp || invalidForKitchen) {
      setLoggedInStaffId(null);
      try {
        localStorage.removeItem('staff_logged_in_id');
        sessionStorage.removeItem('staff_logged_in_id');
      } catch {}
    }
  }, [employees, loggedInStaffId, isKitchenMode]);

  const activeEmployeeId = loggedInStaffId || '';

  // Track read/dismissed notice IDs in localStorage so a notice disappears permanently once viewed
  const [viewedNoticeIds, setViewedNoticeIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(`cafe_viewed_notice_ids_${activeEmployeeId}`);
      if (stored) {
        return new Set(JSON.parse(stored));
      }
    } catch {}
    return new Set();
  });

  // Re-sync viewedNoticeIds when activeEmployeeId changes
  React.useEffect(() => {
    if (!activeEmployeeId) return;
    try {
      const stored = localStorage.getItem(`cafe_viewed_notice_ids_${activeEmployeeId}`);
      if (stored) {
        setViewedNoticeIds(new Set(JSON.parse(stored)));
      } else {
        setViewedNoticeIds(new Set());
      }
    } catch {}
  }, [activeEmployeeId]);

  // Helper to check if a notice was viewed/dismissed
  const isNoticeViewed = (notice: Notice): boolean => {
    if (!activeEmployeeId) return false;
    if (viewedNoticeIds.has(notice.id)) return true;
    if (notice.readBy && notice.readBy.includes(activeEmployeeId)) return true;
    if (notice.dismissedBy && notice.dismissedBy.includes(activeEmployeeId)) return true;
    return false;
  };

  const handleMarkNoticeAsViewed = (noticeId: string) => {
    setViewedNoticeIds(prev => {
      const updated = new Set(prev);
      updated.add(noticeId);
      try {
        localStorage.setItem(`cafe_viewed_notice_ids_${activeEmployeeId}`, JSON.stringify(Array.from(updated)));
      } catch {}
      return updated;
    });

    if (onMarkNoticeRead && activeEmployeeId) {
      onMarkNoticeRead(noticeId, activeEmployeeId);
    }
    if (onDismissNotice && activeEmployeeId) {
      onDismissNotice(noticeId, activeEmployeeId);
    }
  };

  const handleMarkAllNoticesAsViewed = () => {
    const allIds = notices
      .filter(n => {
        if (n.targetEmployeeId && n.targetEmployeeId !== activeEmployeeId) return false;
        const emp = employees.find(e => e.id === activeEmployeeId);
        if (emp && !isManagerRole(emp)) {
          if (getEmployeeDepartment(emp) === 'keuken') {
            return isKitchenRelatedNotice(n, shifts, employees);
          }
          return resolveNoticeDepartment(n, shifts, employees) !== 'keuken';
        }
        return isKitchenMode ? isKitchenRelatedNotice(n, shifts, employees) : true;
      })
      .map(n => n.id);
    setViewedNoticeIds(prev => {
      const updated = new Set([...prev, ...allIds]);
      try {
        localStorage.setItem(`cafe_viewed_notice_ids_${activeEmployeeId}`, JSON.stringify(Array.from(updated)));
      } catch {}
      return updated;
    });

    if (onMarkAllNoticesRead && activeEmployeeId) {
      onMarkAllNoticesRead(activeEmployeeId);
    }
  };

  const resetTransientPortalState = () => {
    setShowReminderModal(false);
    setHasAutoTriggeredAlert(false);
    setShowOpenShiftsModal(false);
    setShowAvailConfirmModal(false);
    setAvailConfirmData(null);
    setShowCalendarModal(false);
    setCalendarTargetShift(null);
    setShowLateNoticeModal(false);
    setShowNotificationSettingsModal(false);
    setSelectedColleagueForModal(null);
    setSelfAssignConfirmShift(null);
    setSelectedShiftForSwap('');
    setSwapReason('');
    setTargetColleagueId('');
    setShowStaffMobileMoreSheet(false);
    setCustomKitchenStartDays({});
    setCustomKitchenRecurringDays({});
  };

  const handleStaffLoginSuccess = (employee: Employee, rememberMe: boolean) => {
    resetTransientPortalState();
    setLoggedInStaffId(employee.id);
    try {
      if (rememberMe) {
        localStorage.setItem('staff_logged_in_id', employee.id);
        sessionStorage.removeItem('staff_logged_in_id');
      } else {
        sessionStorage.setItem('staff_logged_in_id', employee.id);
        localStorage.removeItem('staff_logged_in_id');
      }
    } catch {}
    if (onAuthChange) {
      onAuthChange(employee.id);
    }
    if (isScheduleViewerRole(employee)) {
      return;
    }
    setSuccessMsg(
      t(
        `Welkom terug, ${employee.name}! Je bent veilig ingelogd in je persoonlijke portaal.`,
        `Welcome back, ${employee.name}! You are safely logged into your personal portal.`
      )
    );
    setTimeout(() => setSuccessMsg(null), 4500);
  };

  const handleStaffLogout = () => {
    resetTransientPortalState();
    try {
      localStorage.removeItem('staff_logged_in_id');
      sessionStorage.removeItem('staff_logged_in_id');
    } catch {}
    setLoggedInStaffId(null);
    setSuccessMsg(t('Je bent veilig uitgelogd. Tot de volgende dienst!', 'You have safely logged out. See you next shift!'));
    setTimeout(() => setSuccessMsg(null), 4000);
  };
  
  // Profile modal state for self-service editing (naam, GSM, facebook)
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [profileModalTarget, setProfileModalTarget] = useState<Employee | null>(null);

  const handleOpenEditMyProfile = () => {
    setProfileModalTarget(currentEmployee || null);
    setShowProfileModal(true);
  };

  const handleOpenCreateNewProfile = () => {
    setProfileModalTarget(null);
    setShowProfileModal(true);
  };

  const handleSaveEmployeeProfile = (updated: Employee) => {
    onUpdateEmployee(updated);
    if (selectedColleagueForModal?.id === updated.id) {
      setSelectedColleagueForModal(updated);
    }
    setSuccessMsg(t(`✅ Jouw gegevens (${updated.name}) zijn succesvol opgeslagen!`, `✅ Your details (${updated.name}) have been saved successfully!`));
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleAddNewEmployeeProfile = (newEmpData: Omit<Employee, 'id'>) => {
    if (onAddEmployee) {
      const activeEmp = employees.find(e => e.id === loggedInStaffId);
      const targetDept: Department = isKitchenMode || (activeEmp && getEmployeeDepartment(activeEmp) === 'keuken' && !isManagerRole(activeEmp))
        ? 'keuken'
        : 'zaal';
      const created = onAddEmployee({
        ...newEmpData,
        department: targetDept
      });
      setShowProfileModal(false);
      if (created) {
        handleStaffLoginSuccess(created, true);
        setSuccessMsg(
          t(
            `🎉 Welkom bij Café In De Molen, ${created.name}! Je bent succesvol toegevoegd en direct ingelogd. Duid nu jouw beschikbaarheid aan.`,
            `🎉 Welcome to Café In De Molen, ${created.name}! You have been added and logged in automatically. Please enter your availability now.`
          )
        );
      } else {
        setSuccessMsg(
          t(
            `🎉 Welkom, ${newEmpData.name}! Je bent geregistreerd in het personeelssysteem.`,
            `🎉 Welcome, ${newEmpData.name}! You are now registered in the staff portal.`
          )
        );
      }
      setTimeout(() => setSuccessMsg(null), 6000);
    }
  };
  
  // Tabs within Staff Portal
  const [activeSubTab, setActiveSubTab] = useState<'rooster' | 'keuken' | 'uren' | 'beschikbaarheid' | 'ruilen' | 'berichten' | 'collegas' | 'instellingen'>('rooster');
  const [showNotificationSettingsModal, setShowNotificationSettingsModal] = useState<boolean>(false);
  const [showStaffMobileMoreSheet, setShowStaffMobileMoreSheet] = useState<boolean>(false);
  const [mobileTeamRosterDayIdx, setMobileTeamRosterDayIdx] = useState<number>(() => (new Date().getDay() + 6) % 7);
  const [mobileTeamRosterViewMode, setMobileTeamRosterViewMode] = useState<'day' | 'grid'>('day');

  // Roster week selection state
  const [selectedRosterWeek, setSelectedRosterWeek] = useState<number>(CURRENT_WEEK_NUMBER);
  const [showRosterArchiveMenu, setShowRosterArchiveMenu] = useState<boolean>(false);
  const [showAvailArchiveMenu, setShowAvailArchiveMenu] = useState<boolean>(false);

  // Availability state: default to the first open week (CURRENT_WEEK_NUMBER + 2 ISO-safe)
  const [selectedWeek, setSelectedWeek] = useState<number>(() => addISOWeeks(CURRENT_WEEK_NUMBER, 2));
  const [tempAvailability, setTempAvailability] = useState<Record<number, { status: DayAvailability['status'], notes: string, startTime?: string, endTime?: string }>>({});
  const [swapBoardOnlyMyDept, setSwapBoardOnlyMyDept] = useState<boolean>(true);
  
  // Availability submission confirmation modal state (eenmalige bevestiging per indiening)
  const [showAvailConfirmModal, setShowAvailConfirmModal] = useState<boolean>(false);
  const [availConfirmData, setAvailConfirmData] = useState<{
    weekNumber: number;
    days: DayAvailability[];
    submittedAt: number;
    isRecurring?: boolean;
    notes?: string;
  } | null>(null);

  // Input states for mandatory first-login contact data entry
  const [firstLoginEmail, setFirstLoginEmail] = useState<string>('');
  const [firstLoginPhone, setFirstLoginPhone] = useState<string>('');

  // Form states
  const [selectedShiftForSwap, setSelectedShiftForSwap] = useState<string>('');
  const [swapReason, setSwapReason] = useState<string>('');
  const [targetColleagueId, setTargetColleagueId] = useState<string>('');

  // Modals and view filter
  const [showLateNoticeModal, setShowLateNoticeModal] = useState<boolean>(false);
  const [lateNoticeWeek, setLateNoticeWeek] = useState<number>(CURRENT_WEEK_NUMBER);
  const [rosterDeptFilter, setRosterDeptFilter] = useState<'all' | 'zaal' | 'keuken'>('all');
  const [noticesDeptFilter, setNoticesDeptFilter] = useState<'all' | 'zaal' | 'keuken'>('all');
  const [customKitchenStartDays, setCustomKitchenStartDays] = useState<Record<number, boolean>>({});
  const [customKitchenRecurringDays, setCustomKitchenRecurringDays] = useState<Record<number, boolean>>({});

  // Colleagues directory state
  const [selectedColleagueForModal, setSelectedColleagueForModal] = useState<Employee | null>(null);
  const [colleagueSearchQuery, setColleagueSearchQuery] = useState<string>('');
  const [colleagueDeptFilter, setColleagueDeptFilter] = useState<'all' | 'zaal' | 'keuken'>('all');
  const [isEditingMyContact, setIsEditingMyContact] = useState<boolean>(false);
  const [editPhoneInput, setEditPhoneInput] = useState<string>('');
  const [editFacebookInput, setEditFacebookInput] = useState<string>('');

  // Info message
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Calendar integration modal state
  const [showCalendarModal, setShowCalendarModal] = useState<boolean>(false);
  const [calendarTargetShift, setCalendarTargetShift] = useState<Shift | null>(null);
  const [calendarTypeTab, setCalendarTypeTab] = useState<'google' | 'apple' | 'outlook' | 'universal'>('google');

  // Open shifts pop-up modal state
  const [showOpenShiftsModal, setShowOpenShiftsModal] = useState<boolean>(false);

  // Active Employee object & Zaal / Keuken Access Control
  // (Permanent 'Vast' Zaal staff may consult the kitchen schedule read-only)
  const currentEmployee = employees.find(e => e.id === activeEmployeeId);
  const isEmployeeManager = isManagerRole(currentEmployee);
  const isKitchenStaff = Boolean(currentEmployee && getEmployeeDepartment(currentEmployee) === 'keuken' && !isEmployeeManager);
  const isPermanentZaalStaff = isPermanentZaalEmployee(currentEmployee);
  const isZaalOnlyStaff = Boolean(currentEmployee && getEmployeeDepartment(currentEmployee) === 'zaal' && !isPermanentZaalStaff && !isEmployeeManager);
  const canViewKitchen = canViewKitchenPlanning(currentEmployee);
  const canInteractKitchen = canInteractWithKitchenSection(currentEmployee);
  const isEffectiveKitchenPortal = isKitchenStaff || (isEmployeeManager && isKitchenMode);
  const isReadOnlyKitchenView = isPermanentZaalStaff && isKitchenMode;

  const availDepartment: Department = isEmployeeManager
    ? (isKitchenMode ? 'keuken' : 'zaal')
    : getEmployeeDepartment(currentEmployee);
  const isKitchenAvailMode = availDepartment === 'keuken';

  // Enforce allowed activeSubTab per employee department & sync read-only kitchen mode switch
  React.useEffect(() => {
    if (!currentEmployee) return;
    if (activeSubTab === 'keuken' && !canViewKitchen) {
      setActiveSubTab('rooster');
      return;
    }
    if (isReadOnlyKitchenView && activeSubTab !== 'keuken') {
      setActiveSubTab('keuken');
    }
  }, [currentEmployee?.id, activeSubTab, canViewKitchen, isReadOnlyKitchenView]);

  const [scheduleBackups, setScheduleBackups] = useState<ScheduleBackup[]>(() => {
    try {
      const saved = localStorage.getItem('cafe_schedule_backups');
      return saved ? (JSON.parse(saved) as ScheduleBackup[]) : [];
    } catch {
      return [];
    }
  });

  React.useEffect(() => {
    fetchScheduleBackupsFromCloud()
      .then((backups) => {
        if (Array.isArray(backups) && backups.length > 0) {
          setScheduleBackups(backups);
        }
      })
      .catch(() => {
        // fallback to local cache
      });
  }, []);

  const staffLastScheduledMap = React.useMemo(
    () => computeLastScheduledMap(employees, shifts, scheduleBackups),
    [employees, shifts, scheduleBackups]
  );

  // Shifts strictly scoped to the employee's own working department (never crossing Zaal <-> Keuken)
  const scopedPortalShifts = React.useMemo(() => {
    if (isEmployeeManager) {
      return isKitchenMode
        ? shifts.filter(s => getShiftDepartment(s, employees) === 'keuken')
        : shifts;
    }
    const allowedDept: Department = isKitchenStaff ? 'keuken' : 'zaal';
    return shifts.filter(s => getShiftDepartment(s, employees) === allowedDept);
  }, [shifts, employees, isEmployeeManager, isKitchenMode, isKitchenStaff]);

  // Filter open shifts that can be claimed by staff (strictly own department)
  const availableOpenShifts = scopedPortalShifts.filter(s =>
    (s.isOpenShift || s.employeeId === 'open_shift') &&
    s.status === 'published' &&
    isWeekCurrentOrUpcoming(s.weekNumber, CURRENT_WEEK_NUMBER)
  );

  const scopedColleagues = React.useMemo(() => {
    const operationalStaff = employees.filter(e => !isScheduleViewerRole(e));
    if (isEmployeeManager) {
      return isKitchenMode ? operationalStaff.filter(e => getEmployeeDepartment(e) === 'keuken') : operationalStaff;
    }
    const allowedDept: Department = isKitchenStaff ? 'keuken' : 'zaal';
    return operationalStaff.filter(e => getEmployeeDepartment(e) === allowedDept);
  }, [employees, isEmployeeManager, isKitchenMode, isKitchenStaff]);

  // Sync default department filters when mode or logged-in employee changes
  React.useEffect(() => {
    if (isEffectiveKitchenPortal) {
      setRosterDeptFilter('keuken');
      setNoticesDeptFilter('keuken');
      setColleagueDeptFilter('keuken');
    } else if (isZaalOnlyStaff) {
      setRosterDeptFilter('zaal');
      setNoticesDeptFilter('all');
      setColleagueDeptFilter('zaal');
    } else if (isPermanentZaalStaff) {
      setRosterDeptFilter(isKitchenMode ? 'keuken' : 'zaal');
      setNoticesDeptFilter('all');
      setColleagueDeptFilter('zaal');
    } else {
      setRosterDeptFilter('all');
      setNoticesDeptFilter('all');
      setColleagueDeptFilter('all');
    }
  }, [isKitchenMode, currentEmployee?.id, isEffectiveKitchenPortal, isZaalOnlyStaff, isPermanentZaalStaff]);

  // Scoped notices for the logged-in portal (kitchen sees only kitchen notices; zaal excludes kitchen-only notices)
  const scopedPortalNotices = React.useMemo(() => {
    return notices.filter(n => {
      if (n.targetEmployeeId && n.targetEmployeeId !== activeEmployeeId) return false;
      if (isEmployeeManager) {
        return isKitchenMode ? isKitchenRelatedNotice(n, shifts, employees) : true;
      }
      if (isKitchenStaff) {
        return isKitchenRelatedNotice(n, shifts, employees);
      }
      return resolveNoticeDepartment(n, shifts, employees) !== 'keuken';
    });
  }, [notices, activeEmployeeId, isEmployeeManager, isKitchenMode, isKitchenStaff, shifts, employees]);

  // Dedicated Kitchen ('keuken') derived data for the Kitchen portal tab
  const kitchenStaff = React.useMemo(
    () => sortEmployeesByFirstName(deduplicateEmployees(employees.filter(e => e.department === 'keuken' && !isScheduleViewerRole(e)))),
    [employees]
  );

  const kitchenShiftsAll = React.useMemo(
    () => shifts.filter(s => (s.department || 'zaal') === 'keuken'),
    [shifts]
  );

  const kitchenWeekShifts = React.useMemo(
    () =>
      kitchenShiftsAll
        .filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedRosterWeek && s.status === 'published')
        .sort((a, b) => {
          if (a.day !== b.day) return a.day - b.day;
          const diff = parseStartTimeToMinutes(a.startTime) - parseStartTimeToMinutes(b.startTime);
          if (diff !== 0) return diff;
          return (a.startTime || '').localeCompare(b.startTime || '');
        }),
    [kitchenShiftsAll, selectedRosterWeek]
  );

  const myKitchenWeekShifts = React.useMemo(
    () => kitchenWeekShifts.filter(s => s.employeeId === activeEmployeeId),
    [kitchenWeekShifts, activeEmployeeId]
  );

  const kitchenOpenShifts = React.useMemo(
    () =>
      kitchenShiftsAll.filter(
        s =>
          (s.isOpenShift || s.employeeId === 'open_shift') &&
          s.status === 'published' &&
          isWeekCurrentOrUpcoming(s.weekNumber, CURRENT_WEEK_NUMBER)
      ),
    [kitchenShiftsAll]
  );

  const kitchenNotices = React.useMemo(
    () =>
      notices.filter(
        n =>
          (!n.targetEmployeeId || n.targetEmployeeId === activeEmployeeId) &&
          isKitchenRelatedNotice(n, shifts, employees)
      ),
    [notices, activeEmployeeId, shifts, employees]
  );

  const unreadKitchenNoticesCount = kitchenNotices.filter(n => !isNoticeViewed(n)).length;

  // Flexi, Student, Extra (and Vast) can enter fixed/recurring availability
  const isFlexiStudentExtra = Boolean(
    currentEmployee && (
      currentEmployee.statuut === 'Flexi' ||
      currentEmployee.statuut === 'Student' ||
      currentEmployee.statuut === 'Extra' ||
      currentEmployee.statuut === 'Vast'
    )
  );

  const [availViewMode, setAvailViewMode] = useState<'weekly' | 'recurring'>('weekly');
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringFrequency>('every_week');
  const [recurringActive, setRecurringActive] = useState<boolean>(true);
  const [recurringDays, setRecurringDays] = useState<RecurringShiftPreference[]>(() => {
    return Array.from({ length: 7 }, (_, i) => ({
      day: i,
      status: 'unavailable' as const,
      startTime: getOpenOptionLabel(i),
      endTime: getSluitOptionLabel(i),
      notes: ''
    }));
  });
  const [recurringNotes, setRecurringNotes] = useState<string>('');

  // Sync recurring availability from currentEmployee
  React.useEffect(() => {
    if (currentEmployee?.recurringAvailability) {
      setRecurringFrequency(currentEmployee.recurringAvailability.frequency || 'every_week');
      setRecurringActive(currentEmployee.recurringAvailability.active !== false);
      setRecurringNotes(currentEmployee.recurringAvailability.notes || '');
      if (currentEmployee.recurringAvailability.days && currentEmployee.recurringAvailability.days.length === 7) {
        setRecurringDays(currentEmployee.recurringAvailability.days.map(rd => ({
          ...rd,
          startTime: normalizeAvailabilityTime(rd.startTime, rd.day) || getOpenOptionLabel(rd.day),
          endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(rd.endTime, rd.day) || getSluitOptionLabel(rd.day))
        })));
      }
    } else {
      setRecurringFrequency('every_week');
      setRecurringActive(true);
      setRecurringNotes('');
      // Standaard beginnen met niet-beschikbaar zodat enkel de vaste werkdagen worden aangeduid
      setRecurringDays(Array.from({ length: 7 }, (_, i) => ({
        day: i,
        status: 'unavailable' as const,
        startTime: getOpenOptionLabel(i),
        endTime: isKitchenAvailMode ? '' : getSluitOptionLabel(i),
        notes: ''
      })));
    }
  }, [currentEmployee?.id, currentEmployee?.recurringAvailability, isKitchenAvailMode]);

  const handleSaveRecurringAvailability = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentEmployee) return;

    const sanitizedRecurringDays = recurringDays.map(rd => ({
      ...rd,
      endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(rd.endTime, rd.day) || getSluitOptionLabel(rd.day))
    }));

    const updatedEmp: Employee = {
      ...currentEmployee,
      recurringAvailability: {
        frequency: recurringFrequency,
        active: recurringActive,
        days: sanitizedRecurringDays,
        notes: recurringNotes.trim() || undefined,
        updatedAt: Date.now()
      }
    };

    onUpdateEmployee(updatedEmp);

    // Zorg dat in alle weken ENKEL de dag(en) van hun vaste beschikbaarheid aangeduid staan als beschikbaar!
    // We synchroniseren dit direct naar alle actieve weken in de database.
    if (recurringActive) {
      staffActiveWeeks.forEach(w => {
        if (w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER) return;
        const isApp = isRecurringApplicableToWeek(recurringFrequency, w.weekNumber);
        
        // Kijk of er al een bestaande opgave voor deze week was (bijv. een eerdere afmelding)
        const existingForWeek = availabilities.find(a => a.employeeId === currentEmployee.id && a.weekNumber === w.weekNumber);
        
        const weekDays: DayAvailability[] = Array.from({ length: 7 }, (_, dIdx) => {
          if (!isApp) {
            return {
              day: dIdx,
              status: 'unavailable',
              startTime: getOpenOptionLabel(dIdx),
              endTime: isKitchenAvailMode ? '' : getSluitOptionLabel(dIdx),
              notes: t('Niet inzetbaar in deze week (vaste cyclus)', 'Not available this week (fixed cycle)')
            };
          }
          const rd = sanitizedRecurringDays.find(x => x.day === dIdx);
          const isFixed = Boolean(rd && (rd.status === 'available' || rd.status === 'preferred'));
          const existingDay = existingForWeek?.days?.find(x => x.day === dIdx);

          if (isFixed) {
            // Als er reeds een specifieke afmelding was voor deze vaste dag, behoud die afmelding
            if (existingDay && existingDay.status === 'unavailable') {
              return {
                day: dIdx,
                status: 'unavailable',
                startTime: getOpenOptionLabel(dIdx),
                endTime: isKitchenAvailMode ? '' : getSluitOptionLabel(dIdx),
                notes: existingDay.notes || t('Afgemeld voor deze vaste dag', 'Cancelled for this fixed day')
              };
            }
            return {
              day: dIdx,
              status: rd!.status,
              startTime: normalizeAvailabilityTime(rd!.startTime, dIdx) || getOpenOptionLabel(dIdx),
              endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(rd!.endTime, dIdx) || getSluitOptionLabel(dIdx)),
              notes: rd!.notes || ''
            };
          }

          // Niet-vaste dagen zijn ALTIJD niet-beschikbaar in alle weken
          return {
            day: dIdx,
            status: 'unavailable',
            startTime: getOpenOptionLabel(dIdx),
            endTime: isKitchenAvailMode ? '' : getSluitOptionLabel(dIdx),
            notes: ''
          };
        });

        onUpdateAvailability(currentEmployee.id, w.weekNumber, weekDays);
      });
    }

    // Bevestigingsoverzicht tonen voor vaste beschikbaarheid
    const recDaysArray: DayAvailability[] = (sanitizedRecurringDays || []).map(rd => ({
      day: rd.day,
      status: rd.status,
      startTime: normalizeAvailabilityTime(rd.startTime, rd.day) || getOpenOptionLabel(rd.day),
      endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(rd.endTime, rd.day) || getSluitOptionLabel(rd.day)),
      notes: rd.notes || ''
    }));

    const confirmation = {
      weekNumber: selectedWeek,
      days: recDaysArray,
      submittedAt: Date.now(),
      isRecurring: true,
      notes: recurringNotes || undefined
    };
    setAvailConfirmData(confirmation);
    setShowAvailConfirmModal(true);
    playAlertChime();

    setSuccessMsg(
      t(
        '🔁 Je vaste beschikbaarheid is succesvol opgeslagen! In alle weken staan nu enkel jouw vaste werkdag(en) op beschikbaar.',
        '🔁 Your recurring availability has been saved! Only your fixed workday(s) are marked available across all weeks.'
      )
    );
    setTimeout(() => setSuccessMsg(null), 6000);
  };

  const handleApplyRecurringToSelectedWeek = () => {
    const rec = currentEmployee?.recurringAvailability;
    if (!rec?.days) return;
    const isApplicableWeek = isRecurringApplicableToWeek(rec.frequency, selectedWeek);
    const isSpecialDays = selectedWeek === SPECIAL_DAYS_WEEK_NUMBER;
    const newTemp: Record<number, { status: DayAvailability['status'], notes: string, startTime?: string, endTime?: string }> = {};

    for (let d = 0; d < 7; d++) {
      if (isApplicableWeek) {
        const rd = rec.days.find(x => x.day === d);
        if (rd && (rd.status === 'available' || rd.status === 'preferred')) {
          newTemp[d] = {
            status: rd.status,
            notes: rd.notes || '',
            startTime: normalizeAvailabilityTime(rd.startTime, d, isSpecialDays) || getOpenOptionLabel(d, isSpecialDays),
            endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(rd.endTime, d, isSpecialDays) || getSluitOptionLabel(d, isSpecialDays))
          };
        } else {
          newTemp[d] = {
            status: 'unavailable',
            notes: '',
            startTime: getOpenOptionLabel(d, isSpecialDays),
            endTime: isKitchenAvailMode ? '' : getSluitOptionLabel(d, isSpecialDays)
          };
        }
      } else {
        newTemp[d] = {
          status: 'unavailable',
          notes: t('Niet inzetbaar in deze week (vaste cyclus)', 'Not available this week (fixed cycle)'),
          startTime: getOpenOptionLabel(d, isSpecialDays),
          endTime: isKitchenAvailMode ? '' : getSluitOptionLabel(d, isSpecialDays)
        };
      }
    }

    setTempAvailability(newTemp);
    setSuccessMsg(
      t(
        `⚡ Jouw vaste beschikbaarheid is overgenomen voor Week ${selectedWeek}! Enkel je vaste dag(en) staan op beschikbaar. Klik hieronder op "Opslaan & Versturen" om te bevestigen.`,
        `⚡ Your recurring availability was applied to Week ${selectedWeek}! Only your fixed day(s) are set to available. Click "Save & Send" below to confirm.`
      )
    );
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleOpenColleagueModal = (colleague: Employee) => {
    setSelectedColleagueForModal(colleague);
    setIsEditingMyContact(false);
    if (colleague.id === currentEmployee?.id) {
      setEditPhoneInput(colleague.phone || '');
      setEditFacebookInput(colleague.facebookUrl || '');
    }
  };

  const handleSaveMyContactInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    const updated: Employee = {
      ...currentEmployee,
      phone: editPhoneInput.trim(),
      facebookUrl: editFacebookInput.trim() || undefined
    };
    onUpdateEmployee(updated);
    setSelectedColleagueForModal(updated);
    setIsEditingMyContact(false);
    setSuccessMsg(t('Jouw contactgegevens en Facebook-profiel zijn succesvol bijgewerkt!', 'Your contact details and Facebook profile have been updated!'));
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Sync inputs with current employee when profile changes or they log in/out
  React.useEffect(() => {
    if (currentEmployee) {
      setFirstLoginEmail(currentEmployee.email || '');
      setFirstLoginPhone(currentEmployee.phone || '');
    }
  }, [activeEmployeeId, currentEmployee?.id]);

  // Load existing availability when employee or week shifts
  React.useEffect(() => {
    const existing = availabilities.find(a => a.employeeId === activeEmployeeId && a.weekNumber === selectedWeek);
    const initialTemp: Record<number, { status: DayAvailability['status'], notes: string, startTime?: string, endTime?: string }> = {};

    const rec = currentEmployee?.recurringAvailability;
    const hasRecurring = Boolean(rec?.active && rec.days && rec.days.length > 0);
    const isApplicableWeek = hasRecurring && isRecurringApplicableToWeek(rec?.frequency, selectedWeek);
    const isSpecialDays = selectedWeek === SPECIAL_DAYS_WEEK_NUMBER;

    // Initialiseer de 7 dagen van de week:
    // Als personeel vaste beschikbaarheid heeft ingesteld:
    // Staan in ALLE weken ENKEL de dag(en) van hun vaste beschikbaarheid aangeduid als beschikbaar!
    // Alle overige dagen zijn standaard 'unavailable' (Niet-beschikbaar).
    for (let d = 0; d < 7; d++) {
      const defOpen = getOpenOptionLabel(d, isSpecialDays);
      const defSluit = isKitchenAvailMode ? '' : getSluitOptionLabel(d, isSpecialDays);
      if (hasRecurring) {
        if (isApplicableWeek) {
          const recDay = rec!.days.find(rd => rd.day === d);
          if (recDay && (recDay.status === 'available' || recDay.status === 'preferred')) {
            initialTemp[d] = {
              status: recDay.status,
              notes: recDay.notes || '',
              startTime: normalizeAvailabilityTime(recDay.startTime, d, isSpecialDays) || defOpen,
              endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(recDay.endTime, d, isSpecialDays) || defSluit)
            };
          } else {
            initialTemp[d] = {
              status: 'unavailable',
              notes: '',
              startTime: defOpen,
              endTime: defSluit
            };
          }
        } else {
          initialTemp[d] = {
            status: 'unavailable',
            notes: t('Niet inzetbaar in deze week (vaste cyclus)', 'Not available this week (fixed cycle)'),
            startTime: defOpen,
            endTime: defSluit
          };
        }
      } else {
        // Medewerkers zonder vaste beschikbaarheid: standaard 7 dagen open
        initialTemp[d] = {
          status: 'available',
          notes: '',
          startTime: defOpen,
          endTime: defSluit
        };
      }
    }

    // Als er al een expliciete opgave voor deze week is ingediend (bijv. een eerdere afmelding voor een vaste werkdag):
    if (existing && existing.days) {
      existing.days.forEach(dayAvail => {
        const defOpen = getOpenOptionLabel(dayAvail.day, isSpecialDays);
        const defSluit = isKitchenAvailMode ? '' : getSluitOptionLabel(dayAvail.day, isSpecialDays);
        if (hasRecurring) {
          const recDay = rec!.days.find(rd => rd.day === dayAvail.day);
          const isFixed = Boolean(recDay && (recDay.status === 'available' || recDay.status === 'preferred'));
          if (isFixed) {
            // Indien afgemeld voor deze vaste dag
            if (dayAvail.status === 'unavailable') {
              initialTemp[dayAvail.day] = {
                status: 'unavailable',
                notes: dayAvail.notes || t('Afgemeld voor deze vaste dag', 'Cancelled for this fixed day'),
                startTime: defOpen,
                endTime: defSluit
              };
            } else {
              initialTemp[dayAvail.day] = {
                status: dayAvail.status,
                notes: dayAvail.notes || '',
                startTime: normalizeAvailabilityTime(dayAvail.startTime, dayAvail.day, isSpecialDays) || normalizeAvailabilityTime(recDay?.startTime, dayAvail.day, isSpecialDays) || defOpen,
                endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(dayAvail.endTime, dayAvail.day, isSpecialDays) || normalizeAvailabilityTime(recDay?.endTime, dayAvail.day, isSpecialDays) || defSluit)
              };
            }
          }
          // Niet-vaste dagen blijven ALTIJD 'unavailable' (enkel vaste dagen staan als beschikbaar aangeduid)
        } else {
          initialTemp[dayAvail.day] = {
            status: dayAvail.status,
            notes: dayAvail.notes || '',
            startTime: normalizeAvailabilityTime(dayAvail.startTime, dayAvail.day, isSpecialDays) || defOpen,
            endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(dayAvail.endTime, dayAvail.day, isSpecialDays) || defSluit)
          };
        }
      });
    }

    setTempAvailability(initialTemp);
  }, [activeEmployeeId, selectedWeek, availabilities, currentEmployee?.recurringAvailability, isKitchenAvailMode]);

  // Active weeks vs automatically archived previous weeks
  const staffActiveWeeks = getAutoActiveWeeks(CURRENT_WEEK_NUMBER, [], shifts);
  const staffArchivedWeeks = getAutoArchivedWeeks(CURRENT_WEEK_NUMBER, shifts, availabilities);

  const isSelectedRosterWeekArchived = isWeekArchived(selectedRosterWeek, CURRENT_WEEK_NUMBER);
  const isSelectedAvailWeekArchived = isWeekArchived(selectedWeek, CURRENT_WEEK_NUMBER);

  // Filters for the selected roster week
  const rosterWeekShifts = scopedPortalShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedRosterWeek);
  const isRosterWeekDraft = React.useMemo(() => {
    const publishedCount = rosterWeekShifts.filter(s => s.status === 'published').length;
    return publishedCount === 0;
  }, [rosterWeekShifts]);
  const personalShifts = rosterWeekShifts
    .filter(s => s.employeeId === activeEmployeeId && s.status === 'published')
    .sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      const diff = parseStartTimeToMinutes(a.startTime) - parseStartTimeToMinutes(b.startTime);
      if (diff !== 0) return diff;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  const personalWeekHours = React.useMemo(() => {
    return Math.round(personalShifts.reduce((acc, sh) => acc + calculateShiftDurationHours(sh.startTime, sh.endTime, sh.day, sh.notes, sh.weekNumber ?? selectedRosterWeek, sh.department || currentEmployee?.department), 0) * 10) / 10;
  }, [personalShifts, selectedRosterWeek, currentEmployee?.department]);
  const unconfirmedShifts = personalShifts.filter(s => !s.acknowledged);
  const otherEmployees = sortEmployeesByFirstName(deduplicateEmployees(scopedColleagues.filter(e => e.id !== activeEmployeeId)));

  // Live timer to update countdown for shifts within 24 hours
  const [currentTime, setCurrentTime] = useState<Date>(() => new Date());

  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Compute shifts starting within 24 hours or ongoing for active employee (checked across all published shifts)
  const allPersonalPublishedShifts = scopedPortalShifts.filter(s => s.employeeId === activeEmployeeId && s.status === 'published');
  const upcomingShifts24h = allPersonalPublishedShifts
    .map(sh => getShift24HourDetails(sh, currentTime, lang))
    .filter((d): d is Shift24HourAlert => d !== null && d.isWithin24Hours)
    .sort((a, b) => {
      if (a.isOngoing && !b.isOngoing) return -1;
      if (!a.isOngoing && b.isOngoing) return 1;
      return a.shift.startTime.localeCompare(b.shift.startTime);
    });

  const nextUrgentShift = upcomingShifts24h[0] || null;
  const upcomingShifts1h = upcomingShifts24h.filter(d => d.isWithin1Hour && !d.isOngoing);

  // VISUEEL ALARM & PUSH NOTIFICATIE: Diensten binnen 24 uur die nog NIET zijn bevestigd ("Gezien")
  const unconfirmedShifts24h = upcomingShifts24h.filter(d => !d.shift.acknowledged);
  const hasUnconfirmedShifts24h = unconfirmedShifts24h.length > 0;

  // Alle aankomende gepubliceerde diensten voor deze medewerker (chronologisch geordend vanaf nu)
  const myUpcomingShifts = React.useMemo(() => {
    return allPersonalPublishedShifts
      .map(sh => {
        const week = sh.weekNumber || CURRENT_WEEK_NUMBER;
        const { startDate, endDate } = getShiftStartAndEndDates(sh, week);
        const alert24 = getShift24HourDetails(sh, currentTime, lang);
        const durationHours = calculateShiftDurationHours(sh.startTime, sh.endTime, sh.day, sh.notes, sh.weekNumber ?? week, sh.department || currentEmployee?.department);
        const isPast = endDate.getTime() < currentTime.getTime();
        const isOngoing = startDate.getTime() <= currentTime.getTime() && endDate.getTime() > currentTime.getTime();
        return {
          shift: sh,
          week,
          startDate,
          endDate,
          alert24,
          durationHours,
          isPast,
          isOngoing,
          formattedDate: startDate.toLocaleDateString(isEn ? 'en-GB' : 'nl-BE', {
            weekday: 'long',
            day: 'numeric',
            month: 'long'
          })
        };
      })
      .filter(item => !item.isPast)
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  }, [allPersonalPublishedShifts, currentTime, lang, isEn, currentEmployee?.department]);

  // Berichten & meldingen gericht aan deze medewerker (gewijzigd, geannuleerd of vrijgekomen shift waarvoor men beschikbaar is)
  // Verdwijnt direct zodra het 1 keer bekeken of gesloten is!
  const shiftChangeNotices = scopedPortalNotices.filter(n => 
    n.targetEmployeeId === activeEmployeeId && 
    (n.category === 'wijziging' || (n.category === 'planning' && n.title.includes('Vrijgekomen'))) &&
    !isNoticeViewed(n)
  );

  // Aantal ongelezen mededelingen voor deze medewerker (ongelezen verdwijnen zodra bekeken)
  const unreadNoticesCount = scopedPortalNotices.filter(n => {
    if (n.targetEmployeeId && n.targetEmployeeId !== activeEmployeeId) return false;
    return !isNoticeViewed(n);
  }).length;

  // Push notification permission state & automated reminder dialog state
  const [pushStatus, setPushStatus] = useState<PushNotificationStatus>(() => getPushNotificationPermission());
  const [showReminderModal, setShowReminderModal] = useState<boolean>(false);
  const [hasAutoTriggeredAlert, setHasAutoTriggeredAlert] = useState<boolean>(false);

  // Notificatie wanneer de beheerder een shift heeft gewijzigd of een shift is vrijgekomen (1 keer weergeven)
  React.useEffect(() => {
    if (!currentEmployee || shiftChangeNotices.length === 0) return;
    const latestChange = shiftChangeNotices[0];
    if (latestChange.targetEmployeeId && latestChange.targetEmployeeId !== currentEmployee.id) return;
    const key = `shift_alert_notif_seen_${currentEmployee.id}_${latestChange.id}`;
    const alreadySeen = (localStorage.getItem(key) === 'true') || (sessionStorage.getItem(key) === 'true');
    if (!alreadySeen) {
      localStorage.setItem(key, 'true');
      sessionStorage.setItem(key, 'true');
      playAlertChime();
      if (getPushNotificationPermission() === 'granted') {
        try {
          const body = latestChange.content.includes(currentEmployee.name)
            ? latestChange.content
            : `Beste ${currentEmployee.name}, ${latestChange.content}`;
          new Notification(latestChange.title, {
            body,
            icon: '/favicon.ico'
          });
        } catch (e) {
          console.warn('Push error:', e);
        }
      }
    }
  }, [shiftChangeNotices.length, currentEmployee?.id]);

  // Notificatie wanneer de beheerder een nieuw werkrooster heeft gepubliceerd (1 keer weergeven)
  React.useEffect(() => {
    if (!currentEmployee || scopedPortalNotices.length === 0) return;
    const latestPlanningNotice = scopedPortalNotices.find(n =>
      n.category === 'planning' &&
      (!n.targetEmployeeId || n.targetEmployeeId === currentEmployee.id) &&
      !isNoticeViewed(n)
    );
    if (!latestPlanningNotice) return;
    const key = `planning_publish_notif_seen_${currentEmployee.id}_${latestPlanningNotice.id}`;
    const alreadySeen = (localStorage.getItem(key) === 'true') || (sessionStorage.getItem(key) === 'true');
    if (!alreadySeen) {
      localStorage.setItem(key, 'true');
      sessionStorage.setItem(key, 'true');
      playAlertChime();
      if (getPushNotificationPermission() === 'granted') {
        try {
          const body = latestPlanningNotice.content.includes(currentEmployee.name)
            ? latestPlanningNotice.content
            : `Beste ${currentEmployee.name}, ${latestPlanningNotice.content}`;
          new Notification(latestPlanningNotice.title, {
            body,
            icon: '/favicon.ico'
          });
        } catch (e) {
          console.warn('Push error:', e);
        }
      }
    }
  }, [scopedPortalNotices, currentEmployee?.id]);

  // Notificatie wanneer er een herinnering binnenkomt over ontbrekende beschikbaarheid (1 keer weergeven)
  React.useEffect(() => {
    if (!currentEmployee || scopedPortalNotices.length === 0) return;
    const availNotice = scopedPortalNotices.find(n =>
      (n.targetEmployeeId === currentEmployee.id || (!n.targetEmployeeId && n.category === 'planning')) &&
      n.title.toLowerCase().includes('beschikbaarheid') &&
      !isNoticeViewed(n)
    );
    if (!availNotice) return;
    const key = `avail_reminder_seen_${currentEmployee.id}_${availNotice.id}`;
    const alreadySeen = (localStorage.getItem(key) === 'true') || (sessionStorage.getItem(key) === 'true');
    if (!alreadySeen) {
      localStorage.setItem(key, 'true');
      sessionStorage.setItem(key, 'true');
      playAlertChime();
      if (getPushNotificationPermission() === 'granted') {
        try {
          const body = availNotice.content.includes(currentEmployee.name)
            ? availNotice.content
            : `Beste ${currentEmployee.name}, ${availNotice.content}`;
          new Notification(availNotice.title, {
            body,
            icon: '/favicon.ico'
          });
        } catch (e) {
          console.warn('Push error:', e);
        }
      }
    }
  }, [scopedPortalNotices, currentEmployee?.id]);

  // Automatische Push-Notificatie & Automatisch Herinneringsbericht bij diensten die binnen 24 uur of 1 uur beginnen (1 keer weergeven)
  React.useEffect(() => {
    if (!currentEmployee) return;

    // 1. Verstuur automatische push-notificatie naar toestel als permissie actief is en nog niet verzonden in deze sessie
    if (upcomingShifts24h.length > 0) {
      upcomingShifts24h.forEach(alert => {
        // Urgent 1-uur herinnering
        if (alert.isWithin1Hour && !alert.isOngoing) {
          const key1h = `shift_1h_notif_sent_${currentEmployee.id}_${alert.shift.id}`;
          const sent1h = (localStorage.getItem(key1h) === 'true') || (sessionStorage.getItem(key1h) === 'true');
          if (!sent1h) {
            localStorage.setItem(key1h, 'true');
            sessionStorage.setItem(key1h, 'true');
            send1HourShiftNotification(currentEmployee, alert, lang);
          }
        }

        if (!hasShiftNotificationBeenSent(alert.shift.id, currentEmployee.id)) {
          let sent = false;
          if (!alert.shift.acknowledged) {
            sent = sendShiftReminderNotification(currentEmployee, alert, lang);
          } else {
            sent = sendUpcomingShiftNotification(currentEmployee, alert, lang);
          }
          if (sent) {
            markShiftNotificationAsSent(alert.shift.id, currentEmployee.id);
          }
        }
      });

      // 2. Toon automatisch in-app herinneringsbericht (pop-up) eenmalig (1 keer weergeven)
      try {
        const isDismissed = (localStorage.getItem(`dismissed_reminder_modal_${currentEmployee.id}`) === 'true') || (sessionStorage.getItem(`dismissed_reminder_modal_${currentEmployee.id}`) === 'true');
        if (!hasAutoTriggeredAlert && !isDismissed) {
          setShowReminderModal(true);
          setHasAutoTriggeredAlert(true);
          playAlertChime();
        }
      } catch {}
    }

    // 3. Toon automatisch openstaande shiften pop-up venster (eenmalig) als er open diensten zijn en geen 24u dienstherinnering
    try {
      const isDismissedOpenShifts = (localStorage.getItem(`dismissed_open_shifts_modal_${currentEmployee.id}`) === 'true') || (sessionStorage.getItem(`dismissed_open_shifts_modal_${currentEmployee.id}`) === 'true');
      if (!isDismissedOpenShifts && availableOpenShifts.length > 0 && !showReminderModal && upcomingShifts24h.length === 0) {
        setShowOpenShiftsModal(true);
      }
    } catch {}
  }, [upcomingShifts24h.length, currentEmployee?.id, availableOpenShifts.length]);

  // All published shifts for the team view (strictly gated by department: Zaal <-> Keuken never cross)
  const teamRosterWeekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedRosterWeek);
  const publishedTeamShifts = teamRosterWeekShifts.filter(s => {
    if (s.status !== 'published') return false;
    const dept = getShiftDepartment(s, employees);
    if (isEffectiveKitchenPortal) return dept === 'keuken';
    if (isZaalOnlyStaff) return dept === 'zaal';
    if (rosterDeptFilter === 'all') return true;
    return dept === rosterDeptFilter;
  });

  const handleSelectEmployee = (id: string) => {
    resetTransientPortalState();
    setLoggedInStaffId(id);
    setSuccessMsg(null);
  };

  const handleSaveFirstLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstLoginEmail.trim() || !firstLoginPhone.trim()) {
      setSuccessMsg(t('Vul a.u.b. zowel je e-mailadres als je mobiele nummer (GSM) in.', 'Please enter both your email address and mobile phone number.'));
      setTimeout(() => setSuccessMsg(null), 5000);
      return;
    }
    onUpdateEmployee({
      ...currentEmployee,
      email: firstLoginEmail.trim(),
      phone: firstLoginPhone.trim(),
      firstLoginComplete: true
    });
    setSuccessMsg(t('Je contactgegevens zijn opgeslagen en je portal is nu ontgrendeld! Welkom.', 'Your contact details are saved and your portal is now unlocked! Welcome.'));
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleSaveAvailability = () => {
    if (isWeekAvailabilityLocked(selectedWeek, CURRENT_WEEK_NUMBER, appSettings)) {
      setSuccessMsg(t(`🔒 Week ${selectedWeek} is momenteel vergrendeld door de beheerder. Beschikbaarheden voor deze week kunnen niet meer gewijzigd worden.`, `🔒 Week ${selectedWeek} is currently locked by the manager. Availability for this week can no longer be changed.`));
      setTimeout(() => setSuccessMsg(null), 6000);
      return;
    }

    const isSpec = selectedWeek === SPECIAL_DAYS_WEEK_NUMBER;
    const daysArray: DayAvailability[] = Object.entries(tempAvailability).map(([dayStr, info]) => {
      const typedInfo = info as { status: DayAvailability['status']; notes: string, startTime?: string, endTime?: string };
      const dNum = parseInt(dayStr, 10);
      const normStart = typedInfo.status !== 'unavailable'
        ? (normalizeAvailabilityTime(typedInfo.startTime, dNum, isSpec) || getOpenOptionLabel(dNum, isSpec))
        : undefined;
      const normEnd = typedInfo.status !== 'unavailable'
        ? (isKitchenAvailMode ? '' : (normalizeAvailabilityTime(typedInfo.endTime, dNum, isSpec) || getSluitOptionLabel(dNum, isSpec)))
        : undefined;
      return {
        day: dNum,
        status: typedInfo.status,
        notes: typedInfo.notes,
        startTime: normStart,
        endTime: normEnd
      };
    });

    onUpdateAvailability(activeEmployeeId, selectedWeek, daysArray);

    // Bevestigingsoverzicht genereren en tonen aan personeel (1 keer direct na opslaan)
    const confirmation = {
      weekNumber: selectedWeek,
      days: daysArray,
      submittedAt: Date.now(),
      isRecurring: false
    };
    setAvailConfirmData(confirmation);
    setShowAvailConfirmModal(true);
    playAlertChime();

    setSuccessMsg(t(`✅ Bedankt! Je beschikbaarheid voor Week ${selectedWeek} is netjes opgeslagen & veilig gesynchroniseerd!`, `✅ Thank you! Your availability for Week ${selectedWeek} has been saved & synced safely!`));
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleCloseAvailConfirmModal = () => {
    setShowAvailConfirmModal(false);
    if (activeEmployeeId && availConfirmData) {
      try {
        localStorage.setItem(`cafe_avail_confirmed_seen_${activeEmployeeId}_w${availConfirmData.weekNumber}`, 'true');
      } catch {}
    }
  };

  const handleAcknowledgeClick = (shiftId: string) => {
    onAcknowledgeShift(shiftId);
    playAlertChime();
    setSuccessMsg(
      isEffectiveKitchenPortal
        ? '✅ Shift confirmed! Thank you.'
        : t('✅ Dienst succesvol gelezen & bevestigd ("Gezien")! De beheerder ziet nu een groen vinkje.', '✅ Shift confirmed! Thank you.')
    );
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleAcknowledgeAllUnconfirmed = (shiftIds?: string[]) => {
    const ids = shiftIds || unconfirmedShifts24h.map(u => u.shift.id);
    ids.forEach(id => onAcknowledgeShift(id));
    playAlertChime();
    setSuccessMsg(
      isEffectiveKitchenPortal
        ? '✅ All shifts confirmed! Thank you.'
        : t('🎉 Alle aankomende diensten binnen 24 uur zijn succesvol bevestigd als "Gezien"!', '✅ All shifts confirmed! Thank you.')
    );
    setShowReminderModal(false);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleCloseReminderModal = () => {
    setShowReminderModal(false);
    if (currentEmployee) {
      try {
        localStorage.setItem(`dismissed_reminder_modal_${currentEmployee.id}`, 'true');
        sessionStorage.setItem(`dismissed_reminder_modal_${currentEmployee.id}`, 'true');
      } catch {}
    }
  };

  const handleRequestPushPermission = async () => {
    const res = await requestPushNotificationPermission();
    setPushStatus(res);
    playAlertChime();
    if (res === 'granted') {
      setSuccessMsg(t('🔔 Push-notificaties succesvol ingeschakeld! Je ontvangt direct meldingen bij diensten < 24u.', '🔔 Push notifications enabled! You will receive alerts for shifts within 24h.'));
      if (currentEmployee && unconfirmedShifts24h.length > 0) {
        sendShiftReminderNotification(currentEmployee, unconfirmedShifts24h[0], lang);
      }
    } else if (res === 'denied') {
      setSuccessMsg(t('⚠️ Push-notificaties zijn geblokkeerd in je browser-instellingen.', '⚠️ Push notifications are blocked in your browser settings.'));
    }
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleTestNotification = () => {
    if (!currentEmployee) return;
    playAlertChime();
    if (pushStatus === 'granted') {
      if (unconfirmedShifts24h.length > 0) {
        sendShiftReminderNotification(currentEmployee, unconfirmedShifts24h[0], lang);
      } else {
        new Notification(t('🔔 Café In De Molen - Push Test', '🔔 Café In De Molen - Push Test'), {
          body: t(`Beste ${currentEmployee.name}, push-notificaties werken uitstekend op jouw toestel!`, `Hi ${currentEmployee.name}, push notifications are working great on your device!`),
          icon: '/favicon.ico'
        });
      }
      setSuccessMsg(t('🔔 Test-notificatie is verstuurd naar je browser/toestel!', '🔔 Test notification sent to your browser/device!'));
    } else {
      handleRequestPushPermission();
    }
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleSubmitSwap = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShiftForSwap || !swapReason) {
      setSuccessMsg(t('Vul a.u.b. alle velden in om het ruilverzoek in te dienen.', 'Please fill in all fields to submit your swap request.'));
      setTimeout(() => setSuccessMsg(null), 4000);
      return;
    }

    onAddSwapRequest({
      shiftId: selectedShiftForSwap,
      requesterId: activeEmployeeId,
      reason: swapReason,
      targetEmployeeId: targetColleagueId || undefined
    });

    setSuccessMsg(t('Je ruilverzoek is ingediend! De manager heeft een melding ontvangen.', 'Your swap request has been submitted! The manager has been notified.'));
    setSelectedShiftForSwap('');
    setSwapReason('');
    setTargetColleagueId('');
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  // If not logged in, render the secure Personal Staff Login component
  if (!loggedInStaffId || !currentEmployee) {
    return (
      <div className="space-y-6 font-sans">
        <StaffLogin
          employees={employees}
          onLoginSuccess={handleStaffLoginSuccess}
          onRegisterNewEmployee={handleOpenCreateNewProfile}
          appMode={activeAppMode}
        />
        {showProfileModal && (
          <StaffProfileModal
            isOpen={showProfileModal}
            onClose={() => setShowProfileModal(false)}
            employee={profileModalTarget}
            onSaveEmployee={handleSaveEmployeeProfile}
            onAddEmployee={handleAddNewEmployeeProfile}
            allEmployeesCount={employees.length}
            defaultDepartment={isKitchenMode ? 'keuken' : 'zaal'}
          />
        )}
      </div>
    );
  }

  // Schedule viewer accounts (e.g., Patrick Verdrengh) use the dedicated ScheduleViewerPortal only
  if (isScheduleViewerRole(currentEmployee)) {
    return null;
  }

  return (
    <div className="space-y-5 font-sans">
      {/* Success Notification Alert */}
      {successMsg && (
        <div className="bg-emerald-100 text-emerald-950 font-bold rounded-2xl p-3.5 border border-emerald-300 flex items-center space-x-2.5 text-xs shadow-xs animate-in fade-in">
          <Check size={16} className="shrink-0 text-emerald-600 stroke-[3]" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Compacte Mobiele Header (< md) voor een rustige startpagina */}
      <div className="md:hidden bg-white rounded-2xl p-3 border border-orange-100 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center font-black text-sm text-white shadow-xs uppercase shrink-0 ring-2 ring-orange-100"
              style={{ backgroundColor: currentEmployee.color || '#ea580c' }}
            >
              {currentEmployee.avatarUrl ? (
                <img src={currentEmployee.avatarUrl} alt={currentEmployee.name} className="w-full h-full object-cover" />
              ) : (
                currentEmployee.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-slate-900 tracking-tight truncate">{currentEmployee.name}</h2>
              <div className="text-[11px] text-slate-500 font-semibold truncate">
                {getDeptLabel(currentEmployee.department, lang, true)} • {getStatuutLabel(currentEmployee.statuut, lang)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenEditMyProfile}
              className="w-9 h-9 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 flex items-center justify-center active:scale-95 transition cursor-pointer"
              aria-label={t('Gegevens & PIN', 'Details & PIN')}
              title={t('Gegevens & PIN', 'Details & PIN')}
            >
              <Edit3 size={15} />
            </button>
            <button
              type="button"
              onClick={() => setShowNotificationSettingsModal(true)}
              className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center active:scale-95 transition cursor-pointer"
              aria-label={t('Notificaties', 'Notifications')}
              title={t('Notificaties', 'Notifications')}
            >
              <BellRing size={15} />
            </button>
            <button
              type="button"
              onClick={handleStaffLogout}
              className="w-9 h-9 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 flex items-center justify-center active:scale-95 transition cursor-pointer"
              aria-label={t('Uitloggen', 'Log out')}
              title={t('Uitloggen', 'Log out')}
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>

        {/* 4 duidelijke mobiele snelkoppelingen */}
        {!isReadOnlyKitchenView && (() => {
          const mobileOpenShiftsCount = shifts.filter(s => {
            if (!(s.isOpenShift || s.employeeId === 'open_shift')) return false;
            if (s.status === 'draft') return false;
            const shDept = s.department || 'zaal';
            if (isEffectiveKitchenPortal || isKitchenMode) return shDept === 'keuken';
            return shDept === currentEmployee.department;
          }).length;
          const mainRoosterTab = (isEffectiveKitchenPortal || isKitchenMode) && canViewKitchen ? 'keuken' : 'rooster';

          return (
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => { setActiveSubTab(mainRoosterTab); setSuccessMsg(null); }}
                className={`relative py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                  activeSubTab === 'rooster' || activeSubTab === 'keuken'
                    ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <CalendarIcon size={15} />
                <span className="truncate max-w-full">{t('Rooster', 'Schedule')}</span>
                {unconfirmedShifts.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                    {unconfirmedShifts.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => { setActiveSubTab('beschikbaarheid'); setSuccessMsg(null); }}
                className={`py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                  activeSubTab === 'beschikbaarheid'
                    ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Sparkles size={15} />
                <span className="truncate max-w-full">{t('Beschikb.', 'Avail.')}</span>
              </button>

              <button
                type="button"
                onClick={() => { setActiveSubTab('ruilen'); setSuccessMsg(null); }}
                className={`relative py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                  activeSubTab === 'ruilen'
                    ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <ArrowLeftRight size={15} />
                <span className="truncate max-w-full">{t('Open/Ruil', 'Open/Swap')}</span>
                {mobileOpenShiftsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center">
                    {mobileOpenShiftsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => { setActiveSubTab('uren'); setSuccessMsg(null); }}
                className={`py-2 px-1 rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                  activeSubTab === 'uren'
                    ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                <Clock size={15} />
                <span className="truncate max-w-full">{t('Uren', 'Hours')}</span>
              </button>
            </div>
          );
        })()}
      </div>

      {/* Persoonlijke Profielkaart (Desktop/Tablet) */}
      <div className="hidden md:block bg-white rounded-3xl p-4 sm:p-5 border border-orange-100 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div 
              className="w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center font-black text-base text-white shadow-sm uppercase shrink-0 ring-2 ring-orange-100"
              style={{ backgroundColor: currentEmployee.color || '#ea580c' }}
            >
              {currentEmployee.avatarUrl ? (
                <img src={currentEmployee.avatarUrl} alt={currentEmployee.name} className="w-full h-full object-cover" />
              ) : (
                currentEmployee.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-black text-slate-900 tracking-tight">{currentEmployee.name}</h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                  <ShieldCheck size={11} className="text-emerald-600" />
                  <span>{t('Ingelogd', 'Logged in')}</span>
                </span>
              </div>
              <div className="text-xs text-slate-500 font-semibold flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-lg bg-orange-50 text-orange-800 border border-orange-200">
                  {getDeptLabel(currentEmployee.department, lang, true)}
                </span>
                <span>•</span>
                <span className="text-slate-700 font-bold">{getStatuutLabel(currentEmployee.statuut, lang)}</span>
              </div>
              {staffLastScheduledMap[currentEmployee.id] && (() => {
                const lsLabels = formatLastScheduledLabels(staffLastScheduledMap[currentEmployee.id], lang);
                if (!lsLabels) return null;
                return (
                  <div
                    className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200 text-[11px] font-bold"
                    title={`${t('Laatst ingeplande dag', 'Last scheduled day')}: ${lsLabels.fullLabel}`}
                  >
                    <CalendarIcon size={11} className="text-indigo-600 shrink-0" />
                    <span>{t('Laatst ingeplande dag', 'Last scheduled day')}: {lsLabels.dayLabel}</span>
                  </div>
                );
              })()}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <button
              type="button"
              onClick={handleOpenEditMyProfile}
              className="flex-1 sm:flex-none min-h-[42px] sm:min-h-0 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 shadow-xs cursor-pointer whitespace-nowrap"
              title={t('Naam, GSM, Facebookprofiel en pincode aanpassen', 'Edit name, mobile number, Facebook profile & PIN')}
            >
              <Edit3 size={14} />
              <span>{t('Gegevens & PIN', 'Details & PIN')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNotificationSettingsModal(true)}
              className="min-h-[42px] sm:min-h-0 px-3.5 py-2 bg-white hover:bg-orange-50 text-orange-700 border border-orange-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer whitespace-nowrap"
              title={t('Notificatievoorkeuren beheren', 'Manage notification preferences')}
            >
              <BellRing size={14} className="text-orange-600" />
              <span>{t('Notificaties', 'Notifications')}</span>
            </button>
            <button
              type="button"
              onClick={handleStaffLogout}
              className="min-h-[42px] sm:min-h-0 px-3.5 py-2 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer whitespace-nowrap"
              title={t('Log uit van dit apparaat', 'Log out of this device')}
            >
              <LogOut size={14} />
              <span>{t('Uitloggen', 'Log out')}</span>
            </button>
          </div>
        </div>

        {(currentEmployee.phone || currentEmployee.facebookUrl) && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            {currentEmployee.phone && (
              <a
                href={`tel:${currentEmployee.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-50 hover:bg-orange-50 text-slate-800 border border-slate-200 font-bold transition whitespace-nowrap"
                title={t('Bellen', 'Call')}
              >
                <Phone size={12} className="text-orange-500" />
                <span>{currentEmployee.phone}</span>
              </a>
            )}
            {currentEmployee.facebookUrl && (
              <a
                href={currentEmployee.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 font-bold transition whitespace-nowrap"
              >
                <Facebook size={12} className="text-blue-600" />
                <span>Facebook</span>
                <ExternalLink size={10} className="text-blue-400" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Push-Notificaties Inschakelen Prompt (op mobiel enkel op startpagina/rooster) */}
      {isPushNotificationSupported() && pushStatus === 'default' && currentEmployee && (
        <div className={`${activeSubTab === 'rooster' || activeSubTab === 'keuken' ? 'flex' : 'hidden md:flex'} bg-indigo-50 border border-indigo-200 rounded-2xl p-3 sm:p-3.5 flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 sm:gap-3 text-xs text-indigo-950`}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Bell size={16} />
            </div>
            <div>
              <span className="font-bold text-xs block text-indigo-950">
                {t('Meldingen voor komende diensten inschakelen', 'Enable alerts for upcoming shifts')}
              </span>
              <p className="text-[11px] text-indigo-800">
                {t('Ontvang een melding zodra je dienst binnen 24 uur begint.', 'Receive an alert when your shift starts within 24 hours.')}
              </p>
            </div>
          </div>
          <div className="flex items-center w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={async () => {
                const res = await requestPushNotificationPermission();
                setPushStatus(res);
                if (res === 'granted') {
                  playAlertChime();
                  setSuccessMsg(t('🔔 Push-notificaties geactiveerd.', '🔔 Push notifications enabled.'));
                  setTimeout(() => setSuccessMsg(null), 5000);
                }
              }}
              className="w-full sm:w-auto px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <BellRing size={13} />
              <span>{t('Notificaties Inschakelen', 'Enable Notifications')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. DAARONDER HUN AANKOMENDE DIENSTEN (op mobiel alleen op de start/rooster-tab voor rust op subpagina's) */}
      <div className={`${activeSubTab === 'rooster' || activeSubTab === 'keuken' ? 'block' : 'hidden md:block'} bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-orange-100 sm:border-2 shadow-xs sm:shadow-sm space-y-3 sm:space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 shadow-xs">
              <Clock size={20} className="stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-slate-900 uppercase tracking-tight flex items-center gap-2">
                <span>{t('Jouw Aankomende Diensten', 'Your Upcoming Shifts')}</span>
                <span className="text-[10px] font-black bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full border border-orange-200">
                  {myUpcomingShifts.length} {isEn ? (myUpcomingShifts.length === 1 ? 'shift' : 'shifts') : (myUpcomingShifts.length === 1 ? 'dienst' : 'diensten')}
                </span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {t('Overzicht van je ingeplande shifts in Café In De Molen', 'Overview of your scheduled shifts at Café In De Molen')}
              </p>
            </div>
          </div>

          {unconfirmedShifts24h.length > 0 && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs font-black uppercase tracking-tight animate-pulse shadow-xs">
              <span className="w-2 h-2 rounded-full bg-red-600 animate-ping" />
              <span>🚨 {unconfirmedShifts24h.length} {t('dienst(en) <24u nog te bevestigen!', 'shift(s) <24h still to confirm!')}</span>
            </div>
          )}
        </div>

        {myUpcomingShifts.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 border-2 border-dashed border-slate-200 text-center space-y-1.5">
            <p className="text-xs font-bold text-slate-600">
              {t('📅 Je hebt momenteel geen aankomende diensten ingepland.', '📅 You currently have no upcoming shifts scheduled.')}
            </p>
            <p className="text-[11px] text-slate-400">
              {t('Zodra de beheerder (Hans Stevens) nieuwe shiften voor jou inplant, verschijnen ze hier meteen.', 'As soon as the manager (Hans Stevens) schedules new shifts for you, they will appear here right away.')}
            </p>
          </div>
        ) : (
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {myUpcomingShifts.slice(0, 6).map((item, idx) => {
              const { shift, week, durationHours, formattedDate, alert24, isOngoing } = item;
              const isUrgent = Boolean(alert24?.isWithin24Hours);
              const isConfirmed = shift.acknowledged;
              const shiftDeptKey = (shift.department || currentEmployee.department || 'zaal') as Department;
              const dayTitle = isSpecialDaysWeek(week)
                ? `⭐ ${t('Speciale dagen', 'Special Days')} • ${(isEn ? SPECIAL_DAYS_EN[shift.day]?.title : SPECIAL_DAYS_LIST[shift.day]?.title) || getDayName(shift.day, lang)}`
                : `Week ${week} • ${getDayName(shift.day, lang)}`;

              return (
                <div
                  key={shift.id}
                  className={`${idx >= 2 && !showAllMobileUpcoming ? 'hidden md:flex' : 'flex'} p-3.5 sm:p-4 rounded-2xl border-2 transition shadow-xs flex-col justify-between space-y-2.5 sm:space-y-3 ${
                    isUrgent && !isConfirmed
                      ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-orange-300 ring-2 ring-orange-200'
                      : isConfirmed
                        ? 'bg-emerald-50/60 border-emerald-200'
                        : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider text-orange-700 bg-orange-100 px-2 py-0.5 rounded-md">
                        {dayTitle}
                      </span>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                        shiftDeptKey === 'keuken' ? 'bg-amber-100 text-amber-900 border border-amber-200' : 'bg-blue-100 text-blue-900 border border-blue-200'
                      }`}>
                        {getDeptLabel(shiftDeptKey, lang, true)}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-slate-600">
                      {formattedDate}
                    </div>

                    <div className="text-sm font-black text-slate-900 flex items-center gap-1.5 mt-0.5">
                      <Clock size={14} className="text-orange-500" />
                      <span>{formatShiftRangeDisplay(shift.startTime, shift.endTime, lang, shiftDeptKey)}</span>
                      {durationHours > 0 && (
                        <span className="text-xs font-bold text-slate-500">({durationHours}{hoursUnit})</span>
                      )}
                    </div>

                    {isOngoing ? (
                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-emerald-600 text-white animate-pulse">
                        {!shift.endTime
                          ? t('Nu bezig', 'Active now')
                          : t(`Nu bezig (tot ${formatShiftTimeDisplay(shift.endTime, lang)})`, `Active now (until ${formatShiftTimeDisplay(shift.endTime, lang)})`)}
                      </span>
                    ) : alert24?.timeRemainingText ? (
                      <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-orange-100 text-orange-900 border border-orange-300">
                        ⏰ {alert24.timeRemainingText}
                      </span>
                    ) : null}

                    {shift.notes && (
                      <p className="text-[11px] text-slate-500 italic bg-white/70 p-1.5 rounded-lg border border-slate-150">
                        "{shift.notes}"
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-150 flex items-center justify-between gap-1.5 flex-wrap">
                    {isConfirmed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-xl border border-emerald-300">
                        <CheckCheck size={12} className="stroke-[3]" />
                        <span>{t('Gezien & Bevestigd ✓', 'Seen & Confirmed ✓')}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          handleAcknowledgeClick(shift.id);
                          playAlertChime();
                        }}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition cursor-pointer flex items-center gap-1"
                      >
                        <Check size={13} className="stroke-[3]" />
                        <span>{t('Bevestigen', 'Confirm')}</span>
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setCalendarTargetShift(shift);
                          setCalendarTypeTab('google');
                          setShowCalendarModal(true);
                        }}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs transition cursor-pointer"
                        title={t('Zet in agenda', 'Add to calendar')}
                      >
                        <CalendarIcon size={13} className="text-indigo-600" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShiftForSwap(shift.id);
                          setActiveSubTab('ruilen');
                          setSuccessMsg(null);
                        }}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs transition cursor-pointer"
                        title={t('Dienst ruilen', 'Swap shift')}
                      >
                        <ArrowLeftRight size={13} className="text-orange-600" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {myUpcomingShifts.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAllMobileUpcoming(prev => !prev)}
              className="md:hidden w-full py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition cursor-pointer"
            >
              {showAllMobileUpcoming
                ? t('Toon minder diensten', 'Show fewer shifts')
                : t(
                    `Toon alle ${Math.min(myUpcomingShifts.length, 6)} aankomende diensten`,
                    `Show all ${Math.min(myUpcomingShifts.length, 6)} upcoming shifts`
                  )}
            </button>
          )}
          </>
        )}
      </div>

      {/* Eenvoudige, duidelijke navigatiebalk (Desktop/Tablet - op smartphone via vaste onderbalk) */}
      <nav aria-label={t('Personeelsmenu', 'Staff menu')} className="hidden md:flex bg-slate-100 p-1 rounded-2xl flex-wrap gap-1 shadow-2xs">
        <button
          type="button"
          id="staff-btn-planning"
          onClick={() => { setActiveSubTab('rooster'); setSuccessMsg(null); }}
          className={`flex-1 min-w-[100px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'rooster' ? 'bg-white text-orange-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CalendarIcon size={15} />
          <span>{t('Planning', 'Schedule')}</span>
        </button>

        {canViewKitchen && (
          <button
            type="button"
            id="staff-btn-keuken"
            onClick={() => { setActiveSubTab('keuken'); setSuccessMsg(null); }}
            className={`flex-1 min-w-[95px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeSubTab === 'keuken' ? 'bg-white text-amber-800 shadow-xs ring-1 ring-amber-300' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ChefHat size={15} className="text-amber-600" />
            <span>{t('Keuken', 'Kitchen')}</span>
            {canInteractKitchen && (kitchenOpenShifts.length + unreadKitchenNoticesCount) > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                {kitchenOpenShifts.length + unreadKitchenNoticesCount}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          id="staff-btn-beschikbaarheden"
          onClick={() => { setActiveSubTab('beschikbaarheid'); setSuccessMsg(null); }}
          className={`flex-1 min-w-[120px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'beschikbaarheid' ? 'bg-white text-orange-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles size={15} />
          <span>{t('Beschikbaarheid', 'Availability')}</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('ruilen'); setSuccessMsg(null); }}
          className={`flex-1 min-w-[90px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'ruilen' ? 'bg-white text-orange-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ArrowLeftRight size={15} />
          <span>{t('Ruilen', 'Swaps')}</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('uren'); setSuccessMsg(null); }}
          className={`flex-1 min-w-[85px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'uren' ? 'bg-white text-orange-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Clock size={15} />
          <span>{t('Uren', 'Hours')}</span>
        </button>

        <button
          type="button"
          id="staff-btn-berichten"
          onClick={() => { setActiveSubTab('berichten'); setSuccessMsg(null); }}
          className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'berichten' ? 'bg-white text-orange-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Megaphone size={15} />
          <span>{t('Berichten', 'Notices')}</span>
          {unreadNoticesCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white">
              {unreadNoticesCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('collegas'); setSuccessMsg(null); }}
          className={`flex-1 min-w-[100px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'collegas' ? 'bg-white text-orange-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users size={15} />
          <span>{t("Collega's", 'Team')}</span>
        </button>

        {!isEffectiveKitchenPortal && !isKitchenMode && (
          <button
            type="button"
            id="staff-btn-richtlijnen"
            onClick={() => {
              setHandbookInitialSection('all');
              setShowHandbookModal(true);
            }}
            className="flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer text-slate-600 hover:text-slate-900 hover:bg-white/70 whitespace-nowrap"
          >
            <BookOpen size={15} />
            <span>{t('Richtlijnen', 'Guidelines')}</span>
          </button>
        )}
      </nav>

      {/* SUBPAGE CONTENT */}

      {/* 1. MY ROSTER & WEEK ROSTER */}
      {activeSubTab === 'rooster' && (
        <div className="space-y-4">
          {/* 1-Hour Urgent Shift Reminder Banner */}
          {upcomingShifts1h.length > 0 && (
            <div className="bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white p-4 rounded-3xl shadow-lg border-2 border-red-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 animate-pulse">
                  <AlarmClock size={22} className="stroke-[2.5]" />
                </div>
                <div>
                  <h4 className="font-black text-sm uppercase tracking-tight flex items-center gap-2">
                    <span>{t('⏰ Shift Begint Binnen 1 Uur!', '⏰ Shift Starts Within 1 Hour!')}</span>
                    <span className="text-[10px] bg-white text-red-700 px-2 py-0.5 rounded-full font-black uppercase">
                      {upcomingShifts1h[0].timeRemainingText}
                    </span>
                  </h4>
                  <p className="text-xs text-white/95 mt-0.5 font-medium">
                    {isEn
                      ? <>Your shift ({getDeptLabel((upcomingShifts1h[0].shift.department || currentEmployee.department || 'zaal') as Department, lang, true)}) starts at <strong>{formatShiftTimeDisplay(upcomingShifts1h[0].shift.startTime, lang)}</strong> ({upcomingShifts1h[0].dayLabel}). Get ready for Eet-staminée In De Molen!</>
                      : <>Je dienst ({getDeptLabel((upcomingShifts1h[0].shift.department || currentEmployee.department || 'zaal') as Department, lang, true)}) start om <strong>{formatShiftTimeDisplay(upcomingShifts1h[0].shift.startTime, lang)}</strong> ({upcomingShifts1h[0].dayLabel}). Sta paraat voor Eet-staminée In De Molen!</>
                    }
                  </p>
                </div>
              </div>
              {!upcomingShifts1h[0].shift.acknowledged && (
                <button
                  type="button"
                  onClick={() => onAcknowledgeShift(upcomingShifts1h[0].shift.id)}
                  className="px-3.5 py-2 bg-white text-red-700 hover:bg-red-50 rounded-xl font-black text-xs uppercase tracking-tight shadow-md transition active:scale-95 cursor-pointer shrink-0"
                >
                  {t('✓ Bevestig Aanwezig', '✓ Confirm Attendance')}
                </button>
              )}
            </div>
          )}

          {/* Eerstvolgende Shift Hero + 1-Tik Agenda (.ics) + Beschikbaarheid Herinnering */}
          <StaffNextShiftHero
            currentEmployee={currentEmployee}
            employees={employees}
            shifts={scopedPortalShifts}
            availabilities={availabilities}
            appSettings={appSettings}
            lang={lang}
            onAcknowledgeShift={handleAcknowledgeClick}
            onJumpToAvailability={(wk) => {
              setSelectedWeek(wk);
              setActiveSubTab('beschikbaarheid');
              setSuccessMsg(null);
            }}
            onJumpToWeek={(wk) => setSelectedRosterWeek(wk)}
          />

          {/* Week Selector Dropdown for Schedule (Speciale dagen bovenaan) */}
          <div className="bg-white p-4 sm:p-5 rounded-3xl border-2 border-orange-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3.5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 shadow-xs">
                <CalendarIcon size={20} className="stroke-[2.5]" />
              </div>
              <div>
                <span className="text-[11px] font-black uppercase text-slate-500 tracking-wider block">
                  {t('Rooster Week Kiezen:', 'Select Schedule Week:')}
                </span>
                <span className="text-sm font-black text-slate-900">
                  {selectedRosterWeek === SPECIAL_DAYS_WEEK_NUMBER
                    ? t('⭐ Speciale dagen (Feestdagen & Evenementen)', '⭐ Special Days (Holidays & Events)')
                    : `Week ${selectedRosterWeek}: ${getLocalizedWeekLabel(selectedRosterWeek, lang, CURRENT_WEEK_NUMBER).dateRange}`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              {/* Vorige week knop */}
              <button
                type="button"
                onClick={() => {
                  if (getWeekOrderWeight(selectedRosterWeek) > getWeekOrderWeight(CURRENT_WEEK_NUMBER)) {
                    setSelectedRosterWeek(prev => addISOWeeks(prev, -1));
                  }
                }}
                disabled={selectedRosterWeek === SPECIAL_DAYS_WEEK_NUMBER || getWeekOrderWeight(selectedRosterWeek) <= getWeekOrderWeight(CURRENT_WEEK_NUMBER)}
                className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed text-slate-700 transition cursor-pointer"
                title={t('Vorige week', 'Previous week')}
              >
                <ChevronLeft size={16} />
              </button>

              {/* HET DROPDOWNMENU MET SPECIALE DAGEN BOVENAAN */}
              <select
                id="roster-week-dropdown"
                value={selectedRosterWeek}
                onChange={(e) => setSelectedRosterWeek(Number(e.target.value))}
                className="w-full sm:w-auto bg-slate-50 hover:bg-orange-50/50 border-2 border-orange-200 focus:border-orange-500 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 shadow-2xs focus:outline-none cursor-pointer"
              >
                {/* 1. SPECIALE DAGEN BOVENAAN VOLGENS WENS GEBRUIKER */}
                <option value={SPECIAL_DAYS_WEEK_NUMBER}>
                  {t('⭐ Speciale dagen (Feestdagen & Evenementen)', '⭐ Special Days (Holidays & Events)')}
                </option>

                {/* 2. HUIDIGE EN ACTIEVE KOMENDE WEKEN */}
                {staffActiveWeeks
                  .filter(w => w.weekNumber !== SPECIAL_DAYS_WEEK_NUMBER)
                  .map(w => {
                    const isCurrent = w.weekNumber === CURRENT_WEEK_NUMBER;
                    const isNext = w.weekNumber === NEXT_WEEK_NUMBER;
                    const weekHasPublishedShifts = scopedPortalShifts.some(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === w.weekNumber && s.status === 'published');
                    const loc = getLocalizedWeekLabel(w.weekNumber, lang, CURRENT_WEEK_NUMBER);
                    const tag = isCurrent
                      ? t('• Huidige week', '• Current week')
                      : isNext
                        ? t('• Volgende week', '• Next week')
                        : '';
                    return (
                      <option key={w.weekNumber} value={w.weekNumber}>
                        Week {w.weekNumber} ({loc.dateRange}) {tag} {weekHasPublishedShifts ? '✓ Live' : t('🔒 In opmaak', '🔒 Draft')}
                      </option>
                    );
                  })}

                {/* 3. GEARCHIVEERDE WEKEN */}
                {staffArchivedWeeks.length > 0 && (
                  <optgroup label={t('📦 Gearchiveerde weken (verleden)', '📦 Archived weeks (past)')}>
                    {staffArchivedWeeks.map(aw => {
                      const loc = getLocalizedWeekLabel(aw.weekNumber, lang, CURRENT_WEEK_NUMBER);
                      return (
                        <option key={aw.weekNumber} value={aw.weekNumber}>
                          Week {aw.weekNumber} ({loc.dateRange})
                        </option>
                      );
                    })}
                  </optgroup>
                )}
              </select>

              {/* Volgende week knop */}
              <button
                type="button"
                onClick={() => {
                  setSelectedRosterWeek(prev => addISOWeeks(prev, 1));
                }}
                disabled={selectedRosterWeek === SPECIAL_DAYS_WEEK_NUMBER}
                className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed text-slate-700 transition cursor-pointer"
                title={t('Volgende week', 'Next week')}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Archived Week Notice */}
          {isSelectedRosterWeekArchived && (
            <div className="bg-amber-50 border-2 border-amber-200 text-amber-900 p-3.5 rounded-2xl flex items-center justify-between text-xs font-bold">
              <div className="flex items-center gap-2">
                <Archive size={16} className="text-amber-700 shrink-0" />
                <span>
                  {t(
                    `📦 Je bekijkt een gearchiveerde week: Week ${selectedRosterWeek} (${getLocalizedWeekLabel(selectedRosterWeek, lang, CURRENT_WEEK_NUMBER).dateRange}).`,
                    `📦 You are viewing an archived week: Week ${selectedRosterWeek} (${getLocalizedWeekLabel(selectedRosterWeek, lang, CURRENT_WEEK_NUMBER).dateRange}).`
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRosterWeek(CURRENT_WEEK_NUMBER)}
                className="px-2.5 py-1 bg-amber-600 text-white hover:bg-amber-700 rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
              >
                {t(`Naar Huidige Week (${CURRENT_WEEK_NUMBER})`, `Go to Current Week (${CURRENT_WEEK_NUMBER})`)}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left panel: Personal shifts list */}
          <div className="lg:col-span-1 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1">
                <Clock size={16} className="text-orange-500" />
                <span>
                  {isSpecialDaysWeek(selectedRosterWeek)
                    ? t('Jouw diensten (Speciale dagen)', 'Your shifts (Special Days)')
                    : t(`Jouw diensten in Week ${selectedRosterWeek}`, `Your shifts in Week ${selectedRosterWeek}`)}
                </span>
              </h3>
              {personalShifts.length > 0 && (
                <button
                  type="button"
                  onClick={() => { setActiveSubTab('uren'); setSuccessMsg(null); }}
                  className="text-xs font-black text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 px-2.5 py-1 rounded-xl border border-orange-200 transition cursor-pointer flex items-center gap-1"
                  title={t('Bekijk de volledige uren-tracker voor deze week', 'View full hours tracker for this week')}
                >
                  <span>⏱️ {personalWeekHours > 0 ? `${personalWeekHours}${hoursUnit}` : t('Uren', 'Hours')}</span>
                  <ChevronRight size={12} />
                </button>
              )}
            </div>

            {/* Directe Agenda / Delen balk */}
            {personalShifts.length > 0 && (
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600">{t('Diensten delen of opslaan:', 'Share or save shifts:')}</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => exportEmployeeToGoogleCalendarICS(currentEmployee, personalShifts, selectedRosterWeek, lang)}
                    className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title={t('Direct alle diensten van deze week als .ics bestand downloaden voor Apple, Google of Outlook', 'Download all shifts this week directly as .ics for Apple, Google or Outlook')}
                  >
                    <Download size={12} className="text-orange-400" />
                    <span>{t('1-tik .ics', '1-tap .ics')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCalendarTargetShift(null);
                      setCalendarTypeTab('google');
                      setShowCalendarModal(true);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                    title={t('Opslaan in Google, Apple of Outlook Agenda', 'Save to Google, Apple or Outlook Calendar')}
                  >
                    <CalendarIcon size={12} className="text-indigo-600" />
                    <span>{t('Agenda', 'Calendar')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openWhatsAppForEmployee(currentEmployee, personalShifts, selectedRosterWeek, undefined, lang)}
                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                    title={t('Verstuur overzicht via WhatsApp', 'Send overview via WhatsApp')}
                  >
                    <span>💬 WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEmailForEmployee(currentEmployee, personalShifts, selectedRosterWeek, undefined, lang)}
                    className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                    title={t('Verstuur naar e-mail', 'Send to email')}
                  >
                    <Mail size={12} />
                  </button>
                </div>
              </div>
            )}

            {/* Openstaande Diensten in de Planning: Direct Zelf Invullen */}
            {(() => {
              const weekOpenShifts = scopedPortalShifts.filter(s =>
                (s.isOpenShift || s.employeeId === 'open_shift') &&
                (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedRosterWeek &&
                s.status === 'published'
              );

              if (weekOpenShifts.length === 0) return null;

              return (
                <div className="bg-gradient-to-br from-amber-500/10 via-amber-50 to-orange-50 p-4 rounded-2xl border-2 border-amber-300 shadow-sm space-y-3 text-left">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-sm shadow-xs shrink-0">
                        📢
                      </span>
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-tight text-amber-950 flex items-center gap-1.5">
                          <span>
                            {isSpecialDaysWeek(selectedRosterWeek)
                              ? t('Openstaande Diensten (Speciale dagen)', 'Open Shifts (Special Days)')
                              : t(`Openstaande Diensten in Week ${selectedRosterWeek}`, `Open Shifts in Week ${selectedRosterWeek}`)}
                          </span>
                          <span className="bg-amber-300 text-amber-950 px-2 py-0.5 rounded-full text-[10px] font-black uppercase">
                            {weekOpenShifts.length} {isEn ? (weekOpenShifts.length === 1 ? 'shift' : 'shifts') : (weekOpenShifts.length === 1 ? 'dienst' : 'diensten')}
                          </span>
                        </h4>
                        <p className="text-[11px] font-medium text-amber-800">
                          {t('Deze diensten staan open in de planning. Schrijf jezelf direct in om in te springen!', 'These shifts are open on the schedule. Sign up right away to cover!')}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowOpenShiftsModal(true)}
                      className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-xs transition active:scale-95 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles size={13} />
                      <span>{t('Open in Pop-up Venster 📢', 'Open Pop-up View 📢')}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {weekOpenShifts.map((sh) => {
                      const shiftWeek = sh.weekNumber || selectedRosterWeek;
                      const dayDateInfo = getLocalizedDayDateInfo(shiftWeek, sh.day, lang);
                      const isSpecial = isSpecialDaysWeek(shiftWeek);
                      const dayDateLabel = isSpecial
                        ? dayDateInfo.formattedWithDay
                        : `${getDayName(sh.day, lang)} (${dayDateInfo.shortDate})`;
                      const isOwnShift = sh.employeeId === activeEmployeeId;
                      const shiftTimeText = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || 'zaal');

                      return (
                        <div
                          key={sh.id}
                          className="bg-white p-3.5 rounded-xl border border-amber-200 shadow-xs flex flex-col justify-between space-y-2.5"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-black text-slate-800">
                                {dayDateLabel}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full font-black text-[9px] uppercase tracking-wider ${
                                sh.department === 'keuken' ? 'bg-orange-100 text-orange-800' : 'bg-blue-100 text-blue-800'
                              }`}>
                                {getDeptLabel(sh.department, lang, true)}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs font-black text-amber-900">
                              <Clock size={12} className="text-amber-600" />
                              <span>{shiftTimeText}</span>
                            </div>

                            {sh.notes && (
                              <p className="text-[11px] text-slate-600 italic bg-slate-50 p-2 rounded-lg border border-slate-150">
                                "{sh.notes}"
                              </p>
                            )}
                          </div>

                          {onSelfAssignOpenShift && (() => {
                            const extraCheck = validateExtraConsecutiveDays(
                              currentEmployee,
                              { day: sh.day, weekNumber: sh.weekNumber || CURRENT_WEEK_NUMBER },
                              shifts,
                              sh.id,
                              lang
                            );
                            if (!extraCheck.valid) {
                              return (
                                <div className="w-full p-2.5 bg-red-50 border border-red-300 rounded-xl text-[11px] font-bold text-red-800 flex items-start gap-1.5">
                                  <AlertTriangle size={14} className="text-red-600 shrink-0 mt-0.5" />
                                  <span>{extraCheck.error}</span>
                                </div>
                              );
                            }
                            return (
                              <button
                                type="button"
                                disabled={isOwnShift}
                                onClick={() => {
                                  onSelfAssignOpenShift(sh.id, activeEmployeeId);
                                  setSuccessMsg(
                                    t(
                                      `🎉 Geweldig! Je hebt de openstaande dienst op ${dayDateLabel} (${shiftTimeText}) direct aangenomen en bent ingepland.`,
                                      `🎉 Awesome! You claimed the open shift on ${dayDateLabel} (${shiftTimeText}) and have been scheduled.`
                                    )
                                  );
                                  setTimeout(() => setSuccessMsg(null), 5000);
                                }}
                                className="w-full py-2 px-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                              >
                                <span>{t('⚡ Ik wil deze dienst werken (Zelf invullen)', '⚡ Claim this shift (Sign up)')}</span>
                              </button>
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Notificatie als de beheerder een shift heeft gewijzigd/geannuleerd of er een shift is vrijgekomen */}
            {shiftChangeNotices.length > 0 && (() => {
              const notice = shiftChangeNotices[0];
              const isFreedShift = notice.title.includes('Vrijgekomen');

              return (
                <div className={`p-3.5 sm:p-4 rounded-2xl shadow-md border-2 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in ${
                  isFreedShift
                    ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 border-emerald-300'
                    : 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 border-amber-300'
                }`}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-xl shrink-0">
                      {isFreedShift ? '🔔' : '🔄'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                          {isFreedShift ? t('Shift Vrijgekomen', 'Shift Opened Up') : t('Shift Gewijzigd', 'Shift Updated')}
                        </span>
                        <span className="text-xs font-bold text-white/90">
                          {isFreedShift ? t('Jij bent beschikbaar!', 'You are available!') : t('Melding van beheerder', 'Notice from manager')}
                        </span>
                      </div>
                      <p className="text-xs font-black text-white mt-0.5">
                        {notice.title}
                      </p>
                      <p className="text-[11px] text-white/90 font-medium">
                        {notice.content}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isFreedShift ? (
                      <button
                        type="button"
                        onClick={() => {
                          handleMarkNoticeAsViewed(notice.id);
                          setShowOpenShiftsModal(true);
                        }}
                        className="px-3.5 py-1.5 bg-white text-emerald-800 hover:bg-emerald-50 font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition active:scale-95 cursor-pointer shrink-0"
                      >
                        {t('Claim Dienst 🙋', 'Claim Shift 🙋')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          handleMarkNoticeAsViewed(notice.id);
                          setActiveSubTab('berichten');
                        }}
                        className="px-3.5 py-1.5 bg-white text-orange-700 hover:bg-orange-50 font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition active:scale-95 cursor-pointer shrink-0"
                      >
                        {t('Bekijk Bericht 💬', 'View Message 💬')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleMarkNoticeAsViewed(notice.id)}
                      className="p-1.5 bg-black/25 hover:bg-black/40 text-white rounded-xl transition cursor-pointer flex items-center justify-center"
                      title={t('Sluit melding (verdwijnt direct zodra bekeken)', 'Dismiss notice (disappears immediately)')}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>
              );
            })()}

            {personalShifts.length === 0 ? (
              isRosterWeekDraft ? (
                <div className="bg-gradient-to-br from-amber-50 to-orange-50 p-6 sm:p-8 text-center rounded-3xl border-2 border-amber-300 shadow-xs space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-200/80 text-amber-900 flex items-center justify-center shadow-2xs">
                    <Lock size={22} className="text-amber-800" />
                  </div>
                  <div className="max-w-md mx-auto space-y-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-200 text-amber-950 border border-amber-300 inline-block">
                      {t('Planning in opmaak (Concept)', 'Schedule in progress (Draft)')}
                    </span>
                    <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight">
                      {isSpecialDaysWeek(selectedRosterWeek)
                        ? t('Planning Speciale dagen is nog niet gepubliceerd', 'Special Days schedule is not published yet')
                        : t(`Planning Week ${selectedRosterWeek} is nog niet gepubliceerd`, `Week ${selectedRosterWeek} schedule is not published yet`)}
                    </h4>
                    <p className="text-xs text-slate-650 leading-relaxed font-medium">
                      {t(
                        'De beheerder (Hans Stevens) is dit rooster momenteel nog aan het voorbereiden. Diensten zijn tijdelijk onzichtbaar totdat de planning definitief wordt vrijgegeven.',
                        'The manager (Hans Stevens) is currently preparing this schedule. Shifts stay hidden until the schedule is published.'
                      )}
                    </p>
                    <div className="p-2.5 bg-white/90 rounded-xl border border-amber-200 text-[11px] text-amber-900 font-bold flex items-center justify-center gap-2 mt-2">
                      <BellRing size={13} className="text-amber-600 animate-pulse" />
                      <span>{t('Je ontvangt direct een automatische melding zodra het rooster live staat!', 'You will get a notification right away once the schedule goes live!')}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white p-8 text-center rounded-2xl border border-slate-150 shadow-sm text-slate-400 text-xs">
                  {t('Geen geplande diensten voor jou deze week! Geniet van je vrije tijd.', 'No scheduled shifts for you this week! Enjoy your free time.')}
                </div>
              )
            ) : (
              <div className="space-y-3">
                {/* Compacte kleur-legende */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 px-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                    <span>{t('Bevestigd', 'Confirmed')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    <span>{t('Niet bevestigd', 'Unconfirmed')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
                    <span>{t('Geannuleerd', 'Cancelled')}</span>
                  </span>
                </div>

                {personalShifts.map((sh) => {
                  const alertDetails = getShift24HourDetails(sh, currentTime, lang);
                  const isUrgent = !!alertDetails?.isWithin24Hours;
                  const isUrgentUnconfirmed = isUrgent && !sh.acknowledged;
                    const isConfirmed = sh.acknowledged;
                    const isCancelled = (sh as any).isCancelled || sh.status === 'draft';
                    const shiftDeptKey = (sh.department || currentEmployee.department || 'zaal') as Department;
                    const shiftTimeText = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, shiftDeptKey);
                    const shiftHrs = calculateShiftDurationHours(sh.startTime, sh.endTime, sh.day, sh.notes, sh.weekNumber ?? selectedRosterWeek, shiftDeptKey);
                    const dayInfo = getLocalizedDayDateInfo(selectedRosterWeek, sh.day, lang);
                    
                    let cardBgClass = '';
                    if (isCancelled) {
                      cardBgClass = 'bg-rose-50 border-2 border-rose-300 text-red-600';
                    } else if (isConfirmed) {
                      cardBgClass = 'bg-emerald-100 border-2 border-emerald-400 ring-2 ring-emerald-200 text-emerald-950';
                    } else {
                      cardBgClass = 'bg-amber-100 border-2 border-amber-400 ring-2 ring-amber-200 text-amber-950';
                    }

                    return (
                    <div 
                      key={sh.id} 
                      className={`p-4 rounded-2xl border shadow-sm transition space-y-3 relative overflow-hidden ${cardBgClass} ${
                        isUrgentUnconfirmed ? 'ring-4 ring-red-300 shadow-md' : ''
                      }`}
                    >
                      {/* Status Badge */}
                      {isCancelled ? (
                        <span className="absolute top-0 right-0 px-2.5 py-0.5 rounded-bl-xl bg-red-600 text-[10px] text-white font-black tracking-wider uppercase flex items-center gap-1 shadow-xs">
                          {t('✕ Geannuleerd', '✕ Cancelled')}
                        </span>
                      ) : isConfirmed ? (
                        <span className="absolute top-0 right-0 px-2.5 py-0.5 rounded-bl-xl bg-emerald-600 text-[10px] text-white font-black tracking-wider uppercase flex items-center gap-1 shadow-xs">
                          <CheckCheck size={11} className="stroke-[3]" />
                          <span>{t('✓ Bevestigd (Gezien)', '✓ Confirmed (Seen)')}</span>
                        </span>
                      ) : (
                        <span className="absolute top-0 right-0 px-2.5 py-0.5 rounded-bl-xl bg-amber-500 text-[10px] text-amber-950 font-black tracking-wider uppercase flex items-center gap-1 shadow-xs border-b border-l border-amber-400">
                          <span>{t('⏳ Niet bevestigd', '⏳ Unconfirmed')}</span>
                        </span>
                      )}

                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className={`font-black text-sm flex items-center gap-1.5 ${isCancelled ? 'text-red-600 line-through font-bold' : 'text-slate-900'}`}>
                            <span>
                              {isSpecialDaysWeek(selectedRosterWeek)
                                ? ((isEn ? SPECIAL_DAYS_EN[sh.day]?.title : SPECIAL_DAYS_LIST[sh.day]?.title) || getDayName(sh.day, lang))
                                : getDayName(sh.day, lang)}
                            </span>
                            <span className="text-[11px] font-black text-orange-950 bg-orange-100/90 border border-orange-200 px-2 py-0.5 rounded-md shadow-2xs">
                              {isSpecialDaysWeek(selectedRosterWeek)
                                ? dayInfo.dayNameShort
                                : dayInfo.shortDate}
                            </span>
                            {isCancelled && <span className="text-red-600 font-black text-xs uppercase ml-1">({t('Geannuleerd', 'Cancelled')})</span>}
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <div className={`flex items-center space-x-1.5 text-[10px] font-black px-2.5 py-1 rounded-lg w-fit border-2 uppercase tracking-tight ${
                              isCancelled ? 'bg-rose-100 border-rose-300 text-red-600 font-bold' : 'bg-white border-orange-200 text-orange-950'
                            }`}>
                              <Clock size={12} className={isCancelled ? 'text-red-600' : 'text-orange-500'} />
                              <span>{shiftTimeText}</span>
                              {shiftHrs > 0 && (
                                <span className="font-extrabold ml-1">({shiftHrs}{hoursUnit})</span>
                              )}
                            </div>
                            {(() => {
                              const timing = getShiftTimingDetails({ ...sh, weekNumber: sh.weekNumber ?? selectedRosterWeek }, lang);
                              return timing.badgeLabel ? (
                                <span 
                                  className="text-[9.5px] font-black px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-200"
                                  title={timing.explanation}
                                >
                                  {timing.badgeLabel}
                                </span>
                              ) : null;
                            })()}
                          </div>
                        </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">{t('Afdeling', 'Department')}</span>
                        <p className="text-xs font-black text-slate-800">{getDeptLabel((sh.department || currentEmployee.department || 'zaal') as Department, lang, true)}</p>
                      </div>
                    </div>

                    {sh.notes && (
                      <p className={`text-xs italic rounded-xl p-2.5 border ${isCancelled ? 'bg-red-50 text-red-700 border-red-200' : 'bg-white/90 text-slate-700 border-slate-200'}`}>
                        "{sh.notes}"
                      </p>
                    )}

                    {/* Acknowledge & Calendar button */}
                    <div className="flex items-center gap-2 pt-1">
                      {!sh.acknowledged && !isCancelled ? (
                        <button
                          onClick={() => handleAcknowledgeClick(sh.id)}
                          className={`flex-1 py-2.5 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 duration-100 ${
                            isUrgentUnconfirmed
                              ? 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-700 hover:to-amber-700 ring-2 ring-red-300 animate-pulse'
                              : 'bg-amber-600 hover:bg-amber-700'
                          }`}
                        >
                          <Check size={14} className="stroke-[3]" />
                          <span>{isUrgentUnconfirmed ? t('🚨 Nu Bevestigen ("Gezien")', '🚨 Confirm Now ("Seen")') : t('Dienst Bevestigen (Naar Groen)', 'Confirm Shift (Mark Green)')}</span>
                        </button>
                      ) : isConfirmed ? (
                        <div className="flex-1 bg-emerald-100 text-emerald-950 border-2 border-emerald-300 rounded-xl p-2 text-[10px] font-black uppercase tracking-tight flex items-center justify-center gap-1.5 shadow-2xs">
                          <CheckCheck size={14} className="text-emerald-700 shrink-0 stroke-[3]" />
                          <span>{t('Bevestigd als Gezien ✓', 'Confirmed as Seen ✓')}</span>
                        </div>
                      ) : (
                        <div className="flex-1 bg-red-100 text-red-700 border-2 border-red-300 rounded-xl p-2 text-[10px] font-black uppercase tracking-tight flex items-center justify-center gap-1.5">
                          <span>{t('Dienst Geannuleerd', 'Shift Cancelled')}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setCalendarTargetShift(sh);
                          setCalendarTypeTab('google');
                          setShowCalendarModal(true);
                        }}
                        className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border border-slate-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                        title={t('Zet deze specifieke dienst direct in Google Agenda, Apple Agenda of Outlook', 'Add this shift directly to Google, Apple or Outlook Calendar')}
                      >
                        <CalendarIcon size={14} className="text-indigo-600" />
                        <span className="hidden sm:inline">{t('Agenda', 'Calendar')}</span>
                      </button>
                    </div>

                    {/* 1-Tik Gewerkte Uren Bevestigen direct vanaf dienstkaart */}
                    {!isCancelled && onSaveWorkedHours && (() => {
                      const shiftWeekNum = sh.weekNumber ?? selectedRosterWeek;
                      const existingWorked = workedHours.find(
                        w => w.employeeId === currentEmployee.id && w.weekNumber === shiftWeekNum && w.day === sh.day
                      );
                      if (existingWorked) {
                        return (
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-black/10 text-[11px]">
                            <span className="font-bold text-emerald-800 flex items-center gap-1 tabular-nums">
                              <CheckCheck size={13} className="text-emerald-600" />
                              <span>{t(`Gewerkt bevestigd: ${existingWorked.hours}u`, `Worked confirmed: ${existingWorked.hours}h`)}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setActiveSubTab('uren')}
                              className="text-[11px] font-bold text-slate-600 hover:text-orange-700 underline cursor-pointer"
                            >
                              {t('Aanpassen', 'Edit')}
                            </button>
                          </div>
                        );
                      }
                      return (
                        <div className="flex items-center gap-2 pt-1.5 border-t border-black/10">
                          <button
                            type="button"
                            onClick={() => {
                              const resolved = resolveShiftClockTimes(sh);
                              const confirmedHrs = shiftHrs > 0 ? shiftHrs : 6;
                              onSaveWorkedHours({
                                id: buildWorkedHoursEntryId(shiftWeekNum, sh.day, currentEmployee.id),
                                employeeId: currentEmployee.id,
                                employeeName: currentEmployee.name,
                                department: shiftDeptKey,
                                weekNumber: shiftWeekNum,
                                day: sh.day,
                                shiftId: sh.id,
                                actualStartTime: resolved.startTime,
                                actualEndTime: resolved.endTime,
                                breakMinutes: 0,
                                hours: confirmedHrs,
                                notes: sh.notes ? `Conform planning (${sh.notes})` : 'Conform planning',
                                updatedAt: Date.now(),
                                updatedBy: currentEmployee.name
                              });
                              setSuccessMsg(
                                t(
                                  `✓ ${getDayName(sh.day, lang)}: ${confirmedHrs}u bevestigd zoals gepland.`,
                                  `✓ ${getDayName(sh.day, lang)}: ${confirmedHrs}h confirmed as scheduled.`
                                )
                              );
                              setTimeout(() => setSuccessMsg(null), 4000);
                            }}
                            className="flex-1 py-1.5 px-2.5 bg-white/90 hover:bg-white text-emerald-800 border border-emerald-300 rounded-xl text-[11px] font-black transition flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
                          >
                            <Check size={12} className="stroke-[3]" />
                            <span>
                              {t(
                                `Uren bevestigen zoals gepland (${shiftHrs}${hoursUnit})`,
                                `Confirm hours as scheduled (${shiftHrs}${hoursUnit})`
                              )}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveSubTab('uren')}
                            className="py-1.5 px-2.5 bg-white/75 hover:bg-white text-slate-700 border border-slate-200 rounded-xl text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            {t('Afwijkend', 'Different')}
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )})}
              </div>
            )}
          </div>

          {/* Right panel: Whole team roster view - Vibrant Palette Style */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2 bg-orange-50/40 p-2.5 rounded-2xl border border-orange-100">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-tight">
                  {isEffectiveKitchenPortal || ((isEmployeeManager || isPermanentZaalStaff) && rosterDeptFilter === 'keuken')
                    ? t('Keuken Planning', 'Kitchen Schedule')
                    : isZaalOnlyStaff || rosterDeptFilter === 'zaal'
                      ? t('Zaal Planning', 'Floor Schedule')
                      : t('Algemene Planning', 'Team Schedule')}
                </h3>

                {/* Department Filter Toggle */}
                {isEffectiveKitchenPortal ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-black uppercase">
                    <span>🍳</span>
                    <span>{t('Keuken', 'Kitchen')}</span>
                  </span>
                ) : isZaalOnlyStaff ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-100 text-orange-900 border border-orange-300 text-[11px] font-black uppercase">
                    <span>🍽️</span>
                    <span>{t('Zaal', 'Floor')}</span>
                  </span>
                ) : (
                  <div className="inline-flex items-center bg-white p-0.5 rounded-xl border border-orange-200 shadow-2xs" role="group" aria-label={t('Afdeling filter', 'Department filter')}>
                    {(['all', 'zaal', 'keuken'] as const).map((deptOpt) => {
                      const active = rosterDeptFilter === deptOpt;
                      const label =
                        deptOpt === 'all'
                          ? t('Alle', 'All')
                          : deptOpt === 'zaal'
                            ? `🍽️ ${t('Zaal', 'Floor')}`
                            : `🍳 ${t('Keuken', 'Kitchen')}`;
                      return (
                        <button
                          key={deptOpt}
                          type="button"
                          onClick={() => setRosterDeptFilter(deptOpt)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase transition cursor-pointer whitespace-nowrap ${
                            active
                              ? deptOpt === 'keuken'
                                ? 'bg-amber-500 text-white shadow-2xs'
                                : 'bg-orange-500 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {publishedTeamShifts.length > 0 && (
                  <div className="md:hidden inline-flex items-center bg-white p-0.5 rounded-xl border border-orange-200">
                    <button
                      type="button"
                      onClick={() => setMobileTeamRosterViewMode('day')}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase transition cursor-pointer ${
                        mobileTeamRosterViewMode === 'day'
                          ? 'bg-orange-500 text-white shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {t('Dagkaarten', 'Day Cards')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTeamRosterViewMode('grid')}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase transition cursor-pointer ${
                        mobileTeamRosterViewMode === 'grid'
                          ? 'bg-orange-500 text-white shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {t('7-Dagen', '7-Days')}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const operationalStaff = employees.filter(e => !isScheduleViewerRole(e));
                    const targetEmps = (isEffectiveKitchenPortal || (isEmployeeManager && rosterDeptFilter === 'keuken'))
                      ? operationalStaff.filter(e => getEmployeeDepartment(e) === 'keuken')
                      : (isEmployeeManager && rosterDeptFilter === 'all')
                        ? operationalStaff
                        : operationalStaff.filter(e => getEmployeeDepartment(e) === 'zaal');
                    downloadInDeMolenPdf(selectedRosterWeek, targetEmps, publishedTeamShifts, undefined, lang);
                  }}
                  className="min-h-[38px] sm:min-h-0 px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                  title={t('Download het weekrooster als PDF', 'Download weekly schedule as PDF')}
                >
                  <Download size={13} />
                  <span>PDF</span>
                </button>
              </div>
            </div>

            {publishedTeamShifts.length === 0 ? (
              <div className="bg-gradient-to-br from-amber-50 to-orange-50 p-8 sm:p-10 text-center rounded-3xl border-2 border-amber-300 shadow-sm space-y-3">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-200/80 text-amber-900 flex items-center justify-center shadow-2xs">
                  <Lock size={26} className="text-amber-800" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-200 text-amber-950 border border-amber-300 inline-block">
                    {isRosterWeekDraft ? t('Planning in opmaak (Concept)', 'Schedule in progress (Draft)') : t('Geen gepubliceerde diensten', 'No published shifts')}
                  </span>
                  <h4 className="text-base font-black text-slate-900 uppercase tracking-tight">
                    {isSpecialDaysWeek(selectedRosterWeek)
                      ? t('Teamrooster Speciale dagen is nog niet gepubliceerd', 'Special Days team schedule is not published yet')
                      : t(`Teamrooster Week ${selectedRosterWeek} is nog niet gepubliceerd`, `Team schedule for Week ${selectedRosterWeek} is not published yet`)}
                  </h4>
                  <p className="text-xs text-slate-650 leading-relaxed font-medium">
                    {t(
                      `De beheerder (Hans Stevens) is het weekrooster voor ${isSpecialDaysWeek(selectedRosterWeek) ? 'Speciale dagen' : `Week ${selectedRosterWeek}`} momenteel nog aan het samenstellen. Diensten zijn onzichtbaar totdat de beheerder de planning definitief publiceert.`,
                      `The manager (Hans Stevens) is currently putting together the schedule for ${isSpecialDaysWeek(selectedRosterWeek) ? 'Special Days' : `Week ${selectedRosterWeek}`}. Shifts remain hidden until published.`
                    )}
                  </p>
                  <div className="p-2.5 bg-white/90 rounded-xl border border-amber-200 text-[11px] text-amber-900 font-bold flex items-center justify-center gap-2 mt-2">
                    <BellRing size={13} className="text-amber-600 animate-pulse" />
                    <span>{t('Zodra de planning online staat, ontvangt iedereen direct een melding!', 'As soon as the schedule goes live, everyone gets notified!')}</span>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* SMARTPHONE DAGKAARTEN TEAMROOSTER (Zonder horizontaal scrollen) */}
                {mobileTeamRosterViewMode === 'day' && (
                  <div className="md:hidden space-y-3">
                    {/* 7-Dagen Chips */}
                    <div className="grid grid-cols-7 gap-1 bg-white p-1.5 rounded-2xl border-2 border-orange-100 shadow-2xs">
                      {DAYS_OF_WEEK.map((_, idx) => {
                        const dayDateInfo = getLocalizedDayDateInfo(selectedRosterWeek, idx, lang);
                        const isSpecial = isSpecialDaysWeek(selectedRosterWeek);
                        const dayShortLabel = isSpecial ? dayDateInfo.dayNameShort.split(' ')[0] : getShortDayName(idx, lang);
                        const dayShiftsForChip = publishedTeamShifts.filter(s => s.day === idx);
                        const selfWorks = dayShiftsForChip.some(s => s.employeeId === activeEmployeeId);
                        const isSel = mobileTeamRosterDayIdx === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setMobileTeamRosterDayIdx(idx)}
                            className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center transition cursor-pointer ${
                              isSel
                                ? 'bg-orange-500 text-white shadow-sm'
                                : selfWorks
                                ? 'bg-orange-50 text-orange-900 border border-orange-200'
                                : 'bg-slate-50 text-slate-600'
                            }`}
                          >
                            <span className="text-[10px] font-black uppercase leading-none">{dayShortLabel}</span>
                            <span className={`text-[9px] font-bold mt-1 leading-none ${isSel ? 'text-orange-100' : 'text-slate-400'}`}>
                              {dayDateInfo.shortDate.split(' ')[0]}
                            </span>
                            <span className={`mt-1 text-[9px] font-black px-1.5 py-0.5 rounded-full leading-none ${
                              isSel
                                ? 'bg-white/25 text-white'
                                : dayShiftsForChip.length > 0
                                ? 'bg-slate-200 text-slate-800'
                                : 'bg-transparent text-slate-300'
                            }`}>
                              {dayShiftsForChip.length}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Dagdetail kaart */}
                    <div className="bg-white rounded-3xl border-2 border-orange-100 p-3.5 shadow-sm space-y-2.5">
                      <div className="flex items-center justify-between pb-2 border-b border-orange-100">
                        <div>
                          <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight">
                            {isSpecialDaysWeek(selectedRosterWeek)
                              ? ((isEn ? SPECIAL_DAYS_EN[mobileTeamRosterDayIdx]?.title : SPECIAL_DAYS_LIST[mobileTeamRosterDayIdx]?.title) || getDayName(mobileTeamRosterDayIdx, lang))
                              : getDayName(mobileTeamRosterDayIdx, lang)}
                          </h4>
                          <p className="text-[11px] font-bold text-slate-500">
                            {getLocalizedDayDateInfo(selectedRosterWeek, mobileTeamRosterDayIdx, lang).fullDate}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-orange-50 border border-orange-200 text-[11px] font-black text-orange-800">
                          {publishedTeamShifts.filter(s => s.day === mobileTeamRosterDayIdx).length} {t("collega's", 'staff')}
                        </span>
                      </div>

                      {(() => {
                        const mobileDayShifts = publishedTeamShifts
                          .filter(s => s.day === mobileTeamRosterDayIdx)
                          .sort((a, b) => {
                            const diff = parseStartTimeToMinutes(a.startTime) - parseStartTimeToMinutes(b.startTime);
                            if (diff !== 0) return diff;
                            return (a.startTime || '').localeCompare(b.startTime || '');
                          });

                        if (mobileDayShifts.length === 0) {
                          return (
                            <div className="py-8 text-center text-xs text-slate-400 font-semibold">
                              {t(
                                `Geen diensten ingepland op ${getDayName(mobileTeamRosterDayIdx, lang).toLowerCase()}.`,
                                `No shifts scheduled on ${getDayName(mobileTeamRosterDayIdx, lang)}.`
                              )}
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-2">
                            {mobileDayShifts.map(sh => {
                              const emp = employees.find(e => e.id === sh.employeeId);
                              if (!emp) return null;
                              const isSelf = emp.id === activeEmployeeId;
                              const alertDetails = getShift24HourDetails(sh, currentTime, lang);
                              const isUrgent = !!alertDetails?.isWithin24Hours;
                              const isConfirmed = sh.acknowledged;
                              const isCancelled = (sh as any).isCancelled || sh.status === 'draft';
                              const shiftTimeText = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || emp.department || 'zaal');

                              let cardStyle = 'bg-amber-50/70 border-amber-300 text-amber-950';
                              if (isCancelled) {
                                cardStyle = 'bg-rose-50 border-rose-300 text-red-700';
                              } else if (isConfirmed) {
                                cardStyle = isSelf
                                  ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200 text-emerald-950'
                                  : 'bg-emerald-50/70 border-emerald-300 text-emerald-950';
                              } else if (isSelf) {
                                cardStyle = 'bg-amber-100/80 border-amber-500 ring-2 ring-amber-200 text-amber-950';
                              }

                              return (
                                <div
                                  key={sh.id}
                                  className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-3 ${cardStyle}`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center text-xs font-black text-white shrink-0 uppercase ring-2 ring-white shadow-xs"
                                      style={{ backgroundColor: emp.color }}
                                    >
                                      {emp.avatarUrl ? (
                                        <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                                      ) : (
                                        emp.name.split(' ').map(n => n[0]).join('')
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className={`text-sm font-black truncate ${isCancelled ? 'line-through text-red-600' : 'text-slate-900'}`}>
                                          {emp.name.split(' ')[0]} {isSelf && t('(jij)', '(you)')}
                                        </span>
                                        <span className="text-[10px] px-1.5 py-0.5 bg-white/80 text-slate-700 font-black uppercase rounded">
                                          {getDeptLabel(emp.department, lang, false)}
                                        </span>
                                      </div>
                                      <div className={`text-xs font-black mt-0.5 ${isCancelled ? 'line-through text-red-600' : 'text-slate-700'}`}>
                                        {shiftTimeText}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex flex-col items-end gap-1 shrink-0">
                                    {isCancelled ? (
                                      <span className="px-2 py-0.5 bg-red-600 text-white rounded-lg text-[10px] font-black uppercase">
                                        {t('Geannuleerd', 'Cancelled')}
                                      </span>
                                    ) : isConfirmed ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-white/80 px-2.5 py-1 rounded-xl border border-emerald-200">
                                        <CheckCheck size={12} className="text-emerald-700 stroke-[3]" />
                                        <span>{t('Gezien', 'Seen')}</span>
                                      </span>
                                    ) : isSelf ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleAcknowledgeClick(sh.id);
                                          playAlertChime();
                                        }}
                                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-black uppercase shadow-xs cursor-pointer"
                                      >
                                        {t('Bevestig', 'Confirm')}
                                      </button>
                                    ) : (
                                      <span className="text-[10px] font-black text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded-lg">
                                        {t('Wacht', 'Pending')}
                                      </span>
                                    )}

                                    {!isCancelled && isUrgent && (
                                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-red-600 text-white rounded text-[9px] font-black uppercase">
                                        <AlarmClock size={9} />
                                        <span>{alertDetails?.isOngoing ? t('Nu bezig', 'Now') : '<24h'}</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* DESKTOP / 7-DAGEN MATRIX */}
                <div className={`${mobileTeamRosterViewMode === 'day' ? 'hidden md:block' : 'block'} bg-white rounded-3xl border-2 border-orange-100 p-4 shadow-sm overflow-x-auto`}>
                <div className="grid grid-cols-7 gap-2 min-w-[700px]">
                  {DAYS_OF_WEEK.map((_, dayIdx) => {
                    const dayDateInfo = getLocalizedDayDateInfo(selectedRosterWeek, dayIdx, lang);
                    const isSpecialCol = isSpecialDaysWeek(selectedRosterWeek);
                    const specialColTitle = isSpecialCol ? ((isEn ? SPECIAL_DAYS_EN[dayIdx]?.title : SPECIAL_DAYS_LIST[dayIdx]?.title) || getDayName(dayIdx, lang)) : null;

                    // Chronologische volgorde van beginnen voor het personeel
                    const dayShifts = publishedTeamShifts
                      .filter(s => s.day === dayIdx)
                      .sort((a, b) => {
                        const diff = parseStartTimeToMinutes(a.startTime) - parseStartTimeToMinutes(b.startTime);
                        if (diff !== 0) return diff;
                        return (a.startTime || '').localeCompare(b.startTime || '');
                      });

                    return (
                      <div key={dayIdx} className="space-y-3">
                        <div className="bg-orange-50/70 p-2 rounded-2xl text-center border-2 border-orange-200/80 shadow-2xs">
                          <div className="text-[11px] font-black text-slate-700 uppercase tracking-wider truncate">
                            {specialColTitle || getShortDayName(dayIdx, lang)}
                          </div>
                          <div className="text-xs font-black text-orange-950 bg-white border border-orange-200 rounded-lg py-0.5 px-1 mt-0.5 shadow-2xs">
                            {isSpecialCol ? dayDateInfo.dayNameShort : dayDateInfo.shortDate}
                          </div>
                        </div>

                        <div className="space-y-2 min-h-[300px]">
                          {dayShifts.map((sh) => {
                            const emp = employees.find(e => e.id === sh.employeeId);
                            if (!emp) return null;

                            const isSelf = emp.id === activeEmployeeId;
                            const alertDetails = getShift24HourDetails(sh, currentTime, lang);
                            const isUrgent = !!alertDetails?.isWithin24Hours;
                            const isConfirmed = sh.acknowledged;
                            const isCancelled = (sh as any).isCancelled || sh.status === 'draft';
                            const shiftTimeText = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || emp.department || 'zaal');

                            let bgAndBorder = '';
                            if (isCancelled) {
                              bgAndBorder = 'bg-rose-50 border-2 border-rose-300 text-red-600';
                            } else if (isConfirmed) {
                              bgAndBorder = isSelf 
                                ? 'bg-emerald-100 border-2 border-emerald-500 ring-2 ring-emerald-300 text-emerald-950 shadow-xs'
                                : 'bg-emerald-100 border border-emerald-400 text-emerald-950 shadow-2xs';
                            } else {
                              bgAndBorder = isSelf
                                ? 'bg-amber-100 border-2 border-amber-500 ring-2 ring-amber-300 text-amber-950 shadow-xs'
                                : 'bg-amber-100 border border-amber-400 text-amber-950 shadow-2xs';
                            }

                            return (
                              <div
                                key={sh.id}
                                className={`p-2.5 rounded-2xl border text-left flex flex-col justify-between transition-all ${bgAndBorder}`}
                              >
                                <div>
                                  <div className="flex items-center space-x-1.5 mb-1.5">
                                    <div 
                                      className="w-5 h-5 rounded-full overflow-hidden flex items-center justify-center text-[8px] font-black text-white shrink-0 uppercase ring-1 ring-orange-100"
                                      style={{ backgroundColor: emp.color }}
                                    >
                                      {emp.avatarUrl ? (
                                        <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                                      ) : (
                                        emp.name.split(' ').map(n => n[0]).join('')
                                      )}
                                    </div>
                                    <span className={`text-[10px] font-extrabold truncate ${isCancelled ? 'text-red-600 line-through font-bold' : 'text-slate-900'}`} title={emp.name}>
                                      {emp.name.split(' ')[0]} {isSelf && t('(jij)', '(you)')}
                                    </span>
                                  </div>
                                  <span className={`text-[9.5px] font-black block tracking-tight ${isCancelled ? 'text-red-600 line-through font-bold' : isConfirmed ? 'text-emerald-950' : 'text-amber-950'}`}>
                                    {shiftTimeText}
                                  </span>
                                  {isCancelled ? (
                                    <span className="inline-block mt-1 px-1.5 py-0.2 bg-red-600 text-white rounded text-[7.5px] font-black uppercase">
                                      {t('Geannuleerd', 'Cancelled')}
                                    </span>
                                  ) : isUrgent ? (
                                    <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 bg-red-600 text-white rounded text-[8px] font-black uppercase tracking-tight w-fit animate-pulse shadow-xs">
                                      <AlarmClock size={8} className="stroke-[3]" />
                                      <span>{alertDetails?.isOngoing ? t('Nu bezig', 'Now') : '<24h'}</span>
                                    </span>
                                  ) : null}
                                </div>

                                <div className="mt-2 pt-1.5 border-t border-black/10 flex items-center justify-between">
                                  <span className="text-[8px] px-1.5 py-0.5 bg-white/70 text-slate-800 font-black uppercase rounded shadow-2xs">
                                    {getDeptLabel(emp.department, lang, false)}
                                  </span>
                                  {isConfirmed ? (
                                    <span className="text-[8px] font-black text-emerald-800 inline-flex items-center gap-0.5" title={t('Gezien & Bevestigd', 'Seen & Confirmed')}>
                                      <CheckCheck size={11} className="text-emerald-700 stroke-[3.5]" />
                                      <span>{t('Gezien', 'Seen')}</span>
                                    </span>
                                  ) : !isCancelled ? (
                                    <span className="text-[7.5px] font-black text-amber-800 bg-amber-200/80 px-1 py-0.2 rounded" title={t('Nog niet bevestigd', 'Not confirmed yet')}>
                                      {t('Wacht', 'Pending')}
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                            );
                          })}

                          {dayShifts.length === 0 && (
                            <div className="text-[10px] text-slate-350 italic text-center py-12 font-semibold">
                              {t('Geen diensten', 'No shifts')}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              </>
            )}
          </div>
        </div>
      </div>
      )}

      {/* 1b. DEDICATED KEUKEN (KITCHEN) TAB (Only Kitchen Staff, Permanent Zaal Staff & Managers) */}
      {activeSubTab === 'keuken' && canViewKitchen && (
        <div className="space-y-5 font-sans text-left">
          {/* Kitchen Header & Week Selector */}
          <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-white p-4 sm:p-5 rounded-3xl border-2 border-amber-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                <ChefHat size={24} className="stroke-[2.2]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-base sm:text-lg text-slate-900 uppercase tracking-tight">
                    {t('🍳 Keuken Planning & Updates', '🍳 Kitchen Schedule & Updates')}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-200 text-amber-950 border border-amber-300">
                    {t('Alleen Keuken', 'Kitchen Only')}
                  </span>
                  {!canInteractKitchen && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-100 text-indigo-900 border border-indigo-200">
                      👁️ {t('Alleen bekijken (Vaste Zaal)', 'View-only (Permanent Floor)')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 font-medium mt-0.5">
                  {canInteractKitchen
                    ? t(
                        'Gefilterd overzicht met enkel keukendiensten, open keukenshiften en keukenberichten.',
                        'Filtered view showing strictly kitchen shifts, open kitchen shifts, and kitchen notices.'
                      )
                    : t(
                        'Inzage in de keukenplanning voor vaste medewerkers van de zaal.',
                        'Kitchen schedule view for permanent front-of-house staff.'
                      )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={() => {
                  if (selectedRosterWeek > CURRENT_WEEK_NUMBER) {
                    setSelectedRosterWeek(prev => prev - 1);
                  }
                }}
                disabled={selectedRosterWeek === SPECIAL_DAYS_WEEK_NUMBER || selectedRosterWeek <= CURRENT_WEEK_NUMBER}
                className="p-2.5 rounded-xl border border-amber-200 bg-white hover:bg-amber-50 disabled:opacity-30 disabled:cursor-not-allowed text-slate-700 transition cursor-pointer"
                title={t('Vorige week', 'Previous week')}
              >
                <ChevronLeft size={16} />
              </button>

              <select
                value={selectedRosterWeek}
                onChange={(e) => setSelectedRosterWeek(Number(e.target.value))}
                className="w-full sm:w-auto bg-white hover:bg-amber-50/40 border-2 border-amber-200 focus:border-amber-500 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 shadow-2xs focus:outline-none cursor-pointer"
              >
                <option value={SPECIAL_DAYS_WEEK_NUMBER}>
                  {t('⭐ Speciale dagen (Feestdagen & Evenementen)', '⭐ Special Days (Holidays & Events)')}
                </option>
                {staffActiveWeeks
                  .filter(w => w.weekNumber !== SPECIAL_DAYS_WEEK_NUMBER)
                  .map(w => {
                    const loc = getLocalizedWeekLabel(w.weekNumber, lang, CURRENT_WEEK_NUMBER);
                    const hasKitchenPub = kitchenShiftsAll.some(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === w.weekNumber && s.status === 'published');
                    return (
                      <option key={w.weekNumber} value={w.weekNumber}>
                        Week {w.weekNumber} ({loc.dateRange}) {hasKitchenPub ? '✓ Live' : t('🔒 In opmaak', '🔒 Draft')}
                      </option>
                    );
                  })}
                {staffArchivedWeeks.length > 0 && (
                  <optgroup label={t('📦 Gearchiveerde weken (verleden)', '📦 Archived weeks (past)')}>
                    {staffArchivedWeeks.map(aw => {
                      const loc = getLocalizedWeekLabel(aw.weekNumber, lang, CURRENT_WEEK_NUMBER);
                      return (
                        <option key={aw.weekNumber} value={aw.weekNumber}>
                          Week {aw.weekNumber} ({loc.dateRange})
                        </option>
                      );
                    })}
                  </optgroup>
                )}
              </select>

              <button
                type="button"
                onClick={() => setSelectedRosterWeek(prev => prev + 1)}
                disabled={selectedRosterWeek === SPECIAL_DAYS_WEEK_NUMBER}
                className="p-2.5 rounded-xl border border-amber-200 bg-white hover:bg-amber-50 disabled:opacity-30 disabled:cursor-not-allowed text-slate-700 transition cursor-pointer"
                title={t('Volgende week', 'Next week')}
              >
                <ChevronRight size={16} />
              </button>

              <button
                type="button"
                onClick={() => downloadInDeMolenPdf(selectedRosterWeek, kitchenStaff, kitchenWeekShifts, undefined, lang)}
                className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                title={t('Download het keukenrooster als PDF', 'Download kitchen schedule as PDF')}
              >
                <Download size={14} />
                <span>{t('Keuken PDF', 'Kitchen PDF')}</span>
              </button>
            </div>
          </div>

          {/* Kitchen Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white p-4 rounded-2xl border-2 border-amber-100 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  {t('Jouw Keukendiensten', 'Your Kitchen Shifts')}
                </span>
                <span className="text-xl font-black text-slate-900">{myKitchenWeekShifts.length}</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <UtensilsCrossed size={18} />
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border-2 border-orange-100 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  {t('Open Keukenshiften', 'Open Kitchen Shifts')}
                </span>
                <span className="text-xl font-black text-orange-700">{kitchenOpenShifts.length}</span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center text-lg">
                📢
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border-2 border-amber-100 shadow-xs flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block">
                  {t('Keukenberichten', 'Kitchen Notices')}
                </span>
                <span className="text-xl font-black text-slate-900">
                  {kitchenNotices.length}
                  {unreadKitchenNoticesCount > 0 && (
                    <span className="ml-2 text-[11px] font-black text-rose-600">
                      ({unreadKitchenNoticesCount} {t('nieuw', 'new')})
                    </span>
                  )}
                </span>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Megaphone size={18} />
              </div>
            </div>
          </div>

          {/* Open Kitchen Shifts Banner (if any) */}
          {kitchenOpenShifts.length > 0 && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 p-4 sm:p-5 rounded-3xl border-2 border-amber-300 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h4 className="text-xs sm:text-sm font-black uppercase tracking-tight text-amber-950 flex items-center gap-2">
                  <span>🍳 {t('Openstaande Keukendiensten', 'Open Kitchen Shifts')}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-300 text-amber-950">
                    {kitchenOpenShifts.length}
                  </span>
                </h4>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {kitchenOpenShifts.map(sh => {
                  const sw = sh.weekNumber || CURRENT_WEEK_NUMBER;
                  const di = getLocalizedDayDateInfo(sw, sh.day, lang);
                  const isSpecial = isSpecialDaysWeek(sw);
                  const dayLabel = isSpecial ? di.formattedWithDay : `${getDayName(sh.day, lang)} (${di.shortDate})`;
                  const shiftTimeText = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, 'keuken');
                  return (
                    <div key={sh.id} className="bg-white p-3.5 rounded-2xl border border-amber-200 shadow-xs flex flex-col justify-between space-y-2.5">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-black text-slate-900">
                            {isSpecial ? t('⭐ Speciale dagen', '⭐ Special Days') : `Week ${sw}`} • {dayLabel}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 text-amber-900">
                            🍳 {t('Keuken', 'Kitchen')}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-black text-amber-900">
                          <Clock size={12} className="text-amber-600" />
                          <span>{shiftTimeText}</span>
                        </div>
                        {sh.notes && (
                          <p className="text-[11px] text-slate-600 italic bg-slate-50 p-2 rounded-lg">"{sh.notes}"</p>
                        )}
                      </div>
                      {canInteractKitchen && onSelfAssignOpenShift && (() => {
                        const extraCheck = validateExtraConsecutiveDays(
                          currentEmployee,
                          { day: sh.day, weekNumber: sh.weekNumber || CURRENT_WEEK_NUMBER },
                          shifts,
                          sh.id,
                          lang
                        );
                        if (!extraCheck.valid) {
                          return (
                            <div className="w-full p-2.5 bg-red-50 border border-red-300 rounded-xl text-[11px] font-bold text-red-800 flex items-start gap-1.5">
                              <AlertTriangle size={14} className="text-red-600 shrink-0 mt-0.5" />
                              <span>{extraCheck.error}</span>
                            </div>
                          );
                        }
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              onSelfAssignOpenShift(sh.id, activeEmployeeId);
                              setSuccessMsg(
                                t(
                                  `🎉 Je hebt de keukendienst op ${dayLabel} (${shiftTimeText}) direct aangenomen!`,
                                  `🎉 You claimed the kitchen shift on ${dayLabel} (${shiftTimeText})!`
                                )
                              );
                              setTimeout(() => setSuccessMsg(null), 5000);
                            }}
                            className="w-full py-2 px-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs uppercase rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
                          >
                            {t('⚡ Direct Inspringen (Keuken)', '⚡ Claim Kitchen Shift')}
                          </button>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Kitchen Shifts Grid: Personal + Kitchen Team Schedule */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Personal Kitchen Shifts */}
            <div className="lg:col-span-1 space-y-3">
              <h4 className="font-black text-slate-800 text-sm uppercase tracking-tight flex items-center gap-1.5">
                <Clock size={15} className="text-amber-600" />
                <span>
                  {isSpecialDaysWeek(selectedRosterWeek)
                    ? t('Jouw Keukendiensten (Speciale dagen)', 'Your Kitchen Shifts (Special Days)')
                    : t(`Jouw Keukendiensten (Week ${selectedRosterWeek})`, `Your Kitchen Shifts (Week ${selectedRosterWeek})`)}
                </span>
              </h4>

              {myKitchenWeekShifts.length === 0 ? (
                <div className="bg-white p-6 rounded-3xl border-2 border-amber-100 text-center text-xs font-semibold text-slate-500">
                  {t('Geen persoonlijke keukendiensten gepubliceerd voor deze week.', 'No personal kitchen shifts published for this week.')}
                </div>
              ) : (
                <div className="space-y-3">
                  {myKitchenWeekShifts.map(sh => {
                    const dInfo = getLocalizedDayDateInfo(selectedRosterWeek, sh.day, lang);
                    const shiftTimeText = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, 'keuken');
                    const hrs = calculateShiftDurationHours(sh.startTime, sh.endTime, sh.day, sh.notes, sh.weekNumber ?? selectedRosterWeek, sh.department || 'keuken');
                    return (
                      <div
                        key={sh.id}
                        className={`p-4 rounded-2xl border-2 shadow-xs space-y-2.5 ${
                          sh.acknowledged
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : 'bg-amber-50/70 border-amber-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black text-slate-900 uppercase">
                            {isSpecialDaysWeek(selectedRosterWeek) ? dInfo.formattedWithDay : `${getDayName(sh.day, lang)} (${dInfo.shortDate})`}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-200">
                            🍳 {t('Keuken', 'Kitchen')}
                          </span>
                        </div>
                        <div className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                          <Clock size={14} className="text-amber-600" />
                          <span>{shiftTimeText}</span>
                          {hrs > 0 && <span className="text-xs font-bold text-slate-500">({hrs}{hoursUnit})</span>}
                        </div>
                        {sh.notes && (
                          <p className="text-[11px] text-slate-600 italic bg-white/80 p-2 rounded-lg border border-amber-100">
                            "{sh.notes}"
                          </p>
                        )}
                        <div className="pt-1 flex items-center justify-between gap-2">
                          {sh.acknowledged ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-xl border border-emerald-300">
                              <CheckCheck size={12} className="stroke-[3]" />
                              <span>{t('Gezien', 'Seen')}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                handleAcknowledgeClick(sh.id);
                                playAlertChime();
                              }}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase shadow-xs cursor-pointer flex items-center gap-1"
                            >
                              <Check size={12} className="stroke-[3]" />
                              <span>{t('Bevestigen', 'Confirm')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setCalendarTargetShift(sh);
                              setCalendarTypeTab('google');
                              setShowCalendarModal(true);
                            }}
                            className="p-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs cursor-pointer"
                            title={t('Zet in agenda', 'Add to calendar')}
                          >
                            <CalendarIcon size={13} className="text-indigo-600" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Kitchen Colleagues Quick Card */}
              <div className="bg-white p-4 rounded-3xl border-2 border-amber-100 shadow-xs space-y-2.5">
                <h5 className="text-xs font-black uppercase tracking-tight text-slate-800 flex items-center gap-1.5">
                  <Users size={14} className="text-amber-600" />
                  <span>{t('Keukenteam', 'Kitchen Team')} ({kitchenStaff.length})</span>
                </h5>
                {kitchenStaff.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">{t('Nog geen keukenmedewerkers toegevoegd.', 'No kitchen staff members yet.')}</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {kitchenStaff.map(emp => (
                      <button
                        key={emp.id}
                        type="button"
                        onClick={() => handleOpenColleagueModal(emp)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-slate-800 border border-amber-200 text-[11px] font-bold transition cursor-pointer"
                      >
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: emp.color }} />
                        <span>{emp.name.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Kitchen Team Weekly Grid */}
            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center justify-between gap-2 bg-amber-50/70 p-2.5 rounded-2xl border border-amber-200">
                <h4 className="font-black text-slate-800 text-sm uppercase tracking-tight flex items-center gap-1.5">
                  <ChefHat size={16} className="text-amber-700" />
                  <span>{t('Keuken Weekrooster', 'Kitchen Team Schedule')}</span>
                </h4>
                <span className="text-[11px] font-black text-amber-900 bg-white px-2.5 py-1 rounded-xl border border-amber-200">
                  {kitchenWeekShifts.length} {isEn ? (kitchenWeekShifts.length === 1 ? 'shift' : 'shifts') : (kitchenWeekShifts.length === 1 ? 'dienst' : 'diensten')}
                </span>
              </div>

              {kitchenWeekShifts.length === 0 ? (
                <div className="bg-white p-8 rounded-3xl border-2 border-amber-100 text-center space-y-2">
                  <ChefHat size={28} className="mx-auto text-amber-400" />
                  <h5 className="text-sm font-black text-slate-800 uppercase">
                    {t('Geen gepubliceerde keukendiensten voor deze week', 'No published kitchen shifts for this week')}
                  </h5>
                  <p className="text-xs text-slate-500">
                    {t('Zodra keukenplanning voor deze week gepubliceerd is, verschijnen alle diensten hier.', 'Once kitchen shifts are published for this week, they will appear here.')}
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-3xl border-2 border-amber-100 p-4 shadow-sm overflow-x-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-7 gap-2 md:min-w-[660px]">
                    {DAYS_OF_WEEK.map((_, dayIdx) => {
                      const dayDateInfo = getLocalizedDayDateInfo(selectedRosterWeek, dayIdx, lang);
                      const isSpecialCol = isSpecialDaysWeek(selectedRosterWeek);
                      const dayShifts = kitchenWeekShifts.filter(s => s.day === dayIdx);

                      return (
                        <div key={dayIdx} className="space-y-2">
                          <div className="bg-amber-50 p-2 rounded-2xl text-center border border-amber-200">
                            <div className="text-[11px] font-black text-slate-800 uppercase truncate">
                              {isSpecialCol ? ((isEn ? SPECIAL_DAYS_EN[dayIdx]?.title : SPECIAL_DAYS_LIST[dayIdx]?.title) || getShortDayName(dayIdx, lang)) : getShortDayName(dayIdx, lang)}
                            </div>
                            <div className="text-[11px] font-black text-amber-950 bg-white border border-amber-200 rounded-lg py-0.5 px-1 mt-0.5">
                              {isSpecialCol ? dayDateInfo.dayNameShort : dayDateInfo.shortDate}
                            </div>
                          </div>

                          <div className="space-y-1.5 min-h-[120px] md:min-h-[240px]">
                            {dayShifts.map(sh => {
                              const emp = employees.find(e => e.id === sh.employeeId);
                              const isSelf = emp?.id === activeEmployeeId;
                              const isOpen = sh.isOpenShift || sh.employeeId === 'open_shift';
                              const shiftTimeText = formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, 'keuken');

                              return (
                                <div
                                  key={sh.id}
                                  className={`p-2 rounded-2xl border text-left space-y-1 ${
                                    isOpen
                                      ? 'bg-orange-50 border-orange-300 text-orange-950'
                                      : sh.acknowledged
                                        ? isSelf
                                          ? 'bg-emerald-100 border-2 border-emerald-500 text-emerald-950'
                                          : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                        : isSelf
                                          ? 'bg-amber-100 border-2 border-amber-500 text-amber-950'
                                          : 'bg-amber-50/70 border-amber-300 text-amber-950'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="w-4 h-4 rounded-full text-[8px] font-black text-white flex items-center justify-center shrink-0 uppercase"
                                      style={{ backgroundColor: emp?.color || '#f59e0b' }}
                                    >
                                      {isOpen ? '?' : (emp?.name?.charAt(0) || '?')}
                                    </span>
                                    <span className="text-[10px] font-extrabold truncate">
                                      {isOpen ? t('Open Shift', 'Open Shift') : `${emp?.name.split(' ')[0] || ''}${isSelf ? ` ${t('(jij)', '(you)')}` : ''}`}
                                    </span>
                                  </div>
                                  <div className="text-[9.5px] font-black">{shiftTimeText}</div>
                                  <div className="flex items-center justify-between pt-0.5 border-t border-black/10 text-[8px] font-black">
                                    <span>🍳</span>
                                    <span>{sh.acknowledged ? t('✓ Gezien', '✓ Seen') : t('Wacht', 'Pending')}</span>
                                  </div>
                                </div>
                              );
                            })}
                            {dayShifts.length === 0 && (
                              <div className="text-[10px] text-slate-300 italic text-center py-6 font-semibold">
                                {t('Geen diensten', 'No shifts')}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Kitchen Notices Section (only for kitchen staff and managers) */}
          {canInteractKitchen && (
          <div className="bg-white rounded-3xl border-2 border-amber-100 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-100 pb-3">
              <div>
                <h4 className="font-black text-slate-900 text-sm uppercase tracking-tight flex items-center gap-2">
                  <Megaphone size={16} className="text-amber-600" />
                  <span>{t('Keuken Mededelingen & Meldingen', 'Kitchen Notices & Alerts')}</span>
                </h4>
                <p className="text-xs text-slate-500 font-medium">
                  {t('Enkel berichten en updates die specifiek voor de keuken bedoeld zijn.', 'Only messages and updates specifically meant for the kitchen.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNoticesDeptFilter('keuken');
                  setActiveSubTab('berichten');
                }}
                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-black uppercase transition cursor-pointer self-start sm:self-auto"
              >
                {t('Open in Berichten →', 'Open in Notices →')}
              </button>
            </div>

            {kitchenNotices.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-amber-50/40 border border-dashed border-amber-200 text-xs font-semibold text-slate-500">
                {t('Er zijn momenteel geen specifieke keukenberichten.', 'There are currently no kitchen-specific notices.')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {kitchenNotices.map(not => {
                  const isViewed = isNoticeViewed(not);
                  const replyText = staffNoticeReplyText[not.id] || '';
                  const comments = not.comments || [];
                  return (
                    <div
                      key={not.id}
                      className={`p-4 rounded-2xl border-2 space-y-3 flex flex-col justify-between ${
                        not.targetEmployeeId === activeEmployeeId
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-white border-amber-100'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full font-black uppercase border border-current ${CATEGORY_COLORS[not.category]}`}>
                              {CATEGORY_ICONS[not.category]} {getNoticeCategoryLabel(not.category, lang)}
                            </span>
                            <span className="px-2 py-0.5 rounded-full font-black uppercase bg-amber-100 text-amber-900 border border-amber-300">
                              🍳 {t('Keuken', 'Kitchen')}
                            </span>
                          </div>
                          <span className="text-slate-400 font-bold uppercase">{not.date}</span>
                        </div>
                        <h5 className="font-black text-xs text-slate-800 uppercase">{not.title}</h5>
                        <p className="text-xs text-slate-650 leading-relaxed font-medium">{not.content}</p>
                      </div>

                      <div className="pt-2 border-t border-amber-50 space-y-2">
                        <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold">
                          <span>{t('Auteur:', 'Author:')} {not.author}</span>
                          {isViewed ? (
                            <span className="text-emerald-800 font-black flex items-center gap-0.5 bg-emerald-100 px-2 py-0.5 rounded-full">
                              <CheckCheck size={11} className="stroke-[3]" /> {t('Bekeken', 'Seen')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleMarkNoticeAsViewed(not.id)}
                              className="text-amber-950 font-black bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-xl border border-amber-300 cursor-pointer flex items-center gap-1"
                            >
                              <Check size={11} className="stroke-[3]" />
                              <span>{t('Gelezen', 'Mark read')}</span>
                            </button>
                          )}
                        </div>

                        {onAddNoticeComment && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!replyText.trim() || !currentEmployee) return;
                              onAddNoticeComment(not.id, activeEmployeeId, currentEmployee.name, 'medewerker', replyText.trim());
                              setStaffNoticeReplyText(prev => ({ ...prev, [not.id]: '' }));
                            }}
                            className="flex gap-1.5"
                          >
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => {
                                const val = e.target.value;
                                setStaffNoticeReplyText(prev => ({ ...prev, [not.id]: val }));
                              }}
                              placeholder={t('Reactie plaatsen...', 'Write a reply...')}
                              className="flex-1 bg-slate-50 border border-amber-200 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                            />
                            <button
                              type="submit"
                              disabled={!replyText.trim()}
                              className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white rounded-xl text-xs font-black cursor-pointer"
                            >
                              <Send size={11} />
                            </button>
                          </form>
                        )}
                        {comments.length > 0 && (
                          <p className="text-[10px] text-slate-400 font-bold">
                            💬 {comments.length} {isEn ? (comments.length === 1 ? 'reply' : 'replies') : (comments.length === 1 ? 'reactie' : 'reacties')}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* 2. UREN-TRACKER VOOR MEDEWERKERS (TOTAAL GEWERKTE UREN PER WEEK OP BASIS VAN GOEDGEKEURDE DIENSTEN) */}
      {activeSubTab === 'uren' && (
        <StaffHoursTracker
          currentEmployee={currentEmployee}
          shifts={scopedPortalShifts}
          workedHours={workedHours}
          onSaveWorkedHours={onSaveWorkedHours}
          onDeleteWorkedHours={onDeleteWorkedHours}
          initialWeekNumber={selectedRosterWeek}
          onAcknowledgeShift={onAcknowledgeShift}
        />
      )}

      {/* 3. SWAP / OVERDRACHT REQUESTS & OPEN SHIFTS */}
      {activeSubTab === 'ruilen' && (
        <div className="space-y-6">
          
          {/* 📢 OPEN SHIFTS BOARD (OPENGESTELDE SHIFTEN VOOR INTEKENING) */}
          {(() => {
            const pendingOpenSwapReqs = swapRequests
              .filter(r => r.isOpenShift && r.status === 'pending')
              .map(req => {
                const shift = scopedPortalShifts.find(s => s.id === req.shiftId);
                return shift ? { req, shift } : null;
              })
              .filter((item): item is { req: SwapRequest; shift: Shift } =>
                Boolean(item && isWeekCurrentOrUpcoming(item.shift.weekNumber, CURRENT_WEEK_NUMBER))
              );

            const reqShiftIds = new Set(pendingOpenSwapReqs.map(item => item.shift.id));
            const extraOpenShifts = availableOpenShifts
              .filter(s => !reqShiftIds.has(s.id))
              .map(shift => ({ req: null as SwapRequest | null, shift }));

            const rawCombinedOpenBoard = [...pendingOpenSwapReqs, ...extraOpenShifts].sort((a, b) => {
              const wA = getWeekOrderWeight(a.shift.weekNumber, CURRENT_WEEK_NUMBER);
              const wB = getWeekOrderWeight(b.shift.weekNumber, CURRENT_WEEK_NUMBER);
              if (wA !== wB) return wA - wB;
              return a.shift.day - b.shift.day;
            });

            const myDept = getEmployeeDepartment(currentEmployee);
            const currentIsMinor = isMinorStudent(currentEmployee);

            // Filter out shifts ineligible for minors (<18 past 23:00)
            const minorHiddenCount = currentIsMinor
              ? rawCombinedOpenBoard.filter(({ shift }) =>
                  isShiftEndingAfter23(shift.endTime, shift.day, shift.notes, shift.weekNumber || CURRENT_WEEK_NUMBER)
                ).length
              : 0;

            const ageEligibleBoard = currentIsMinor
              ? rawCombinedOpenBoard.filter(
                  ({ shift }) =>
                    !isShiftEndingAfter23(shift.endTime, shift.day, shift.notes, shift.weekNumber || CURRENT_WEEK_NUMBER)
                )
              : rawCombinedOpenBoard;

            const otherDeptCount = ageEligibleBoard.filter(
              ({ shift }) => (shift.department || 'zaal') !== myDept
            ).length;

            const combinedOpenBoard = swapBoardOnlyMyDept
              ? ageEligibleBoard.filter(({ shift }) => (shift.department || 'zaal') === myDept)
              : ageEligibleBoard;

            return (
              <div className="bg-gradient-to-r from-amber-50/90 via-orange-50/80 to-amber-50/90 rounded-3xl p-5 sm:p-6 border-2 border-amber-300 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black text-lg shadow-sm shrink-0">
                      📢
                    </div>
                    <div>
                      <h3 className="font-extrabold text-sm sm:text-base text-slate-900 uppercase tracking-tight flex items-center gap-2 flex-wrap">
                        <span>{t('Openstaande Shiften (Ruilbord)', 'Open Shifts (Board)')}</span>
                        {combinedOpenBoard.length > 0 && (
                          <span className="text-[10px] font-black bg-amber-200 text-amber-950 px-2.5 py-0.5 rounded-full border border-amber-300 tabular-nums">
                            {combinedOpenBoard.length} {combinedOpenBoard.length === 1 ? t('open dienst', 'open shift') : t('open diensten', 'open shifts')}
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-600 font-medium">
                        {t(
                          `Standaard gefilterd op jouw afdeling (${getDeptLabel(myDept, lang)}) en geschikte einduren.`,
                          `Filtered by default to your department (${getDeptLabel(myDept, lang)}) and eligible hours.`
                        )}
                      </p>
                    </div>
                  </div>

                  {otherDeptCount > 0 && !isEffectiveKitchenPortal && !isZaalOnlyStaff && !isPermanentZaalStaff && (
                    <div className="inline-flex items-center bg-white p-0.5 rounded-xl border border-amber-200 shrink-0 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={() => setSwapBoardOnlyMyDept(true)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                          swapBoardOnlyMyDept ? 'bg-orange-600 text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t(`Alleen ${getDeptLabel(myDept, lang)}`, `${getDeptLabel(myDept, lang)} only`)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSwapBoardOnlyMyDept(false)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                          !swapBoardOnlyMyDept ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {t(`Alle (+${otherDeptCount})`, `All (+${otherDeptCount})`)}
                      </button>
                    </div>
                  )}
                </div>

                {minorHiddenCount > 0 && (
                  <div className="px-3.5 py-2 rounded-xl bg-white/80 border border-amber-200 text-[11px] text-amber-950 font-semibold">
                    {t(
                      `ℹ️ ${minorHiddenCount} sluitdienst${minorHiddenCount === 1 ? '' : 'en'} na 23:00 automatisch verborgen (wettelijke regel voor minderjarige jobstudenten).`,
                      `ℹ️ ${minorHiddenCount} late shift${minorHiddenCount === 1 ? '' : 's'} past 23:00 automatically hidden (legal rule for minor students).`
                    )}
                  </div>
                )}

                {combinedOpenBoard.length === 0 ? (
                  <div className="bg-white/85 rounded-2xl p-6 text-center border-2 border-dashed border-amber-200 text-slate-500 text-xs font-semibold">
                    {t(
                      '✨ Er zijn op dit moment geen openstaande shiften die ingevuld moeten worden. Alles is bezet!',
                      '✨ There are currently no open shifts to fill. Everything is covered!'
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {combinedOpenBoard.map(({ req, shift }) => {
                      const shiftWeek = shift.weekNumber || CURRENT_WEEK_NUMBER;
                      const dayInfo = getLocalizedDayDateInfo(shiftWeek, shift.day, lang);
                      const isSpecial = isSpecialDaysWeek(shiftWeek);
                      const hasSignedUp = Boolean(req?.candidates?.some(c => c.employeeId === activeEmployeeId));
                      const candidates = req?.candidates || [];
                      const reasonText = req?.reason || shift.notes;

                      return (
                        <div 
                          key={req?.id || shift.id} 
                          className={`bg-white rounded-2xl p-4 border-2 shadow-xs space-y-3 transition flex flex-col justify-between ${
                            hasSignedUp ? 'border-emerald-400 bg-emerald-50/20' : 'border-amber-200 hover:border-amber-300 hover:shadow-md'
                          }`}
                        >
                          <div className="space-y-2">
                            <div className="flex justify-between items-start gap-2">
                              <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200 inline-block mb-1">
                                  {isSpecial ? t('⭐ Speciale dagen', '⭐ Special days') : `Week ${shiftWeek}`} • {getDeptLabel(shift.department || 'zaal', lang, true)}
                                </span>
                                <h4 className="font-extrabold text-sm text-slate-800">
                                  {isSpecial ? dayInfo.formattedWithDay : `${dayInfo.dayNameFull} ${dayInfo.shortDate}`}
                                </h4>
                              </div>
                              <span className="text-xs font-black text-slate-800 bg-orange-100/70 border border-orange-200 px-2.5 py-1 rounded-lg font-mono">
                                {formatShiftRangeDisplay(shift.startTime, shift.endTime, lang, shift.department || 'zaal')}
                              </span>
                            </div>

                            {reasonText && (
                              <p className="text-[11px] text-slate-600 italic bg-amber-50/60 p-2.5 rounded-xl border border-amber-100">
                                &ldquo;{reasonText}&rdquo;
                              </p>
                            )}

                            {/* Candidates enrolled */}
                            {req && (
                              <div className="pt-1">
                                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-tight flex items-center justify-between mb-1.5">
                                  <span>{t('Kandidaten', 'Candidates')} ({candidates.length}):</span>
                                  {hasSignedUp && (
                                    <span className="text-emerald-700 font-black flex items-center gap-1 text-[10px]">
                                      <Check size={11} className="stroke-[3]" /> {t('Jij bent ingetekend', 'You signed up')}
                                    </span>
                                  )}
                                </div>
                                {candidates.length > 0 ? (
                                  <div className="flex flex-wrap gap-1.5">
                                    {candidates.map(c => (
                                      <span 
                                        key={c.employeeId} 
                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                          c.employeeId === activeEmployeeId 
                                            ? 'bg-emerald-100 text-emerald-950 border-emerald-300' 
                                            : 'bg-slate-100 text-slate-700 border-slate-200'
                                        }`}
                                      >
                                        {c.employeeName} {c.employeeId === activeEmployeeId && t('(Jij)', '(You)')}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">{t('Nog geen kandidaten ingetekend', 'No candidates signed up yet')}</span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Action button */}
                          <div className="pt-2 border-t border-slate-100 mt-2 space-y-2">
                            {(() => {
                              const extraCheck = validateExtraConsecutiveDays(
                                currentEmployee,
                                { day: shift.day, weekNumber: shift.weekNumber || CURRENT_WEEK_NUMBER },
                                shifts,
                                shift.id,
                                lang
                              );
                              if (!extraCheck.valid) {
                                return (
                                  <div className="w-full p-2.5 bg-red-50 border border-red-300 rounded-xl text-[11px] font-bold text-red-800 flex items-start gap-1.5">
                                    <AlertTriangle size={14} className="text-red-600 shrink-0 mt-0.5" />
                                    <span>{extraCheck.error}</span>
                                  </div>
                                );
                              }
                              return (
                                <>
                                  {onSelfAssignOpenShift && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelfAssignOpenShift(shift.id, activeEmployeeId);
                                      }}
                                      className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-md transition duration-150 active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                                    >
                                      <span>{t('⚡ Direct Jezelf Inplannen (Dienst aannemen)', '⚡ Claim Shift Instantly')}</span>
                                    </button>
                                  )}

                                  {req && (hasSignedUp ? (
                                    <button
                                      type="button"
                                      onClick={() => onCancelSignUpOpenShift && onCancelSignUpOpenShift(req.id, activeEmployeeId)}
                                      className="w-full py-2 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 text-xs font-bold rounded-xl border border-slate-200 hover:border-rose-200 transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
                                    >
                                      <X size={13} />
                                      <span>{t('Mijn kandidaatstelling intrekken', 'Withdraw my application')}</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (onSignUpForOpenShift && currentEmployee) {
                                          onSignUpForOpenShift(req.id, activeEmployeeId, currentEmployee.name, t('Beschikbaar voor deze shift', 'Available for this shift'));
                                        }
                                      }}
                                      className="w-full py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold uppercase tracking-tight rounded-xl shadow-2xs transition duration-150 active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                                    >
                                      <Check size={13} className="stroke-[3]" />
                                      <span>{t('🙋 Ik kan ook inspringen (Aanmelden)', '🙋 I can also cover (Apply)')}</span>
                                    </button>
                                  ))}
                                </>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Submit swap form */}
            <div className="lg:col-span-1 bg-white p-5 rounded-3xl shadow-sm border-2 border-orange-100 h-fit space-y-4">
              <div>
                <h3 className="font-extrabold text-sm text-slate-800 flex items-center gap-1.5 uppercase tracking-tight">
                  <ArrowLeftRight size={16} className="text-orange-500 shrink-0 stroke-[2.5]" />
                  <span>{t('Nieuw ruilverzoek indienen', 'Submit new swap request')}</span>
                </h3>
                <p className="text-xs text-slate-500 font-medium">{t('Meld hier een dienst aan die je wilt ruilen of overdragen.', 'Submit a shift here that you would like to swap or pass on.')}</p>
              </div>

              {personalShifts.length === 0 ? (
                <div className="text-xs text-slate-500 font-black bg-orange-50/20 p-4 text-center rounded-2xl border-2 border-dashed border-orange-150">
                  {t('Je bent deze week niet ingepland, dus je hebt geen diensten om te ruilen.', 'You are not scheduled this week, so you have no shifts to swap.')}
                </div>
              ) : (
                <form onSubmit={handleSubmitSwap} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase text-slate-600 tracking-tight">{t('Welke van jouw diensten?', 'Which of your shifts?')}</label>
                    <select
                      required
                      value={selectedShiftForSwap}
                      onChange={(e) => setSelectedShiftForSwap(e.target.value)}
                      className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-black uppercase tracking-tight focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                    >
                      <option value="" disabled>{t('Selecteer dienst...', 'Select shift...')}</option>
                      {personalShifts.map((sh) => {
                        const shWeek = sh.weekNumber || selectedRosterWeek;
                        const dInfo = getLocalizedDayDateInfo(shWeek, sh.day, lang);
                        const label = isSpecialDaysWeek(shWeek)
                          ? dInfo.formattedWithDay
                          : `${getDayName(sh.day, lang)} (${dInfo.shortDate})`;
                        return (
                          <option key={sh.id} value={sh.id}>
                            {label} • {formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || currentEmployee.department || 'zaal')}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase text-slate-600 tracking-tight">{t('Specifiek overdragen aan collega? (Optioneel)', 'Transfer to specific colleague? (Optional)')}</label>
                    <select
                      value={targetColleagueId}
                      onChange={(e) => setTargetColleagueId(e.target.value)}
                      className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-black uppercase tracking-tight focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                    >
                      <option value="">{t('Aanbieden aan iedereen', 'Offer to everyone')}</option>
                      {otherEmployees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name} ({getDeptLabel(e.department, lang, false)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase text-slate-600 tracking-tight">{t('Reden van het ruilen', 'Reason for swap')}</label>
                    <textarea
                      required
                      rows={3}
                      placeholder={t('Bijv. Familie verjaardag of studieverplichting...', 'E.g. Family birthday or study commitment...')}
                      value={swapReason}
                      onChange={(e) => setSwapReason(e.target.value)}
                      className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-850 placeholder-slate-400 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none animate-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-lg transition duration-150 active:scale-95 cursor-pointer"
                  >
                    {t('Ruilverzoek Versturen +', 'Send Swap Request +')}
                  </button>
                </form>
              )}
            </div>

            {/* Global swap requests list */}
            {(() => {
              const filteredColleagueSwaps = swapRequests.filter(r => {
                if (r.isOpenShift) return false;
                const sh = scopedPortalShifts.find(s => s.id === r.shiftId);
                return Boolean(sh);
              });
              return (
                <div className="lg:col-span-2 space-y-4">
                  <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-tight">{t("Geplaatste Ruilverzoeken van Collega's", "Colleagues' Swap Requests")}</h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredColleagueSwaps.map((req) => {
                      const requester = req.requesterId === 'beheerder'
                        ? { id: 'beheerder', name: t('Beheerder', 'Manager'), color: '#f97316' }
                        : employees.find(e => e.id === req.requesterId);
                      const shift = scopedPortalShifts.find(s => s.id === req.shiftId);
                      const target = req.targetEmployeeId ? employees.find(e => e.id === req.targetEmployeeId) : null;
                      
                      if (!requester || !shift) return null;

                      const isOwnRequest = requester.id === activeEmployeeId;

                      return (
                        <div 
                          key={req.id} 
                          className={`bg-white rounded-3xl p-5 border-2 shadow-sm space-y-3 relative overflow-hidden transition hover:shadow-md ${
                            isOwnRequest ? 'border-orange-550 border-orange-500 bg-orange-50/15 font-bold' : 'border-orange-100'
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex items-center space-x-2.5">
                              <div 
                                className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs text-white uppercase shadow-md shrink-0 ring-1 ring-orange-200"
                                style={{ backgroundColor: requester.color }}
                              >
                                {requester.name.split(' ').map(n => n[0]).join('')}
                              </div>
                              <div>
                                <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-tight">
                                  {requester.name} {isOwnRequest && t('(Jij)', '(You)')}
                                </h4>
                                <span className="text-[9px] font-bold uppercase text-slate-400">{t('Gevraagd op:', 'Requested on:')} {req.date}</span>
                              </div>
                            </div>

                            <span>
                              {req.status === 'pending' ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black bg-orange-100 text-orange-950 border border-orange-200 uppercase tracking-tight">{t('Wacht op akkoord', 'Pending approval')}</span>
                              ) : req.status === 'approved' ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-100 text-emerald-950 border border-emerald-200 uppercase tracking-tight">{t('Ruil goedgekeurd', 'Swap approved')}</span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-tight">{t('Geweigerd', 'Declined')}</span>
                              )}
                            </span>
                          </div>

                          <div className="bg-orange-50/20 p-3.5 rounded-2xl border border-orange-100 text-[11px] text-slate-650 space-y-1.5 font-medium">
                            <div className="flex justify-between font-black text-slate-800 uppercase tracking-tight text-[10px]">
                              <span>{t('Originele Dienst:', 'Original Shift:')}</span>
                              <span>
                                {(() => {
                                  const sw = shift.weekNumber || CURRENT_WEEK_NUMBER;
                                  const di = getLocalizedDayDateInfo(sw, shift.day, lang);
                                  return isSpecialDaysWeek(sw) ? di.formattedWithDay : `${getDayName(shift.day, lang)} (${di.shortDate})`;
                                })()}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span>{t('Tijdstip:', 'Time:')}</span>
                              <span className="font-bold text-slate-700">{formatShiftRangeDisplay(shift.startTime, shift.endTime, lang, shift.department || 'zaal')}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>{t('Bestemd voor:', 'Assigned to:')}</span>
                              <span className="font-bold text-slate-700">{target ? target.name : t('Elke collega', 'Any colleague')}</span>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-600 italic bg-orange-50/5 p-2.5 rounded-xl border border-orange-50/80">
                            &ldquo;{req.reason}&rdquo;
                          </p>

                          {!isOwnRequest &&
                            req.status === 'pending' &&
                            (!req.targetEmployeeId || req.targetEmployeeId === activeEmployeeId) &&
                            onColleagueAcceptSwap && (() => {
                              const isKitchenShift = (shift.department || 'zaal') === 'keuken';
                              const minorBlocked =
                                !isKitchenShift &&
                                currentEmployee &&
                                isMinorStudent(currentEmployee) &&
                                isShiftEndingAfter23(shift.endTime);

                              const extraCheck = validateExtraConsecutiveDays(
                                currentEmployee,
                                { day: shift.day, weekNumber: shift.weekNumber || CURRENT_WEEK_NUMBER },
                                shifts,
                                shift.id,
                                lang
                              );

                              if (minorBlocked) {
                                return (
                                  <div className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                                    {t('Minderjarigen (-18) mogen geen zaalshift na 23:00 overnemen.', 'Minors (-18) cannot take over floor shifts ending after 23:00.')}
                                  </div>
                                );
                              }

                              if (!extraCheck.valid) {
                                return (
                                  <div className="text-[11px] font-bold text-red-800 bg-red-50 border border-red-300 rounded-xl px-3 py-2 flex items-start gap-1.5">
                                    <AlertTriangle size={14} className="text-red-600 shrink-0 mt-0.5" />
                                    <span>{extraCheck.error}</span>
                                  </div>
                                );
                              }

                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onColleagueAcceptSwap(req.id, activeEmployeeId);
                                    setSuccessMsg(
                                      t(
                                        `✅ Shift van ${requester.name} overgenomen! Het rooster is aangepast en de beheerder heeft een melding ontvangen.`,
                                        `✅ Shift taken over from ${requester.name}! The schedule is updated and the manager has been notified.`
                                      )
                                    );
                                    setTimeout(() => setSuccessMsg(null), 6000);
                                  }}
                                  className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-md transition duration-150 active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                                >
                                  <ArrowLeftRight size={14} />
                                  <span>{t('Shift overnemen / wisselen', 'Take over / swap shift')}</span>
                                </button>
                              );
                            })()}
                        </div>
                      );
                    })}

                    {filteredColleagueSwaps.length === 0 && (
                      <div className="bg-white p-10 text-center rounded-3xl border-2 border-orange-100 md:col-span-2 text-slate-400 text-xs font-bold uppercase">
                        {t('Er zijn momenteel geen onderlinge ruilverzoeken ingediend.', 'There are currently no swap requests submitted.')}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 3. GROUP NOTICE BOARD */}
      {activeSubTab === 'berichten' && (() => {
        const effectiveNoticeFilter: 'all' | Department =
          isEffectiveKitchenPortal
            ? 'keuken'
            : (!isEmployeeManager && noticesDeptFilter === 'keuken')
              ? 'all'
              : noticesDeptFilter;
        const filteredPortalNotices = scopedPortalNotices.filter(not =>
          doesNoticeMatchDepartmentFilter(not, effectiveNoticeFilter, shifts, employees)
        );
        return (
        <div className="space-y-4 font-sans text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-orange-100 pb-3">
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2 uppercase tracking-tight">
                <Megaphone size={18} className="text-orange-500 shrink-0" />
                <span>{t('Mededelingen & Communicatie', 'Announcements & Messages')}</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {t('Updates, belangrijke berichten en reacties vanuit het team.', 'Updates, important announcements and reactions from the team.')}{' '}
                <span className="text-slate-400">
                  ({t('Berichten van 2 weken oud worden automatisch verwijderd.', 'Notices 2 weeks old are automatically removed.')})
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {isEffectiveKitchenPortal ? (
                <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-black uppercase">
                  🍳 {t('Keuken Berichten', 'Kitchen Notices')}
                </span>
              ) : (
                <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-orange-200" role="group" aria-label={t('Filter berichten op afdeling', 'Filter notices by department')}>
                  {(isEmployeeManager ? (['all', 'zaal', 'keuken'] as const) : (['all', 'zaal'] as const)).map((deptOpt) => {
                    const active = effectiveNoticeFilter === deptOpt;
                    const label =
                      deptOpt === 'all'
                        ? t('Alle', 'All')
                        : deptOpt === 'zaal'
                          ? `🍽️ ${t('Zaal', 'Floor')}`
                          : `🍳 ${t('Keuken', 'Kitchen')}`;
                    return (
                      <button
                        key={deptOpt}
                        type="button"
                        onClick={() => setNoticesDeptFilter(deptOpt)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black uppercase transition cursor-pointer whitespace-nowrap ${
                          active
                            ? deptOpt === 'keuken'
                              ? 'bg-amber-500 text-white shadow-2xs'
                              : 'bg-orange-500 text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              {unreadNoticesCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllNoticesAsViewed}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-xs uppercase tracking-tight flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs"
                  title={t('Markeer alle berichten als bekeken', 'Mark all messages as seen')}
                >
                  <CheckCheck size={14} className="text-emerald-700" />
                  <span>{t('Markeer alles als gelezen', 'Mark all as read')} ({unreadNoticesCount})</span>
                </button>
              )}
              <span className="text-xs font-black text-orange-950 bg-orange-100 px-3 py-1 rounded-full border border-orange-200 self-start sm:self-auto">
                {t('💬 Reageer direct op berichten', '💬 Reply directly to messages')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            {filteredPortalNotices.length === 0 && (
              <div className="md:col-span-2 bg-white p-8 text-center rounded-3xl border-2 border-orange-100 text-slate-500 text-xs font-bold">
                {effectiveNoticeFilter === 'keuken'
                  ? t('Er zijn momenteel geen keukenberichten.', 'There are currently no kitchen notices.')
                  : t('Geen mededelingen gevonden voor dit filter.', 'No notices found for this filter.')}
              </div>
            )}
            {filteredPortalNotices
              .map((not) => {
                const isPersonalReminder = not.targetEmployeeId === currentEmployee.id;
                const replyText = staffNoticeReplyText[not.id] || '';
                const reactions = not.reactions || {};
                const reactionEmojis = ['👍', '❤️', '👏', '✔️', '🙌'];
                const comments = not.comments || [];
                const resolvedDept = resolveNoticeDepartment(not, shifts, employees);

                return (
                  <div 
                    key={not.id} 
                    className={`p-5 rounded-3xl shadow-sm border-2 relative overflow-hidden flex flex-col justify-between space-y-4 transition ${
                      isPersonalReminder
                        ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-200'
                        : 'bg-white border-orange-100 hover:border-orange-200'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between items-center text-[10px]">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`px-2.5 py-0.5 rounded-full font-black uppercase tracking-wider border border-current ${CATEGORY_COLORS[not.category]}`}>
                            {CATEGORY_ICONS[not.category]} {getNoticeCategoryLabel(not.category, lang)}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full font-black uppercase tracking-wider text-[9px] border ${
                            resolvedDept === 'keuken'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : resolvedDept === 'zaal'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}>
                            {resolvedDept === 'keuken'
                              ? `🍳 ${t('Keuken', 'Kitchen')}`
                              : resolvedDept === 'zaal'
                                ? `🍽️ ${t('Zaal', 'Floor')}`
                                : `🌐 ${t('Algemeen', 'All')}`}
                          </span>
                          {isPersonalReminder && (
                            <span className="px-2 py-0.5 rounded-full font-black uppercase tracking-wider text-[9px] bg-amber-200 text-amber-950 border border-amber-300 flex items-center gap-1">
                              <BellRing size={10} className="text-amber-700 animate-pulse" />
                              <span>{t('Persoonlijke Herinnering', 'Personal Reminder')}</span>
                            </span>
                          )}
                        </div>
                        <span className="text-slate-400 font-bold uppercase">{not.date}</span>
                      </div>

                      <h4 className="font-black text-xs text-slate-800 uppercase tracking-tight leading-snug">{not.title}</h4>
                      <p className="text-xs text-slate-650 leading-relaxed font-medium">{not.content}</p>
                    </div>

                    {/* Emoji Quick Reactions Bar */}
                    <div className="pt-2 border-t border-orange-50 space-y-2">
                      <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold uppercase gap-2 flex-wrap">
                        <span>{t('Auteur:', 'Author:')} <strong className="text-slate-700">{not.author}</strong></span>
                        {isNoticeViewed(not) ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-emerald-800 font-black flex items-center gap-0.5 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-250">
                              <CheckCheck size={11} className="stroke-[3.5]" /> {t('Bekeken', 'Seen')}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleMarkNoticeAsViewed(not.id)}
                              className="text-slate-400 hover:text-slate-600 p-0.5 rounded transition cursor-pointer"
                              title={t('Sluit melding', 'Dismiss notice')}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleMarkNoticeAsViewed(not.id)}
                            className="text-amber-950 font-black flex items-center gap-1 bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-xl border border-amber-300 transition active:scale-95 cursor-pointer shadow-2xs"
                            title={t('Markeer als gelezen (verdwijnt uit ongelezen meldingen)', 'Mark as read (clears unread notification)')}
                          >
                            <Check size={12} className="stroke-[3]" />
                            <span>{t('Markeer als Gelezen', 'Mark as Read')}</span>
                          </button>
                        )}
                      </div>

                      {/* Emoji reaction pills */}
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        {reactionEmojis.map((emoji) => {
                          const users = reactions[emoji] || [];
                          const hasReacted = users.includes(activeEmployeeId);
                          return (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => onToggleNoticeReaction && onToggleNoticeReaction(not.id, emoji, activeEmployeeId)}
                              className={`px-2.5 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer border ${
                                hasReacted
                                  ? 'bg-orange-100 text-orange-950 border-orange-300 ring-1 ring-orange-200 shadow-2xs'
                                  : 'bg-slate-50 hover:bg-orange-50/60 text-slate-600 border-slate-200'
                              }`}
                              title={hasReacted ? t('Klik om reactie te verwijderen', 'Click to remove reaction') : t(`Reageer met ${emoji}`, `React with ${emoji}`)}
                            >
                              <span>{emoji}</span>
                              {users.length > 0 && (
                                <span className={`text-[10px] font-black ${hasReacted ? 'text-orange-900' : 'text-slate-500'}`}>
                                  {users.length}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Comments / Responses Thread */}
                    <div className="bg-orange-50/25 rounded-2xl p-3 border border-orange-100 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-tight text-slate-700 flex items-center gap-1">
                          <MessageCircle size={12} className="text-orange-500" />
                          <span>{t('Reacties', 'Replies')} ({comments.length})</span>
                        </span>
                      </div>

                      {/* Comments list */}
                      {comments.length > 0 ? (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                          {comments.map((cmt) => {
                            const isOwn = cmt.authorId === activeEmployeeId;
                            return (
                              <div 
                                key={cmt.id} 
                                className={`p-2 rounded-xl text-xs space-y-0.5 border ${
                                  isOwn 
                                    ? 'bg-amber-50/80 border-amber-200' 
                                    : cmt.authorRole === 'beheerder'
                                      ? 'bg-orange-50/90 border-orange-200'
                                      : 'bg-white border-slate-200'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[10px]">
                                  <div className="flex items-center gap-1 font-black">
                                    <span className={isOwn ? 'text-orange-800' : 'text-slate-800'}>
                                      {cmt.authorName} {isOwn && t('(Jij)', '(You)')}
                                    </span>
                                    <span className={`text-[8.5px] px-1 py-0.2 rounded uppercase ${
                                      cmt.authorRole === 'beheerder' 
                                        ? 'bg-amber-200 text-amber-950 font-bold' 
                                        : 'bg-slate-100 text-slate-600'
                                    }`}>
                                      {cmt.authorRole === 'beheerder' ? t('👑 Beheerder', '👑 Manager') : t('Collega', 'Colleague')}
                                    </span>
                                  </div>
                                  <span className="text-[9px] text-slate-400">
                                    {new Date(cmt.createdAt).toLocaleTimeString(isEn ? 'en-GB' : 'nl-BE', { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                                <p className="text-slate-700 text-xs font-medium leading-relaxed">{cmt.content}</p>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-[10px] text-slate-400 italic">{t('Plaats als eerste een reactie...', 'Be the first to reply...')}</p>
                      )}

                      {/* Reply input form */}
                      {onAddNoticeComment && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!replyText.trim() || !currentEmployee) return;
                            onAddNoticeComment(
                              not.id,
                              activeEmployeeId,
                              currentEmployee.name,
                              'medewerker',
                              replyText.trim()
                            );
                            setStaffNoticeReplyText(prev => ({ ...prev, [not.id]: '' }));
                          }}
                          className="flex gap-1.5 pt-1"
                        >
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setStaffNoticeReplyText(prev => ({ ...prev, [not.id]: val }));
                            }}
                            placeholder={t(`Reageer als ${currentEmployee.name.split(' ')[0]}...`, `Reply as ${currentEmployee.name.split(' ')[0]}...`)}
                            className="flex-1 bg-white border border-orange-200 text-slate-800 placeholder-slate-400 rounded-xl px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
                          />
                          <button
                            type="submit"
                            disabled={!replyText.trim()}
                            className="px-2.5 py-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1 transition cursor-pointer shadow-xs active:scale-95 shrink-0"
                          >
                            <Send size={11} />
                            <span>{t('Stuur', 'Send')}</span>
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
        );
      })()}

      {/* 2b. DOORGEVEN BESCHIKBAARHEID */}
      {activeSubTab === 'beschikbaarheid' && (
        <div className="space-y-6 font-sans text-left">
          
          {/* Manager Lock Banner if Availability Submissions Disabled */}
          {appSettings?.availabilitySubmissionEnabled === false && (
            <div className="bg-rose-50 border-2 border-rose-300 rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in duration-200">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-200">
                  <Lock size={22} className="stroke-[2.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-rose-200 text-rose-900 font-black text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-rose-300">
                      {t('🔒 Gesloten door Beheerder', '🔒 Closed by Manager')}
                    </span>
                  </div>
                  <h4 className="text-base font-black text-rose-950 mt-1">
                    {t('Doorgeven van beschikbaarheden is momenteel uitgeschakeld', 'Submitting availability is currently disabled')}
                  </h4>
                  <p className="text-xs text-rose-800 font-medium mt-0.5">
                    {appSettings?.availabilityLockMessage || t('De planning voor de komende weken is afgerond door Hans Stevens. Je kunt je ingediende beschikbaarheid en vaste shiften hieronder bekijken, maar momenteel niet meer wijzigen.', 'The schedule for upcoming weeks has been finalized by Hans Stevens. You can view your submitted availability and fixed shifts below, but cannot edit them right now.')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Header */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                <Sparkles size={16} className="text-orange-500 shrink-0" />
                <span>{t('Beschikbaarheid Doorgeven', 'Submit Availability')}</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {t('Duid per dag aan wanneer je kunt werken voor de huidige week en de komende weken (vertrouwelijk voor de beheerder).', 'Indicate per day when you can work for the current and upcoming weeks (confidential for the manager).')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[11px] font-bold border px-3 py-1.5 rounded-xl ${
                appSettings?.availabilitySubmissionEnabled === false
                  ? 'text-rose-800 bg-rose-50 border-rose-200'
                  : 'text-emerald-850 bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                {appSettings?.availabilitySubmissionEnabled === false ? t('🔒 Invoer Gesloten', '🔒 Submissions Closed') : t('🗓️ Open voor invoer', '🗓️ Open for submissions')}
              </span>
            </div>
          </div>

          {/* Mode Selector */}
          {currentEmployee && (
            <div className="bg-white p-2.5 rounded-2xl border-2 border-orange-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl">
                <button
                  type="button"
                  onClick={() => setAvailViewMode('weekly')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase tracking-tight transition cursor-pointer flex items-center gap-1.5 ${
                    availViewMode === 'weekly'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-650 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <CalendarIcon size={14} />
                  <span>{t('Wekelijks Invullen', 'Weekly Entry')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAvailViewMode('recurring')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-black uppercase tracking-tight transition cursor-pointer flex items-center gap-1.5 ${
                    availViewMode === 'recurring'
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-650 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  <Repeat size={14} />
                  <span>{t('Vaste Beschikbaarheid 🔁 (Elke week terugkerend)', 'Recurring Availability 🔁 (Every week)')}</span>
                  {currentEmployee?.recurringAvailability?.active && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  )}
                </button>
              </div>

              <div className="text-[11px] text-slate-500 font-medium px-2">
                {availViewMode === 'recurring' ? (
                  <span className="text-orange-950 font-black">{t('🔁 Vaste wekelijkse of tweewekelijkse shiften', '🔁 Fixed weekly or biweekly shifts')}</span>
                ) : (
                  <span>{t('Specifieke planning per week beheren', 'Manage specific weekly availability')}</span>
                )}
              </div>
            </div>
          )}

          {/* VIEW 1: RECURRING AVAILABILITY FORM */}
          {availViewMode === 'recurring' ? (
            <div className="space-y-6">
              {/* Frequency Header & Toggle */}
              <div className="bg-white p-5 rounded-3xl border-2 border-orange-200 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-orange-100">
                  <div>
                    <h4 className="font-black text-sm text-slate-800 uppercase tracking-tight flex items-center gap-2">
                      <Repeat size={16} className="text-orange-500" />
                      <span>{t('Vaste Beschikbaarheid Instellen', 'Configure Recurring Availability')} ({currentEmployee?.name} • {getStatuutLabel(currentEmployee?.statuut || 'Extra', lang)})</span>
                    </h4>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      {t('Geef hier vaste shiften op die elke week automatisch terugkeren in Café In De Molen. Je hoeft dit niet elke week opnieuw door te geven!', 'Set fixed shifts that repeat automatically every week at Café In De Molen. No need to re-enter them each week!')}
                    </p>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer select-none bg-orange-50 px-3.5 py-2 rounded-xl border border-orange-200 shrink-0">
                    <input
                      type="checkbox"
                      checked={recurringActive}
                      onChange={(e) => setRecurringActive(e.target.checked)}
                      className="w-4 h-4 text-orange-500 rounded focus:ring-orange-400 cursor-pointer"
                    />
                    <span className="text-xs font-black uppercase text-orange-950">{t('Vaste beschikbaarheid actief', 'Recurring availability active')}</span>
                  </label>
                </div>

                {/* Frequency selection */}
                <div className="space-y-2">
                  <label className="text-xs font-black uppercase text-slate-700 tracking-tight block">
                    {t('Frequentie van jouw vaste shiften:', 'Frequency of your fixed shifts:')}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setRecurringFrequency('every_week')}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-1 ${
                        recurringFrequency === 'every_week'
                          ? 'border-orange-500 bg-orange-50/80 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-800 uppercase">{t('Elke Week', 'Every Week')}</span>
                        {recurringFrequency === 'every_week' && <span className="text-orange-600 font-black text-xs">✓</span>}
                      </div>
                      <span className="text-[10px] text-slate-500 font-medium">{t('Wekelijks hetzelfde vaste patroon', 'Same fixed pattern every week')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRecurringFrequency('even_weeks')}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-1 ${
                        recurringFrequency === 'even_weeks'
                          ? 'border-orange-500 bg-orange-50/80 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-800 uppercase">{t('Om de 2 weken (Even)', 'Every 2 weeks (Even)')}</span>
                        {recurringFrequency === 'even_weeks' && <span className="text-orange-600 font-black text-xs">✓</span>}
                      </div>
                      <span className="text-[10px] text-slate-500 font-medium">{t('Week 38, 40, 42... (Even weeknummers)', 'Week 38, 40, 42... (Even week numbers)')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRecurringFrequency('odd_weeks')}
                      className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer flex flex-col justify-between gap-1 ${
                        recurringFrequency === 'odd_weeks'
                          ? 'border-orange-500 bg-orange-50/80 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-800 uppercase">{t('Om de 2 weken (Oneven)', 'Every 2 weeks (Odd)')}</span>
                        {recurringFrequency === 'odd_weeks' && <span className="text-orange-600 font-black text-xs">✓</span>}
                      </div>
                      <span className="text-[10px] text-slate-500 font-medium">{t('Week 37, 39, 41... (Oneven weeknummers)', 'Week 37, 39, 41... (Odd week numbers)')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Days Matrix */}
              <div className="bg-white p-5 sm:p-6 rounded-3xl border-2 border-orange-100 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-2 border-b border-orange-50">
                  <div>
                    <h4 className="font-black text-xs text-slate-800 uppercase tracking-tight">
                      {t('Vaste shiften per weekdag', 'Fixed shifts per weekday')}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {t(
                        'Duid per dag aan of je vast beschikbaar bent. In alle weken zullen enkel deze gekozen vaste dagen als beschikbaar aangeduid staan!',
                        'Select per day if you are permanently available. Across all weeks, only these selected days will be marked available!'
                      )}
                    </p>
                  </div>
                  <div className="flex gap-2 text-[10px] font-black uppercase">
                    <span className="flex items-center gap-1 text-emerald-600"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> {t('Ja', 'Yes')}</span>
                    <span className="flex items-center gap-1 text-amber-600"><span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span> {t('Voorkeur', 'Preferred')}</span>
                    <span className="flex items-center gap-1 text-rose-600"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> {t('Nee', 'No')}</span>
                  </div>
                </div>

                {/* Snelkeuze voor vaste werkdagen */}
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase text-slate-600 flex items-center gap-1">
                    <span>{t('⚡ Snelkeuze vaste werkdagen:', '⚡ Quick select fixed days:')}</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRecurringDays(prev => prev.map(d => {
                          const isFriSat = d.day === 4 || d.day === 5;
                          return {
                            ...d,
                            status: isFriSat ? 'available' : 'unavailable',
                            startTime: isFriSat ? '18u00' : 'Open',
                            endTime: isKitchenAvailMode ? '' : (isFriSat ? '23u00' : 'Sluit')
                          };
                        }));
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-orange-50 border border-slate-200 hover:border-orange-300 rounded-lg text-[10px] font-black text-slate-700 transition cursor-pointer"
                    >
                      {t('Enkel Vrijdag & Zaterdag 🍻', 'Friday & Saturday Only 🍻')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecurringDays(prev => prev.map(d => ({
                          ...d,
                          status: (d.day === 4 || d.day === 5 || d.day === 6) ? 'available' : 'unavailable',
                          startTime: 'Open',
                          endTime: isKitchenAvailMode ? '' : 'Sluit'
                        })));
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-orange-50 border border-slate-200 hover:border-orange-300 rounded-lg text-[10px] font-black text-slate-700 transition cursor-pointer"
                    >
                      {t('Weekend (Vrij, Za & Zo) ☕', 'Weekend (Fri, Sat & Sun) ☕')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecurringDays(prev => prev.map(d => ({
                          ...d,
                          status: 'available',
                          startTime: 'Open',
                          endTime: isKitchenAvailMode ? '' : 'Sluit'
                        })));
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-lg text-[10px] font-black text-slate-700 transition cursor-pointer"
                    >
                      {t('Hele Week (Ma t/m Zo)', 'Full Week (Mon - Sun)')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRecurringDays(prev => prev.map(d => ({
                          ...d,
                          status: 'unavailable',
                          startTime: 'Open',
                          endTime: isKitchenAvailMode ? '' : 'Sluit'
                        })));
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 rounded-lg text-[10px] font-black text-rose-700 transition cursor-pointer"
                    >
                      {t('Alles Wissen ✕', 'Clear All ✕')}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
                  {DAYS_OF_WEEK.map((_, dayIdx) => {
                    const dayName = getDayName(dayIdx, lang);
                    const currentPref = recurringDays[dayIdx] || {
                      day: dayIdx,
                      status: 'available',
                      startTime: 'Open',
                      endTime: isKitchenAvailMode ? '' : 'Sluit',
                      notes: ''
                    };

                    return (
                      <div
                        key={dayIdx}
                        className={`p-3.5 rounded-2xl border-2 transition flex flex-col justify-between space-y-2.5 ${
                          currentPref.status === 'preferred' ? 'bg-amber-50/50 border-amber-300' :
                          currentPref.status === 'available' ? 'bg-emerald-50/40 border-emerald-200' :
                          'bg-rose-50/40 border-rose-200'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-black text-xs text-slate-800 uppercase tracking-tight">{dayName}</span>
                            <span className={`w-2.5 h-2.5 rounded-full ${
                              currentPref.status === 'preferred' ? 'bg-amber-400' :
                              currentPref.status === 'available' ? 'bg-emerald-500' :
                              'bg-rose-500'
                            }`} />
                          </div>

                          {/* Status Selector */}
                          <div className="grid grid-cols-3 gap-1 text-center font-sans mt-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setRecurringDays(prev => {
                                  const next = [...prev];
                                  next[dayIdx] = { ...next[dayIdx], day: dayIdx, status: 'available' };
                                  return next;
                                });
                              }}
                              className={`py-1 rounded-lg text-[9px] font-black uppercase transition tracking-tight cursor-pointer ${
                                currentPref.status === 'available'
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'bg-white/80 hover:bg-white text-slate-600 border border-slate-200'
                              }`}
                            >
                              {t('Ja', 'Yes')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRecurringDays(prev => {
                                  const next = [...prev];
                                  next[dayIdx] = { ...next[dayIdx], day: dayIdx, status: 'preferred' };
                                  return next;
                                });
                              }}
                              className={`py-1 rounded-lg text-[9px] font-black uppercase transition tracking-tight cursor-pointer ${
                                currentPref.status === 'preferred'
                                  ? 'bg-amber-500 text-white shadow-xs'
                                  : 'bg-white/80 hover:bg-white text-slate-600 border border-slate-200'
                              }`}
                            >
                              {t('Voorkeur', 'Pref.')}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRecurringDays(prev => {
                                  const next = [...prev];
                                  next[dayIdx] = { ...next[dayIdx], day: dayIdx, status: 'unavailable' };
                                  return next;
                                });
                              }}
                              className={`py-1 rounded-lg text-[9px] font-black uppercase transition tracking-tight cursor-pointer ${
                                currentPref.status === 'unavailable'
                                  ? 'bg-rose-600 text-white shadow-xs'
                                  : 'bg-white/80 hover:bg-white text-slate-600 border border-slate-200'
                              }`}
                            >
                              {t('Nee', 'No')}
                            </button>
                          </div>

                          {/* Times if available or preferred */}
                          {currentPref.status !== 'unavailable' && (() => {
                            const recOpen = getOpenOptionLabel(dayIdx);
                            const recSluit = getSluitOptionLabel(dayIdx);
                            const normRecStart = normalizeAvailabilityTime(currentPref.startTime, dayIdx) || recOpen;
                            const normRecEnd = normalizeAvailabilityTime(currentPref.endTime, dayIdx) || recSluit;
                            const recBeginOpts = getBeginTimes(dayIdx, availDepartment);
                            const safeRecBeginOpts = recBeginOpts.includes(normRecStart) ? recBeginOpts : [normRecStart, ...recBeginOpts];
                            const recEndOpts = getEndTimes(dayIdx, normRecStart);
                            const safeRecEndOpts = recEndOpts.includes(normRecEnd) ? recEndOpts : [normRecEnd, ...recEndOpts];
                            const kitchenRecChoices = isKitchenAvailMode ? getKitchenAvailabilityFormChoices(dayIdx, false) : [];
                            const isCustomRecStart = isKitchenAvailMode && (
                              customKitchenRecurringDays[dayIdx] ||
                              !kitchenRecChoices.some(c => c.value === normRecStart)
                            );
                            return (
                              <div className="space-y-1.5 pt-2">
                                {isKitchenAvailMode ? (
                                  <div className="space-y-1">
                                    <span className="text-[7.5px] font-black text-amber-900 uppercase block">
                                      {t('Ik ben beschikbaar...', "I'm available...")}
                                    </span>
                                    <div className="flex flex-col gap-1">
                                      {kitchenRecChoices.map(choice => {
                                        const isChosen = !customKitchenRecurringDays[dayIdx] && normRecStart === choice.value;
                                        return (
                                          <button
                                            key={choice.value}
                                            type="button"
                                            onClick={() => {
                                              setCustomKitchenRecurringDays(prev => ({ ...prev, [dayIdx]: false }));
                                              setRecurringDays(prev => {
                                                const next = [...prev];
                                                next[dayIdx] = { ...next[dayIdx], startTime: choice.value, endTime: '' };
                                                return next;
                                              });
                                            }}
                                            className={`w-full text-left px-2 py-1 rounded-md text-[9px] font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                                              isChosen
                                                ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                                                : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                                            }`}
                                          >
                                            <span className={`w-2 h-2 rounded-full border shrink-0 ${isChosen ? 'bg-white border-white' : 'border-slate-400'}`} />
                                            <span className="truncate">{isEn ? choice.enLabel : choice.nlLabel}</span>
                                          </button>
                                        );
                                      })}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCustomKitchenRecurringDays(prev => ({ ...prev, [dayIdx]: true }));
                                        }}
                                        className={`w-full text-left px-2 py-1 rounded-md text-[9px] font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                                          isCustomRecStart
                                            ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                                            : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                                        }`}
                                      >
                                        <span className={`w-2 h-2 rounded-full border shrink-0 ${isCustomRecStart ? 'bg-white border-white' : 'border-slate-400'}`} />
                                        <span>{t('Anders...', 'Other...')}</span>
                                      </button>
                                      {isCustomRecStart && (
                                        <input
                                          type="text"
                                          value={normRecStart}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setRecurringDays(prev => {
                                              const next = [...prev];
                                              next[dayIdx] = { ...next[dayIdx], startTime: val, endTime: '' };
                                              return next;
                                            });
                                          }}
                                          placeholder={t('bv. 15u00, 17u30...', 'e.g. 15:00, 17:30...')}
                                          className="w-full bg-white border border-amber-300 rounded px-2 py-1 text-[9px] font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-400"
                                        />
                                      )}
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                <div className="grid grid-cols-2 gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRecurringDays(prev => {
                                        const next = [...prev];
                                        next[dayIdx] = { ...next[dayIdx], startTime: recOpen, endTime: recSluit };
                                        return next;
                                      });
                                    }}
                                    className={`text-[8px] font-black py-0.5 px-1 rounded border transition cursor-pointer ${
                                      normRecStart.toLowerCase().startsWith('open') && normRecEnd.toLowerCase().startsWith('sluit')
                                        ? 'bg-orange-500 text-white border-orange-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-orange-50'
                                    }`}
                                  >
                                    {t('Hele dag', 'All day')}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRecurringDays(prev => {
                                        const next = [...prev];
                                        next[dayIdx] = { ...next[dayIdx], startTime: '18u00', endTime: recSluit };
                                        return next;
                                      });
                                    }}
                                    className={`text-[8px] font-black py-0.5 px-1 rounded border transition cursor-pointer ${
                                      normRecStart === '18u00' && normRecEnd.toLowerCase().startsWith('sluit')
                                        ? 'bg-orange-500 text-white border-orange-600'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-orange-50'
                                    }`}
                                  >
                                    {t('Avond', 'Evening')}
                                  </button>
                                </div>

                                <div className="grid grid-cols-2 gap-1 bg-white/70 p-1.5 rounded-lg border border-slate-200">
                                  <div>
                                    <span className="text-[7.5px] font-black text-slate-400 block uppercase mb-0.5">{t('Van', 'From')}</span>
                                    <select
                                      value={normRecStart}
                                      onChange={(e) => {
                                        const newStart = e.target.value;
                                        setRecurringDays(prev => {
                                          const next = [...prev];
                                          next[dayIdx] = { ...next[dayIdx], startTime: newStart };
                                          return next;
                                        });
                                      }}
                                      className="w-full bg-white border border-slate-200 rounded px-1 py-1 text-[9px] font-bold text-slate-700 cursor-pointer"
                                    >
                                      {safeRecBeginOpts.map(time => (
                                        <option key={time} value={time}>{formatShiftTimeDisplay(formatStartTimeOptionLabel(time, availDepartment, lang), lang)}</option>
                                      ))}
                                    </select>
                                  </div>
                                  <div>
                                    <span className="text-[7.5px] font-black text-slate-400 block uppercase mb-0.5">{t('Tot', 'To')}</span>
                                    <select
                                      value={normRecEnd}
                                      onChange={(e) => {
                                        const newEnd = e.target.value;
                                        setRecurringDays(prev => {
                                          const next = [...prev];
                                          next[dayIdx] = { ...next[dayIdx], endTime: newEnd };
                                          return next;
                                        });
                                      }}
                                      className="w-full bg-white border border-slate-200 rounded px-1 py-1 text-[9px] font-bold text-slate-700 cursor-pointer"
                                    >
                                      {safeRecEndOpts.map(time => (
                                        <option key={time} value={time}>{formatShiftTimeDisplay(time, lang)}</option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                  </>
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        {/* Note per day */}
                        <input
                          type="text"
                          placeholder={t('Opmerking...', 'Note...')}
                          value={currentPref.notes || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRecurringDays(prev => {
                              const next = [...prev];
                              next[dayIdx] = { ...next[dayIdx], notes: val };
                              return next;
                            });
                          }}
                          className="w-full bg-white/80 border border-slate-200 rounded-lg px-2 py-1 text-[9.5px] text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-400"
                        />
                      </div>
                    );
                  })}
                </div>

                {/* General notes & Save */}
                <div className="pt-3 border-t border-orange-100 space-y-3">
                  <div>
                    <label className="text-xs font-black uppercase text-slate-700 block mb-1">
                      {t('Algemene opmerkingen over je vaste beschikbaarheid (optioneel):', 'General notes about your recurring availability (optional):')}
                    </label>
                    <textarea
                      rows={2}
                      value={recurringNotes}
                      onChange={(e) => setRecurringNotes(e.target.value)}
                      placeholder={t('Bijv. In de even weken heb ik geen avondles op donderdag, studentencontract max 20u/week...', 'E.g. On even weeks I have no evening class on Thursday, student contract max 20h/week...')}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <p className="text-xs text-slate-500 font-medium">
                      {t('💡 Tip: Nadat je dit opslaat, kun je in het wekelijkse overzicht met 1 klik je vaste shiften overnemen naar elke gewenste week.', '💡 Tip: After saving, you can apply your fixed shifts to any week with 1 click in the weekly view.')}
                    </p>

                    <button
                      type="button"
                      onClick={handleSaveRecurringAvailability}
                      className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Check size={14} className="stroke-[3]" />
                      <span>{t('Vaste Beschikbaarheid Opslaan ✓', 'Save Recurring Availability ✓')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Banner for staff with active recurring availability */}
              {currentEmployee?.recurringAvailability?.active && (() => {
                const rec = currentEmployee.recurringAvailability;
                const isApplicableWeek = isRecurringApplicableToWeek(rec.frequency, selectedWeek);
                const fixedDays = (rec.days || []).filter(d => d.status === 'available' || d.status === 'preferred');
                const fixedDayNames = fixedDays.map(d => getDayName(d.day, lang));

                return (
                  <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-orange-50 p-4 rounded-2xl border-2 border-blue-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-base shrink-0 shadow-xs">
                        🔁
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-extrabold text-xs text-blue-950 uppercase tracking-tight">
                            {t('Vaste Wekelijkse Beschikbaarheid Actief', 'Recurring Weekly Availability Active')} ({
                              rec.frequency === 'every_week' ? t('Elke week', 'Every week') :
                              rec.frequency === 'even_weeks' ? t('Om de 2 weken (Even)', 'Every 2 weeks (Even)') : t('Om de 2 weken (Oneven)', 'Every 2 weeks (Odd)')
                            })
                          </h4>
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-200 text-blue-900 border border-blue-300">
                            {t('Vaste werkdag(en):', 'Fixed day(s):')} {fixedDayNames.join(', ') || t('Geen', 'None')}
                          </span>
                        </div>
                        <p className="text-[11px] text-blue-900 font-medium mt-0.5 leading-relaxed">
                          {isApplicableWeek
                            ? t(
                                `In Week ${selectedWeek} staan enkel jouw vaste dagen (${fixedDayNames.join(', ') || 'geen'}) aangeduid als beschikbaar. Ben je op een van deze dagen toch verhinderd? Klik bij die dag op 'Afmelden' en sla op!`,
                                `In Week ${selectedWeek}, only your fixed days (${fixedDayNames.join(', ') || 'none'}) are marked available. Unavailable on one of these days? Click 'Cancel day' and save!`
                              )
                            : t(
                                `In Week ${selectedWeek} ben je niet inzetbaar volgens je vaste cyclus (${rec.frequency === 'even_weeks' ? 'enkel even weken' : 'enkel oneven weken'}). Alle dagen staan op niet-beschikbaar.`,
                                `In Week ${selectedWeek}, you are off rotation based on your fixed cycle (${rec.frequency === 'even_weeks' ? 'even weeks only' : 'odd weeks only'}). All days are marked unavailable.`
                              )
                          }
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setAvailViewMode('recurring')}
                        className="px-3.5 py-2 bg-white hover:bg-blue-50 text-blue-900 border border-blue-300 text-xs font-black uppercase tracking-tight rounded-xl transition shadow-2xs active:scale-95 cursor-pointer flex items-center gap-1.5"
                      >
                        <span>{t('Vaste Dagen Wijzigen ⚙️', 'Edit Fixed Days ⚙️')}</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Prompt to set fixed recurring availability if not set yet */}
              {!currentEmployee?.recurringAvailability?.active && (
                <div className="bg-gradient-to-r from-orange-50 to-amber-50 p-4 rounded-2xl border-2 border-orange-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">🔁</span>
                    <div>
                      <h4 className="font-extrabold text-xs text-orange-950 uppercase tracking-tight">
                        {t(`Werk je vaak op vaste dagen of uren (${currentEmployee?.name})?`, `Do you often work fixed days or hours (${currentEmployee?.name})?`)}
                      </h4>
                      <p className="text-[11px] text-orange-900 font-medium">
                        {t("Stel je vaste beschikbaarheid éénmalig in via 'Vaste Beschikbaarheid', zodat deze elke week automatisch terugkeert!", "Set your recurring availability once via 'Recurring Availability' so it automatically carries over every week!")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAvailViewMode('recurring')}
                    className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase tracking-tight rounded-xl transition cursor-pointer shrink-0 shadow-xs"
                  >
                    <span>{t('Vaste Beschikbaarheid Instellen 🔁', 'Set Recurring Availability 🔁')}</span>
                  </button>
                </div>
              )}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1">
              <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <CalendarIcon size={13} className="text-orange-500" />
                <span>{t('Kies een week (Huidige week + komende 5 weken)', 'Choose a week (Current week + next 5 weeks)')}</span>
              </span>
              <span className="text-[11px] text-slate-500">
                {t('Steeds 6 weken actief beschikbaar', 'Always 6 active weeks available')}
              </span>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              {staffActiveWeeks.map((w) => {
                const weekNum = w.weekNumber;
                const isSpecial = weekNum === SPECIAL_DAYS_WEEK_NUMBER;
                const isLockedWeek = isWeekAvailabilityLocked(weekNum, CURRENT_WEEK_NUMBER, appSettings);
                const rec = currentEmployee?.recurringAvailability;
                const isRecActive = Boolean(rec?.active && rec.days && rec.days.length > 0);
                const isApplicableWeek = isRecActive && isRecurringApplicableToWeek(rec?.frequency, weekNum);
                const explicitForWeek = availabilities.find(a => a.employeeId === activeEmployeeId && a.weekNumber === weekNum);
                const hasFilled = Boolean(explicitForWeek) || (!isSpecial && isRecActive && isApplicableWeek);
                const hasAfmeldingInWeek = isRecActive && isApplicableWeek && explicitForWeek?.days?.some(d => {
                  const rd = rec!.days.find(x => x.day === d.day);
                  const isFixed = Boolean(rd && (rd.status === 'available' || rd.status === 'preferred'));
                  return isFixed && d.status === 'unavailable';
                });
                const isSelected = selectedWeek === weekNum;

                if (isSpecial) {
                  return (
                    <button
                      key={weekNum}
                      onClick={() => {
                        setSelectedWeek(weekNum);
                        setSuccessMsg(null);
                      }}
                      title={t('Speciale drukke dagen eind 2026 (Allerheiligen, Kerstmis, Nieuwjaar) - Geef alvast door of je kunt werken!', 'Special busy holidays late 2026 - Let us know early if you can work!')}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer border ${
                        isSelected
                          ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white border-amber-400 ring-2 ring-amber-300 shadow-md scale-[1.02]'
                          : 'bg-amber-50 text-amber-950 hover:bg-amber-100 border-amber-300 shadow-2xs'
                      }`}
                    >
                      <Sparkles size={13} className={isSelected ? 'text-amber-200 animate-pulse' : 'text-amber-600'} />
                      <span>{t('Speciale dagen', 'Special days')}</span>
                      {hasFilled ? (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                          isSelected ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {t('✓ Ingevuld', '✓ Filled')}
                        </span>
                      ) : (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-black uppercase ${
                          isSelected ? 'bg-white text-orange-700' : 'bg-orange-500 text-white'
                        }`}>
                          {t('⚡ Invoeren', '⚡ Enter')}
                        </span>
                      )}
                    </button>
                  );
                }

                return (
                  <button
                    key={weekNum}
                    onClick={() => {
                      setSelectedWeek(weekNum);
                      setSuccessMsg(null);
                    }}
                    title={`${getLocalizedWeekLabel(w.weekNumber, lang)}: ${w.dateRange} • ${isLockedWeek ? t('Vergrendeld', 'Locked') : t('Open voor invoer', 'Open for entry')}`}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                      isSelected
                        ? 'bg-orange-500 text-white shadow-xs'
                        : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                    }`}
                  >
                    <span>Week {weekNum}</span>
                    {isLockedWeek ? (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-black uppercase flex items-center gap-0.5 ${
                        isSelected ? 'bg-amber-300 text-amber-950' : 'bg-rose-100 text-rose-900 border border-rose-200'
                      }`}>
                        <Lock size={8} />
                        <span>{t('Vast', 'Locked')}</span>
                      </span>
                    ) : hasAfmeldingInWeek ? (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold flex items-center gap-0.5 ${
                        isSelected ? 'bg-amber-300 text-amber-950' : 'bg-amber-100 text-amber-900 border border-amber-200'
                      }`}>
                        <span>{t('✓ Afgemeld', '✓ Excused')}</span>
                      </span>
                    ) : explicitForWeek ? (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                        isSelected ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {t('✓ Ingevuld', '✓ Filled')}
                      </span>
                    ) : (isRecActive && isApplicableWeek) ? (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-900 border border-blue-200'
                      }`}>
                        {t('✓ Vaste shiften', '✓ Fixed shifts')}
                      </span>
                    ) : (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                        isSelected ? 'bg-orange-600 text-white' : 'bg-orange-100 text-orange-800'
                      }`}>
                        Open
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Archive dropdown for staff availability past weeks */}
              {staffArchivedWeeks.length > 0 && (
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => setShowAvailArchiveMenu(prev => !prev)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition duration-100 active:scale-95 flex items-center gap-1.5 border cursor-pointer ${
                      isSelectedAvailWeekArchived
                        ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300'
                    }`}
                    title={t('Vorige weken worden automatisch gearchiveerd', 'Past weeks are automatically archived')}
                  >
                    <Archive size={12} />
                    <span>{t('Archief', 'Archive')} ({staffArchivedWeeks.length})</span>
                    <ChevronDown size={11} className={`transition-transform duration-200 ${showAvailArchiveMenu ? 'rotate-180' : ''}`} />
                  </button>

                  {showAvailArchiveMenu && (
                    <div className="absolute left-0 mt-1.5 w-64 bg-white rounded-2xl shadow-xl border-2 border-slate-200 py-1.5 z-40 animate-in fade-in slide-in-from-top-2 duration-150">
                      <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-500">
                        {t('📦 Vorige Weken (Automatisch Gearchiveerd)', '📦 Past Weeks (Auto Archived)')}
                      </div>
                      <div className="max-h-56 overflow-y-auto divide-y divide-slate-50">
                        {staffArchivedWeeks.map(aw => {
                          const isSel = selectedWeek === aw.weekNumber;
                          const hasFilledPast = availabilities.some(a => a.employeeId === activeEmployeeId && a.weekNumber === aw.weekNumber);
                          return (
                            <button
                              key={aw.weekNumber}
                              type="button"
                              onClick={() => {
                                setSelectedWeek(aw.weekNumber);
                                setShowAvailArchiveMenu(false);
                              }}
                              className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition hover:bg-orange-50 cursor-pointer ${
                                isSel ? 'bg-amber-50 font-black text-amber-900' : 'text-slate-700'
                              }`}
                            >
                              <div>
                                <div className="font-black text-xs">Week {aw.weekNumber}</div>
                                <div className="text-[10px] text-slate-500 font-semibold">{aw.dateRange}</div>
                              </div>
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                                {hasFilledPast ? t('✓ Ingevuld', '✓ Filled') : t('Niet ingevuld', 'Not filled')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            
            {/* Status compact info */}
            {(() => {
              const isSubmissionDisabledByManager = appSettings?.availabilitySubmissionEnabled === false;
              const isSelectedLocked = isWeekAvailabilityLocked(selectedWeek, CURRENT_WEEK_NUMBER, appSettings);
              const isPast = selectedWeek < CURRENT_WEEK_NUMBER;

              if (isSubmissionDisabledByManager) {
                return (
                  <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-950 shadow-xs">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-rose-200 border border-rose-300 flex items-center justify-center shrink-0 text-rose-900 mt-0.5">
                        <Lock size={16} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-rose-950">{t('Invoer van beschikbaarheden is vergrendeld', 'Availability submission is locked')}</span>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-200 text-rose-900 border border-rose-300">
                            {t('Gesloten door beheerder', 'Closed by manager')}
                          </span>
                        </div>
                        <p className="text-xs text-rose-900 mt-1 leading-relaxed">
                          {appSettings?.availabilityLockMessage || t('Het doorgeven van beschikbaarheden is momenteel uitgeschakeld door de beheerder (Hans Stevens). Je kunt je eerdere invoer hieronder bekijken, maar momenteel niet aanpassen.', 'Submitting availability is currently disabled by the manager (Hans Stevens). You can view your previous submission below, but cannot edit it.')}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              }

              if (isPast) {
                return (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs text-slate-700">
                    <span className="flex items-center gap-2">
                      <Lock size={14} className="text-slate-500" />
                      <span>{t(`Week ${selectedWeek} ligt in het verleden en is gearchiveerd (niet wijzigbaar).`, `Week ${selectedWeek} is in the past and archived (read-only).`)}</span>
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                      {t('Gearchiveerd', 'Archived')}
                    </span>
                  </div>
                );
              }

              if (isSelectedLocked) {
                return (
                  <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950 shadow-xs">
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-200 border border-amber-300 flex items-center justify-center shrink-0 text-amber-900 mt-0.5">
                        <Lock size={16} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-amber-950">{t(`Week ${selectedWeek} is vergrendeld voor beschikbaarheden`, `Week ${selectedWeek} is locked for availability`)}</span>
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                            {t('Vastgelegd door beheerder', 'Locked by manager')}
                          </span>
                        </div>
                        <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                          {t(
                            `De beheerder (Hans Stevens) heeft het doorgeven van beschikbaarheden voor Week ${selectedWeek} afgesloten. Je ingediende beschikbaarheid is hieronder ter inzage zichtbaar (alleen-lezen).`,
                            `The manager (Hans Stevens) has closed availability submissions for Week ${selectedWeek}. Your submitted availability is shown below as read-only.`
                          )}
                        </p>
                        <p className="text-[11px] text-amber-800 font-medium mt-1">
                          {t('💡 Dringend een shift ruilen of aanpassen? Gebruik het tabblad Diensten Ruilen of neem contact op met Hans.', '💡 Need to swap or change a shift urgently? Use the Swap Shifts tab or contact Hans.')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSubTab('ruilen')}
                      className="px-3.5 py-2 bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold rounded-xl text-xs flex items-center gap-1.5 transition active:scale-95 shrink-0 self-start sm:self-center cursor-pointer border border-amber-300"
                    >
                      <ArrowLeftRight size={13} />
                      <span>{t('Naar Diensten Ruilen', 'Go to Shift Swaps')}</span>
                    </button>
                  </div>
                );
              }

              return (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs text-emerald-900">
                  <span className="flex items-center gap-2">
                    <span className="text-emerald-600 font-black">✓</span>
                    <span>
                      {t(
                        `Week ${selectedWeek} staat open voor invoer: Duid per dag aan wanneer je kunt werken en klik onderaan op 'Opslaan & Versturen'.`,
                        `Week ${selectedWeek} is open for entry: Mark per day when you can work and click 'Save & Send' below.`
                      )}
                    </span>
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 shrink-0 border border-emerald-200">
                    {t('🟢 Open voor personeel', '🟢 Open for staff')}
                  </span>
                </div>
              );
            })()}
          </div>

          {/* Main Availability Matrix */}
          <div className="bg-white p-6 rounded-3xl border-2 border-orange-100 shadow-sm space-y-6">
            {(() => {
              const isSubmissionDisabledByManager = appSettings?.availabilitySubmissionEnabled === false;
              const isSelectedLocked = isWeekAvailabilityLocked(selectedWeek, CURRENT_WEEK_NUMBER, appSettings);
              const isSpecialDays = isSpecialDaysWeek(selectedWeek);

              return (
                <>
                  {/* Dedicated callout banner for Speciale Dagen (Google Form) */}
                  {isSpecialDays && (
                    <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white p-4.5 rounded-2xl shadow-md border-2 border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-2xl shrink-0 shadow-inner">
                          ⭐
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase tracking-widest text-amber-100 bg-white/20 px-2.5 py-0.5 rounded-full">
                              {t('Feestdagen & Eindejaar 2026/2027', 'Holidays & Year-End 2026/2027')}
                            </span>
                            <span className="bg-white text-orange-700 text-[10px] font-black uppercase px-2 py-0.5 rounded-full shadow-2xs">
                              {t('In De Molen Formulier', 'In De Molen Form')}
                            </span>
                          </div>
                          <h3 className="text-sm sm:text-base font-black uppercase tracking-tight text-white mt-1">
                            {t('Speciale drukke dagen eind 2026', 'Special busy holidays late 2026')}
                          </h3>
                          <p className="text-xs text-amber-100 font-medium mt-0.5 leading-relaxed">
                            {t(
                              'Geef alvast door of je kunt werken op Allerheiligen, Wapenstilstand, Kerstavond, Kerstmis, Oudejaarsavond en Nieuwjaar en ZET DIT IN JE AGENDA!',
                              'Let us know early if you can work on All Saints Day, Armistice Day, Christmas Eve, Christmas, New Years Eve and New Years Day and MARK YOUR CALENDAR!'
                            )}
                          </p>
                        </div>
                      </div>
                      <a
                        href="https://forms.gle/gq3jZiGkK8cZsahd7"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2.5 bg-white text-orange-800 hover:bg-orange-50 rounded-xl text-xs font-black uppercase tracking-tight shadow-md transition flex items-center gap-1.5 shrink-0 self-start sm:self-auto cursor-pointer active:scale-95"
                        title={t('Bekijk het originele Google Formulier', 'View original Google Form')}
                      >
                        <ExternalLink size={13} />
                        <span>{t('Google Formulier', 'Google Form')}</span>
                      </a>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b pb-3 border-orange-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-tight">
                          {isSpecialDays ? t('Status instellen: Speciale dagen (Eindejaar & Feestdagen)', 'Set status: Special days (Holidays)') : t(`Status instellen voor week ${selectedWeek}`, `Set status for week ${selectedWeek}`)}
                        </h4>
                        {isSelectedLocked ? (
                          <span className="text-[10px] font-black uppercase text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-lg flex items-center gap-1">
                            <Lock size={11} /> {isSubmissionDisabledByManager ? t('Alleen-lezen (Beheerder Gesloten)', 'Read-only (Closed by Manager)') : t('Alleen-lezen (Vastgelegd)', 'Read-only (Locked)')}
                          </span>
                        ) : (
                          <span className="text-[10px] font-black uppercase text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-lg flex items-center gap-1">
                            {t('✓ Open voor invoer', '✓ Open for entry')}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-orange-950 font-medium mt-0.5">
                        {isSelectedLocked
                          ? isSubmissionDisabledByManager 
                            ? t('🔒 Het doorgeven van beschikbaarheden is momenteel uitgeschakeld door de beheerder.', '🔒 Submitting availability is currently disabled by the manager.')
                            : t('🔒 Beschikbaarheden voor deze week liggen vast en kunnen niet gewijzigd worden.', '🔒 Availability for this week is locked and cannot be edited.')
                          : isSpecialDays
                            ? isKitchenAvailMode
                              ? t('Duid per feestdag aan of je beschikbaar bent. Op Kerstavond (24/12) en Oudejaarsavond (31/12) sluit de keuken stipt om 15u00!', 'Indicate per holiday if you are available. On Christmas Eve (24/12) and New Year\'s Eve (31/12) the kitchen closes promptly at 15:00!')
                              : t('Duid per feestdag aan of je beschikbaar bent. Kerstavond en Oudejaarsavond sluiten stipt om 17u00!', 'Indicate per holiday if you are available. Christmas Eve and New Years Eve close promptly at 17:00!')
                            : isKitchenAvailMode
                              ? t('🍳 Keuken: Duid elke dag aan of je beschikbaar bent of niet en om hoe laat je kan beginnen.', '🍳 Kitchen: Indicate every day whether you are available or not and at what time you can start.')
                              : t('Maandag t/m zaterdag zijn we gewoon open • Zon- en feestdagen vanaf 10u00 open.', 'Monday to Saturday regular opening hours • Sundays and public holidays open from 10:00.')}
                      </p>
                    </div>
                    {!isSelectedLocked && (
                      <div className="flex gap-2 text-[10px] font-black uppercase">
                        <span className="flex items-center gap-1 text-emerald-600"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> {t('Ja', 'Yes')}</span>
                        <span className="flex items-center gap-1 text-rose-600"><span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> {t('Nee', 'No')}</span>
                      </div>
                    )}
                  </div>

                  {/* Snel invullen in 10 seconden: Kopieer vorige week + weekpresets */}
                  {!isSelectedLocked && !isSpecialDays && (() => {
                    const prevWeekNum = addISOWeeks(selectedWeek, -1);
                    const prevEff = getEffectiveEmployeeAvailability(currentEmployee, prevWeekNum, availabilities);
                    const hasPrevWeekData = Boolean(prevEff.availability && prevEff.availability.days.length > 0);

                    const applyCopyPreviousWeek = () => {
                      if (!prevEff.availability) return;
                      const nextTemp: Record<number, { status: DayAvailability['status'], notes: string, startTime?: string, endTime?: string }> = {};
                      for (let dIdx = 0; dIdx < 7; dIdx++) {
                        const prevDay = prevEff.availability.days.find(d => d.day === dIdx);
                        if (prevDay) {
                          nextTemp[dIdx] = {
                            status: prevDay.status,
                            notes: prevDay.notes || '',
                            startTime: prevDay.startTime,
                            endTime: prevDay.endTime
                          };
                        } else {
                          nextTemp[dIdx] = { status: 'available', notes: '' };
                        }
                      }
                      setTempAvailability(nextTemp);
                      setSuccessMsg(
                        t(
                          `✓ Beschikbaarheid van Week ${prevWeekNum} gekopieerd naar Week ${selectedWeek}. Klik onderaan op 'Opslaan & Versturen' om te bevestigen.`,
                          `✓ Copied Week ${prevWeekNum} availability into Week ${selectedWeek}. Click 'Save & Send' below to submit.`
                        )
                      );
                      setTimeout(() => setSuccessMsg(null), 4500);
                    };

                    const applyWeekPreset = (preset: 'full_day' | 'evening' | 'unavailable') => {
                      const nextTemp: Record<number, { status: DayAvailability['status'], notes: string, startTime?: string, endTime?: string }> = {};
                      for (let dIdx = 0; dIdx < 7; dIdx++) {
                        if (preset === 'unavailable') {
                          nextTemp[dIdx] = { status: 'unavailable', notes: '' };
                        } else if (preset === 'evening') {
                          nextTemp[dIdx] = {
                            status: 'available',
                            notes: '',
                            startTime: isKitchenAvailMode ? '16u00' : '17:00',
                            endTime: isKitchenAvailMode ? undefined : 'sluit'
                          };
                        } else {
                          nextTemp[dIdx] = {
                            status: 'available',
                            notes: '',
                            startTime: isKitchenAvailMode ? '11u00' : dIdx === 6 ? '10:00' : '11:00',
                            endTime: isKitchenAvailMode ? undefined : 'sluit'
                          };
                        }
                      }
                      setTempAvailability(nextTemp);
                    };

                    return (
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                          {t('Snel invullen (10 sec):', 'Quick fill (10 sec):')}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {hasPrevWeekData && (
                            <button
                              type="button"
                              onClick={applyCopyPreviousWeek}
                              className="min-h-[36px] px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Copy size={13} />
                              <span>{t(`Zelfde als Week ${prevWeekNum}`, `Same as Week ${prevWeekNum}`)}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => applyWeekPreset('full_day')}
                            className="min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            {t('Hele week hele dag', 'All week full day')}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyWeekPreset('evening')}
                            className="min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-amber-50 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            {t('Hele week enkel avond', 'All week evenings only')}
                          </button>
                          <button
                            type="button"
                            onClick={() => applyWeekPreset('unavailable')}
                            className="min-h-[36px] px-2.5 py-1.5 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap"
                          >
                            {t('Hele week niet beschikbaar', 'All week unavailable')}
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-4">
                    {DAYS_OF_WEEK.map((_, dayIdx) => {
                      const dayName = getDayName(dayIdx, lang);
                      const currentVal = tempAvailability[dayIdx] || { status: 'available', notes: '' };
                      const specialDayInfo = isSpecialDays ? (isEn ? SPECIAL_DAYS_EN[dayIdx] : SPECIAL_DAYS_LIST[dayIdx]) : null;
                      const displayName = specialDayInfo ? specialDayInfo.title : dayName;
                      const dateBadge = isSpecialDays && SPECIAL_DAYS_LIST[dayIdx]
                        ? SPECIAL_DAYS_LIST[dayIdx].shortDate
                        : getLocalizedDayDateInfo(selectedWeek, dayIdx, lang).shortDate;

                      return (
                        <div 
                          key={dayIdx} 
                          className={`p-4 rounded-2xl border-2 transition duration-150 flex flex-col justify-between space-y-3 ${
                            isSelectedLocked ? 'opacity-85 ' : ''
                          }${
                            currentVal.status === 'preferred' ? 'bg-amber-50/50 border-amber-300' :
                            currentVal.status === 'available' ? 'bg-emerald-50/40 border-emerald-200' :
                            'bg-rose-50/40 border-rose-200'
                          }`}
                        >
                            {(() => {
                              const rec = currentEmployee?.recurringAvailability;
                              const isRecActive = Boolean(rec?.active && rec.days && rec.days.length > 0);
                              const isApplicableWeek = isRecActive && isRecurringApplicableToWeek(rec?.frequency, selectedWeek);
                              const recDay = (isRecActive && isApplicableWeek) ? rec!.days.find(rd => rd.day === dayIdx) : null;
                              const isFixedDay = Boolean(recDay && (recDay.status === 'available' || recDay.status === 'preferred'));

                              return (
                                <div>
                                  <div className="flex items-start justify-between mb-1.5">
                                    <div>
                                      <div className="flex items-center gap-1">
                                        <span className="font-black text-xs text-slate-800 uppercase tracking-tight">{displayName}</span>
                                      </div>
                                      <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                        <span className="inline-block text-[11px] font-black text-orange-950 bg-orange-100/90 border border-orange-200 px-2 py-0.5 rounded-md shadow-2xs">
                                          {dateBadge}
                                        </span>
                                        {isFixedDay && (
                                          <span className="inline-block text-[9px] font-black text-blue-900 bg-blue-100 border border-blue-300 px-1.5 py-0.5 rounded-md shadow-2xs">
                                            {t('🔁 Vaste werkdag', '🔁 Fixed workday')}
                                          </span>
                                        )}
                                        {isRecActive && !isFixedDay && (
                                          <span className="inline-block text-[8.5px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded-md">
                                            {t('Geen vaste dag', 'Not a fixed day')}
                                          </span>
                                        )}
                                        {isKitchenAvailMode && isKitchenEarlyCloseDay(selectedWeek, dayIdx) ? (
                                          <span className="inline-block text-[9px] font-black text-rose-800 bg-rose-100 border border-rose-300 px-1.5 py-0.2 rounded-md">
                                            ⚠️ 🍳 {t('Keuken sluit 15u00', 'Kitchen closes 15:00')}
                                          </span>
                                        ) : specialDayInfo?.closingNote ? (
                                          <span className="inline-block text-[9px] font-black text-rose-800 bg-rose-100 border border-rose-300 px-1.5 py-0.2 rounded-md">
                                            ⚠️ {specialDayInfo.closingNote}
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      {isSelectedLocked && (
                                        <span className="text-[8px] font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-slate-200">
                                          <Lock size={8} /> {t('Vast', 'Locked')}
                                        </span>
                                      )}
                                      <span className={`w-2.5 h-2.5 rounded-full ${
                                        currentVal.status === 'preferred' ? 'bg-amber-400' :
                                        currentVal.status === 'available' ? 'bg-emerald-500' :
                                        'bg-rose-500'
                                      }`} />
                                    </div>
                                  </div>

                                  {/* Custom buttons for Fixed Day vs Standard Day */}
                                  {isFixedDay ? (
                                    <div className="space-y-1.5 mt-2">
                                      {currentVal.status === 'available' || currentVal.status === 'preferred' ? (
                                        <div className="space-y-1">
                                          <div className="py-1 px-2 rounded-lg text-[10px] font-black uppercase text-center bg-emerald-500 text-white shadow-2xs">
                                            {t('✓ Beschikbaar (Vaste shift)', '✓ Available (Fixed shift)')}
                                          </div>
                                          <button
                                            type="button"
                                            disabled={isSelectedLocked}
                                            onClick={() => {
                                              if (isSelectedLocked) return;
                                              setTempAvailability(prev => ({
                                                ...prev,
                                                [dayIdx]: { ...prev[dayIdx], status: 'unavailable', notes: prev[dayIdx]?.notes || t('Afgemeld', 'Excused') }
                                              }));
                                              setSuccessMsg(t(
                                                `🚫 Je hebt je afgemeld voor ${dayName} (Week ${selectedWeek}). Klik onderaan op 'Opslaan & Versturen' om te bevestigen.`,
                                                `🚫 You marked yourself unavailable for ${dayName} (Week ${selectedWeek}). Click 'Save & Send' below to confirm.`
                                              ));
                                            }}
                                            className={`w-full py-1.5 px-2 rounded-lg text-[10px] font-black uppercase transition-all tracking-tight ${
                                              isSelectedLocked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer active:scale-95'
                                            } bg-rose-50 hover:bg-rose-100 text-rose-800 border-2 border-rose-300 shadow-2xs flex items-center justify-center gap-1`}
                                            title={t(`Meld je gemakkelijk af als je deze week niet kunt op je vaste ${dayName}`, `Easily opt out if you cannot work your fixed ${dayName} this week`)}
                                          >
                                            <span>{t('🚫 Afmelden voor deze vaste dag', '🚫 Opt out of this fixed day')}</span>
                                          </button>
                                        </div>
                                      ) : (
                                        <div className="space-y-1.5 bg-rose-100/90 border border-rose-300 p-2 rounded-xl text-center">
                                          <div className="text-[10px] font-black uppercase text-rose-950">
                                            {t(`✕ Afgemeld voor ${dayName}`, `✕ Opted out for ${dayName}`)}
                                          </div>
                                          {/* Snelkeuze reden */}
                                          <div className="flex flex-wrap gap-1 justify-center">
                                            {(isEn
                                              ? ['Exam 📚', 'Sick 🤒', 'Holiday 🌴', 'Other 📝']
                                              : ['Examen 📚', 'Ziek 🤒', 'Vakantie 🌴', 'Andere 📝']
                                            ).map(reason => (
                                              <button
                                                key={reason}
                                                type="button"
                                                disabled={isSelectedLocked}
                                                onClick={() => {
                                                  if (isSelectedLocked) return;
                                                  setTempAvailability(prev => ({
                                                    ...prev,
                                                    [dayIdx]: { ...prev[dayIdx], notes: `${t('Afmelding:', 'Absence:')} ${reason}` }
                                                  }));
                                                }}
                                                className={`text-[8px] font-bold px-1.5 py-0.5 rounded border transition cursor-pointer ${
                                                  currentVal.notes?.includes(reason.split(' ')[0])
                                                    ? 'bg-rose-700 text-white border-rose-800'
                                                    : 'bg-white text-rose-900 hover:bg-rose-50 border-rose-300'
                                                }`}
                                              >
                                                {reason}
                                              </button>
                                            ))}
                                          </div>
                                          <button
                                            type="button"
                                            disabled={isSelectedLocked}
                                            onClick={() => {
                                              if (isSelectedLocked) return;
                                              setTempAvailability(prev => ({
                                                ...prev,
                                                [dayIdx]: {
                                                  ...prev[dayIdx],
                                                  status: recDay.status,
                                                  startTime: normalizeAvailabilityTime(recDay.startTime, dayIdx, isSpecialDays) || getOpenOptionLabel(dayIdx, isSpecialDays),
                                                  endTime: isKitchenAvailMode ? '' : (normalizeAvailabilityTime(recDay.endTime, dayIdx, isSpecialDays) || getSluitOptionLabel(dayIdx, isSpecialDays)),
                                                  notes: ''
                                                }
                                              }));
                                            }}
                                            className="w-full py-1 rounded-md text-[9px] font-black uppercase text-emerald-800 bg-white hover:bg-emerald-50 border border-emerald-300 transition active:scale-95 cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                                          >
                                            {t('↩️ Toch beschikbaar zetten', '↩️ Set available again')}
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ) : isRecActive ? (
                                    <div className="space-y-1 mt-2">
                                      {currentVal.status === 'unavailable' ? (
                                        <>
                                          <div className="py-1 px-2 rounded-lg text-[9.5px] font-bold text-slate-500 bg-slate-100 border border-slate-200 text-center">
                                            {t('✕ Niet-beschikbaar', '✕ Unavailable')}
                                          </div>
                                          <button
                                            type="button"
                                            disabled={isSelectedLocked}
                                            onClick={() => {
                                              if (isSelectedLocked) return;
                                              setTempAvailability(prev => ({
                                                ...prev,
                                                [dayIdx]: {
                                                  ...prev[dayIdx],
                                                  status: 'available',
                                                  startTime: getOpenOptionLabel(dayIdx, isSpecialDays),
                                                  endTime: isKitchenAvailMode ? '' : getSluitOptionLabel(dayIdx, isSpecialDays)
                                                }
                                              }));
                                            }}
                                            className="w-full py-1 px-1.5 rounded-lg text-[9px] font-bold text-slate-600 hover:text-emerald-800 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 transition cursor-pointer"
                                          >
                                            {t('+ Extra beschikbaar zetten', '+ Mark extra available')}
                                          </button>
                                        </>
                                      ) : (
                                        <div className="space-y-1">
                                          <div className="py-1 px-2 rounded-lg text-[9.5px] font-black uppercase text-center bg-emerald-500 text-white shadow-2xs">
                                            {t('✓ Extra Beschikbaar', '✓ Extra Available')}
                                          </div>
                                          <button
                                            type="button"
                                            disabled={isSelectedLocked}
                                            onClick={() => {
                                              if (isSelectedLocked) return;
                                              setTempAvailability(prev => ({
                                                ...prev,
                                                [dayIdx]: { ...prev[dayIdx], status: 'unavailable' }
                                              }));
                                            }}
                                            className="w-full py-1 rounded-lg text-[9px] font-bold text-rose-700 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                                          >
                                            {t('✕ Terug naar niet-beschikbaar', '✕ Back to unavailable')}
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    /* Button toggles for non-recurring staff */
                                    <div className="grid grid-cols-1 gap-1 text-center font-sans mt-2">
                                      <button
                                        type="button"
                                        disabled={isSelectedLocked}
                                        onClick={() => !isSelectedLocked && setTempAvailability(prev => ({
                                          ...prev,
                                          [dayIdx]: { ...prev[dayIdx], status: 'available' }
                                        }))}
                                        className={`py-1 rounded-lg text-[10px] font-black uppercase transition-all tracking-tight ${
                                          isSelectedLocked ? 'cursor-not-allowed opacity-75 ' : 'cursor-pointer '
                                        }${
                                          currentVal.status === 'available'
                                            ? 'bg-emerald-500 text-white font-black border border-emerald-500'
                                            : 'bg-white text-emerald-800 hover:bg-emerald-50 border border-emerald-200'
                                        }`}
                                      >
                                        {t('✓ Beschikbaar', '✓ Available')}
                                      </button>
                                      
                                      <button
                                        type="button"
                                        disabled={isSelectedLocked}
                                        onClick={() => !isSelectedLocked && setTempAvailability(prev => ({
                                          ...prev,
                                          [dayIdx]: { ...prev[dayIdx], status: 'unavailable' }
                                        }))}
                                        className={`py-1 rounded-lg text-[10px] font-black uppercase transition-all tracking-tight ${
                                          isSelectedLocked ? 'cursor-not-allowed opacity-75 ' : 'cursor-pointer '
                                        }${
                                          currentVal.status === 'unavailable'
                                            ? 'bg-rose-500 text-white font-black border border-rose-500'
                                            : 'bg-white text-rose-800 hover:bg-rose-50 border border-rose-200'
                                        }`}
                                      >
                                        {t('✕ Niet-beschikbaar', '✕ Unavailable')}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                          {/* Start- and end-time selection */}
                          {currentVal.status !== 'unavailable' && (() => {
                            const defaultOpenLabel = getOpenOptionLabel(dayIdx, isSpecialDays);
                            const defaultSluitLabel = getSluitOptionLabel(dayIdx, isSpecialDays);
                            const resolvedStart = normalizeAvailabilityTime(currentVal.startTime, dayIdx, isSpecialDays) || defaultOpenLabel;
                            const resolvedEnd = normalizeAvailabilityTime(currentVal.endTime, dayIdx, isSpecialDays) || defaultSluitLabel;
                            const beginOpts = isSpecialDays
                              ? getSpecialDayBeginTimes(dayIdx, availDepartment)
                              : getBeginTimes(dayIdx, availDepartment);
                            const safeBeginOpts = beginOpts.includes(resolvedStart) ? beginOpts : [resolvedStart, ...beginOpts];
                            const endOpts = isSpecialDays ? getSpecialDayEndTimes(dayIdx, resolvedStart) : getEndTimes(dayIdx, resolvedStart);
                            const safeEndOpts = endOpts.includes(resolvedEnd) ? endOpts : [resolvedEnd, ...endOpts];
                            const isKitchenEarly15 = isKitchenAvailMode && isKitchenEarlyCloseDay(selectedWeek, dayIdx);
                            const kitchenChoices = isKitchenAvailMode
                              ? getKitchenAvailabilityFormChoices(dayIdx, isSpecialDays, isKitchenEarly15)
                              : [];
                            const isCustomKitchenActive = isKitchenAvailMode && (
                              customKitchenStartDays[dayIdx] ||
                              !kitchenChoices.some(c => c.value === resolvedStart)
                            );
                            const matchedKitchenChoice = kitchenChoices.find(c => c.value === resolvedStart);
                            const startDisplayBadge = isKitchenAvailMode && matchedKitchenChoice
                              ? (isEn ? matchedKitchenChoice.enLabel : matchedKitchenChoice.nlLabel)
                              : formatShiftTimeDisplay(resolvedStart, lang);

                            return (
                              <div className="space-y-1.5 pt-1.5 border-t border-dashed border-slate-200 text-[10px]">
                                <div className="flex items-center justify-between gap-1">
                                  <label className="text-[9px] font-black uppercase text-slate-500 tracking-wider">
                                    {isKitchenAvailMode ? t('Beschikbaar:', 'Available:') : t('Uren:', 'Hours:')}
                                  </label>
                                  <span className="text-[8.5px] font-black text-orange-950 bg-orange-100/90 border border-orange-200 px-1.5 py-0.5 rounded truncate">
                                    {isKitchenAvailMode
                                      ? startDisplayBadge
                                      : `${formatShiftTimeDisplay(resolvedStart, lang)} - ${formatShiftTimeDisplay(resolvedEnd, lang)}`}
                                  </span>
                                </div>

                                {isKitchenAvailMode ? (
                                  <div className="space-y-1.5">
                                    <div className="text-[9px] font-bold text-amber-900">
                                      {t('Ik ben beschikbaar...', "I'm available...")}
                                    </div>
                                    <div className="flex flex-col gap-1">
                                      {kitchenChoices.map(choice => {
                                        const isSelected = !customKitchenStartDays[dayIdx] && resolvedStart === choice.value;
                                        return (
                                          <button
                                            key={choice.value}
                                            type="button"
                                            disabled={isSelectedLocked}
                                            onClick={() => {
                                              if (isSelectedLocked) return;
                                              setCustomKitchenStartDays(prev => ({ ...prev, [dayIdx]: false }));
                                              setTempAvailability(prev => ({
                                                ...prev,
                                                [dayIdx]: {
                                                  ...prev[dayIdx],
                                                  startTime: choice.value,
                                                  endTime: isKitchenEarly15 ? '15u00' : ''
                                                }
                                              }));
                                            }}
                                            className={`w-full text-left px-2 py-1.5 rounded-lg text-[10px] font-bold border transition flex items-center gap-1.5 ${
                                              isSelectedLocked ? 'cursor-not-allowed opacity-60 ' : 'cursor-pointer '
                                            }${
                                              isSelected
                                                ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                                                : 'bg-white hover:bg-amber-50 text-slate-700 border-slate-200'
                                            }`}
                                          >
                                            <span className={`w-2.5 h-2.5 rounded-full border shrink-0 ${isSelected ? 'bg-white border-white' : 'border-slate-400'}`} />
                                            <span className="truncate">{isEn ? choice.enLabel : choice.nlLabel}</span>
                                          </button>
                                        );
                                      })}

                                      {/* "Anders / Other" custom start time option */}
                                      <button
                                        type="button"
                                        disabled={isSelectedLocked}
                                        onClick={() => {
                                          if (isSelectedLocked) return;
                                          setCustomKitchenStartDays(prev => ({ ...prev, [dayIdx]: true }));
                                        }}
                                        className={`w-full text-left px-2 py-1.5 rounded-lg text-[10px] font-bold border transition flex items-center gap-1.5 ${
                                          isSelectedLocked ? 'cursor-not-allowed opacity-60 ' : 'cursor-pointer '
                                        }${
                                          isCustomKitchenActive
                                            ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                                            : 'bg-white hover:bg-amber-50 text-slate-700 border-slate-200'
                                        }`}
                                      >
                                        <span className={`w-2.5 h-2.5 rounded-full border shrink-0 ${isCustomKitchenActive ? 'bg-white border-white' : 'border-slate-400'}`} />
                                        <span>{t('Anders...', 'Other...')}</span>
                                      </button>

                                      {isCustomKitchenActive && (
                                        <input
                                          type="text"
                                          disabled={isSelectedLocked}
                                          value={currentVal.startTime || ''}
                                          onChange={(e) => {
                                            if (isSelectedLocked) return;
                                            const val = e.target.value;
                                            setTempAvailability(prev => ({
                                              ...prev,
                                              [dayIdx]: { ...prev[dayIdx], startTime: val, endTime: '' }
                                            }));
                                          }}
                                          placeholder={t('bv. vanaf 15u00, 17u30...', 'e.g. from 15:00, 17:30...')}
                                          className="w-full bg-white border border-amber-300 rounded-lg px-2 py-1 text-[10px] font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                                        />
                                      )}
                                    </div>
                                  </div>
                                ) : isSpecialDays && (dayIdx === 2 || dayIdx === 4) ? (
                                  <div className="grid grid-cols-1 gap-1 text-[8.5px]">
                                    <button
                                      type="button"
                                      disabled={isSelectedLocked}
                                      onClick={() => !isSelectedLocked && setTempAvailability(prev => ({
                                        ...prev,
                                        [dayIdx]: { ...prev[dayIdx], startTime: 'Open (10u00)', endTime: '17u00' }
                                      }))}
                                      className={`px-1 py-1 rounded-md font-black transition border text-center ${
                                        isSelectedLocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                                      } ${
                                        resolvedEnd === '17u00'
                                          ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                                          : 'bg-white hover:bg-rose-50 text-rose-800 border-rose-200'
                                      }`}
                                      title={t('Zaak sluit stipt om 17u00', 'Venue closes promptly at 17:00')}
                                    >
                                      {t('⚡ Open - 17u00 (Dicht om 17u)', '⚡ Open - 17:00 (Closes at 17:00)')}
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <div className="grid grid-cols-2 gap-1 text-[8.5px]">
                                      <button
                                        type="button"
                                        disabled={isSelectedLocked}
                                        onClick={() => !isSelectedLocked && setTempAvailability(prev => ({
                                          ...prev,
                                          [dayIdx]: { 
                                            ...prev[dayIdx], 
                                            startTime: defaultOpenLabel, 
                                            endTime: defaultSluitLabel 
                                          }
                                        }))}
                                        className={`px-1 py-1 rounded-md font-black transition border text-center ${
                                          isSelectedLocked ? 'cursor-not-allowed opacity-50 ' : 'cursor-pointer '
                                        }${
                                          resolvedStart.toLowerCase().startsWith('open') && resolvedEnd.toLowerCase().startsWith('sluit')
                                            ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                                            : 'bg-white hover:bg-orange-50 text-slate-700 border-slate-200'
                                        }`}
                                        title={`${t('Vanaf', 'From')} ${formatShiftTimeDisplay(defaultOpenLabel, lang)} ${t('tot', 'to')} ${formatShiftTimeDisplay(defaultSluitLabel, lang)}`}
                                      >
                                        {t('Open - Sluit', 'Open - Close')}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSelectedLocked}
                                        onClick={() => !isSelectedLocked && setTempAvailability(prev => ({
                                          ...prev,
                                          [dayIdx]: { 
                                            ...prev[dayIdx], 
                                            startTime: defaultOpenLabel, 
                                            endTime: 'Hulpsluit' 
                                          }
                                        }))}
                                        className={`px-1 py-1 rounded-md font-black transition border text-center ${
                                          isSelectedLocked ? 'cursor-not-allowed opacity-50 ' : 'cursor-pointer '
                                        }${
                                          resolvedStart.toLowerCase().startsWith('open') && resolvedEnd === 'Hulpsluit'
                                            ? 'bg-orange-600 text-white border-orange-600 shadow-xs'
                                            : 'bg-white hover:bg-orange-50 text-slate-700 border-slate-200'
                                        }`}
                                        title={`${t('Vanaf', 'From')} ${formatShiftTimeDisplay(defaultOpenLabel, lang)} ${t('tot hulpsluiting (0u00)', 'to pre-close (00:00)')}`}
                                      >
                                        {t('Open - Hulpsluit', 'Open - Pre-close')}
                                      </button>
                                    </div>

                                    <div className="grid grid-cols-2 gap-1 bg-orange-50/20 p-1.5 rounded-lg border border-orange-100">
                                      <div>
                                        <span className="text-[7.5px] font-black text-slate-400 block uppercase mb-0.5">{t('Van (Begin)', 'From (Start)')}</span>
                                        <select
                                          disabled={isSelectedLocked}
                                          value={resolvedStart}
                                          onChange={(e) => {
                                            if (isSelectedLocked) return;
                                            const newStart = e.target.value;
                                            const validEnds = isSpecialDays
                                              ? getSpecialDayEndTimes(dayIdx, newStart)
                                              : getEndTimes(dayIdx, newStart);
                                            let newEnd = resolvedEnd || defaultSluitLabel;
                                            if (!validEnds.includes(newEnd)) {
                                              newEnd = validEnds[0] || defaultSluitLabel;
                                            }
                                            setTempAvailability(prev => ({
                                              ...prev,
                                              [dayIdx]: { ...prev[dayIdx], startTime: newStart, endTime: newEnd }
                                            }));
                                          }}
                                          className={`w-full bg-white border border-slate-200 rounded px-1 py-1 text-[9.5px] font-bold text-slate-700 focus:outline-none ${
                                            isSelectedLocked ? 'cursor-not-allowed bg-slate-100 text-slate-400' : 'cursor-pointer'
                                          }`}
                                        >
                                          {safeBeginOpts.map(time => (
                                            <option key={time} value={time}>{formatShiftTimeDisplay(time, lang)}</option>
                                          ))}
                                        </select>
                                      </div>
                                      <div>
                                        <span className="text-[7.5px] font-black text-slate-400 block uppercase mb-0.5">{t('Tot (Eind)', 'To (End)')}</span>
                                        <select
                                          disabled={isSelectedLocked}
                                          value={resolvedEnd}
                                          onChange={(e) => {
                                            if (isSelectedLocked) return;
                                            setTempAvailability(prev => ({
                                              ...prev,
                                              [dayIdx]: { ...prev[dayIdx], endTime: e.target.value }
                                            }));
                                          }}
                                          className={`w-full bg-white border border-slate-200 rounded px-1 py-1 text-[9.5px] font-bold text-slate-700 focus:outline-none ${
                                            isSelectedLocked ? 'cursor-not-allowed bg-slate-100 text-slate-400' : 'cursor-pointer'
                                          }`}
                                        >
                                          {safeEndOpts.map(time => (
                                            <option key={time} value={time}>{formatShiftTimeDisplay(time, lang)}</option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })()}

                          {/* Short notes input */}
                          <div className="space-y-1 pt-2 border-t border-dashed border-slate-200">
                            <label className="text-[9px] font-black uppercase text-slate-500 tracking-wider">{t('Toelichting:', 'Note:')}</label>
                            <input
                              type="text"
                              disabled={isSelectedLocked}
                              placeholder={isSelectedLocked ? t('(Vergrendeld)', '(Locked)') : (isSpecialDays ? t('bijv. kan tot 21u, familiefeest...', 'e.g. available until 21:00, family party...') : t('bijv. studie, gezin...', 'e.g. classes, family...'))}
                              value={currentVal.notes}
                              onChange={(e) => !isSelectedLocked && setTempAvailability(prev => ({
                                ...prev,
                                [dayIdx]: { ...prev[dayIdx], notes: e.target.value }
                              }))}
                              className={`w-full bg-white border border-slate-250 hover:border-slate-350 focus:border-orange-400 rounded-lg px-2 py-1 text-[10px] font-medium text-slate-700 focus:outline-none ${
                                selectedWeek === SPECIAL_DAYS_WEEK_NUMBER ? 'bg-amber-50/20 ' : ''
                              }${
                                isSelectedLocked ? 'cursor-not-allowed bg-slate-100 text-slate-400' : ''
                              }`}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Form actions */}
                  {isSelectedLocked ? (
                    <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-orange-100 gap-4">
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <Lock size={16} className="text-amber-600 shrink-0" />
                        <span>
                          {isSubmissionDisabledByManager ? (
                            <span>{t('Het doorgeven van beschikbaarheden is momenteel uitgeschakeld door de beheerder.', 'Availability submission is currently disabled by the manager.')}</span>
                          ) : (
                            <span>{t(`Beschikbaarheden voor Week ${selectedWeek} liggen vast en kunnen niet meer gewijzigd worden.`, `Availability for Week ${selectedWeek} is locked and can no longer be edited.`)}</span>
                          )}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                        <button
                          type="button"
                          onClick={() => setActiveSubTab('ruilen')}
                          className="px-4 py-2.5 bg-orange-100 hover:bg-orange-200 text-orange-950 font-bold text-xs rounded-xl flex items-center gap-1.5 transition active:scale-95 cursor-pointer border border-orange-200"
                        >
                          <ArrowLeftRight size={13} />
                          <span>{t('Naar Diensten Ruilen', 'Go to Shift Swaps')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedWeek(CURRENT_WEEK_NUMBER + 2);
                            setSuccessMsg(null);
                          }}
                          className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-md"
                        >
                          <span>{t(`Naar Week ${CURRENT_WEEK_NUMBER + 2} (Open voor invoer) →`, `Go to Week ${CURRENT_WEEK_NUMBER + 2} (Open) →`)}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-orange-50 gap-4">
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <Check size={14} className="text-emerald-500" />
                        <span>{t('Klik hiernaast om deze beschikbaarheden live door te geven aan het beheerderpaneel.', 'Click the button to send your availability straight to the manager dashboard.')}</span>
                      </p>
                      
                      <button
                        type="button"
                        onClick={handleSaveAvailability}
                        className="w-full sm:w-auto px-8 py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-lg transition active:scale-95 text-center flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>{t('Opslaan & Versturen →', 'Save & Send →')}</span>
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
            </>
          )}
        </div>
      )}

      {/* 4. TEAM CALLBOOK / COLLEGA'S */}
      {activeSubTab === 'collegas' && (
        <div className="space-y-4 font-sans text-left">
          {/* Header & Subtitle */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Users size={16} className="text-orange-500 shrink-0" />
                <span>{isEffectiveKitchenPortal ? t("Keukencollega's", 'Kitchen Colleagues') : t("Collega's", 'Colleagues')}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('Klik op een collega voor contactgegevens (telefoon en Facebook).', 'Click on a colleague for contact details (phone and Facebook).')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                id="staff-colleagues-add-employee-btn"
                type="button"
                onClick={handleOpenCreateNewProfile}
                className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus size={13} className="stroke-[3]" />
                <span>{t('Nieuwe medewerker toevoegen', 'Add new colleague')}</span>
              </button>
              <button
                id="staff-colleagues-edit-profile-btn"
                type="button"
                onClick={handleOpenEditMyProfile}
                className="px-3 py-1.5 bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 size={12} />
                <span>{t('Mijn contactgegevens wijzigen', 'Edit my contact details')}</span>
              </button>
            </div>
          </div>

          {/* Search & Department Filters */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            {/* Search */}
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={colleagueSearchQuery}
                onChange={(e) => setColleagueSearchQuery(e.target.value)}
                placeholder={t('Zoek een collega op naam...', 'Search colleague by name...')}
                className="w-full pl-9 pr-8 py-2.5 bg-white border-2 border-orange-100 rounded-2xl text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-orange-500 transition shadow-sm"
              />
              {colleagueSearchQuery && (
                <button
                  type="button"
                  onClick={() => setColleagueSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 shrink-0">
              <span className="bg-orange-50 text-orange-900 border border-orange-200 px-3 py-1.5 rounded-xl font-black uppercase text-[11px]">
                {scopedColleagues.length} {t("Collega's", 'Colleagues')}
              </span>
            </div>
          </div>

          {/* Colleague Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-left">
            {sortEmployeesByFirstName(deduplicateEmployees(scopedColleagues)
              .filter(emp => {
                const matchesSearch = emp.name.toLowerCase().includes(colleagueSearchQuery.toLowerCase());
                const matchesDept = colleagueDeptFilter === 'all' || emp.department === colleagueDeptFilter;
                return matchesSearch && matchesDept;
              }))
              .map((emp) => {
                const isMe = emp.id === currentEmployee?.id;
                return (
                  <div
                    key={emp.id}
                    onClick={() => handleOpenColleagueModal(emp)}
                    className="bg-white p-4 rounded-3xl border-2 border-orange-100 hover:border-orange-300 shadow-sm hover:shadow-md transition cursor-pointer flex items-center justify-between group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleOpenColleagueModal(emp); }}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div 
                        className="w-11 h-11 rounded-2xl overflow-hidden flex items-center justify-center font-black text-xs text-white uppercase shadow-sm shrink-0 ring-2 ring-orange-50 group-hover:scale-105 transition"
                        style={{ backgroundColor: emp.color }}
                      >
                        {emp.avatarUrl ? (
                          <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                        ) : (
                          emp.name.split(' ').map(n => n[0]).join('')
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="font-extrabold text-sm text-slate-800 truncate group-hover:text-orange-600 transition">
                            {emp.name}
                          </h4>
                          {isMe && (
                            <span className="text-[9px] px-1.5 py-0.2 bg-orange-100 text-orange-800 font-black rounded-md uppercase shrink-0">
                              {t('Jij', 'You')}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                            {getDeptLabel(emp.department, lang, true)}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="text-[10px] font-bold text-orange-600 flex items-center gap-0.5">
                            <Phone size={10} />
                            <span>{t('Contact & Facebook', 'Contact & Facebook')}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="w-8 h-8 rounded-xl bg-orange-50 group-hover:bg-orange-500 text-orange-500 group-hover:text-white flex items-center justify-center transition shrink-0 ml-2">
                      <ChevronRight size={16} />
                    </div>
                  </div>
                );
              })}
          </div>

          {scopedColleagues.filter(emp => {
            const matchesSearch = emp.name.toLowerCase().includes(colleagueSearchQuery.toLowerCase());
            const matchesDept = colleagueDeptFilter === 'all' || emp.department === colleagueDeptFilter;
            return matchesSearch && matchesDept;
          }).length === 0 && (
            <div className="bg-white rounded-3xl p-8 text-center border-2 border-dashed border-orange-200">
              <p className="text-xs font-bold text-slate-600">{t(`Geen collega's gevonden voor "${colleagueSearchQuery}".`, `No colleagues found for "${colleagueSearchQuery}".`)}</p>
              <button
                type="button"
                onClick={() => { setColleagueSearchQuery(''); setColleagueDeptFilter('all'); }}
                className="mt-3 px-3 py-1.5 bg-orange-500 text-white rounded-xl text-xs font-bold hover:bg-orange-600 transition"
              >
                {t('Filters wissen', 'Clear filters')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5. INSTELLINGENPANEEL: NOTIFICATIEVOORKEUREN (WHATSAPP, E-MAIL, PUSH) & FIRESTORE OPSLAG */}
      {activeSubTab === 'instellingen' && currentEmployee && (
        <div className="space-y-4">
          <StaffNotificationSettingsModal
            inline={true}
            employee={currentEmployee}
            onClose={() => setActiveSubTab('rooster')}
            onOpenEditProfile={handleOpenEditMyProfile}
            onSuccessNotification={(msg) => {
              setSuccessMsg(msg);
              setTimeout(() => setSuccessMsg(null), 6000);
            }}
          />
        </div>
      )}

      {/* MODAL: COLLEAGUE CONTACT DETAILS */}
      {selectedColleagueForModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs font-sans">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-orange-100 max-w-md w-full overflow-hidden max-h-[92dvh] overflow-y-auto animate-in fade-in duration-200 text-left">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-6 text-white relative">
              <button
                type="button"
                onClick={() => setSelectedColleagueForModal(null)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition cursor-pointer"
              >
                <X size={18} />
              </button>

              <div className="flex items-center space-x-4">
                <div 
                  className="w-14 h-14 rounded-2xl overflow-hidden flex items-center justify-center font-black text-base text-white uppercase shadow-md shrink-0 ring-4 ring-white/30 border border-white"
                  style={{ backgroundColor: selectedColleagueForModal.color }}
                >
                  {selectedColleagueForModal.avatarUrl ? (
                    <img src={selectedColleagueForModal.avatarUrl} alt={selectedColleagueForModal.name} className="w-full h-full object-cover" />
                  ) : (
                    selectedColleagueForModal.name.split(' ').map(n => n[0]).join('')
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-black tracking-tight">{selectedColleagueForModal.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] font-bold bg-white/25 px-2 py-0.5 rounded-full uppercase tracking-wider">
                      {getDeptLabel(selectedColleagueForModal.department, lang, true)}
                    </span>
                    {selectedColleagueForModal.id === currentEmployee?.id && (
                      <span className="text-[10px] font-black bg-white text-orange-700 px-2 py-0.5 rounded-full uppercase">
                        {t('Jouw Profiel', 'Your Profile')}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5">
              {/* Option to Edit Own Contact Info if viewing self */}
              {selectedColleagueForModal.id === currentEmployee?.id && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedColleagueForModal(null);
                      handleOpenEditMyProfile();
                    }}
                    className="text-xs font-bold text-orange-600 hover:text-orange-700 flex items-center gap-1.5 cursor-pointer bg-orange-50 px-3 py-1.5 rounded-xl border border-orange-200 transition hover:bg-orange-100"
                  >
                    <Edit3 size={13} />
                    <span>{t('✏️ Mijn gegevens bewerken (naam, GSM, Facebook)', '✏️ Edit my details (name, phone, Facebook)')}</span>
                  </button>
                </div>
              )}

              {/* TELEFOONNUMMER SECTIE */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Phone size={13} className="text-orange-500" />
                        <span>{t('Telefoonnummer (GSM)', 'Phone number (Mobile)')}</span>
                      </span>
                      {selectedColleagueForModal.phone && (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          {t('Beschikbaar', 'Available')}
                        </span>
                      )}
                    </div>

                    <div className="text-base font-extrabold text-slate-800 tracking-wide">
                      {selectedColleagueForModal.phone || t('Geen telefoonnummer ingesteld', 'No phone number set')}
                    </div>

                    {selectedColleagueForModal.phone && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <a
                          href={`tel:${formatPhoneForCall(selectedColleagueForModal.phone)}`}
                          className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          <PhoneCall size={14} />
                          <span>{t('Direct Bellen', 'Call Now')}</span>
                        </a>
                        <a
                          href={`https://wa.me/${formatPhoneForWhatsApp(selectedColleagueForModal.phone)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#25D366] hover:bg-[#1EBE5D] text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                        >
                          <MessageCircle size={14} />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    )}
                  </div>

                  {/* FACEBOOK LINK SECTIE */}
                  <div className="bg-[#1877F2]/5 border border-[#1877F2]/20 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-[#1877F2] flex items-center gap-1.5">
                        <Facebook size={14} />
                        <span>{t('Facebook Profiel', 'Facebook Profile')}</span>
                      </span>
                      {selectedColleagueForModal.facebookUrl && (
                        <span className="text-[10px] font-bold text-[#1877F2] bg-[#1877F2]/10 px-2 py-0.5 rounded-full">
                          {t('Gekoppeld', 'Linked')}
                        </span>
                      )}
                    </div>

                    {selectedColleagueForModal.facebookUrl ? (
                      <div>
                        <p className="text-xs text-slate-600 mb-2 truncate">
                          {selectedColleagueForModal.facebookUrl}
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <a
                            href={selectedColleagueForModal.facebookUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#1877F2] hover:bg-[#0C63D4] text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                          >
                            <Facebook size={14} />
                            <span>Facebook</span>
                            <ExternalLink size={11} />
                          </a>
                          <a
                            href={buildMessengerUrl(selectedColleagueForModal.facebookUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-1.5 py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition cursor-pointer"
                          >
                            <MessageCircle size={14} />
                            <span>Messenger 💬</span>
                          </a>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs text-slate-500">
                          {t('Geen directe Facebook-link opgegeven door deze collega.', 'No direct Facebook link provided by this colleague.')}
                        </p>
                        <a
                          href={`https://www.facebook.com/search/top?q=${encodeURIComponent(selectedColleagueForModal.name)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-white hover:bg-blue-50 text-[#1877F2] border border-[#1877F2]/30 rounded-xl text-xs font-bold transition cursor-pointer"
                        >
                          <Search size={13} />
                          <span>{t(`Zoek "${selectedColleagueForModal.name}" op Facebook`, `Find "${selectedColleagueForModal.name}" on Facebook`)}</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    )}
                  </div>

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setSelectedColleagueForModal(null)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                {t('Sluiten', 'Close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friendly Late Submission Notice Modal */}
      {showLateNoticeModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border-4 border-amber-300 text-left space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center text-2xl shrink-0">
                ⏰
              </div>
              <div>
                <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                  {t('Graag op tijd doorgeven ;-)', 'Please submit on time ;-)')}
                </h3>
                <p className="text-[11px] text-amber-700 font-bold">
                  {t(`Herinnering: Beschikbaarheid tijdig indienen • Week ${lateNoticeWeek}`, `Reminder: Submit availability early • Week ${lateNoticeWeek}`)}
                </p>
              </div>
            </div>

            <div className="space-y-3 bg-amber-50/80 rounded-2xl p-4 border border-amber-200 text-slate-700 text-xs leading-relaxed">
              <p className="font-bold text-slate-900">
                {t(`Hoi ${currentEmployee.name}! 👋`, `Hi ${currentEmployee.name}! 👋`)}
              </p>
              <p>
                {t(
                  `Je beschikbaarheid voor Week ${lateNoticeWeek} is zojuist alsnog veilig opgeslagen en doorgestuurd naar beheerder Hans.`,
                  `Your availability for Week ${lateNoticeWeek} has still been safely saved and forwarded to manager Hans.`
                )}
              </p>
              <div className="font-bold text-amber-950 bg-amber-100/90 p-3 rounded-xl border border-amber-300">
                {t(
                  'Mag we je wel vriendelijk vragen om je beschikbaarheden voortaan minstens 2 weken voor aanvang van het weekrooster door te geven? ;-)',
                  'Could we kindly ask you to submit your availability at least 2 weeks in advance from now on? ;-)'
                )}
              </div>
              <p className="text-slate-600">
                {t(
                  'Zo heeft Hans voldoende tijd om het werkschema tijdig en evenwichtig klaar te maken voor het hele team van In De Molen. Bedankt voor je begrip en hulp!',
                  'This gives Hans enough time to prepare a balanced schedule for the whole In De Molen team. Thanks for understanding!'
                )}
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowLateNoticeModal(false)}
                className="w-full px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <span>{t('Begrepen, zal ik doen! 👍 ;-)', 'Got it, will do! 👍 ;-)')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Staff Calendar Integration Modal */}
      {showCalendarModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-fadeIn text-left">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-lg w-full shadow-2xl border-2 border-indigo-200 overflow-hidden my-0 sm:my-4 space-y-0 flex flex-col max-h-[92dvh] sm:max-h-[90vh]">
            
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-600 p-5 text-white relative">
              <button
                type="button"
                onClick={() => {
                  setShowCalendarModal(false);
                  setCalendarTargetShift(null);
                }}
                className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 text-white rounded-full transition cursor-pointer"
                title={t('Sluiten', 'Close')}
              >
                <X size={18} />
              </button>

              <div className="flex items-center space-x-3">
                <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-xl shadow-inner">
                  📅
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-sky-200">
                    {t('Agenda Synchronisatie • In De Molen', 'Calendar Sync • In De Molen')}
                  </span>
                  <h3 className="text-lg font-black uppercase tracking-tight">
                    {calendarTargetShift ? t('Dienst Toevoegen aan Agenda', 'Add Shift to Calendar') : t(`Week ${selectedWeek} in je Agenda`, `Week ${selectedWeek} in Your Calendar`)}
                  </h3>
                </div>
              </div>

              {calendarTargetShift ? (
                <div className="mt-2.5 bg-white/15 backdrop-blur-xs rounded-xl px-3 py-2 text-xs flex items-center justify-between border border-white/20">
                  <span className="font-bold">
                    {getDayName(calendarTargetShift.day, lang)}: {formatShiftRangeDisplay(calendarTargetShift.startTime, calendarTargetShift.endTime, lang, calendarTargetShift.department || currentEmployee.department || 'zaal')}
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-tight bg-white/30 px-2 py-0.5 rounded-md">
                    {getDeptLabel(calendarTargetShift.department || currentEmployee.department, lang, false)}
                  </span>
                </div>
              ) : (
                <p className="text-xs text-sky-100 mt-2 font-medium">
                  {t(
                    `Kies je agenda (Google, Apple of Outlook) om jouw ${personalShifts.length} diensten direct toe te voegen met automatische herinneringen.`,
                    `Choose your calendar (Google, Apple or Outlook) to add your ${personalShifts.length} shifts with automatic reminders.`
                  )}
                </p>
              )}
            </div>

            {/* Sub Tabs */}
            <div className="bg-slate-100 p-2 flex gap-1 border-b border-slate-200">
              <button
                type="button"
                onClick={() => setCalendarTypeTab('google')}
                className={`flex-1 py-2 px-1 rounded-xl text-[11px] font-black uppercase tracking-tight transition flex items-center justify-center gap-1 cursor-pointer ${
                  calendarTypeTab === 'google'
                    ? 'bg-white text-red-700 shadow-sm border border-red-200'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                <span>🔴 Google / Gmail</span>
              </button>
              <button
                type="button"
                onClick={() => setCalendarTypeTab('apple')}
                className={`flex-1 py-2 px-1 rounded-xl text-[11px] font-black uppercase tracking-tight transition flex items-center justify-center gap-1 cursor-pointer ${
                  calendarTypeTab === 'apple'
                    ? 'bg-white text-slate-900 shadow-sm border border-slate-300'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                <span>{t('🍏 Apple Agenda', '🍏 Apple Calendar')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCalendarTypeTab('outlook')}
                className={`flex-1 py-2 px-1 rounded-xl text-[11px] font-black uppercase tracking-tight transition flex items-center justify-center gap-1 cursor-pointer ${
                  calendarTypeTab === 'outlook'
                    ? 'bg-white text-blue-700 shadow-sm border border-blue-200'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                <span>🔷 Outlook</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
              
              {/* GOOGLE CALENDAR PANEL */}
              {calendarTypeTab === 'google' && (
                <div className="space-y-4">
                  <div className="bg-red-50 border border-red-200 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-red-900 font-extrabold text-sm">
                      <span className="flex items-center gap-1.5">
                        <span className="text-base">🔴</span> {t('Google Agenda (Gmail & Android)', 'Google Calendar (Gmail & Android)')}
                      </span>
                      <span className="text-[10px] bg-red-100 px-2 py-0.5 rounded-full border border-red-200 font-bold">
                        calendar.google.com
                      </span>
                    </div>
                    <p className="text-xs text-red-800 leading-relaxed font-medium">
                      {t('Google Agenda ondersteunt zowel directe synchronisatie via de browser als import via een iCal-bestand.', 'Google Calendar supports both direct browser sync and importing via an iCal (.ics) file.')}
                    </p>
                  </div>

                  {calendarTargetShift ? (
                    <div className="space-y-3">
                      <a
                        href={generateGoogleCalendarUrl(currentEmployee, calendarTargetShift, selectedWeek, lang)}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-3.5 px-4 bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                      >
                        <ExternalLink size={15} />
                        <span>{t('Sla deze Dienst Direct Op in Google Agenda ↗', 'Save this Shift Directly to Google Calendar ↗')}</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => exportEmployeeToGoogleCalendarICS(currentEmployee, [calendarTargetShift], selectedWeek, lang)}
                        className="w-full py-2.5 px-3 bg-white hover:bg-red-50 text-red-700 border border-red-200 rounded-xl font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Download size={14} />
                        <span>{t('Download Dienst als .ics bestand', 'Download Shift as .ics file')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => exportEmployeeToGoogleCalendarICS(currentEmployee, personalShifts, selectedWeek, lang)}
                        className="w-full py-3.5 px-4 bg-red-600 hover:bg-red-700 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                      >
                        <Download size={16} />
                        <span>{t('Download Volledig Weekrooster voor Google Agenda (.ics)', 'Download Full Weekly Schedule for Google Calendar (.ics)')}</span>
                      </button>

                      {personalShifts.length > 0 && (
                        <div className="border border-slate-200 rounded-2xl p-3 space-y-2 bg-slate-50">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                            {t('Of voeg direct per dienst toe met 1 klik:', 'Or add each shift individually with 1 click:')}
                          </span>
                          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                            {personalShifts.map((sh) => (
                              <div key={sh.id} className="bg-white p-2 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                                <span className="font-bold text-slate-800">
                                  {getDayName(sh.day, lang)}: {formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || currentEmployee.department || 'zaal')}
                                </span>
                                <a
                                  href={generateGoogleCalendarUrl(currentEmployee, sh, selectedWeek, lang)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[11px] font-bold text-red-600 hover:text-red-800 flex items-center gap-1 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200"
                                >
                                  <span>{t('In Google Agenda ↗', 'Google Calendar ↗')}</span>
                                </a>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 space-y-1">
                    <p className="font-bold text-slate-800">{t('💡 Hoe importeer je het weekbestand in Google Agenda?', '💡 How to import the weekly file in Google Calendar?')}</p>
                    <ol className="list-decimal list-inside space-y-0.5 text-slate-650 font-medium">
                      <li>{t('Download het .ics bestand met de knop hierboven.', 'Download the .ics file using the button above.')}</li>
                      <li>{t('Open calendar.google.com op je laptop of telefoon.', 'Open calendar.google.com on your laptop or phone.')}</li>
                      <li>{t('Klik op Instellingen (tandwiel) > Importeren en exporteren en selecteer het gedownloade bestand. Klaar!', 'Click Settings (gear icon) > Import & export and select the downloaded file. Done!')}</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* APPLE CALENDAR PANEL */}
              {calendarTypeTab === 'apple' && (
                <div className="space-y-4">
                  <div className="bg-slate-100 border border-slate-300 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-slate-900 font-extrabold text-sm">
                      <span className="flex items-center gap-1.5">
                        <span className="text-base">🍏</span> {t('Apple Agenda (iPhone, iPad & Mac)', 'Apple Calendar (iPhone, iPad & Mac)')}
                      </span>
                      <span className="text-[10px] bg-white px-2 py-0.5 rounded-full border border-slate-300 font-bold">
                        iOS & macOS
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed font-medium">
                      {t('Op een iPhone of Mac opent het kalenderbestand automatisch de native Apple Agenda app.', 'On iPhone or Mac, the calendar file automatically opens the native Apple Calendar app.')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => exportEmployeeToAppleCalendar(
                      currentEmployee, 
                      calendarTargetShift ? [calendarTargetShift] : personalShifts, 
                      selectedWeek,
                      lang
                    )}
                    className="w-full py-3.5 px-4 bg-slate-900 hover:bg-black text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Download size={16} />
                    <span>
                      {calendarTargetShift
                        ? t('Download & Open Deze Dienst in Apple Agenda', 'Download & Open This Shift in Apple Calendar')
                        : t('Download & Open Weekrooster in Apple Agenda', 'Download & Open Weekly Schedule in Apple Calendar')}
                    </span>
                  </button>

                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs">
                    <h5 className="font-extrabold text-slate-900 uppercase text-[11px] tracking-tight">{t('📱 Hoe werkt dit op je iPhone?', '📱 How does this work on iPhone?')}</h5>
                    <ol className="list-decimal list-inside space-y-1.5 text-slate-650 font-medium">
                      <li>{t('Tik op de knop "Download & Open Weekrooster in Apple Agenda" hierboven.', 'Tap "Download & Open Weekly Schedule in Apple Calendar" above.')}</li>
                      <li>{t('Safari of je browser vraagt of je het bestand wil openen. Tik op Open.', 'Safari asks if you want to open the file. Tap Open.')}</li>
                      <li>{t('De Apple Agenda app verschijnt met een overzicht van je shifts. Tik rechtsboven op "Voeg alle toe".', 'Apple Calendar shows an overview of your shifts. Tap "Add All" at the top right.')}</li>
                      <li>{t('Al je shifts zijn nu opgeslagen in je agenda met een automatische herinnering 1 uur voor aanvang!', 'All your shifts are saved with an automatic reminder 1 hour before start!')}</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* OUTLOOK PANEL */}
              {calendarTypeTab === 'outlook' && (
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-blue-900 font-extrabold text-sm">
                      <span className="flex items-center gap-1.5">
                        <span className="text-base">🔷</span> Microsoft Outlook
                      </span>
                      <span className="text-[10px] bg-blue-100 px-2 py-0.5 rounded-full border border-blue-200 font-bold">
                        Office 365 / Web
                      </span>
                    </div>
                    <p className="text-xs text-blue-800 leading-relaxed font-medium">
                      {t('Geschikt voor Microsoft Outlook desktop, Outlook Web en de Outlook mobiele app voor iOS/Android.', 'Works with Microsoft Outlook desktop, Outlook Web, and the Outlook mobile app for iOS/Android.')}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => exportEmployeeToOutlook(
                        currentEmployee, 
                        calendarTargetShift ? [calendarTargetShift] : personalShifts, 
                        selectedWeek,
                        lang
                      )}
                      className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                    >
                      <Download size={16} />
                      <span>
                        {calendarTargetShift ? t('Download Dienst voor Outlook (.ics)', 'Download Shift for Outlook (.ics)') : t('Download Weekrooster voor Outlook (.ics)', 'Download Weekly Schedule for Outlook (.ics)')}
                      </span>
                    </button>

                    {calendarTargetShift ? (
                      <a
                        href={generateOutlookWebUrl(currentEmployee, calendarTargetShift, selectedWeek, lang)}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-2.5 px-3 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-xl font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ExternalLink size={14} />
                        <span>{t('Open & Sla op in Outlook Web ↗', 'Open & Save in Outlook Web ↗')}</span>
                      </a>
                    ) : (
                      <a
                        href="https://outlook.live.com/calendar/"
                        target="_blank"
                        rel="noreferrer"
                        className="w-full py-2.5 px-3 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded-xl font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ExternalLink size={14} />
                        <span>{t('Ga naar Outlook Web Agenda ↗', 'Open Outlook Web Calendar ↗')}</span>
                      </a>
                    )}
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-600 space-y-1">
                    <p className="font-bold text-slate-800">{t('💡 Hoe importeer je in Outlook?', '💡 How to import in Outlook?')}</p>
                    <p className="text-slate-650 font-medium">
                      {t('Dubbelklik op het gedownloade .ics bestand om direct Outlook te openen en de diensten in je werkkalender te plaatsen.', 'Double-click the downloaded .ics file to open Outlook directly and add the shifts to your work calendar.')}
                    </p>
                  </div>
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 border-t border-slate-200 p-4 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-bold">
                {t('Eet-staminée In De Molen • Agenda Koppeling', 'Eet-staminée In De Molen • Calendar Sync')}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowCalendarModal(false);
                  setCalendarTargetShift(null);
                }}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold uppercase transition cursor-pointer"
              >
                {t('Sluiten', 'Close')}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Staff Self-Service Profile Modal */}
      <StaffProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        employee={profileModalTarget}
        onSaveEmployee={handleSaveEmployeeProfile}
        onAddEmployee={handleAddNewEmployeeProfile}
        onSelectEmployeeId={(id) => setLoggedInStaffId(id)}
        allEmployeesCount={employees.length}
        defaultDepartment={isEffectiveKitchenPortal ? 'keuken' : 'zaal'}
      />

      {/* Automatisch Herinneringsbericht & Visueel Alarm Modal (shifts < 24u) */}
      {currentEmployee && (
        <StaffShiftAlarmModal
          key={`alarm_${currentEmployee.id}`}
          isOpen={showReminderModal}
          onClose={handleCloseReminderModal}
          employee={currentEmployee}
          alerts={upcomingShifts24h}
          unconfirmedAlerts={unconfirmedShifts24h}
          lang={lang}
          onAcknowledgeShift={handleAcknowledgeClick}
          onAcknowledgeAllShifts={handleAcknowledgeAllUnconfirmed}
        />
      )}

      {/* Pop-up venster: Openstaande diensten invullen door personeel */}
      {currentEmployee && (
        <OpenShiftPopUpModal
          key={`openshift_${currentEmployee.id}`}
          isOpen={showOpenShiftsModal}
          onClose={() => {
            setShowOpenShiftsModal(false);
            try {
              sessionStorage.setItem(`dismissed_open_shifts_modal_${currentEmployee.id}`, 'true');
            } catch {}
          }}
          shifts={scopedPortalShifts}
          allShifts={shifts}
          currentEmployee={currentEmployee}
          onSelfAssignOpenShift={(shiftId, empId) => {
            if (onSelfAssignOpenShift) {
              onSelfAssignOpenShift(shiftId, empId);
              setSuccessMsg(t(
                `🎉 Geweldig, ${currentEmployee.name}! Je hebt de openstaande dienst succesvol aangenomen en bent direct ingepland.`,
                `🎉 Awesome, ${currentEmployee.name}! You successfully claimed the open shift and are now scheduled.`
              ));
              setTimeout(() => setSuccessMsg(null), 5000);
            }
          }}
        />
      )}

      {/* Praktische Richtlijnen & Werkafspraken Handboek Modal voor zaalpersoneel */}
      {!isEffectiveKitchenPortal && !isKitchenMode && (
        <StaffHandbookModal
          isOpen={showHandbookModal}
          onClose={() => setShowHandbookModal(false)}
          initialSection={handbookInitialSection}
        />
      )}

      {/* Persoonlijke Notificatie- & Communicatievoorkeuren Modal */}
      {showNotificationSettingsModal && currentEmployee && (
        <StaffNotificationSettingsModal
          key={`notif_settings_${currentEmployee.id}`}
          isOpen={showNotificationSettingsModal}
          onClose={() => setShowNotificationSettingsModal(false)}
          employee={currentEmployee}
          onOpenEditProfile={handleOpenEditMyProfile}
          onSuccessNotification={(msg) => {
            setSuccessMsg(msg);
            setTimeout(() => setSuccessMsg(null), 6000);
          }}
        />
      )}

      {/* SMARTPHONE VASTE ONDERBALK (Rustige 4-knops duimnavigatie) */}
      <nav
        aria-label={t('Mobiel personeelsmenu', 'Mobile staff menu')}
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-8px_24px_-6px_rgba(15,23,42,0.10)] px-2 pt-1.5 pb-safe"
      >
        <div className="grid grid-cols-4 gap-1.5 max-w-lg mx-auto">
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('rooster');
              setShowStaffMobileMoreSheet(false);
              setSuccessMsg(null);
            }}
            className={`min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition cursor-pointer ${
              activeSubTab === 'rooster' ? 'bg-orange-50 text-orange-700 font-black' : 'text-slate-500'
            }`}
          >
            <CalendarIcon size={19} />
            <span className="truncate max-w-full">{t('Mijn Rooster', 'Schedule')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSubTab('beschikbaarheid');
              setShowStaffMobileMoreSheet(false);
              setSuccessMsg(null);
            }}
            className={`min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition cursor-pointer ${
              activeSubTab === 'beschikbaarheid' ? 'bg-orange-50 text-orange-700 font-black' : 'text-slate-500'
            }`}
          >
            <Sparkles size={19} />
            <span className="truncate max-w-full">{t('Beschikbaar', 'Avail.')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSubTab('uren');
              setShowStaffMobileMoreSheet(false);
              setSuccessMsg(null);
            }}
            className={`min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition cursor-pointer ${
              activeSubTab === 'uren' ? 'bg-orange-50 text-orange-700 font-black' : 'text-slate-500'
            }`}
          >
            <Clock size={19} />
            <span className="truncate max-w-full">{t('Uren', 'Hours')}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowStaffMobileMoreSheet(prev => !prev)}
            className={`relative min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition cursor-pointer ${
              showStaffMobileMoreSheet || ['berichten', 'keuken', 'ruilen', 'collegas', 'instellingen'].includes(activeSubTab)
                ? 'bg-orange-50 text-orange-700 font-black'
                : 'text-slate-500'
            }`}
          >
            <MoreHorizontal size={19} />
            <span className="truncate max-w-full">{t('Meer', 'More')}</span>
            {unreadNoticesCount > 0 && (
              <span className="absolute top-1.5 right-3 px-1.5 py-0.5 bg-rose-600 text-white rounded-full text-[9px] font-black leading-none tabular-nums">
                {unreadNoticesCount}
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* SMARTPHONE "MEER" DRAWER SHEET */}
      {showStaffMobileMoreSheet && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end justify-center"
          onClick={() => setShowStaffMobileMoreSheet(false)}
        >
          <div
            className="bg-white w-full rounded-t-3xl border-t-2 border-orange-200 p-5 pb-safe shadow-2xl space-y-4 animate-in slide-in-from-bottom-4 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black uppercase tracking-tight text-slate-900">
                  {t('Extra Opties', 'More Options')} • {currentEmployee.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {isEffectiveKitchenPortal || isKitchenMode
                    ? t("Berichten, ruilen, collega's & profiel", 'Messages, swaps, colleagues & profile')
                    : t("Berichten, ruilen, collega's, richtlijnen & profiel", 'Messages, swaps, colleagues, handbook & profile')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStaffMobileMoreSheet(false)}
                className="p-2 rounded-xl bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('berichten');
                  setShowStaffMobileMoreSheet(false);
                  setSuccessMsg(null);
                }}
                className={`col-span-2 p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-2.5 cursor-pointer ${
                  activeSubTab === 'berichten'
                    ? 'bg-orange-50 border-orange-400 text-orange-950'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Megaphone size={18} className="text-orange-600 shrink-0" />
                  <div>
                    <div className="text-xs font-black uppercase">{t('Berichten & Mededelingen', 'Messages & Notices')}</div>
                    <div className="text-[10px] text-slate-500">{t('Updates van beheerder & team', 'Updates from manager & team')}</div>
                  </div>
                </div>
                {unreadNoticesCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white shrink-0 tabular-nums">
                    {unreadNoticesCount}
                  </span>
                )}
              </button>

              {canViewKitchen && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab('keuken');
                    setShowStaffMobileMoreSheet(false);
                    setSuccessMsg(null);
                  }}
                  className={`col-span-2 p-3.5 rounded-2xl border-2 text-left flex items-center justify-between gap-2.5 cursor-pointer ${
                    activeSubTab === 'keuken'
                      ? 'bg-amber-50 border-amber-400 text-amber-950'
                      : 'bg-amber-50/40 border-amber-200 text-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <ChefHat size={18} className="text-amber-600 shrink-0" />
                    <div>
                      <div className="text-xs font-black uppercase">🍳 {t('Keuken Planning & Updates', 'Kitchen Schedule & Updates')}</div>
                      <div className="text-[10px] text-slate-500">
                        {canInteractKitchen
                          ? t('Enkel keukendiensten, open shifts & berichten', 'Kitchen shifts, open shifts & notices only')
                          : t('Keukenplanning bekijken (Vaste Zaal)', 'View kitchen schedule (Permanent Floor)')}
                      </div>
                    </div>
                  </div>
                  {canInteractKitchen && (kitchenOpenShifts.length + unreadKitchenNoticesCount) > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white shrink-0">
                      {kitchenOpenShifts.length + unreadKitchenNoticesCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('ruilen');
                  setShowStaffMobileMoreSheet(false);
                  setSuccessMsg(null);
                }}
                className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-2.5 cursor-pointer ${
                  activeSubTab === 'ruilen'
                    ? 'bg-orange-50 border-orange-400 text-orange-950'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <ArrowLeftRight size={18} className="text-orange-600 shrink-0" />
                <div>
                  <div className="text-xs font-black uppercase">{t('Ruilen', 'Swaps')}</div>
                  <div className="text-[10px] text-slate-500">{t('Dienst ruilen / open', 'Swap / open shifts')}</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('collegas');
                  setShowStaffMobileMoreSheet(false);
                  setSuccessMsg(null);
                }}
                className={`p-3.5 rounded-2xl border-2 text-left flex items-center gap-2.5 cursor-pointer ${
                  activeSubTab === 'collegas'
                    ? 'bg-orange-50 border-orange-400 text-orange-950'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <Users size={18} className="text-indigo-600 shrink-0" />
                <div>
                  <div className="text-xs font-black uppercase">{t("Collega's", 'Colleagues')}</div>
                  <div className="text-[10px] text-slate-500">{t('Bellen & WhatsApp', 'Call & WhatsApp')}</div>
                </div>
              </button>

              {!isEffectiveKitchenPortal && !isKitchenMode && (
                <button
                  type="button"
                  onClick={() => {
                    setShowStaffMobileMoreSheet(false);
                    setHandbookInitialSection('all');
                    setShowHandbookModal(true);
                  }}
                  className="p-3.5 rounded-2xl border-2 bg-slate-50 border-slate-200 text-slate-800 text-left flex items-center gap-2.5 cursor-pointer"
                >
                  <BookOpen size={18} className="text-emerald-600 shrink-0" />
                  <div>
                    <div className="text-xs font-black uppercase">{t('Richtlijnen', 'Handbook')}</div>
                    <div className="text-[10px] text-slate-500">{t('Werkafspraken', 'Team guidelines')}</div>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowStaffMobileMoreSheet(false);
                  setShowNotificationSettingsModal(true);
                }}
                className={`${
                  isEffectiveKitchenPortal || isKitchenMode ? 'col-span-2 ' : ''
                }p-3.5 rounded-2xl border-2 bg-slate-50 border-slate-200 text-slate-800 text-left flex items-center gap-2.5 cursor-pointer`}
              >
                <BellRing size={18} className="text-amber-600 shrink-0" />
                <div>
                  <div className="text-xs font-black uppercase">{t('Meldingen', 'Alerts')}</div>
                  <div className="text-[10px] text-slate-500">{t('Push & herinnering', 'Push & reminders')}</div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowStaffMobileMoreSheet(false);
                  handleOpenEditMyProfile();
                }}
                className="flex-1 min-h-[44px] py-2.5 px-3 bg-orange-600 text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Edit3 size={14} />
                <span>{t('Gegevens & PIN', 'Details & PIN')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStaffMobileMoreSheet(false);
                  handleStaffLogout();
                }}
                className="min-h-[44px] py-2.5 px-4 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut size={14} />
                <span>{t('Uitloggen', 'Log out')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
