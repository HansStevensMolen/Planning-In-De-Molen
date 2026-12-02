import React, { useState, useEffect } from 'react';
import { 
  Calendar as CalendarIcon, 
  UserPlus, 
  Plus, 
  Trash2, 
  Check, 
  Clock, 
  AlertTriangle, 
  Megaphone, 
  Users, 
  FileText, 
  ArrowLeftRight, 
  FileCheck, 
  Sparkles, 
  CircleAlert, 
  CheckCheck, 
  X,
  Mail,
  Phone,
  Tag,
  Share2,
  UtensilsCrossed,
  Utensils,
  Copy,
  ExternalLink,
  MessageCircle,
  MessageSquare,
  Download,
  Database,
  HardDrive,
  RotateCcw,
  Facebook,
  FileSpreadsheet,
  Bot,
  Printer,
  Archive,
  Camera,
  Lock,
  KeyRound,
  CalendarPlus,
  Zap,
  Send,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  Crown,
  Bell,
  BellRing,
  Eye,
  Info,
  BarChart3,
  Edit,
  PenLine,
  Repeat,
  RefreshCw,
  BookmarkCheck,
  BookOpen,
  TrendingUp,
  MoreHorizontal
} from 'lucide-react';
import { getContinuityInfo, getDayContinuityCandidates, getAllWeekContinuityMatches, ContinuityMatch } from '../utils/continuityUtils';
import { 
  checkUpcomingAvailabilityReminders, 
  createAvailabilityReminderNotice, 
  createGroupAvailabilityReminderNotice,
  generateAvailabilityReminderWhatsAppUrl
} from '../utils/availabilityReminderUtils';
import { Employee, Shift, Notice, SwapRequest, ChangeLog, EmployeeStatuut, ExperienceLevel, EmployeeAvailability, DayAvailability, Department, WeekMeta, AppSettings, WorkedHoursEntry, ManagerWorkLogEntry } from '../types';
import NotificationModal from './NotificationModal';
import SendWeekScheduleModal from './SendWeekScheduleModal';
import BackupManagerModal from './BackupManagerModal';
import ExcelEmployeeSyncModal from './ExcelEmployeeSyncModal';
import ExcelAvailabilityBulkModal from './ExcelAvailabilityBulkModal';
import { GeminiRoosterModal } from './GeminiRoosterModal';
import SchedulePrintModal from './SchedulePrintModal';
import PreliminarySchedulePreviewModal from './PreliminarySchedulePreviewModal';
import ScheduleGanttTimeline from './ScheduleGanttTimeline';
import AvailabilityGanttTimeline from './AvailabilityGanttTimeline';
import ScheduleTemplateModal from './ScheduleTemplateModal';
import StaffHandbookModal from './StaffHandbookModal';
import StaffWorkedHoursPast4WeeksChart from './StaffWorkedHoursPast4WeeksChart';
import ManagerDailyWorkedHoursOverview from './ManagerDailyWorkedHoursOverview';
import ManagerAppTimeTracker, { formatDurationCompact, getLocalDateStr } from './ManagerAppTimeTracker';
import { findAvailableUnscheduledStaffForShift } from '../utils/freedShiftNotificationUtils';
import { downloadInDeMolenPdf } from '../utils/inDeMolenPdfGenerator';
import { EmployeeAvatarModal } from './EmployeeAvatarModal';
import ShiftReminderModal from './ShiftReminderModal';
import StaffAvailabilityChart from './StaffAvailabilityChart';
import { 
  AVAILABLE_WEEKS, 
  HISTORICAL_WEEKS, 
  getWeekMeta, 
  isAvailabilityPastDeadline, 
  isWeekArchived, 
  isWeekAvailabilityLocked, 
  UPCOMING_SIX_WEEKS_FROM_NEXT, 
  CURRENT_WEEK_NUMBER, 
  NEXT_WEEK_NUMBER, 
  getDayDateInfo, 
  getAutoArchivedWeeks, 
  getAutoActiveWeeks, 
  getEffectiveEmployeeAvailability, 
  isRecurringApplicableToWeek, 
  DAYS_FULL_NL,
  DAYS_SHORT_NL,
  SPECIAL_DAYS_WEEK_NUMBER,
  SPECIAL_DAYS_LIST,
  isSpecialDaysWeek
} from '../utils/weekUtils';
import { generateShiftsForWeek, generateSixUpcomingWeeksShifts, generateSmartAutoPlan } from '../utils/roosterGenerator';
import { 
  sortEmployeesByFirstName, 
  sortEmployeesByDayAvailability, 
  sortEmployeesByPlanningStatus, 
  normalizeFacebookUrl,
  deduplicateEmployees 
} from '../utils/employeeSortUtils';
import {
  calculateAge,
  formatBirthDate,
  isStudent,
  isMinorStudent,
  isStudentMissingBirthDate,
  validateMinorShift,
  isShiftEndingAfter23,
  calculateShiftDurationHours,
  calculateEmployeeWeeklyHours,
  checkWeeklyHoursCompliance,
  getShiftTimingDetails,
  getOfficialClosingTime,
  getSluitActualEndTime,
  getHulpsluitActualEndTime
} from '../utils/employeeAgeUtils';
import { CAFE_OPENING_HOURS, CAFE_SUMMARY_OPENING_HOURS } from '../utils/openingHours';

interface ManagerDashboardProps {
  employees: Employee[];
  shifts: Shift[];
  notices: Notice[];
  swapRequests: SwapRequest[];
  logs: ChangeLog[];
  availabilities: EmployeeAvailability[];
  onAddShift: (shift: Omit<Shift, 'id' | 'updatedAt'>) => void;
  onUpdateShift: (shift: Shift) => void;
  onDeleteShift: (id: string) => void;
  onPublishAllDrafts: (targetWeek?: number) => void;
  onUnpublishWeek?: (targetWeek: number) => void;
  onAddEmployee: (employee: Omit<Employee, 'id'>) => void;
  onUpdateEmployee: (employee: Employee) => void;
  onDeleteEmployee?: (id: string) => void;
  onBulkSyncEmployees?: (newEmployees: Employee[], removedIds: string[]) => void;
  onAddNotice: (notice: Omit<Notice, 'id' | 'date'>) => void;
  onApproveSwap: (requestId: string, assignedCandidateId?: string) => void;
  onDeclineSwap: (requestId: string) => void;
  onOpenShiftForSwap?: (shiftId: string, note?: string) => void;
  onCreateOpenShift?: (shift: Omit<Shift, 'id' | 'updatedAt'>, customReason?: string) => void;
  onUpdateAvailability?: (availability: EmployeeAvailability, notes?: string) => void;
  onBulkUpdateAvailability?: (
    updatedAvailabilities: { employeeId: string; weekNumber: number; days: DayAvailability[]; notes?: string }[]
  ) => void;
  onMarkNotified?: (employeeIds: string[], type: 'email' | 'whatsapp' | 'both') => void;
  onRestoreSchedule?: (restoredShifts: Shift[], weekNumber: number) => void;
  onBatchUpdateShifts?: (newShifts: Shift[], logDetails?: string) => void;
  onOpenShareModal?: () => void;
  onDeleteNotice?: (noticeId: string) => void;
  onAddNoticeComment?: (
    noticeId: string,
    authorId: string,
    authorName: string,
    authorRole: 'beheerder' | 'medewerker',
    content: string
  ) => void;
  onToggleNoticeReaction?: (noticeId: string, emoji: string, employeeId: string) => void;
  onDeleteNoticeComment?: (noticeId: string, commentId: string) => void;
  onSelfAssignOpenShift?: (shiftId: string, employeeId: string) => void;
  onShareWhatsAppSchedule?: (weekNumber: number) => void;
  onShareWhatsAppNotice?: (notice: Notice) => void;
  appSettings?: AppSettings;
  onUpdateAppSettings?: (settings: Partial<AppSettings>) => void;
  onAcknowledgeShift?: (shiftId: string, confirmed?: boolean, by?: string) => void;
  onBulkAcknowledgeWeek?: (weekNumber: number, confirmed?: boolean) => void;
  onRestoreFullCloudArchive?: () => Promise<void> | void;
  workedHours?: WorkedHoursEntry[];
  onSaveWorkedHours?: (entry: WorkedHoursEntry) => void;
  onDeleteWorkedHours?: (entryId: string) => void;
  managerWorkLogs?: ManagerWorkLogEntry[];
  isManagerTimerPaused?: boolean;
  isManagerActivelyTracking?: boolean;
  onToggleManagerTimerPause?: () => void;
  onSaveManagerWorkLog?: (entry: ManagerWorkLogEntry) => void;
  onDeleteManagerWorkLog?: (logId: string) => void;
  externalNavigate?: { tab: 'uren_analyse'; urenView: 'app_tijd'; nonce: number } | null;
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

const CATEGORY_COLORS = {
  planning: 'bg-blue-100 text-blue-800 border-blue-200',
  wijziging: 'bg-amber-100 text-amber-800 border-amber-200',
  belangrijk: 'bg-red-100 text-red-800 border-red-200',
  algemeen: 'bg-slate-100 text-slate-800 border-slate-200'
};

export default function ManagerDashboard({
  employees,
  shifts,
  notices,
  swapRequests,
  logs,
  availabilities,
  onAddShift,
  onUpdateShift,
  onDeleteShift,
  onPublishAllDrafts,
  onUnpublishWeek,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onBulkSyncEmployees,
  onAddNotice,
  onApproveSwap,
  onDeclineSwap,
  onUpdateAvailability,
  onBulkUpdateAvailability,
  onMarkNotified,
  onRestoreSchedule,
  onBatchUpdateShifts,
  onOpenShareModal,
  onOpenShiftForSwap,
  onCreateOpenShift,
  onDeleteNotice,
  onAddNoticeComment,
  onToggleNoticeReaction,
  onDeleteNoticeComment,
  onSelfAssignOpenShift,
  onShareWhatsAppSchedule,
  onShareWhatsAppNotice,
  appSettings,
  onUpdateAppSettings,
  onAcknowledgeShift,
  onBulkAcknowledgeWeek,
  onRestoreFullCloudArchive,
  workedHours = [],
  onSaveWorkedHours,
  onDeleteWorkedHours,
  managerWorkLogs = [],
  isManagerTimerPaused = false,
  isManagerActivelyTracking = false,
  onToggleManagerTimerPause,
  onSaveManagerWorkLog,
  onDeleteManagerWorkLog,
  externalNavigate
}: ManagerDashboardProps) {
  // Notices deletion & comments state for managers
  const [noticeToDeleteId, setNoticeToDeleteId] = useState<string | null>(null);
  const [managerNoticeReplyText, setManagerNoticeReplyText] = useState<{ [noticeId: string]: string }>({});

  // Tabs within manager dashboard: Zaal (IDM zaal), Keuken (IDM keuken), Beschikbaarheden (alleen beheerder!), etc.
  const [activeSubTab, setActiveSubTab] = useState<'zaal' | 'keuken' | 'beschikbaarheid' | 'notificaties' | 'verzoeken' | 'berichten' | 'team' | 'tijdlijn' | 'uren_analyse'>('zaal');
  const [urenSubView, setUrenSubView] = useState<'dagoverzicht' | 'vier_weken' | 'app_tijd'>('dagoverzicht');

  // Mobile smartphone states (day-by-day cards + bottom More sheet)
  const [mobilePlanningDayIdx, setMobilePlanningDayIdx] = useState<number>(() => (new Date().getDay() + 6) % 7);
  const [mobileAvailDayIdx, setMobileAvailDayIdx] = useState<number>(() => (new Date().getDay() + 6) % 7);
  const [mobilePlanningMode, setMobilePlanningMode] = useState<'cards' | 'table'>('cards');
  const [mobileAvailMode, setMobileAvailMode] = useState<'cards' | 'table'>('cards');
  const [showMobileMoreSheet, setShowMobileMoreSheet] = useState<boolean>(false);

  useEffect(() => {
    if (externalNavigate) {
      setActiveSubTab(externalNavigate.tab);
      setUrenSubView(externalNavigate.urenView);
    }
  }, [externalNavigate]);

  // Availability overview state for managers
  const [selectedManagerWeek, setSelectedManagerWeek] = useState<number>(NEXT_WEEK_NUMBER);
  const [managerAvailSearch, setManagerAvailSearch] = useState<string>('');
  const [managerAvailDeptFilter, setManagerAvailDeptFilter] = useState<'all' | Department>('all');
  const [managerAvailStatuutFilter, setManagerAvailStatuutFilter] = useState<'all' | EmployeeStatuut>('all');
  const [managerAvailExperienceFilter, setManagerAvailExperienceFilter] = useState<'all' | ExperienceLevel>('all');
  const [managerAvailScheduledFilter, setManagerAvailScheduledFilter] = useState<'all' | 'scheduled' | 'unscheduled'>('all');
  const [managerAvailSortDay, setManagerAvailSortDay] = useState<number | 'name' | 'scheduled_first' | 'unscheduled_first'>('name');
  const [showAvailabilityChart, setShowAvailabilityChart] = useState<boolean>(true);

  // Planning overview & filter state for managers (Zaal & Keuken)
  const [planningSearch, setPlanningSearch] = useState<string>('');
  const [planningScheduledFilter, setPlanningScheduledFilter] = useState<'all' | 'scheduled' | 'unscheduled' | 'available'>('all');
  const [planningSort, setPlanningSort] = useState<number | 'name' | 'scheduled_first' | 'unscheduled_first'>('name');
  const [showPlanningScheduledDrawer, setShowPlanningScheduledDrawer] = useState<boolean>(false);

  // Six-weeks horizon states
  const [showSixWeeksModal, setShowSixWeeksModal] = useState(false);
  const [sixWeeksSuccessMsg, setSixWeeksSuccessMsg] = useState<string | null>(null);
  const [pdfDownloadToast, setPdfDownloadToast] = useState<string | null>(null);
  const [showMoreActionsMenu, setShowMoreActionsMenu] = useState(false);
  const [showSixWeeksHorizonDrawer, setShowSixWeeksHorizonDrawer] = useState(false);
  const [showAutoPlanPanel, setShowAutoPlanPanel] = useState(false);
  const [showComplianceDetails, setShowComplianceDetails] = useState(false);

  // Dynamic active weeks and archive management
  const [extraWeekNumbers, setExtraWeekNumbers] = useState<number[]>([]);
  const [showArchiveMenu, setShowArchiveMenu] = useState(false);
  const [showAvailArchiveMenu, setShowAvailArchiveMenu] = useState(false);

  // In-app confirmation dialog states (no window.confirm or alert)
  const [showClearWeekModal, setShowClearWeekModal] = useState(false);
  const [clearModalMode, setClearModalMode] = useState<'drafts_only' | 'all'>('drafts_only');
  // Sub-mode for Gantt Timeline tab: 'beschikbaarheid' (plan from availability) vs 'rooster' (view scheduled shifts)
  const [ganttViewMode, setGanttViewMode] = useState<'rooster' | 'beschikbaarheid'>('beschikbaarheid');
  const [showCopyWeekModal, setShowCopyWeekModal] = useState(false);
  const [showPublishSixWeeksConfirmModal, setShowPublishSixWeeksConfirmModal] = useState(false);
  const [showUnpublishWeekConfirmModal, setShowUnpublishWeekConfirmModal] = useState(false);

  // Modals state
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [showSendWeekScheduleModal, setShowSendWeekScheduleModal] = useState(false);
  const [sendTargetWeek, setSendTargetWeek] = useState<number>(selectedManagerWeek);
  const [showShiftReminderModal, setShowShiftReminderModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showHandbookModal, setShowHandbookModal] = useState(false);
  const [handbookInitialSection, setHandbookInitialSection] = useState('all');
  const [reminderToast, setReminderToast] = useState<{
    shiftId: string;
    employeeName: string;
    dayName: string;
    dateStr: string;
    timeStr: string;
    department: string;
    phone?: string;
    whatsAppUrl: string | null;
  } | null>(null);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showExcelSyncModal, setShowExcelSyncModal] = useState(false);
  const [showExcelAvailabilityModal, setShowExcelAvailabilityModal] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [selectedAvailabilityDetail, setSelectedAvailabilityDetail] = useState<{ employee: Employee; weekNumber: number } | null>(null);
  
  // State voor beheerder om beschikbaarheden van personeel in te geven / aan te passen
  const [showEnterAvailabilityModal, setShowEnterAvailabilityModal] = useState(false);
  const [managerAvailTargetEmpId, setManagerAvailTargetEmpId] = useState<string>('');
  const [managerAvailTargetWeek, setManagerAvailTargetWeek] = useState<number>(CURRENT_WEEK_NUMBER);
  const [managerAvailIsRecurring, setManagerAvailIsRecurring] = useState<boolean>(false);
  const [managerAvailFrequency, setManagerAvailFrequency] = useState<'every_week' | 'even_weeks' | 'odd_weeks'>('every_week');
  const [managerAvailDays, setManagerAvailDays] = useState<DayAvailability[]>([]);
  const [managerAvailNotes, setManagerAvailNotes] = useState<string>('');

  const [showQuickNoticeModal, setShowQuickNoticeModal] = useState(false);
  const [isConfirmingDeleteShift, setIsConfirmingDeleteShift] = useState(false);
  const [selectedShift, setSelectedShift] = useState<Partial<Shift> & { isNew: boolean }>({ isNew: true });
  const [shiftValidationError, setShiftValidationError] = useState<string | null>(null);
  
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [newEmp, setNewEmp] = useState({ 
    name: '', 
    department: 'zaal' as Department, 
    statuut: 'Student' as EmployeeStatuut, 
    birthDate: '',
    experience: 'Beginner' as ExperienceLevel, 
    email: '', 
    phone: '', 
    facebookUrl: '', 
    pin: '1234',
    role: 'medewerker' as 'medewerker' | 'beheerder'
  });
  const [isBulkMode, setIsBulkMode] = useState(false);
  const [bulkNamesText, setBulkNamesText] = useState('');
  const [bulkDepartment, setBulkDepartment] = useState<Department>('zaal');
  const [bulkStatuut, setBulkStatuut] = useState<EmployeeStatuut>('Student');
  const [bulkExperience, setBulkExperience] = useState<ExperienceLevel>('Beginner');

  // Employee Edit States
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [editEmpName, setEditEmpName] = useState('');
  const [editEmpDepartment, setEditEmpDepartment] = useState<Department>('zaal');
  const [editEmpStatuut, setEditEmpStatuut] = useState<EmployeeStatuut>('Student');
  const [editEmpBirthDate, setEditEmpBirthDate] = useState('');
  const [editEmpExperience, setEditEmpExperience] = useState<ExperienceLevel>('Beginner');
  const [editEmpEmail, setEditEmpEmail] = useState('');
  const [editEmpPhone, setEditEmpPhone] = useState('');
  const [editEmpFacebook, setEditEmpFacebook] = useState('');
  const [editEmpPin, setEditEmpPin] = useState('1234');
  const [editEmpRole, setEditEmpRole] = useState<'medewerker' | 'beheerder'>('medewerker');
  const [selectedAvatarEmployee, setSelectedAvatarEmployee] = useState<Employee | null>(null);

  const [newNotice, setNewNotice] = useState({ title: '', content: '', category: 'planning' as Notice['category'] });

  // Filter for roster grid
  const [selectedStatuutFilter, setSelectedStatuutFilter] = useState<'all' | EmployeeStatuut>('all');
  const [selectedExperienceFilter, setSelectedExperienceFilter] = useState<'all' | ExperienceLevel>('all');

  // Auto-planner state
  const [autoPlanWeek, setAutoPlanWeek] = useState<number>(NEXT_WEEK_NUMBER);
  const [showAutoPlanConfirmModal, setShowAutoPlanConfirmModal] = useState(false);
  const [showNoTeamModal, setShowNoTeamModal] = useState(false);
  const [showGeminiModal, setShowGeminiModal] = useState(false);
  const [showSchedulePrintModal, setShowSchedulePrintModal] = useState(false);
  const [showPreliminaryPreviewModal, setShowPreliminaryPreviewModal] = useState(false);

  // Active weeks dynamically generated: strictly >= CURRENT_WEEK_NUMBER
  const activeWeeks = getAutoActiveWeeks(CURRENT_WEEK_NUMBER, extraWeekNumbers, shifts);

  // Archived older weeks: all previous weeks strictly prior to CURRENT_WEEK_NUMBER are automatically archived
  const archivedWeeks = getAutoArchivedWeeks(CURRENT_WEEK_NUMBER, shifts, availabilities);

  const isCurrentWeekSelectedArchived = isWeekArchived(selectedManagerWeek, CURRENT_WEEK_NUMBER);

  // Calculated statistics for the selected active week
  const activeWeekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
  const loggedDraftShiftsCount = activeWeekShifts.filter(s => s.status === 'draft').length;
  const totalDraftShiftsCount = shifts.filter(s => s.status === 'draft').length;
  const loggedPendingSwapsCount = swapRequests.filter(sr => sr.status === 'pending').length;

  const totalShiftsCount = activeWeekShifts.length;
  const confirmedShiftsCount = activeWeekShifts.filter(s => s.acknowledged && s.status === 'published').length;
  const publishedShiftsCount = activeWeekShifts.filter(s => s.status === 'published').length;
  const confirmationRate = publishedShiftsCount > 0 ? Math.round((confirmedShiftsCount / publishedShiftsCount) * 100) : 0;

  // Action: Add Next Week dynamically
  const handleAddNewWeek = () => {
    const allActiveNums = activeWeeks.map(w => w.weekNumber).filter(n => n !== SPECIAL_DAYS_WEEK_NUMBER);
    const maxWeek = Math.max(...allActiveNums, CURRENT_WEEK_NUMBER + 6);
    const nextW = maxWeek + 1;
    setExtraWeekNumbers(prev => [...prev, nextW]);
    setSelectedManagerWeek(nextW);
    setAutoPlanWeek(nextW);
    setSixWeeksSuccessMsg(`Week ${nextW} (${getWeekMeta(nextW).dateRange}) is automatisch toegevoegd aan de planningstool!`);
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // Actions: Week-by-week Availability Locking by Manager
  const handleToggleWeekLock = (weekNum: number) => {
    const currentLocked = Array.isArray(appSettings?.lockedWeeks)
      ? [...appSettings.lockedWeeks]
      : [CURRENT_WEEK_NUMBER, NEXT_WEEK_NUMBER];

    const isLocked = currentLocked.includes(weekNum);
    const nextList = isLocked
      ? currentLocked.filter(w => w !== weekNum)
      : [...currentLocked, weekNum].sort((a, b) => a - b);

    onUpdateAppSettings?.({ lockedWeeks: nextList });
  };

  const handleLockAllWeeks = () => {
    const allNums = activeWeeks.map(w => w.weekNumber);
    const currentLocked = Array.isArray(appSettings?.lockedWeeks) ? appSettings.lockedWeeks : [];
    const merged = Array.from(new Set([...currentLocked, ...allNums])).sort((a, b) => a - b);
    onUpdateAppSettings?.({ lockedWeeks: merged });
  };

  const handleUnlockAllWeeks = () => {
    onUpdateAppSettings?.({ lockedWeeks: [], availabilitySubmissionEnabled: true });
  };

  const handleResetDefaultWeeksLock = () => {
    onUpdateAppSettings?.({ lockedWeeks: [CURRENT_WEEK_NUMBER, NEXT_WEEK_NUMBER] });
  };

  // Action: Copy previous week's schedule to current week
  const handleCopyPreviousWeekRoster = () => {
    const previousWeek = selectedManagerWeek - 1;
    const sourceShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === previousWeek);
    if (sourceShifts.length === 0) {
      setSixWeeksSuccessMsg(`Er zijn geen diensten gevonden in Week ${previousWeek} om te kopiëren naar Week ${selectedManagerWeek}.`);
      setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
      return;
    }
    const currentWeekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
    if (currentWeekShifts.length > 0) {
      setShowCopyWeekModal(true);
      return;
    }
    executeCopyPreviousWeek();
  };

  const executeCopyPreviousWeek = () => {
    const previousWeek = selectedManagerWeek - 1;
    const sourceShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === previousWeek);
    sourceShifts.forEach(s => {
      onAddShift({
        employeeId: s.employeeId,
        department: s.department,
        weekNumber: selectedManagerWeek,
        day: s.day,
        startTime: s.startTime,
        endTime: s.endTime,
        notes: s.notes ? `${s.notes} (Kopie W${previousWeek})` : `Kopie uit Week ${previousWeek}`,
        status: 'draft',
        acknowledged: false
      });
    });
    setShowCopyWeekModal(false);
    setSixWeeksSuccessMsg(`Succes! ${sourceShifts.length} diensten uit Week ${previousWeek} zijn gekopieerd naar Week ${selectedManagerWeek} als concept!`);
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // Action: Clear active week's schedule (Wis knop / Ontwerp wissen)
  const handleClearWeekRoster = (preferredMode?: 'drafts_only' | 'all') => {
    const currentWeekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
    if (currentWeekShifts.length === 0) {
      setSixWeeksSuccessMsg(`Er zijn momenteel geen ingevulde diensten in Week ${selectedManagerWeek} om te wissen.`);
      setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
      return;
    }
    const drafts = currentWeekShifts.filter(s => s.status === 'draft');
    if (preferredMode) {
      setClearModalMode(preferredMode);
    } else {
      setClearModalMode(drafts.length > 0 ? 'drafts_only' : 'all');
    }
    setShowClearWeekModal(true);
  };

  const confirmClearWeekRoster = (modeToUse: 'drafts_only' | 'all' = clearModalMode) => {
    const currentWeekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
    const draftsInWeek = currentWeekShifts.filter(s => s.status === 'draft');

    let remainingShifts: Shift[] = [];
    let count = 0;
    let logMsg = '';

    if (modeToUse === 'drafts_only') {
      remainingShifts = shifts.filter(s => !((s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && s.status === 'draft'));
      count = draftsInWeek.length;
      logMsg = `Alle ${count} ontwerp/concept-diensten voor Week ${selectedManagerWeek} gewist`;
    } else {
      remainingShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) !== selectedManagerWeek);
      count = currentWeekShifts.length;
      logMsg = `Alle ${count} diensten voor Week ${selectedManagerWeek} gewist`;
    }

    if (count === 0) {
      setShowClearWeekModal(false);
      return;
    }

    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(remainingShifts, logMsg);
    } else {
      const toDelete = modeToUse === 'drafts_only' ? draftsInWeek : currentWeekShifts;
      toDelete.forEach(s => onDeleteShift(s.id));
    }
    setShowClearWeekModal(false);
    setSixWeeksSuccessMsg(
      modeToUse === 'drafts_only'
        ? `🗑️ Alle ${count} ontwerp/concept-shiften voor Week ${selectedManagerWeek} zijn succesvol gewist.`
        : `🗑️ Alle ${count} diensten voor Week ${selectedManagerWeek} zijn succesvol gewist.`
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // Action: Apply Schedule Template / Preset (e.g. Volle bezetting zaterdag)
  const handleApplyScheduleTemplate = (newShifts: Shift[], templateName: string, appliedCount: number) => {
    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(newShifts, `Sjabloon "${templateName}" toegepast (${appliedCount} diensten ingeladen voor Week ${selectedManagerWeek})`);
    } else {
      newShifts.forEach(s => onAddShift(s));
    }
    setSixWeeksSuccessMsg(`✅ Sjabloon "${templateName}" succesvol toegepast! ${appliedCount} diensten ingeladen voor Week ${selectedManagerWeek}.`);
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // 6-Weken Horizon Management: Prepare/Fill and Publish
  const handlePrepareSixWeeksHorizon = (forceOverwrite = false, publishDirectly = false) => {
    const targetWeeks = UPCOMING_SIX_WEEKS_FROM_NEXT;
    let updatedShifts = [...shifts];
    let totalAdded = 0;

    targetWeeks.forEach(wk => {
      const existingInWeek = updatedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === wk);
      if (forceOverwrite || existingInWeek.length < 15) {
        if (forceOverwrite) {
          updatedShifts = updatedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) !== wk);
        }
        const generated = generateSmartAutoPlan(wk, employees, availabilities, publishDirectly);
        updatedShifts.push(...generated);
        totalAdded += generated.length;
      } else if (publishDirectly) {
        updatedShifts = updatedShifts.map(s => {
          if ((s.weekNumber || CURRENT_WEEK_NUMBER) === wk && s.status === 'draft') {
            return { ...s, status: 'published' };
          }
          return s;
        });
      }
    });

    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(
        updatedShifts,
        `6-weken planning klaargezet (W${targetWeeks[0]} t/m W${targetWeeks[targetWeeks.length - 1]}): ${totalAdded} diensten gegenereerd/aangevuld`
      );
    } else if (onRestoreSchedule) {
      onRestoreSchedule(updatedShifts, NEXT_WEEK_NUMBER);
    }

    setSixWeeksSuccessMsg(
      publishDirectly
        ? `Geweldig! Alle planningen voor de komende 6 weken (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]}) zijn klaargezet én direct gepubliceerd voor het personeel!`
        : `Succes! De planningshorizon voor de komende 6 weken (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]}) is volledig voorbereid met evenwichtige bezetting voor Zaal en Keuken!`
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 8000);
  };

  const handlePublishAllSixWeeks = () => {
    const targetWeeks = UPCOMING_SIX_WEEKS_FROM_NEXT;
    const draftCount = shifts.filter(s => targetWeeks.includes(s.weekNumber || CURRENT_WEEK_NUMBER) && s.status === 'draft').length;
    if (draftCount === 0) {
      setSixWeeksSuccessMsg('Alle diensten voor de komende 6 weken zijn al definitief gepubliceerd!');
      setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
      return;
    }
    setShowPublishSixWeeksConfirmModal(true);
  };

  const executePublishAllSixWeeks = () => {
    const targetWeeks = UPCOMING_SIX_WEEKS_FROM_NEXT;
    const draftCount = shifts.filter(s => targetWeeks.includes(s.weekNumber || CURRENT_WEEK_NUMBER) && s.status === 'draft').length;
    const updatedShifts = shifts.map(s => {
      if (targetWeeks.includes(s.weekNumber || CURRENT_WEEK_NUMBER) && s.status === 'draft') {
        return { ...s, status: 'published' as const };
      }
      return s;
    });

    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(updatedShifts, `Alle 6 weken (W${targetWeeks[0]} t/m W${targetWeeks[targetWeeks.length - 1]}) definitief gepubliceerd (${draftCount} diensten)`);
    }

    onAddNotice({
      title: `📢 6 Weken Planningen Gepubliceerd (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]})!`,
      content: 'Het management heeft de roosters voor de komende 6 weken definitief gepubliceerd. Controleer al je diensten in het portaal en sync ze naar je Google, Apple of Outlook agenda!',
      category: 'planning',
      author: 'Hans Stevens (Beheerder)'
    });

    setShowPublishSixWeeksConfirmModal(false);
    setSixWeeksSuccessMsg(`Succes! ${draftCount} concept-diensten over de komende 6 weken zijn nu gepubliceerd en direct zichtbaar voor het personeel!`);
    setTimeout(() => setSixWeeksSuccessMsg(null), 8000);
  };

  // Handle open shift modal for adding (supports pre-filled times from availability)
  const handleOpenAddShift = (
    employeeId: string, 
    day: number,
    customTimes?: { startTime?: string; endTime?: string; department?: Department; notes?: string }
  ) => {
    setIsConfirmingDeleteShift(false);
    const emp = employees.find(e => e.id === employeeId);
    const defaultDept = customTimes?.department || emp?.department || (activeSubTab === 'keuken' ? 'keuken' : 'zaal');
    setSelectedShift({
      isNew: true,
      employeeId,
      department: defaultDept,
      weekNumber: selectedManagerWeek,
      day,
      startTime: customTimes?.startTime || '16:00',
      endTime: customTimes?.endTime || '23:00',
      notes: customTimes?.notes || '',
      status: 'draft',
      acknowledged: false
    });
    setShowShiftModal(true);
  };

  // Snelle Actie: Direct nieuw formulier openen voor actieve week
  const handleOpenCreateShiftQuickAction = () => {
    setIsConfirmingDeleteShift(false);
    const sorted = sortEmployeesByFirstName(employees);
    const firstEmp = sorted[0] || employees[0];
    const defaultDept = activeSubTab === 'keuken' ? 'keuken' : (firstEmp?.department || 'zaal');
    setSelectedShift({
      isNew: true,
      employeeId: firstEmp?.id || '',
      department: defaultDept,
      weekNumber: selectedManagerWeek,
      day: 0,
      startTime: '16:00',
      endTime: '23:00',
      notes: '',
      status: 'draft',
      acknowledged: false
    });
    setShiftValidationError(null);
    setShowShiftModal(true);
  };

  // Handle open shift modal for editing
  const handleOpenEditShift = (shift: Shift) => {
    setIsConfirmingDeleteShift(false);
    setSelectedShift({
      ...shift,
      weekNumber: shift.weekNumber || selectedManagerWeek,
      isNew: false
    });
    setShiftValidationError(null);
    setShowShiftModal(true);
  };

  // 1-Click Shift-herinnering sturen naar medewerker ter voorbereiding op de komende werkdag
  const handleSendSingleShiftReminder = (targetShift: Shift) => {
    const emp = employees.find(e => e.id === targetShift.employeeId);
    if (!emp) return;

    const wNum = targetShift.weekNumber || selectedManagerWeek;
    const dayInfo = getDayDateInfo(wNum, targetShift.day);
    const dayName = DAYS_FULL_NL[targetShift.day] || `Dag ${targetShift.day + 1}`;
    const deptLabel = (targetShift.department || emp.department) === 'keuken' ? 'Keuken' : 'Zaal';

    // 1. Update de shift met timestamp van herinnering
    const updatedShift: Shift = {
      ...targetShift,
      lastReminderSentAt: Date.now()
    };
    onUpdateShift(updatedShift);

    // Als modal open staat voor deze shift, update ook de selectedShift state
    if (selectedShift && selectedShift.id === targetShift.id) {
      setSelectedShift(prev => ({ ...prev, lastReminderSentAt: updatedShift.lastReminderSentAt }));
    }

    // 2. Plaats een officiële shift-herinnering notificatie / prikbordbericht
    const noticeTitle = `🔔 Shift-herinnering: ${dayName} ${dayInfo.shortDate} (${targetShift.startTime} - ${targetShift.endTime})`;
    const noticeContent = `Beste ${emp.name}, dit is een vriendelijke herinnering vanuit beheerder Hans voor je geplande dienst in de ${deptLabel} op ${dayName} (${dayInfo.shortDate}) van ${targetShift.startTime} tot ${targetShift.endTime}. Gelieve ter voorbereiding op de werkdag je shift te controleren en je aanwezigheid te bevestigen in het medewerkersportaal. Veel succes!`;

    onAddNotice({
      title: noticeTitle,
      content: noticeContent,
      category: 'planning',
      author: 'Beheerder Hans',
      targetEmployeeId: emp.id,
      shiftId: targetShift.id
    });

    // 3. Optionele directe WhatsApp koppeling bij gekend telefoonnummer
    let waUrl: string | null = null;
    if (emp.phone) {
      const raw = emp.phone.replace(/[^0-9]/g, '');
      const intlPhone = (raw.startsWith('0') && raw.length === 10) ? '32' + raw.substring(1) : raw;
      const waText = encodeURIComponent(
        `Hallo ${emp.name}! 👋\n\nDit is een herinnering vanuit In De Molen voor je dienst:\n📅 ${dayName} ${dayInfo.shortDate}\n⏰ ${targetShift.startTime} - ${targetShift.endTime} (${deptLabel})\n\nGelieve je aanwezigheid tijdig te bevestigen in het portaal. Tot dan!`
      );
      waUrl = `https://wa.me/${intlPhone}?text=${waText}`;
    }

    // 4. Toon direct interactieve bevestiging/toast voor de beheerder
    setReminderToast({
      shiftId: targetShift.id,
      employeeName: emp.name,
      dayName,
      dateStr: dayInfo.shortDate,
      timeStr: `${targetShift.startTime} - ${targetShift.endTime}`,
      department: deptLabel,
      phone: emp.phone,
      whatsAppUrl: waUrl
    });

    // Auto dismiss na 8 seconden
    setTimeout(() => {
      setReminderToast(prev => prev?.shiftId === targetShift.id ? null : prev);
    }, 8000);
  };

  const handleSendBatchReminders = (shiftsToRemind: Shift[]) => {
    if (shiftsToRemind.length === 0) return;
    shiftsToRemind.forEach(sh => {
      handleSendSingleShiftReminder(sh);
    });
    setSixWeeksSuccessMsg(`🔔 Shift-herinneringen verstuurd naar ${shiftsToRemind.length} medewerker(s)! Notificaties zijn direct klaargezet in het medewerkersportaal.`);
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // Helper om beschikbaarheidsdata in te laden voor het bewerkingsvenster van de beheerder
  const loadAvailForEmployee = (emp: Employee, weekNum: number, isRecurring: boolean) => {
    if (isRecurring) {
      if (emp.recurringAvailability?.days && emp.recurringAvailability.days.length === 7) {
        setManagerAvailDays(emp.recurringAvailability.days);
      } else {
        // Standaard 'unavailable' zodat enkel de vaste werkdagen worden aangeduid
        setManagerAvailDays(Array.from({ length: 7 }, (_, i) => ({
          day: i,
          status: 'unavailable' as const,
          startTime: 'Open',
          endTime: 'Sluit',
          notes: ''
        })));
      }
      setManagerAvailNotes(emp.recurringAvailability?.notes || '');
      setManagerAvailFrequency(emp.recurringAvailability?.frequency || 'every_week');
    } else {
      // Gebruik getEffectiveEmployeeAvailability zodat enkel vaste dagen op beschikbaar staan
      const eff = getEffectiveEmployeeAvailability(emp, weekNum, availabilities);
      if (eff.availability?.days && eff.availability.days.length === 7) {
        setManagerAvailDays(eff.availability.days);
      } else {
        setManagerAvailDays(Array.from({ length: 7 }, (_, i) => ({
          day: i,
          status: 'unavailable' as const,
          startTime: 'Open',
          endTime: 'Sluit',
          notes: ''
        })));
      }
      setManagerAvailNotes('');
    }
  };

  // Actie: Open modal om beschikbaarheid van een medewerker in te geven door beheerder
  const handleOpenEnterAvailabilityModal = (emp?: Employee, weekNum?: number, defaultRecurring = false) => {
    const target = emp || sortEmployeesByFirstName(employees.filter(e => e.id !== 'emp1'))[0];
    const targetWk = weekNum !== undefined ? weekNum : selectedManagerWeek;
    if (!target) return;

    setManagerAvailTargetEmpId(target.id);
    setManagerAvailTargetWeek(targetWk);
    setManagerAvailIsRecurring(defaultRecurring);
    loadAvailForEmployee(target, targetWk, defaultRecurring);
    setShowEnterAvailabilityModal(true);
  };

  // Actie: Opslaan van ingegeven beschikbaarheid door beheerder
  const handleSaveManagerAvailability = () => {
    const target = employees.find(e => e.id === managerAvailTargetEmpId);
    if (!target) return;

    if (managerAvailIsRecurring) {
      // Vaste wekelijkse beschikbaarheid opslaan (keert elke week terug)
      const updatedEmp: Employee = {
        ...target,
        recurringAvailability: {
          active: true,
          frequency: managerAvailFrequency,
          days: managerAvailDays,
          notes: managerAvailNotes.trim() || undefined,
          updatedAt: Date.now()
        }
      };
      onUpdateEmployee(updatedEmp);

      // Zorg dat in alle weken ENKEL de dag(en) van hun vaste beschikbaarheid aangeduid staan als beschikbaar:
      if (onUpdateAvailability) {
        activeWeeks.forEach(w => {
          if (w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER) return;
          const isApp = isRecurringApplicableToWeek(managerAvailFrequency, w.weekNumber);
          const existingForWk = availabilities.find(a => a.employeeId === target.id && a.weekNumber === w.weekNumber);

          const weekDays: DayAvailability[] = Array.from({ length: 7 }, (_, dIdx) => {
            if (!isApp) {
              return {
                day: dIdx,
                status: 'unavailable',
                startTime: 'Open',
                endTime: 'Sluit',
                notes: 'Niet inzetbaar in deze week (vaste cyclus)'
              };
            }
            const rd = managerAvailDays.find(x => x.day === dIdx);
            const isFixed = Boolean(rd && (rd.status === 'available' || rd.status === 'preferred'));
            const existingDay = existingForWk?.days?.find(x => x.day === dIdx);

            if (isFixed) {
              if (existingDay && existingDay.status === 'unavailable') {
                return {
                  day: dIdx,
                  status: 'unavailable',
                  startTime: 'Open',
                  endTime: 'Sluit',
                  notes: existingDay.notes || 'Afgemeld voor deze vaste dag'
                };
              }
              return {
                day: dIdx,
                status: rd!.status,
                startTime: rd!.startTime || 'Open',
                endTime: rd!.endTime || 'Sluit',
                notes: rd!.notes || ''
              };
            }

            return {
              day: dIdx,
              status: 'unavailable',
              startTime: 'Open',
              endTime: 'Sluit',
              notes: ''
            };
          });

          const newAvail: EmployeeAvailability = {
            id: existingForWk?.id || `av_${Date.now()}_${target.id}_w${w.weekNumber}`,
            employeeId: target.id,
            weekNumber: w.weekNumber,
            days: weekDays
          };
          onUpdateAvailability(newAvail, managerAvailNotes.trim() || undefined);
        });
      }

      setSixWeeksSuccessMsg(`✅ Vaste wekelijkse beschikbaarheid voor ${target.name} succesvol opgeslagen! In alle weken staan enkel de vaste werkdagen op beschikbaar.`);
    } else {
      // Beschikbaarheid voor een specifieke week opslaan
      const existing = availabilities.find(a => a.employeeId === target.id && a.weekNumber === managerAvailTargetWeek);
      const newAvail: EmployeeAvailability = {
        id: existing?.id || `av_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        employeeId: target.id,
        weekNumber: managerAvailTargetWeek,
        days: managerAvailDays
      };
      if (onUpdateAvailability) {
        onUpdateAvailability(newAvail, managerAvailNotes.trim() || undefined);
      }
      setSixWeeksSuccessMsg(`✅ Beschikbaarheid voor ${target.name} (Week ${managerAvailTargetWeek}) succesvol ingegeven en opgeslagen in de cloud!`);
    }

    setShowEnterAvailabilityModal(false);
    setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
  };

  const handleSaveShift = (e: React.FormEvent) => {
    e.preventDefault();
    const isOpen = Boolean(selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift');
    const effectiveEmpId = selectedShift.employeeId || (isOpen ? 'open_shift' : '');
    
    if (!effectiveEmpId || selectedShift.day === undefined || !selectedShift.startTime || !selectedShift.endTime) return;

    const shiftDept = selectedShift.department || (employees.find(e => e.id === effectiveEmpId)?.department) || (activeSubTab === 'keuken' ? 'keuken' : 'zaal');
    const targetWeekNumber = selectedShift.weekNumber !== undefined ? selectedShift.weekNumber : selectedManagerWeek;
    const assignedEmp = employees.find(e => e.id === effectiveEmpId);

    // Controleer strikte arbeidswetgeving voor minderjarige studenten (< 18: max 23u00 en max 8u/dag)
    if (assignedEmp) {
      const minorValidation = validateMinorShift(
        assignedEmp,
        { startTime: selectedShift.startTime, endTime: selectedShift.endTime, day: selectedShift.day },
        shifts.filter(s => s.weekNumber === targetWeekNumber),
        selectedShift.id
      );

      if (!minorValidation.valid) {
        setShiftValidationError(minorValidation.error || 'Deze dienst is wettelijk niet toegestaan voor minderjarige studenten.');
        return;
      }
    }

    if (isOpen && onCreateOpenShift && selectedShift.isNew) {
      onCreateOpenShift({
        employeeId: effectiveEmpId,
        department: shiftDept,
        weekNumber: targetWeekNumber,
        day: selectedShift.day,
        startTime: selectedShift.startTime,
        endTime: selectedShift.endTime,
        notes: selectedShift.notes || '',
        status: (selectedShift.status as 'draft' | 'published') || 'published',
        acknowledged: false,
        isOpenShift: true
      }, selectedShift.notes || 'Openstaande dienst: wie kan er inspringen? Schrijf je direct in!');
      setSixWeeksSuccessMsg('📢 Openstaande dienst direct in de planning opengezet voor intekening door medewerkers!');
      setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
    } else if (selectedShift.isNew) {
      onAddShift({
        employeeId: effectiveEmpId,
        department: shiftDept,
        weekNumber: targetWeekNumber,
        day: selectedShift.day,
        startTime: selectedShift.startTime,
        endTime: selectedShift.endTime,
        notes: selectedShift.notes || '',
        status: (selectedShift.status as 'draft' | 'published') || (isOpen ? 'published' : 'draft'),
        acknowledged: false,
        isOpenShift: isOpen
      });
      if (isOpen) {
        setSixWeeksSuccessMsg('📢 Nieuwe openstaande shift aangemaakt in de planning.');
        setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
      }
    } else {
      onUpdateShift({
        id: selectedShift.id!,
        employeeId: effectiveEmpId,
        department: shiftDept,
        weekNumber: targetWeekNumber,
        day: selectedShift.day,
        startTime: selectedShift.startTime,
        endTime: selectedShift.endTime,
        notes: selectedShift.notes || '',
        acknowledged: selectedShift.acknowledged || false,
        status: (selectedShift.status as 'draft' | 'published') || 'draft',
        isOpenShift: isOpen,
        updatedAt: Date.now()
      });
      if (isOpen && onOpenShiftForSwap && selectedShift.id) {
        onOpenShiftForSwap(selectedShift.id, selectedShift.notes || 'Openstaande dienst');
        setSixWeeksSuccessMsg('📢 Dienst in de planning opengesteld voor medewerkers om zichzelf in te vullen!');
        setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
      }
    }
    if (targetWeekNumber !== selectedManagerWeek) {
      setSelectedManagerWeek(targetWeekNumber);
      setAutoPlanWeek(targetWeekNumber);
    }
    setShiftValidationError(null);
    setShowShiftModal(false);
  };

  const handleDeleteShiftClick = (id: string) => {
    onDeleteShift(id);
    setIsConfirmingDeleteShift(false);
    setShowShiftModal(false);
    setSixWeeksSuccessMsg('Dienst succesvol verwijderd');
    setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
  };

  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmp.name) return;

    if (newEmp.statuut === 'Student' && !newEmp.birthDate) {
      alert('Geboortedatum is verplicht voor studenten om de wetgeving voor minderjarigen (-18 jaar: max tot 23u00 & max 8u/dag) te handhaven.');
      return;
    }

    // Direct color styling depending on index to match beautifully
    const colors = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6'];
    const chosenColor = colors[employees.length % colors.length];
    
    // Choose light border backgrounds
    const bgs = [
      'bg-indigo-50 border-indigo-200 text-indigo-700',
      'bg-pink-50 border-pink-200 text-pink-700',
      'bg-amber-50 border-amber-200 text-amber-700',
      'bg-emerald-50 border-emerald-200 text-emerald-700',
      'bg-cyan-50 border-cyan-200 text-cyan-700',
      'bg-violet-50 border-violet-200 text-violet-700',
      'bg-rose-50 border-rose-200 text-rose-700',
      'bg-teal-50 border-teal-200 text-teal-700'
    ];
    const bgStyles = bgs[employees.length % bgs.length];
    const parts = bgStyles.split(' ');

    onAddEmployee({
      name: newEmp.name,
      department: newEmp.department || 'zaal',
      statuut: newEmp.statuut,
      birthDate: newEmp.birthDate ? newEmp.birthDate : undefined,
      experience: newEmp.experience,
      color: chosenColor,
      textBgColor: `${parts[0]} ${parts[1]}`,
      textColor: parts[2],
      email: newEmp.email || '',
      phone: newEmp.phone || '',
      facebookUrl: normalizeFacebookUrl(newEmp.facebookUrl) || undefined,
      active: true,
      firstLoginComplete: true,
      pin: newEmp.pin.trim() || '1234',
      role: newEmp.role || 'medewerker'
    });

    if (newEmp.role === 'beheerder') {
      setSixWeeksSuccessMsg(`👑 Beheerder ${newEmp.name} is succesvol toegevoegd met volledige beheerrechten en inlogtoegang!`);
      setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
    }

    setNewEmp({ name: '', department: 'zaal', statuut: 'Student', birthDate: '', experience: 'Beginner', email: '', phone: '', facebookUrl: '', pin: '1234', role: 'medewerker' });
    setShowEmployeeModal(false);
  };

  const handleBulkCreateEmployees = (e: React.FormEvent) => {
    e.preventDefault();
    const names = bulkNamesText
      .split('\n')
      .map(name => name.trim())
      .filter(name => name.length > 0);

    if (names.length === 0) return;

    const colors = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6'];
    const bgs = [
      'bg-indigo-50 border-indigo-200 text-indigo-700',
      'bg-pink-50 border-pink-200 text-pink-700',
      'bg-amber-50 border-amber-200 text-amber-700',
      'bg-emerald-50 border-emerald-200 text-emerald-700',
      'bg-cyan-50 border-cyan-200 text-cyan-700',
      'bg-violet-50 border-violet-200 text-violet-700',
      'bg-rose-50 border-rose-200 text-rose-700',
      'bg-teal-50 border-teal-200 text-teal-700'
    ];

    names.forEach((name, idx) => {
      const globalIndex = employees.length + idx;
      const chosenColor = colors[globalIndex % colors.length];
      const bgStyles = bgs[globalIndex % bgs.length];
      const parts = bgStyles.split(' ');

      onAddEmployee({
        name,
        department: bulkDepartment || 'zaal',
        statuut: bulkStatuut,
        experience: bulkExperience,
        color: chosenColor,
        textBgColor: `${parts[0]} ${parts[1]}`,
        textColor: parts[2],
        email: '',
        phone: '',
        active: true,
        firstLoginComplete: true,
        pin: '1234',
        role: 'medewerker'
      });
    });

    setBulkNamesText('');
    setIsBulkMode(false);
    setShowEmployeeModal(false);
  };

  const handleStartEmployeeEdit = (emp: Employee) => {
    setEditingEmployeeId(emp.id);
    setEditEmpName(emp.name);
    setEditEmpDepartment(emp.department || 'zaal');
    setEditEmpStatuut(emp.statuut);
    setEditEmpBirthDate(emp.birthDate || '');
    setEditEmpExperience(emp.experience);
    setEditEmpEmail(emp.email || '');
    setEditEmpPhone(emp.phone || '');
    setEditEmpFacebook(emp.facebookUrl || '');
    setEditEmpPin(emp.pin || '1234');
    setEditEmpRole(emp.role === 'beheerder' ? 'beheerder' : 'medewerker');
  };

  const handleSaveEmployeeEdit = (emp: Employee) => {
    if (!editEmpName.trim()) {
      alert('Vul een naam in.');
      return;
    }
    if (editEmpStatuut === 'Student' && !editEmpBirthDate) {
      alert('Geboortedatum is verplicht voor studenten om de wetgeving voor minderjarigen (-18 jaar: max tot 23u00 & max 8u/dag) te handhaven.');
      return;
    }
    const cleanPin = editEmpPin.trim() || '1234';
    onUpdateEmployee({
      ...emp,
      name: editEmpName.trim(),
      department: editEmpDepartment,
      statuut: editEmpStatuut,
      birthDate: editEmpBirthDate ? editEmpBirthDate : undefined,
      experience: editEmpExperience,
      email: editEmpEmail.trim(),
      phone: editEmpPhone.trim(),
      facebookUrl: normalizeFacebookUrl(editEmpFacebook) || undefined,
      pin: cleanPin,
      role: editEmpRole
    });
    setEditingEmployeeId(null);
  };

  const handleResetEmployeePin = (emp: Employee) => {
    onUpdateEmployee({
      ...emp,
      pin: '1234'
    });
    setSixWeeksSuccessMsg(`De pincode van ${emp.name} is succesvol gereset naar 1234!`);
    setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
  };

  const handleCreateNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotice.title || !newNotice.content) return;

    onAddNotice({
      title: newNotice.title,
      content: newNotice.content,
      category: newNotice.category,
      author: 'Hans Stevens (Beheerder)'
    });

    setNewNotice({ title: '', content: '', category: 'planning' });
    setShowQuickNoticeModal(false);
    setSixWeeksSuccessMsg('Mededeling succesvol geplaatst! Je personeel ziet dit direct op hun portaal.');
    setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
  };

  // Smart Auto-scheduling algorithm enforcing the manager's exact staffing requirements:
  // - Overdag: 2 personen per dag
  // - Avond Ma & Di: 4 personen (waarvan 1 sluit en 1 hulpsluit)
  // - Avond Wo & Do: 5 personen (waarvan 1 sluit en 1 hulpsluit)
  // - Avond Vr, Za & Zo: 7 personen (waarvan 1 sluit en 1 hulpsluit)
  const handleAutoPlanClick = () => {
    // Check if there are employees to schedule
    const activeStaff = employees.filter(e => e.active !== false);
    if (!employees || employees.length === 0 || activeStaff.length === 0) {
      setShowNoTeamModal(true);
      return;
    }
    // Open in-app styled confirmation modal
    setShowAutoPlanConfirmModal(true);
  };

  const handleExecuteAutoPlan = () => {
    setShowAutoPlanConfirmModal(false);

    const activeStaff = employees.filter(e => e.active !== false);
    if (!employees || employees.length === 0 || activeStaff.length === 0) {
      setShowNoTeamModal(true);
      return;
    }

    // Generate the smart shifts for the week
    const newPlannedShifts = generateSmartAutoPlan(autoPlanWeek, employees, availabilities, false);

    if (newPlannedShifts.length === 0) {
      setShowNoTeamModal(true);
      return;
    }

    // Atomic update of shifts
    const otherWeekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) !== autoPlanWeek);
    const combinedShifts = [...otherWeekShifts, ...newPlannedShifts];

    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(
        combinedShifts,
        `Slimme planning gegenereerd voor Week ${autoPlanWeek} (${newPlannedShifts.length} diensten: 2 overdag, 4/5/7 avond met sluit & hulpsluit)`
      );
    } else {
      // Fallback
      shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === autoPlanWeek).forEach(s => {
        onDeleteShift(s.id);
      });
      newPlannedShifts.forEach(s => {
        onAddShift(s);
      });
    }

    // Switch view to the planned week
    setSelectedManagerWeek(autoPlanWeek);
    setSixWeeksSuccessMsg(`Slimme planning voor Week ${autoPlanWeek} succesvol gegenereerd (${newPlannedShifts.length} diensten)!`);
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // Handler to apply schedule generated by Gemini AI
  const handleApplyGeminiProposal = (
    newShifts: Shift[],
    publishImmediately: boolean,
    targetWeek: number,
    aiSummary?: string
  ) => {
    const otherShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) !== targetWeek);
    const preparedShifts = newShifts.map(s => ({
      ...s,
      status: publishImmediately ? ('published' as const) : ('draft' as const)
    }));
    const combinedShifts = [...otherShifts, ...preparedShifts];

    setSelectedManagerWeek(targetWeek);
    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(
        combinedShifts,
        `Gemini AI roostervoorstel toegepast voor Week ${targetWeek} (${preparedShifts.length} diensten, ${publishImmediately ? 'gepubliceerd' : 'ontwerp'})${aiSummary ? ` • ${aiSummary.slice(0, 100)}...` : ''}`
      );
    } else {
      shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek).forEach(s => onDeleteShift(s.id));
      preparedShifts.forEach(s => onAddShift(s));
    }
  };

  // Quick helper to populate standard sample team if the team list is currently empty
  const handleLoadSampleTeam = () => {
    setShowNoTeamModal(false);
    const sampleStaff: Omit<Employee, 'id'>[] = [
      { name: 'Pat', department: 'zaal', statuut: 'Vast', experience: 'Verantwoordelijke', contractDaysPerWeek: 4, color: '#3b82f6', textBgColor: 'bg-blue-50 border-blue-200', textColor: 'text-blue-700', email: 'pat@example.be', phone: '0471 11 22 33', active: true, firstLoginComplete: true },
      { name: 'Matthias', department: 'zaal', statuut: 'Vast', experience: 'Verantwoordelijke', contractDaysPerWeek: 4, color: '#6366f1', textBgColor: 'bg-indigo-50 border-indigo-200', textColor: 'text-indigo-700', email: 'matthias@example.be', phone: '0472 22 33 44', active: true, firstLoginComplete: true },
      { name: 'Sophie De Smet', department: 'zaal', statuut: 'Student', experience: 'Ervaren', color: '#ec4899', textBgColor: 'bg-pink-50 border-pink-200', textColor: 'text-pink-700', email: 'sophie@example.be', phone: '0473 33 44 55', active: true, firstLoginComplete: true },
      { name: 'Thomas Janssen', department: 'zaal', statuut: 'Student', experience: 'Gemiddeld', color: '#10b981', textBgColor: 'bg-emerald-50 border-emerald-200', textColor: 'text-emerald-700', email: 'thomas@example.be', phone: '0474 44 55 66', active: true, firstLoginComplete: true },
      { name: 'Emma Claes', department: 'zaal', statuut: 'Student', experience: 'Ervaren', color: '#f59e0b', textBgColor: 'bg-amber-50 border-amber-200', textColor: 'text-amber-700', email: 'emma@example.be', phone: '0475 55 66 77', active: true, firstLoginComplete: true },
      { name: 'Lucas Wouters', department: 'zaal', statuut: 'Flexi', experience: 'Gemiddeld', color: '#8b5cf6', textBgColor: 'bg-violet-50 border-violet-200', textColor: 'text-violet-700', email: 'lucas@example.be', phone: '0476 66 77 88', active: true, firstLoginComplete: true },
      { name: 'Lotte Peeters', department: 'zaal', statuut: 'Student', experience: 'Beginner', color: '#06b6d4', textBgColor: 'bg-cyan-50 border-cyan-200', textColor: 'text-cyan-700', email: 'lotte@example.be', phone: '0477 77 88 99', active: true, firstLoginComplete: true },
      { name: 'Noah Maes', department: 'zaal', statuut: 'Flexi', experience: 'Ervaren', color: '#ef4444', textBgColor: 'bg-rose-50 border-rose-200', textColor: 'text-rose-700', email: 'noah@example.be', phone: '0478 88 99 00', active: true, firstLoginComplete: true },
      { name: 'Julie Jacobs', department: 'zaal', statuut: 'Student', experience: 'Beginner', color: '#14b8a6', textBgColor: 'bg-teal-50 border-teal-200', textColor: 'text-teal-700', email: 'julie@example.be', phone: '0479 99 00 11', active: true, firstLoginComplete: true },
      { name: 'Milan Willems', department: 'zaal', statuut: 'Student', experience: 'Gemiddeld', color: '#f97316', textBgColor: 'bg-orange-50 border-orange-200', textColor: 'text-orange-700', email: 'milan@example.be', phone: '0470 12 34 56', active: true, firstLoginComplete: true },
      { name: 'Amber Mertens', department: 'zaal', statuut: 'Extra', experience: 'Gemiddeld', color: '#64748b', textBgColor: 'bg-slate-50 border-slate-200', textColor: 'text-slate-700', email: 'amber@example.be', phone: '0471 23 45 67', active: true, firstLoginComplete: true },
      { name: 'Sander Goossens', department: 'zaal', statuut: 'Student', experience: 'Beginner', color: '#a855f7', textBgColor: 'bg-purple-50 border-purple-200', textColor: 'text-purple-700', email: 'sander@example.be', phone: '0472 34 56 78', active: true, firstLoginComplete: true }
    ];

    sampleStaff.forEach(s => onAddEmployee(s));
  };

  // Helper to render statuut badge
  const renderStatuutBadge = (statuut: EmployeeStatuut, emp?: Employee) => {
    const is4Day = emp?.contractDaysPerWeek === 4 || (emp && (emp.name === "Pat" || emp.name.toLowerCase().includes("matthias") || emp.name.toLowerCase().includes("mathias")));
    const stylings: Record<EmployeeStatuut, string> = {
      Student: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      Flexi: 'bg-amber-50 text-amber-800 border-amber-200',
      Vast: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      Extra: 'bg-rose-50 text-rose-800 border-rose-200'
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-black uppercase border ${stylings[statuut]}`}>
        {statuut} {is4Day ? '(4d)' : ''}
      </span>
    );
  };

  // Helper to render experience badge
  const renderExperienceBadge = (experience: ExperienceLevel) => {
    const stylings: Record<ExperienceLevel, string> = {
      Beginner: 'bg-slate-50 text-slate-800 border-slate-200',
      Gemiddeld: 'bg-cyan-50 text-cyan-800 border-cyan-200',
      Ervaren: 'bg-pink-50 text-pink-800 border-pink-200',
      Verantwoordelijke: 'bg-purple-50 text-purple-800 border-purple-200'
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-black uppercase border ${stylings[experience]}`}>
        {experience}
      </span>
    );
  };

  return (
    <div className="space-y-5 font-sans">
      
      {/* VEREENVOUDIGDE HEADER */}
      <header className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Beheerdersdashboard
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Week <strong className="text-slate-800 font-bold">{selectedManagerWeek}</strong> ({getWeekMeta(selectedManagerWeek).dateRange})
          </p>
        </div>

        {/* Primaire actieknoppen in 1 strakke groep (mobiel ruim klikbaar) */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:flex-wrap w-full md:w-auto">
          <button
            type="button"
            onClick={handleOpenCreateShiftQuickAction}
            className="min-h-[42px] sm:min-h-0 px-3 sm:px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Nieuwe dienst aanmaken in de planning"
          >
            <Plus size={15} />
            <span>Nieuwe Dienst</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPreliminaryPreviewModal(true)}
            className="min-h-[42px] sm:min-h-0 px-3 sm:px-3.5 py-2 bg-purple-600 hover:bg-purple-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            title={`Voorlopige planning van Week ${selectedManagerWeek} bekijken`}
          >
            <Eye size={14} />
            <span className="truncate">Voorlopige</span>
            {loggedDraftShiftsCount > 0 && (
              <span className="bg-amber-300 text-amber-950 text-[10px] px-1.5 rounded-full font-black">
                {loggedDraftShiftsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              downloadInDeMolenPdf(selectedManagerWeek, employees, activeWeekShifts);
              setPdfDownloadToast(`Weekplanning PDF (Week ${selectedManagerWeek}) gedownload.`);
              setTimeout(() => setPdfDownloadToast(null), 6000);
            }}
            className="min-h-[42px] sm:min-h-0 px-3 sm:px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            title={`Download planning van Week ${selectedManagerWeek} als PDF`}
          >
            <Download size={14} />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSendTargetWeek(selectedManagerWeek);
              setShowSendWeekScheduleModal(true);
            }}
            className="min-h-[42px] sm:min-h-0 px-3 sm:px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Verstuur het weekrooster naar het personeel"
          >
            <Send size={14} />
            <span>Verstuur Week</span>
          </button>

          {/* Meer Acties Dropdown Menu */}
          <div className="relative col-span-2 sm:col-span-1">
            <button
              type="button"
              onClick={() => setShowMoreActionsMenu(prev => !prev)}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl border border-slate-300 transition active:scale-95 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
              title="Overige beheeracties"
            >
              <span>Meer Acties</span>
              <ChevronDown size={14} className={`transition-transform duration-200 ${showMoreActionsMenu ? 'rotate-180' : ''}`} />
            </button>

            {showMoreActionsMenu && (
              <div 
                className="absolute right-0 top-full mt-2 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-50 animate-in fade-in slide-in-from-top-2 text-xs"
                onClick={() => setShowMoreActionsMenu(false)}
              >
                <button
                  type="button"
                  onClick={() => setShowSchedulePrintModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Printer size={15} className="text-slate-500" />
                  <span>Print Planning</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTemplateModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <BookmarkCheck size={15} className="text-amber-600" />
                  <span>Rooster Sjablonen</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHandbookInitialSection('all');
                    setShowHandbookModal(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <BookOpen size={15} className="text-blue-600" />
                  <span>Praktische Richtlijnen</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedShift({
                      isNew: true,
                      isOpenShift: true,
                      weekNumber: selectedManagerWeek,
                      department: 'zaal',
                      employeeId: employees[0]?.id || '',
                      startTime: '11:30',
                      endTime: '01:00',
                      day: 4,
                      status: 'published',
                      acknowledged: false,
                      notes: 'Openstaande dienst: wie kan er inspringen? Schrijf je direct in!'
                    });
                    setShowShiftModal(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Megaphone size={15} className="text-amber-600" />
                  <span>Open Dienst Plaatsen</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowShiftReminderModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <BellRing size={15} className="text-amber-500" />
                  <span>Shift-Herinneringen</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowQuickNoticeModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <FileText size={15} className="text-blue-500" />
                  <span>Mededeling Plaatsen</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowGeminiModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Bot size={15} className="text-orange-500" />
                  <span>Gemini AI Roostervoorstel</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowNotificationModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Share2 size={15} className="text-emerald-600" />
                  <span>Notificatiehub (1-op-1)</span>
                </button>

                <div className="border-t border-slate-100 my-1"></div>

                <button
                  type="button"
                  onClick={() => setShowBackupModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Database size={15} className="text-slate-500" />
                  <span>Cloud Backups</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 📊 OVERZICHTELIJKE KPI BALK (4 COMPACTE KAARTEN) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex items-center gap-3 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
            <CalendarIcon size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide truncate">Diensten W{selectedManagerWeek}</div>
            <div className="text-lg font-black text-slate-900 leading-tight">{totalShiftsCount}</div>
            <div className="text-[10px] text-slate-500 truncate">{publishedShiftsCount} pub · {loggedDraftShiftsCount} concept</div>
          </div>
        </div>

        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileCheck size={18} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide truncate">Bevestigd</div>
              <div className="text-lg font-black text-slate-900 leading-tight">{confirmationRate}%</div>
              <div className="text-[10px] text-slate-500 truncate">{confirmedShiftsCount} van de {publishedShiftsCount}</div>
            </div>
          </div>
          {publishedShiftsCount > confirmedShiftsCount && (
            <button
              type="button"
              onClick={() => {
                const unconfirmed = activeWeekShifts.filter(s => !s.acknowledged && s.status === 'published');
                if (onBulkAcknowledgeWeek) {
                  onBulkAcknowledgeWeek(selectedManagerWeek, true);
                } else if (onBatchUpdateShifts) {
                  const updated = shifts.map(s => {
                    if ((s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && s.status === 'published') {
                      return { ...s, acknowledged: true, acknowledgedBy: 'Hans Stevens (Beheerder)', acknowledgedAt: Date.now() };
                    }
                    return s;
                  });
                  onBatchUpdateShifts(updated, `Alle shiften van Week ${selectedManagerWeek} bevestigd door beheerder`);
                }
                setSixWeeksSuccessMsg(`✅ Alle ${unconfirmed.length} openstaande shiften van Week ${selectedManagerWeek} zijn bevestigd!`);
                setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
              }}
              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-[10px] font-black uppercase tracking-tight transition cursor-pointer shrink-0"
              title="Bevestig alle openstaande shiften in 1 klik"
            >
              Bevestig ({publishedShiftsCount - confirmedShiftsCount})
            </button>
          )}
        </div>

        <div 
          onClick={() => setActiveSubTab('verzoeken')}
          className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex items-center gap-3 cursor-pointer hover:border-orange-300 transition shadow-2xs"
          title="Klik om naar ruilverzoeken te gaan"
        >
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center relative shrink-0">
            <ArrowLeftRight size={18} />
            {loggedPendingSwapsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-rose-500 text-[9px] text-white font-black rounded-full flex items-center justify-center">
                {loggedPendingSwapsCount}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide truncate">Ruilverzoeken</div>
            <div className="text-lg font-black text-slate-900 leading-tight">{loggedPendingSwapsCount}</div>
            <div className="text-[10px] text-slate-500 truncate">{loggedPendingSwapsCount > 0 ? 'Wacht op actie' : 'Geen openstaand'}</div>
          </div>
        </div>

        <div 
          onClick={() => setActiveSubTab('team')}
          className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 flex items-center gap-3 cursor-pointer hover:border-orange-300 transition shadow-2xs"
          title="Klik om personeelslijst te bekijken"
        >
          <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
            <Users size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide truncate">Personeel</div>
            <div className="text-lg font-black text-slate-900 leading-tight">{employees.length}</div>
            <div className="text-[10px] text-slate-500 truncate">Actieve medewerkers</div>
          </div>
        </div>
      </div>

      {/* Active Global Toast Notifications */}
      {sixWeeksSuccessMsg && (
        <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-950 rounded-2xl p-3.5 flex items-center justify-between gap-4 shadow-sm animate-in fade-in slide-in-from-top-2 font-sans">
          <div className="flex items-center space-x-3">
            <div className="p-1.5 bg-emerald-500 text-white rounded-xl shrink-0 shadow-xs">
              <CheckCheck size={16} />
            </div>
            <p className="text-xs font-bold leading-relaxed">{sixWeeksSuccessMsg}</p>
          </div>
          <button 
            type="button" 
            onClick={() => setSixWeeksSuccessMsg(null)}
            className="p-1 hover:bg-emerald-200 rounded-lg text-emerald-800 text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {pdfDownloadToast && (
        <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-950 rounded-2xl p-3 flex items-center justify-between gap-4 shadow-2xs animate-in fade-in slide-in-from-top-2 font-sans">
          <div className="flex items-center space-x-3">
            <div className="p-1.5 bg-emerald-600 text-white rounded-xl shrink-0">
              <Download size={16} />
            </div>
            <div>
              <h4 className="text-xs font-black uppercase text-emerald-900 tracking-tight">PDF Weekplanning Gedownload</h4>
              <p className="text-xs font-bold text-emerald-800">{pdfDownloadToast}</p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={() => setPdfDownloadToast(null)}
            className="p-1 hover:bg-emerald-200 rounded-lg text-emerald-800 text-xs font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* PUBLICATIESTATUS VOOR DE GESELECTEERDE WEEK */}
      {totalShiftsCount > 0 && (
        loggedDraftShiftsCount > 0 || publishedShiftsCount === 0 ? (
          <div className="bg-amber-50 rounded-2xl border border-amber-300 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center space-x-3 text-amber-950">
              <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                <CircleAlert size={19} className="text-amber-700" />
              </div>
              <div>
                <span className="font-black text-amber-950 text-xs block">
                  Planning Week {selectedManagerWeek} staat in concept ({loggedDraftShiftsCount} van {totalShiftsCount} diensten)
                </span>
                <p className="text-amber-800 text-[11px] font-medium mt-0.5">
                  Personeel ziet dit rooster pas na publicatie.
                </p>
              </div>
            </div>
            <button 
              type="button"
              onClick={() => {
                onPublishAllDrafts(selectedManagerWeek);
                setSixWeeksSuccessMsg(`Planning Week ${selectedManagerWeek} is gepubliceerd.`);
                setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
              }}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              title="Maak planning zichtbaar voor medewerkers"
            >
              <CheckCheck size={15} />
              <span>Publiceer Week {selectedManagerWeek}</span>
            </button>
          </div>
        ) : (
          <div className="bg-emerald-50 rounded-2xl border border-emerald-300 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start sm:items-center space-x-3 text-emerald-950">
              <div className="w-9 h-9 rounded-xl bg-emerald-200 text-emerald-900 flex items-center justify-center shrink-0">
                <CheckCheck size={19} className="text-emerald-700" />
              </div>
              <div>
                <span className="font-black text-emerald-950 text-xs block">
                  Planning Week {selectedManagerWeek} is gepubliceerd ({publishedShiftsCount} diensten)
                </span>
                <p className="text-emerald-800 text-[11px] font-medium mt-0.5">
                  {confirmedShiftsCount} van {publishedShiftsCount} diensten ({confirmationRate}%) bevestigd door personeel.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowUnpublishWeekConfirmModal(true)}
              className="px-3.5 py-2 bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 font-bold text-xs rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
              title="Zet dit weekrooster terug op concept"
            >
              Terug naar Concept
            </button>
          </div>
        )
      )}

      {/* HOOFDNAVIGATIE TABS (Desktop / Tablet md+) */}
      <nav aria-label="Dashboard Navigatie" className="hidden md:flex bg-slate-100 p-1 rounded-2xl flex-wrap gap-1 shadow-2xs">
        <button
          onClick={() => setActiveSubTab('zaal')}
          className={`flex-1 min-w-[100px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'zaal' || activeSubTab === 'keuken' 
              ? 'bg-white text-orange-700 shadow-xs' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CalendarIcon size={15} />
          <span>Planning</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('tijdlijn')}
          className={`flex-1 min-w-[100px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'tijdlijn' 
              ? 'bg-white text-orange-700 shadow-xs' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BarChart3 size={15} />
          <span>Tijdlijn</span>
        </button>

        <button
          onClick={() => setActiveSubTab('beschikbaarheid')}
          className={`flex-1 min-w-[125px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'beschikbaarheid' 
              ? 'bg-white text-orange-700 shadow-xs' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Sparkles size={15} />
          <span>Beschikbaarheid</span>
        </button>

        <button
          onClick={() => setActiveSubTab('team')}
          className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'team' 
              ? 'bg-white text-orange-700 shadow-xs' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users size={15} />
          <span>Team ({employees.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('uren_analyse')}
          className={`flex-1 min-w-[90px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'uren_analyse' 
              ? 'bg-white text-orange-700 shadow-xs' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <TrendingUp size={15} />
          <span>Uren</span>
        </button>

        <button
          onClick={() => setActiveSubTab('verzoeken')}
          className={`flex-1 min-w-[95px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'verzoeken' 
              ? 'bg-white text-orange-700 shadow-xs' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ArrowLeftRight size={15} />
          <span>Ruilen</span>
          {loggedPendingSwapsCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white">
              {loggedPendingSwapsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveSubTab('berichten')}
          className={`flex-1 min-w-[105px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeSubTab === 'berichten' 
              ? 'bg-white text-orange-700 shadow-xs' 
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Megaphone size={15} />
          <span>Berichten</span>
          {notices.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700">
              {notices.length}
            </span>
          )}
        </button>
      </nav>

      {/* Content Areas */}

      {/* 1. PLANNING TAB */}
      {(activeSubTab === 'zaal' || activeSubTab === 'keuken') && (() => {
        const activeDept: Department = 'zaal';
        const isZaal = true;
        const weekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
        const scheduledEmpIdsInWeek = new Set(
          weekShifts.filter(s => s.employeeId && s.employeeId !== 'open_shift').map(s => s.employeeId)
        );
        const allTeamStaff = deduplicateEmployees(employees).filter(e => e.id !== 'emp1' && e.id !== 'open_shift');
        const scheduledTeamStaff = allTeamStaff.filter(e => scheduledEmpIdsInWeek.has(e.id));
        const unscheduledTeamStaff = allTeamStaff.filter(e => !scheduledEmpIdsInWeek.has(e.id));

        const baseFiltered = deduplicateEmployees(employees).filter(emp => {
          if (emp.id === 'open_shift') return false;
          const matchSearch = planningSearch.trim() === '' || emp.name.toLowerCase().includes(planningSearch.toLowerCase());
          const matchStatuut = selectedStatuutFilter === 'all' || emp.statuut === selectedStatuutFilter;
          const matchExperience = selectedExperienceFilter === 'all' || emp.experience === selectedExperienceFilter;
          const isScheduled = scheduledEmpIdsInWeek.has(emp.id);
          const hasOpenAvailability = (() => {
            const eff = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
            return !!(eff.availability?.days?.some(d => d.status === 'available' || d.status === 'preferred'));
          })();

          let matchScheduled = true;
          if (planningScheduledFilter === 'scheduled') {
            matchScheduled = isScheduled;
          } else if (planningScheduledFilter === 'unscheduled') {
            matchScheduled = !isScheduled;
          } else if (planningScheduledFilter === 'available') {
            // Met één klik alle openstaande beschikbaarheden tonen voor de geselecteerde week
            matchScheduled = hasOpenAvailability;
          }
          return matchSearch && matchStatuut && matchExperience && matchScheduled && emp.id !== 'emp1';
        });

        let deptEmployees: Employee[] = [];
        if (planningSort === 'name') {
          deptEmployees = sortEmployeesByFirstName(baseFiltered);
        } else if (planningSort === 'scheduled_first') {
          deptEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, shifts, true);
        } else if (planningSort === 'unscheduled_first') {
          deptEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, shifts, false);
        } else if (typeof planningSort === 'number') {
          deptEmployees = sortEmployeesByDayAvailability(baseFiltered, planningSort, selectedManagerWeek, availabilities);
        } else {
          deptEmployees = sortEmployeesByFirstName(baseFiltered);
        }

        return (
        <div className="space-y-4">
          {/* Active Toasts & Notifications */}
          {reminderToast && (
            <div className="bg-amber-50 border-2 border-amber-400 text-amber-950 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-amber-500 text-white rounded-xl shrink-0 shadow-xs">
                  <BellRing size={18} className="animate-bounce" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-black uppercase tracking-tight text-amber-950">
                      Shift-Herinnering Verstuurd naar {reminderToast.employeeName}!
                    </p>
                    <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                      {reminderToast.department}
                    </span>
                  </div>
                  <p className="text-xs text-amber-900 mt-0.5">
                    Dienst op <strong>{reminderToast.dayName} ({reminderToast.dateStr})</strong> van <strong>{reminderToast.timeStr}</strong>.
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                {reminderToast.whatsAppUrl && (
                  <a
                    href={reminderToast.whatsAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-tight shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                    title={`Open direct in WhatsApp voor ${reminderToast.phone}`}
                  >
                    <MessageCircle size={14} />
                    <span>WhatsApp Bericht</span>
                  </a>
                )}
                <button 
                  type="button" 
                  onClick={() => setReminderToast(null)}
                  className="p-1.5 hover:bg-amber-200/80 rounded-xl text-amber-800 text-xs font-bold cursor-pointer transition"
                  title="Sluiten"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Banner when viewing an archived week */}
          {isCurrentWeekSelectedArchived && (
            <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-900">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-amber-200 text-amber-800 rounded-lg">
                  <Archive size={16} />
                </div>
                <div>
                  <div className="text-xs font-black uppercase tracking-wide">
                    📦 Gearchiveerde Week: Week {selectedManagerWeek} ({getWeekMeta(selectedManagerWeek).dateRange})
                  </div>
                  <div className="text-[11px] text-amber-700 font-medium">
                    Oudere weken worden bewaard ter referentie en export.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedManagerWeek(CURRENT_WEEK_NUMBER);
                  setAutoPlanWeek(CURRENT_WEEK_NUMBER);
                }}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition cursor-pointer shrink-0"
              >
                Naar Huidige Week (W{CURRENT_WEEK_NUMBER})
              </button>
            </div>
          )}

          {/* 🌟 1. UNIFIED COMPACT WEEK CONTROL BAR (Alles overzichtelijk in 1 elegante balk) */}
          {(() => {
            const currentWeekShifts = shifts.filter(s => 
              (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && 
              (!activeDept || s.department === activeDept)
            );
            const openCount = currentWeekShifts.filter(s => s.isOpenShift).length;
            const draftCount = currentWeekShifts.filter(s => !s.isOpenShift && s.status === 'draft').length;
            const publishedCount = currentWeekShifts.filter(s => !s.isOpenShift && s.status === 'published').length;
            const unconfirmedCount = activeWeekShifts.filter(s => !s.acknowledged && s.status === 'published').length;

            return (
              <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200 flex flex-col gap-3">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  
                  {/* Left: Week Navigator with Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl mr-1">
                      <button
                        type="button"
                        onClick={() => {
                          const prevW = selectedManagerWeek - 1;
                          if (prevW >= 1) {
                            setSelectedManagerWeek(prevW);
                            setAutoPlanWeek(prevW);
                          }
                        }}
                        className="p-1.5 rounded-xl hover:bg-white text-slate-700 transition cursor-pointer"
                        title="Vorige week"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <span className="text-xs font-black uppercase px-2 text-slate-800 whitespace-nowrap">
                        Week {selectedManagerWeek}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextW = selectedManagerWeek + 1;
                          setSelectedManagerWeek(nextW);
                          setAutoPlanWeek(nextW);
                        }}
                        className="p-1.5 rounded-xl hover:bg-white text-slate-700 transition cursor-pointer"
                        title="Volgende week"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>

                    {/* Active Week Quick Pills */}
                    <div className="flex flex-wrap items-center gap-1">
                      {activeWeeks.map((w) => {
                        const isSelected = selectedManagerWeek === w.weekNumber;
                        const wShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === w.weekNumber);
                        const isSpecial = w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER;

                        return (
                          <button
                            key={w.weekNumber}
                            type="button"
                            onClick={() => {
                              setSelectedManagerWeek(w.weekNumber);
                              setAutoPlanWeek(w.weekNumber);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-150 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'bg-orange-500 text-white shadow-xs'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200'
                            }`}
                          >
                            <span>{isSpecial ? 'Speciale dagen' : `W${w.weekNumber}`}</span>
                            <span className={`text-[10px] font-bold px-1.5 rounded-md ${
                              isSelected ? 'bg-orange-600 text-white' : 'bg-slate-200/80 text-slate-600'
                            }`}>
                              {wShifts.length}
                            </span>
                          </button>
                        );
                      })}

                      {/* Add Week Button */}
                      <button
                        type="button"
                        onClick={handleAddNewWeek}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                        title="Voeg de volgende week toe aan de planning"
                      >
                        <Plus size={13} />
                        <span>Week</span>
                      </button>

                      {/* Archive Dropdown */}
                      {archivedWeeks.length > 0 && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowArchiveMenu(prev => !prev)}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                          >
                            <Archive size={13} className="text-slate-500" />
                            <span>Archief ({archivedWeeks.length})</span>
                          </button>

                          {showArchiveMenu && (
                            <div className="absolute left-0 top-full mt-1.5 w-60 bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-50 animate-in fade-in slide-in-from-top-2">
                              <div className="text-[10px] font-black uppercase text-slate-400 px-2 py-1 tracking-wider border-b border-slate-100">
                                Gearchiveerde Weken
                              </div>
                              <div className="max-h-48 overflow-y-auto py-1 space-y-1">
                                {archivedWeeks.map((aw) => {
                                  const isSel = selectedManagerWeek === aw.weekNumber;
                                  const shiftCount = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === aw.weekNumber).length;
                                  return (
                                    <button
                                      key={aw.weekNumber}
                                      type="button"
                                      onClick={() => {
                                        setSelectedManagerWeek(aw.weekNumber);
                                        setAutoPlanWeek(aw.weekNumber);
                                        setShowArchiveMenu(false);
                                      }}
                                      className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                                        isSel ? 'bg-amber-100 text-amber-900 font-black' : 'hover:bg-slate-50 text-slate-700'
                                      }`}
                                    >
                                      <div>
                                        <div>Week {aw.weekNumber}</div>
                                        <div className="text-[10px] text-slate-400 font-normal">{aw.dateRange}</div>
                                      </div>
                                      <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                                        {shiftCount}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* 1-click week lock toggle pill */}
                      {!isCurrentWeekSelectedArchived && (
                        <button
                          type="button"
                          onClick={() => handleToggleWeekLock(selectedManagerWeek)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 active:scale-95 ml-1 whitespace-nowrap ${
                            isWeekAvailabilityLocked(selectedManagerWeek, CURRENT_WEEK_NUMBER, appSettings)
                              ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                          }`}
                          title={
                            isWeekAvailabilityLocked(selectedManagerWeek, CURRENT_WEEK_NUMBER, appSettings)
                              ? 'Beschikbaarheid is vergrendeld. Klik om te openen.'
                              : 'Beschikbaarheid staat open. Klik om te vergrendelen.'
                          }
                        >
                          {isWeekAvailabilityLocked(selectedManagerWeek, CURRENT_WEEK_NUMBER, appSettings) ? (
                            <>
                              <Lock size={12} className="text-rose-600" />
                              <span>Op Slot</span>
                            </>
                          ) : (
                            <>
                              <span className="w-2 h-2 rounded-full bg-emerald-500" />
                              <span>Open voor Team</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Right: Compact counts & essential week actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-600 whitespace-nowrap">
                      <span>{currentWeekShifts.length} shiften</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-emerald-700 font-bold">{publishedCount} pub</span>
                      {draftCount > 0 && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-amber-700 font-bold">{draftCount} concept</span>
                        </>
                      )}
                      {openCount > 0 && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-amber-900 font-bold">{openCount} open</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAutoPlanPanel(prev => !prev)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border whitespace-nowrap ${
                        showAutoPlanPanel
                          ? 'bg-amber-500 text-white border-amber-600 shadow-2xs'
                          : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                      }`}
                      title="Open of sluit het 6-weken horizon en auto-planner paneel"
                    >
                      <Sparkles size={14} className={showAutoPlanPanel ? 'text-white' : 'text-amber-600'} />
                      <span>Auto-Plan</span>
                      <ChevronDown size={13} className={`transition-transform duration-200 ${showAutoPlanPanel ? 'rotate-180' : ''}`} />
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyPreviousWeekRoster}
                      className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl transition cursor-pointer text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                      title={`Kopieer diensten van Week ${selectedManagerWeek - 1} naar Week ${selectedManagerWeek}`}
                    >
                      <RotateCcw size={13} />
                      <span>Kopieer vorige week</span>
                    </button>

                    {activeWeekShifts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleClearWeekRoster(loggedDraftShiftsCount > 0 ? 'drafts_only' : 'all')}
                        className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-700 border border-rose-200 rounded-xl transition cursor-pointer text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                        title={loggedDraftShiftsCount > 0 ? `Wis alle ${loggedDraftShiftsCount} ontwerp-diensten in Week ${selectedManagerWeek}` : `Wis alle diensten in Week ${selectedManagerWeek}`}
                      >
                        <Trash2 size={13} className="text-rose-600" />
                        <span>{loggedDraftShiftsCount > 0 ? `Wis Ontwerp (${loggedDraftShiftsCount})` : 'Wis Week'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Collapsible Auto-Planner & 6-Weken Horizon Drawer */}
                {showAutoPlanPanel && (
                  <div className="mt-2 pt-3 border-t border-slate-100 bg-gradient-to-r from-orange-50/50 via-amber-50/40 to-slate-50 p-4 rounded-2xl border border-orange-200 space-y-3 animate-in fade-in slide-in-from-top-2">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="p-1 bg-orange-500 text-white rounded-lg text-xs">🗓️</span>
                          <h4 className="text-xs font-black uppercase text-slate-900 tracking-tight">
                            6-Weken Horizon & Slimme Auto-Planner (In De Molen)
                          </h4>
                          <span className="text-[10px] bg-orange-100 text-orange-800 font-black px-2 py-0.2 rounded-full uppercase">
                            W{UPCOMING_SIX_WEEKS_FROM_NEXT[0]} t/m W{UPCOMING_SIX_WEEKS_FROM_NEXT[UPCOMING_SIX_WEEKS_FROM_NEXT.length - 1]}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          Overdag 2 pers., avond Ma-Di: 4, Wo-Do: 5, Vr-Za-Zo: 7 pers. (waarvan 1 sluit & 1 hulpsluit tot 0u00).
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePrepareSixWeeksHorizon(false, false)}
                          className="px-3 py-1.5 bg-white hover:bg-orange-50 text-orange-700 border border-orange-300 text-xs font-black uppercase rounded-xl transition shadow-2xs active:scale-95 flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles size={13} className="text-amber-500" />
                          <span>Vul 6 Weken Aan</span>
                        </button>

                        <button
                          type="button"
                          onClick={handlePublishAllSixWeeks}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase rounded-xl transition shadow-2xs active:scale-95 flex items-center gap-1 cursor-pointer"
                        >
                          <Megaphone size={13} />
                          <span>Publiceer 6 Weken</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleAutoPlanClick}
                          className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase rounded-xl transition shadow-2xs active:scale-95 flex items-center gap-1 cursor-pointer"
                        >
                          <span>Auto-Plan W{selectedManagerWeek} 🪄</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowGeminiModal(true)}
                          className="px-3 py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-black uppercase rounded-xl transition shadow-2xs active:scale-95 flex items-center gap-1 cursor-pointer"
                        >
                          <Bot size={14} />
                          <span>Gemini AI ✨</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowSixWeeksModal(true)}
                          className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl transition cursor-pointer"
                          title="Details per week"
                        >
                          <FileText size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Quick mini-pills for 6 weeks */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2 border-t border-orange-100">
                      {UPCOMING_SIX_WEEKS_FROM_NEXT.map((wk) => {
                        const meta = getWeekMeta(wk);
                        const wkShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === wk);
                        const dCount = wkShifts.filter(s => s.status === 'draft').length;
                        const isSel = selectedManagerWeek === wk;
                        const isPub = wkShifts.length > 0 && dCount === 0;

                        return (
                          <button
                            key={wk}
                            type="button"
                            onClick={() => {
                              setSelectedManagerWeek(wk);
                              setAutoPlanWeek(wk);
                            }}
                            className={`p-2 rounded-xl text-left transition-all cursor-pointer flex flex-col justify-between ${
                              isSel
                                ? 'bg-orange-500 text-white shadow-2xs'
                                : 'bg-white hover:bg-orange-50/60 text-slate-700 border border-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-0.5">
                              <span className={`text-[10px] font-black uppercase ${isSel ? 'text-white' : 'text-slate-800'}`}>
                                W{wk}
                              </span>
                              {wk === NEXT_WEEK_NUMBER && (
                                <span className={`text-[7.5px] font-black px-1 rounded-full uppercase ${
                                  isSel ? 'bg-white text-orange-600' : 'bg-orange-100 text-orange-800'
                                }`}>
                                  Volgend
                                </span>
                              )}
                            </div>
                            <div className={`text-[9.5px] truncate font-medium ${isSel ? 'text-orange-100' : 'text-slate-400'}`}>
                              {meta.dateRange.split('–')[0]?.trim()}
                            </div>
                            <div className="flex items-center justify-between mt-1 pt-1 border-t border-slate-100">
                              <span className={`text-[10px] font-black ${isSel ? 'text-white' : 'text-slate-700'}`}>
                                {wkShifts.length} sh
                              </span>
                              <span className={`w-1.5 h-1.5 rounded-full ${isPub ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 🌟 2. STREAMLINED ROSTER FILTER & SEARCH TOOLBAR (Direct boven het rooster) */}
          {(() => {
            const currentWeekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
            const scheduledStaffIds = new Set(currentWeekShifts.filter(s => s.employeeId && s.employeeId !== 'open_shift').map(s => s.employeeId));
            const teamStaff = deduplicateEmployees(employees).filter(e => e.id !== 'emp1' && e.id !== 'open_shift');
            const scheduledStaff = teamStaff.filter(e => scheduledStaffIds.has(e.id));
            const unscheduledStaff = teamStaff.filter(e => !scheduledStaffIds.has(e.id));

            // Compliance check
            const empComplianceList = deptEmployees.map(emp => {
              const hours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, shifts);
              const compliance = checkWeeklyHoursCompliance(emp, hours);
              return { emp, ...compliance };
            });
            const overtimeList = empComplianceList.filter(c => c.isOvertime);
            const underhoursVastList = empComplianceList.filter(c => c.isVastUnderhours);

            const availableStaff = teamStaff.filter(emp => {
              const eff = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
              return !!(eff.availability?.days?.some(d => d.status === 'available' || d.status === 'preferred'));
            });

            return (
              <div className="space-y-2">
                <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
                  
                  {/* Left: Search & Filter Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Search */}
                    <div className="w-40 sm:w-48 relative">
                      <input
                        type="text"
                        placeholder="Zoek medewerker..."
                        value={planningSearch}
                        onChange={(e) => setPlanningSearch(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                      {planningSearch && (
                        <button
                          onClick={() => setPlanningSearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* Status filter: Alle / Ingepland / Niet ingepland / Open Beschikbaarheden */}
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setPlanningScheduledFilter("all")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                          planningScheduledFilter === "all"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Alle ({teamStaff.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanningScheduledFilter("scheduled")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                          planningScheduledFilter === "scheduled"
                            ? "bg-emerald-600 text-white shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Ingepland ({scheduledStaff.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanningScheduledFilter("unscheduled")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                          planningScheduledFilter === "unscheduled"
                            ? "bg-amber-500 text-white shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        Niet Ingepland ({unscheduledStaff.length})
                      </button>
                      <button
                        type="button"
                        id="manager-filter-open-availabilities"
                        onClick={() => setPlanningScheduledFilter("available")}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black uppercase tracking-tight transition cursor-pointer flex items-center gap-1 ${
                          planningScheduledFilter === "available"
                            ? "bg-orange-600 text-white shadow-2xs ring-1 ring-orange-400"
                            : "text-orange-850 hover:text-orange-950 hover:bg-orange-100/60 font-black"
                        }`}
                        title={`Toon met één klik alle personeelsleden die openstaande beschikbaarheid hebben opgegeven voor Week ${selectedManagerWeek}`}
                      >
                        <Sparkles size={12} className={planningScheduledFilter === 'available' ? 'text-amber-200 fill-amber-200' : 'text-amber-600 fill-amber-500'} />
                        <span>Open Beschikbaar ({availableStaff.length})</span>
                      </button>
                    </div>

                    {/* Sorteer */}
                    <select
                      value={planningSort === 'name' ? 'name' : planningSort.toString()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'name' || val === 'scheduled_first' || val === 'unscheduled_first') {
                          setPlanningSort(val);
                        } else {
                          setPlanningSort(parseInt(val, 10));
                        }
                      }}
                      className="bg-slate-50 border border-slate-200 text-slate-700 font-bold rounded-xl px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
                    >
                      <option value="name">🔤 Sorteer: A-Z</option>
                      <option value="scheduled_first">✅ Al ingepland eerst</option>
                      <option value="unscheduled_first">⏳ Niet ingepland eerst</option>
                      {DAYS_OF_WEEK.map((d, dIdx) => (
                        <option key={dIdx} value={dIdx.toString()}>
                          📅 {d} (Vast ➔ Sluit/Hulpsluit ➔ Flexi ➔ Student)
                        </option>
                      ))}
                    </select>

                    {/* Statuut */}
                    <select
                      value={selectedStatuutFilter}
                      onChange={(e) => setSelectedStatuutFilter(e.target.value as any)}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                    >
                      <option value="all">Alle Statuten</option>
                      <option value="Student">Student</option>
                      <option value="Flexi">Flexi</option>
                      <option value="Vast">Vast</option>
                      <option value="Extra">Extra</option>
                    </select>

                    {/* Ervaring */}
                    <select
                      value={selectedExperienceFilter}
                      onChange={(e) => setSelectedExperienceFilter(e.target.value as any)}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer hidden md:block"
                    >
                      <option value="all">Alle Ervaring</option>
                      <option value="Beginner">Beginner</option>
                      <option value="Gemiddeld">Gemiddeld</option>
                      <option value="Ervaren">Ervaren</option>
                      <option value="Verantwoordelijke">Verantwoordelijke</option>
                    </select>
                  </div>

                  {/* Right: Warnings chip & Details toggle */}
                  <div className="flex items-center gap-2">
                    {(overtimeList.length > 0 || underhoursVastList.length > 0) && (
                      <button
                        type="button"
                        onClick={() => setShowComplianceDetails(prev => !prev)}
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                        title="Klik om aandachtspunten te bekijken"
                      >
                        <AlertTriangle size={13} className="text-amber-600" />
                        <span>{overtimeList.length + underhoursVastList.length} Aandachtspunten</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowPlanningScheduledDrawer(prev => !prev)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                      title="Bekijk lijst ingepland vs niet ingepland"
                    >
                      <Users size={13} className="text-slate-500" />
                      <span>{showPlanningScheduledDrawer ? 'Verberg' : 'Lijst'} ({scheduledStaff.length}/{teamStaff.length})</span>
                    </button>
                  </div>
                </div>

                {/* Collapsible Compliance Warning Banner (alleen indien open) */}
                {showComplianceDetails && (overtimeList.length > 0 || underhoursVastList.length > 0) && (
                  <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3 text-xs text-amber-950 space-y-2 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <div className="font-black uppercase tracking-tight flex items-center gap-1.5">
                        <AlertTriangle size={15} className="text-amber-600" />
                        <span>Urencontrole & Aandachtspunten Week {selectedManagerWeek}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowComplianceDetails(false)}
                        className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                      >
                        ✕ Sluiten
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {overtimeList.length > 0 && (
                        <div className="bg-white p-2.5 rounded-xl border border-rose-200">
                          <div className="font-black text-rose-800 uppercase text-[11px] mb-1">
                            ⚠️ Overwerk (&gt;45u): {overtimeList.length} medewerkers
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {overtimeList.map(({ emp, hours, excessHours }) => (
                              <span key={emp.id} className="text-[11px] bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg text-rose-900 font-bold">
                                {emp.name}: <strong>{hours}u</strong> (+{excessHours}u)
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {underhoursVastList.length > 0 && (
                        <div className="bg-white p-2.5 rounded-xl border border-amber-200">
                          <div className="font-black text-amber-800 uppercase text-[11px] mb-1">
                            ⚠️ Vaste krachten onder contractnorm (&lt;42u): {underhoursVastList.length}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {underhoursVastList.map(({ emp, hours, shortageHours }) => (
                              <span key={emp.id} className="text-[11px] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg text-amber-900 font-bold">
                                {emp.name}: <strong>{hours}u</strong> / 42u (-{shortageHours}u)
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Collapsible Scheduled Drawer */}
                {showPlanningScheduledDrawer && (
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 animate-in fade-in">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <h4 className="text-xs font-black uppercase text-slate-800 tracking-tight">
                        Overzicht Ingepland vs Niet Ingepland (Week {selectedManagerWeek})
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowPlanningScheduledDrawer(false)}
                        className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        ✕ Sluiten
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-xl border border-emerald-200">
                        <div className="font-black uppercase text-emerald-800 text-[11px] mb-2 flex items-center justify-between">
                          <span>✅ Ingepland ({scheduledStaff.length})</span>
                          <span className="text-[10px] text-emerald-700">{currentWeekShifts.length} shiften</span>
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-1 divide-y divide-slate-100">
                          {scheduledStaff.map((emp) => {
                            const empHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, shifts);
                            return (
                              <div key={emp.id} className="pt-1 flex items-center justify-between">
                                <span className="font-bold text-slate-800 truncate">{emp.name}</span>
                                <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded text-[10px]">
                                  {empHours}u
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-amber-200">
                        <div className="font-black uppercase text-amber-800 text-[11px] mb-2">
                          ⏳ Nog Niet Ingepland ({unscheduledStaff.length})
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-1 divide-y divide-slate-100">
                          {unscheduledStaff.map((emp) => (
                            <div key={emp.id} className="pt-1 flex items-center justify-between">
                              <span className="font-bold text-slate-700 truncate">{emp.name} ({emp.statuut})</span>
                              <button
                                type="button"
                                onClick={() => handleOpenAddShift(emp.id, 4)}
                                className="px-2 py-0.5 bg-orange-500 hover:bg-orange-600 text-white rounded text-[10px] font-black uppercase"
                              >
                                + Plan In
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 🔁 CONTINUÏTEIT IN DE BEZETTING: Vorige week gewerkt op dezelfde dag én nu beschikbaar */}
          {(() => {
            const weekContinuity = getAllWeekContinuityMatches(selectedManagerWeek, employees, shifts, availabilities);
            const { pendingMatches, scheduledMatches } = weekContinuity;
            const previousWk = selectedManagerWeek - 1;

            if (pendingMatches.length === 0 && scheduledMatches.length === 0) {
              return null;
            }

            const handleBatchPlanAllContinuity = () => {
              const newShifts: Shift[] = pendingMatches.map(m => ({
                id: `shift_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                employeeId: m.employeeId,
                day: m.day,
                startTime: m.previousShift.startTime,
                endTime: m.previousShift.endTime,
                department: m.previousShift.department || (m.employee.department === 'keuken' ? 'keuken' : 'zaal'),
                role: m.previousShift.role,
                weekNumber: selectedManagerWeek,
                status: 'draft' as const,
                acknowledged: false,
                notes: m.previousShift.notes ? `${m.previousShift.notes} (Continuïteit W${m.previousWeekNumber})` : `Continuïteit uit Week ${m.previousWeekNumber}`
              }));

              if (onBatchUpdateShifts) {
                onBatchUpdateShifts([...shifts, ...newShifts], `${newShifts.length} continuïteits-diensten ingepland voor Week ${selectedManagerWeek}`);
              } else {
                newShifts.forEach(s => onAddShift(s));
              }

              setSixWeeksSuccessMsg(`⚡ Alle ${newShifts.length} continuïteits-shiften succesvol ingepland voor Week ${selectedManagerWeek}!`);
              setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
            };

            return (
              <div className="bg-gradient-to-r from-indigo-50/90 via-purple-50/80 to-sky-50/90 rounded-3xl border-2 border-indigo-200 p-4 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs shrink-0">
                      <Repeat size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-xs font-black uppercase tracking-tight text-indigo-950">
                          Continuïteit in de Bezetting (Week {selectedManagerWeek} vs Week {previousWk})
                        </h4>
                        {pendingMatches.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-indigo-600 text-white shadow-2xs animate-pulse">
                            {pendingMatches.length} kandidaat{pendingMatches.length > 1 ? 'en' : ''} beschikbaar
                          </span>
                        )}
                        {scheduledMatches.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-300">
                            ✓ {scheduledMatches.length} reeds ingepland
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-indigo-900/80 font-medium">
                        Onderstaande medewerkers werkten <strong>vorige week (Week {previousWk})</strong> op deze dag én hebben voor deze week opgegeven dat ze <strong>beschikbaar zijn</strong>.
                      </p>
                    </div>
                  </div>

                  {pendingMatches.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBatchPlanAllContinuity}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1.5 shadow-md transition active:scale-95 cursor-pointer shrink-0 self-start sm:self-auto"
                      title="Plan alle beschikbare continuïteits-kandidaten in één klik in met de uren van vorige week"
                    >
                      <Zap size={14} className="text-amber-300 fill-amber-300" />
                      <span>Plan alles in (⚡ {pendingMatches.length})</span>
                    </button>
                  )}
                </div>

                {/* Lijst van continuïteitsmatches per dag */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 pt-1">
                  {pendingMatches.map(m => {
                    const dayName = DAYS_OF_WEEK[m.day];
                    const dayDateInfo = getDayDateInfo(selectedManagerWeek, m.day);

                    return (
                      <div
                        key={`${m.employeeId}_${m.day}`}
                        className="bg-white/95 rounded-2xl border-2 border-indigo-200 p-2.5 shadow-2xs hover:border-indigo-400 hover:shadow-xs transition flex flex-col justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-900 bg-indigo-100 px-2 py-0.5 rounded-md border border-indigo-200">
                              {dayName} ({dayDateInfo.shortDate})
                            </span>
                            <span className="text-[9px] font-bold text-slate-500">
                              W{m.previousWeekNumber} ➔ W{m.currentWeekNumber}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 pt-0.5">
                            <div 
                              className="w-7 h-7 rounded-lg text-white font-black text-[11px] flex items-center justify-center shrink-0 shadow-2xs"
                              style={{ backgroundColor: m.employee.color }}
                            >
                              {m.employee.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-900 truncate">
                                {m.employee.name}
                              </div>
                              <div className="text-[10px] font-bold text-slate-500 truncate">
                                {m.employee.statuut} • {m.employee.department === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
                              </div>
                            </div>
                          </div>

                          <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-200 text-[10px] space-y-0.5 mt-1">
                            <div className="font-bold text-slate-700 flex items-center justify-between">
                              <span>Vorige week:</span>
                              <span className="font-black text-indigo-950">{m.previousShift.startTime} - {m.previousShift.endTime}</span>
                            </div>
                            <div className="font-bold text-emerald-800 flex items-center justify-between">
                              <span>Nu beschikbaar:</span>
                              <span className="font-black">{m.currentAvailabilityHours || 'Gehele dag'}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedShift({
                              isNew: true,
                              employeeId: m.employeeId,
                              day: m.day,
                              startTime: m.previousShift.startTime,
                              endTime: m.previousShift.endTime,
                              department: m.previousShift.department || (m.employee.department === 'keuken' ? 'keuken' : 'zaal'),
                              role: m.previousShift.role,
                              weekNumber: selectedManagerWeek,
                              status: 'draft',
                              acknowledged: false,
                              notes: m.previousShift.notes ? `${m.previousShift.notes} (Continuïteit W${m.previousWeekNumber})` : `Continuïteit uit Week ${m.previousWeekNumber}`
                            });
                            setShowShiftModal(true);
                          }}
                          className="w-full py-1.5 bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-900 border border-indigo-300 rounded-xl text-[10.5px] font-black uppercase tracking-tight flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer shadow-2xs"
                          title={`Plan ${m.employee.name} direct in voor ${dayName}`}
                        >
                          <Zap size={11} className="text-amber-500 fill-amber-500" />
                          <span>Plan {m.employee.name} in</span>
                        </button>
                      </div>
                    );
                  })}

                  {scheduledMatches.map(m => {
                    const dayName = DAYS_OF_WEEK[m.day];
                    return (
                      <div
                        key={`scheduled_${m.employeeId}_${m.day}`}
                        className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-emerald-700 font-black text-sm">✓</span>
                          <div className="min-w-0">
                            <div className="text-[11px] font-black text-slate-800 truncate">
                              {m.employee.name} ({dayName})
                            </div>
                            <div className="text-[9.5px] font-bold text-emerald-850 truncate">
                              Continuïteit behouden ({m.alreadyScheduledShift?.startTime} - {m.alreadyScheduledShift?.endTime})
                            </div>
                          </div>
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300 shrink-0">
                          Ingepland
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* 📱 SMARTPHONE DAG-PER-DAG PLANNING KAARTEN (< md) */}
          <div className="md:hidden space-y-3">
            <div className="flex items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-2xl border border-orange-100 shadow-2xs">
              <div className="text-xs font-black text-slate-800">
                {DAYS_OF_WEEK[mobilePlanningDayIdx]} • {getDayDateInfo(selectedManagerWeek, mobilePlanningDayIdx).shortDate}
              </div>
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMobilePlanningMode('cards')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                    mobilePlanningMode === 'cards' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Dagkaarten
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePlanningMode('table')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                    mobilePlanningMode === 'table' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Tabel
                </button>
              </div>
            </div>

            {mobilePlanningMode === 'cards' && (() => {
              const dayIdx = mobilePlanningDayIdx;
              const dayInfo = getDayDateInfo(selectedManagerWeek, dayIdx);
              const dayScheduledShifts = shifts
                .filter(s =>
                  (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
                  s.day === dayIdx &&
                  !s.isOpenShift &&
                  s.employeeId !== 'open_shift'
                )
                .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
              const dayOpenShifts = shifts.filter(s =>
                (s.isOpenShift || s.employeeId === 'open_shift') &&
                s.day === dayIdx &&
                (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek
              );
              const scheduledIdsOnDay = new Set(dayScheduledShifts.map(s => s.employeeId));
              const unscheduledAvailableOnDay = deptEmployees.filter(emp => !scheduledIdsOnDay.has(emp.id));

              return (
                <div className="space-y-3">
                  {/* 7-day selector strip */}
                  <div className="grid grid-cols-7 gap-1 bg-white p-1.5 rounded-2xl border border-orange-200 shadow-xs">
                    {DAYS_SHORT_NL.map((dShort, idx) => {
                      const count = shifts.filter(
                        s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && s.day === idx
                      ).length;
                      const isSel = mobilePlanningDayIdx === idx;
                      return (
                        <button
                          key={dShort}
                          type="button"
                          onClick={() => setMobilePlanningDayIdx(idx)}
                          className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center min-h-[52px] transition cursor-pointer ${
                            isSel ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-700 hover:bg-orange-50'
                          }`}
                        >
                          <span className="text-[10px] font-black uppercase leading-none">{dShort}</span>
                          <span className={`text-[9px] font-bold mt-0.5 ${isSel ? 'text-orange-100' : 'text-slate-400'}`}>
                            {getDayDateInfo(selectedManagerWeek, idx).shortDate.split(' ')[0]}
                          </span>
                          <span className={`text-[9px] font-black mt-0.5 px-1.5 rounded-full tabular-nums ${
                            isSel ? 'bg-white/25 text-white' : count > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick action header for selected day */}
                  <div className="flex items-center justify-between gap-2 bg-orange-50/90 border border-orange-200 rounded-2xl px-3.5 py-2.5">
                    <div>
                      <div className="text-xs font-black text-slate-900">
                        {DAYS_OF_WEEK[dayIdx]} {dayInfo.shortDate}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600">
                        {dayScheduledShifts.length} ingepland • {dayOpenShifts.length} open
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShiftValidationError(null);
                        setSelectedShift({
                          isNew: true,
                          weekNumber: selectedManagerWeek,
                          day: dayIdx,
                          department: 'zaal',
                          employeeId: deptEmployees[0]?.id || '',
                          startTime: dayIdx === 6 ? '11:00' : '17:00',
                          endTime: 'Sluit',
                          status: 'published',
                          acknowledged: false
                        });
                        setShowShiftModal(true);
                      }}
                      className="min-h-[40px] px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs rounded-xl shadow-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Plus size={14} />
                      <span>Shift Toevoegen</span>
                    </button>
                  </div>

                  {/* Open shifts on this day */}
                  {dayOpenShifts.length > 0 && (
                    <div className="space-y-2">
                      {dayOpenShifts.map(sh => (
                        <div
                          key={`mob_open_${sh.id}`}
                          onClick={() => handleOpenEditShift(sh)}
                          className="p-3.5 rounded-2xl border-2 border-amber-400 bg-amber-50 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] font-black uppercase bg-amber-500 text-white px-2 py-0.5 rounded-md">
                              Open Dienst
                            </span>
                            <div className="text-sm font-black text-amber-950 mt-1 tabular-nums">
                              {sh.startTime} - {sh.endTime}
                            </div>
                          </div>
                          <span className="text-xs font-bold text-amber-800">Bewerk →</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Scheduled shifts cards */}
                  <div className="space-y-2.5">
                    {dayScheduledShifts.length === 0 ? (
                      <div className="bg-white rounded-2xl border-2 border-dashed border-orange-200 p-5 text-center text-xs text-slate-500">
                        Nog geen medewerkers ingepland op {DAYS_OF_WEEK[dayIdx]}. Kies hieronder iemand om direct in te plannen.
                      </div>
                    ) : (
                      dayScheduledShifts.map(sh => {
                        const emp = employees.find(e => e.id === sh.employeeId);
                        if (!emp) return null;
                        const isDraft = sh.status === 'draft';
                        return (
                          <div
                            key={`mob_sh_${sh.id}`}
                            className={`p-3.5 rounded-2xl border-2 space-y-2.5 shadow-2xs ${
                              isDraft
                                ? 'bg-rose-50/70 border-rose-300 border-dashed'
                                : sh.acknowledged
                                ? 'bg-white border-emerald-300'
                                : 'bg-white border-amber-300'
                            }`}
                          >
                            <div
                              onClick={() => handleOpenEditShift(sh)}
                              className="flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div
                                  className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center font-black text-xs text-white uppercase shrink-0"
                                  style={{ backgroundColor: emp.color }}
                                >
                                  {emp.avatarUrl ? (
                                    <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                                  ) : (
                                    emp.name.split(' ').map(n => n[0]).join('')
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-black text-slate-900 truncate">{emp.name}</div>
                                  <div className="text-xs font-bold text-slate-600 tabular-nums">
                                    {sh.startTime} - {sh.endTime} • {sh.department === 'keuken' ? 'Keuken' : 'Zaal'}
                                  </div>
                                </div>
                              </div>

                              <span
                                className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase shrink-0 ${
                                  isDraft
                                    ? 'bg-slate-200 text-slate-700'
                                    : sh.acknowledged
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                                }`}
                              >
                                {isDraft ? 'Ontwerp' : sh.acknowledged ? '✓ Bevestigd' : 'Wacht'}
                              </span>
                            </div>

                            {sh.notes && (
                              <p className="text-[11px] italic text-slate-500 bg-slate-50 px-2.5 py-1.5 rounded-xl">
                                "{sh.notes}"
                              </p>
                            )}

                            {/* Visible touch action buttons */}
                            <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => handleOpenEditShift(sh)}
                                className="flex-1 min-h-[40px] px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Edit size={13} />
                                <span>Bewerk</span>
                              </button>

                              {!isDraft && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newAck = !sh.acknowledged;
                                    if (onAcknowledgeShift) {
                                      onAcknowledgeShift(sh.id, newAck, 'Hans Stevens (Beheerder)');
                                    } else {
                                      onUpdateShift({
                                        ...sh,
                                        acknowledged: newAck,
                                        acknowledgedBy: newAck ? 'Hans Stevens (Beheerder)' : undefined,
                                        acknowledgedAt: newAck ? Date.now() : undefined
                                      });
                                    }
                                  }}
                                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                                    sh.acknowledged
                                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                      : 'bg-emerald-600 text-white'
                                  }`}
                                >
                                  {sh.acknowledged ? 'Gezien ✓' : 'Bevestig'}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleSendSingleShiftReminder(sh)}
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center cursor-pointer"
                                title="Stuur shift-herinnering"
                              >
                                <Bell size={14} />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteShift(sh.id);
                                  setSixWeeksSuccessMsg(`Dienst verwijderd voor ${emp.name}`);
                                  setTimeout(() => setSixWeeksSuccessMsg(null), 3000);
                                }}
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center justify-center cursor-pointer"
                                title="Wis dienst"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Available / Unscheduled Staff on this day */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
                    <div className="text-xs font-black uppercase text-slate-700">
                      Nog in te plannen op {DAYS_OF_WEEK[dayIdx]} ({unscheduledAvailableOnDay.length})
                    </div>
                    <div className="space-y-2">
                      {unscheduledAvailableOnDay.map(emp => {
                        const effAvail = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                        const dayAvail = effAvail.availability?.days.find(d => d.day === dayIdx);
                        const isAvail = dayAvail?.status === 'available' || dayAvail?.status === 'preferred';
                        const isPref = dayAvail?.status === 'preferred';
                        const isUnavail = dayAvail?.status === 'unavailable';
                        const empWeekHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, shifts);

                        return (
                          <div
                            key={`mob_unsched_${emp.id}`}
                            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                              isPref
                                ? 'bg-amber-50/70 border-amber-200'
                                : isAvail
                                ? 'bg-emerald-50/60 border-emerald-200'
                                : isUnavail
                                ? 'bg-slate-50 border-slate-200 opacity-70'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-900 truncate">
                                {emp.name}{' '}
                                <span className="font-semibold text-slate-500">({empWeekHours}u/w)</span>
                              </div>
                              <div className="text-[11px] font-bold">
                                {isPref ? (
                                  <span className="text-amber-800">
                                    ⭐ Voorkeur ({dayAvail?.startTime || 'Open'} - {dayAvail?.endTime || 'Sluit'})
                                  </span>
                                ) : isAvail ? (
                                  <span className="text-emerald-700">
                                    ✓ Beschikbaar ({dayAvail?.startTime || 'Open'} - {dayAvail?.endTime || 'Sluit'})
                                  </span>
                                ) : isUnavail ? (
                                  <span className="text-rose-700">✕ Niet beschikbaar</span>
                                ) : (
                                  <span className="text-slate-400">Geen opgave</span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleOpenAddShift(emp.id, dayIdx)}
                              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase shrink-0 cursor-pointer"
                            >
                              + Plan in
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Grid view - Vibrant Palette Style with Sticky Column (Names) and Sticky Row (Days) */}
          <div className={`${mobilePlanningMode === 'table' ? 'flex' : 'hidden md:flex'} bg-white rounded-3xl shadow-md border-2 border-orange-100 overflow-hidden flex-col`}>
            <div className="overflow-auto max-h-[75vh] relative">
              <table className="min-w-full table-fixed border-separate border-spacing-0">
                <thead className="sticky top-0 z-20 bg-orange-50 shadow-xs">
                  <tr>
                    <th className="sticky left-0 top-0 z-30 w-52 min-w-[210px] max-w-[210px] px-4 py-3.5 text-left text-xs font-black text-slate-700 uppercase tracking-wider bg-orange-50 border-b-2 border-r-2 border-orange-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)]">
                      <div className="flex items-center justify-between">
                        <span>Medewerker ({isZaal ? 'Zaal' : 'Keuken'})</span>
                        <span className="text-[9px] font-black text-orange-700 bg-orange-200/80 px-1.5 py-0.5 rounded-md normal-case">
                          📌
                        </span>
                      </div>
                    </th>
                    {DAYS_OF_WEEK.map((day, dIdx) => {
                      const dayDateInfo = getDayDateInfo(selectedManagerWeek, dIdx);
                      const isSpecial = selectedManagerWeek === SPECIAL_DAYS_WEEK_NUMBER;
                      const specialDay = isSpecial ? SPECIAL_DAYS_LIST[dIdx] : null;
                      const dayHeaderName = specialDay ? specialDay.title : day;
                      const eveningTarget = dIdx <= 1 ? 4 : dIdx <= 3 ? 5 : 7;
                      const dayContinuityCandidates = getDayContinuityCandidates(
                        dIdx,
                        selectedManagerWeek,
                        employees,
                        shifts,
                        availabilities
                      ).filter(c => !c.isAlreadyScheduledThisWeek);

                      return (
                        <th key={day} className={`px-3 py-3 text-left text-xs font-black text-slate-700 uppercase tracking-wider border-b-2 border-r-2 min-w-[145px] ${
                          isSpecial ? 'bg-amber-50/95 border-amber-300' : 'bg-orange-50/90 border-orange-200'
                        }`}>
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <button
                              type="button"
                              onClick={() => {
                                setPlanningSort(prev => prev === dIdx ? 'name' : dIdx);
                              }}
                              className={`font-black text-xs tracking-tight transition cursor-pointer flex items-center gap-1 text-left ${
                                planningSort === dIdx ? 'text-orange-700 font-black underline decoration-2' : 'text-slate-800 hover:text-orange-600'
                              }`}
                              title={`Sorteer personeel op ${day}: Vaste medewerkers bovenaan, dan tot sluit/hulpsluit, dan flexi's en studenten`}
                            >
                              <span>{dayHeaderName}</span>
                              {planningSort === dIdx && (
                                <span className="text-[8.5px] bg-orange-600 text-white px-1 py-0.2 rounded font-black no-underline">
                                  Sorteer ▼
                                </span>
                              )}
                            </button>
                            <span className={`text-[11px] font-black px-2 py-0.5 rounded-lg shadow-2xs border ${
                              isSpecial 
                                ? 'bg-amber-200 text-amber-950 border-amber-300' 
                                : 'bg-orange-200/90 text-orange-950 border-orange-300'
                            }`}>
                              {dayDateInfo.shortDate}
                            </span>
                          </div>
                          {planningSort === dIdx && (
                            <div className="text-[8px] font-black text-orange-800 uppercase tracking-tight bg-orange-100/90 border border-orange-200 px-1.5 py-0.5 rounded mb-1">
                              Vast ➔ Sluit/Hulp ➔ Flexi ➔ Student
                            </div>
                          )}
                          <div className="text-[9px] font-bold normal-case mt-0.5 flex flex-wrap items-center justify-between gap-1">
                            {specialDay?.closingNote ? (
                              <span className="text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded font-black">
                                ⚠️ {specialDay.closingNote}
                              </span>
                            ) : specialDay?.formNotes ? (
                              <span className="text-amber-800 font-semibold">
                                {specialDay.formNotes}
                              </span>
                            ) : (
                              <span className="text-slate-500 font-semibold">
                                2 overdag • {eveningTarget} avond
                              </span>
                            )}

                            {dayContinuityCandidates.length > 0 && (
                              <span 
                                className="inline-flex items-center gap-1 text-[8.5px] font-black px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-950 border border-indigo-300 shadow-2xs cursor-help"
                                title={`Continuïteits-kandidaten voor ${day} (stonden vorige week op deze dag en zijn nu beschikbaar):\n${dayContinuityCandidates.map(c => `• ${employees.find(e => e.id === c.employeeId)?.name}: werkte W${c.previousWeekNumber} (${c.previousShift.startTime} - ${c.previousShift.endTime})`).join('\n')}`}
                              >
                                <Repeat size={8} className="text-indigo-700" />
                                <span>{dayContinuityCandidates.length} continuïteit</span>
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {/* RIJ: OPENSTAANDE SHIFTEN WAAR MEDEWERKERS ZICHZELF KUNNEN INVULLEN */}
                  <tr className="bg-amber-50/60 hover:bg-amber-100/40 transition-colors border-b-2 border-amber-300">
                    {/* Sticky Column: Open Diensten Badge */}
                    <td className="sticky left-0 z-10 w-52 min-w-[210px] max-w-[210px] px-4 py-3.5 whitespace-nowrap bg-amber-100/95 border-r-2 border-b-2 border-amber-300 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)]">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-sm shadow-xs shrink-0 ring-2 ring-amber-300">
                          📢
                        </div>
                        <div className="truncate">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-black text-amber-950 uppercase tracking-tight">Open Shiften</span>
                            <span className="text-[9px] bg-amber-300 text-amber-950 font-black px-1.5 py-0.2 rounded-full uppercase">Zelf invullen</span>
                          </div>
                          <div className="text-[10px] font-bold text-amber-800 truncate">
                            Medewerkers plannen zichzelf in
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Day Columns */}
                    {DAYS_OF_WEEK.map((day, dayIdx) => {
                      const dayOpenShifts = shifts.filter(s =>
                        (s.isOpenShift || s.employeeId === 'open_shift') &&
                        s.day === dayIdx &&
                        (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
                        (s.department === (isZaal ? 'zaal' : 'keuken') || !s.department)
                      );

                      return (
                        <td key={`open-col-${dayIdx}`} className="px-2 py-2.5 border-r border-b border-amber-200 align-top bg-amber-50/30 min-w-[135px]">
                          <div className="space-y-1.5 min-h-[64px] flex flex-col justify-start">
                            {dayOpenShifts.map((sh) => {
                              const swap = swapRequests.find(r => r.shiftId === sh.id);
                              const candidatesCount = swap?.candidates?.length || 0;
                              const assignedEmp = sh.employeeId && sh.employeeId !== 'open_shift' ? employees.find(e => e.id === sh.employeeId) : null;

                              return (
                                <div
                                  key={sh.id}
                                  onClick={() => handleOpenEditShift(sh)}
                                  className="p-2 rounded-xl text-left border-2 border-amber-400 bg-amber-100/80 hover:bg-amber-200/90 hover:border-amber-500 shadow-xs cursor-pointer transition relative group/openshift"
                                  title="Klik om deze openstaande shift te bewerken of toe te wijzen"
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-black text-amber-950 flex items-center gap-1">
                                      <Clock size={11} className="text-amber-700 shrink-0" />
                                      {sh.startTime} - {sh.endTime}
                                    </span>
                                    <span className="text-[9px] px-1.5 py-0.2 font-black uppercase rounded bg-amber-500 text-white shadow-2xs">
                                      Open
                                    </span>
                                  </div>

                                  <div className="flex items-center justify-between text-[10px] font-bold text-amber-900 mt-1">
                                    <span className="truncate max-w-[85px]">
                                      {assignedEmp ? `${assignedEmp.name.split(' ')[0]}` : 'Open (iedereen)'}
                                    </span>
                                    <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
                                      candidatesCount > 0 ? 'bg-emerald-200 text-emerald-950' : 'bg-amber-200/80 text-amber-900'
                                    }`}>
                                      {candidatesCount > 0 ? `👥 ${candidatesCount}` : '⏳ Open'}
                                    </span>
                                  </div>

                                  {sh.notes && (
                                    <p className="text-[9.5px] italic text-amber-800 line-clamp-1 mt-0.5">
                                      {sh.notes}
                                    </p>
                                  )}
                                </div>
                              );
                            })}

                            <button
                              type="button"
                              onClick={() => {
                                setShiftValidationError(null);
                                setSelectedShift({
                                  isNew: true,
                                  weekNumber: selectedManagerWeek,
                                  day: dayIdx,
                                  department: isZaal ? 'zaal' : 'keuken',
                                  isOpenShift: true,
                                  employeeId: 'open_shift',
                                  status: 'published',
                                  startTime: '17:00',
                                  endTime: '01:00',
                                  notes: 'Openstaande shift: wie kan er inspringen? Schrijf je direct in!'
                                });
                                setShowShiftModal(true);
                              }}
                              className="w-full py-1 px-2 rounded-xl text-[10px] font-black uppercase tracking-tight text-amber-800 hover:text-amber-950 bg-amber-100/70 hover:bg-amber-200 border border-dashed border-amber-300 transition flex items-center justify-center gap-1 cursor-pointer active:scale-95 mt-auto"
                              title={`Nieuwe openstaande shift openzetten voor ${day}`}
                            >
                              <Plus size={11} className="stroke-[3]" />
                              <span>+ Open Dienst</span>
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {deptEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-xs font-bold text-slate-500 uppercase border-b border-orange-100">
                        <div className="space-y-1.5">
                          <p>
                            {planningScheduledFilter === 'available'
                              ? `Geen personeelsleden gevonden met openstaande beschikbaarheid voor Week ${selectedManagerWeek} in afdeling ${isZaal ? 'Zaal' : 'Keuken'}.`
                              : `Geen medewerkers gevonden in afdeling ${isZaal ? 'Zaal' : 'Keuken'} met de geselecteerde filters.`}
                          </p>
                          {planningScheduledFilter !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setPlanningScheduledFilter('all')}
                              className="px-3 py-1 bg-orange-100 hover:bg-orange-200 text-orange-900 rounded-lg text-xs font-black uppercase tracking-tight cursor-pointer transition"
                            >
                              Toon Alle Medewerkers
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    deptEmployees.map((emp) => {
                      const empHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, shifts);
                      const compliance = checkWeeklyHoursCompliance(emp, empHours);
                      const { isOvertime, isVastUnderhours, isVastOptimal, excessHours, shortageHours } = compliance;

                      return (
                      <tr 
                        key={emp.id} 
                        className={`transition-colors group ${
                          isOvertime 
                            ? 'bg-rose-50/25 hover:bg-rose-100/35' 
                            : isVastUnderhours 
                              ? 'bg-amber-50/20 hover:bg-amber-100/30' 
                              : 'hover:bg-orange-50/20'
                        }`}
                      >
                        {/* Employee Info Column - Sticky */}
                        <td className={`sticky left-0 z-10 w-52 min-w-[210px] max-w-[210px] px-3.5 py-3.5 whitespace-nowrap border-r-2 border-b border-orange-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] transition-colors ${
                          isOvertime
                            ? 'bg-rose-50/95 group-hover:bg-rose-100/95 border-l-4 border-l-rose-500'
                            : isVastUnderhours
                              ? 'bg-amber-50/90 group-hover:bg-amber-100/90 border-l-4 border-l-amber-500'
                              : 'bg-white group-hover:bg-orange-50/90'
                        }`}>
                          <div className="flex items-center space-x-2.5">
                            <div 
                              className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shadow-sm text-white uppercase ring-2 ring-orange-200 border border-white shrink-0"
                              style={{ backgroundColor: emp.color }}
                            >
                              {emp.avatarUrl ? (
                                <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                              ) : (
                                emp.name.split(' ').map(n => n[0]).join('')
                              )}
                            </div>
                            <div className="truncate flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <div className="text-xs font-black text-slate-800 truncate" title={emp.name}>{emp.name}</div>
                                <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-md shrink-0 ${
                                  isOvertime
                                    ? 'bg-rose-200 text-rose-950 font-black'
                                    : isVastUnderhours
                                      ? 'bg-amber-200 text-amber-950 font-black'
                                      : isVastOptimal
                                        ? 'bg-emerald-100 text-emerald-900 font-extrabold'
                                        : 'bg-slate-100 text-slate-700'
                                }`}>
                                  {empHours}u
                                </span>
                              </div>
                              <div className="flex items-center justify-between text-[10px] mt-0.5 gap-1">
                                <span className="font-black text-orange-600 uppercase tracking-wide truncate">
                                  {emp.statuut} ({emp.experience})
                                </span>
                                {(() => {
                                  const count = shifts.filter(s => s.employeeId === emp.id && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek).length;
                                  return count > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 shrink-0">
                                      <Check size={9} className="stroke-[3.5]" />
                                      <span>{count} {count === 1 ? 'shift' : 'shifts'}</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.2 rounded-md bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                                      <span>⏳ 0 shifts</span>
                                    </span>
                                  );
                                })()}
                              </div>

                              {/* Visuele Waarschuwing Overwerk (> 45u) */}
                              {isOvertime && (
                                <div 
                                  className="mt-1 px-1.5 py-0.5 rounded-lg bg-rose-100 text-rose-950 border border-rose-400 flex items-center gap-1 font-black text-[9.5px] shadow-2xs animate-pulse"
                                  title={`⚠️ OVERWERK WAARSCHUWING: ${emp.name} heeft al ${empHours}u ingepland in week ${selectedManagerWeek}! Limiet is 45u om overwerk te voorkomen (+${excessHours}u overwerk).`}
                                >
                                  <AlertTriangle size={11} className="shrink-0 text-rose-600" />
                                  <span className="truncate">&gt;45u: Overwerk! (+{excessHours}u)</span>
                                </div>
                              )}

                              {/* Visuele Waarschuwing Vaste Kracht Onder Contractnorm (< 42u) */}
                              {isVastUnderhours && (
                                <div 
                                  className="mt-1 px-1.5 py-0.5 rounded-lg bg-amber-100 text-amber-950 border border-amber-400 flex items-center gap-1 font-black text-[9.5px] shadow-2xs"
                                  title={`⚠️ CONTRACTNORM WAARSCHUWING: ${emp.name} is een vaste kracht maar geraakt niet aan 42u/week (${empHours}u ingepland, tekort van ${shortageHours}u).`}
                                >
                                  <CircleAlert size={11} className="shrink-0 text-amber-700" />
                                  <span className="truncate">&lt;42u: Tekort van {shortageHours}u</span>
                                </div>
                              )}

                              {/* Vaste Kracht Optimaal Bereikt (42u - 45u) */}
                              {isVastOptimal && (
                                <div 
                                  className="mt-1 px-1.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-300 flex items-center gap-1 font-bold text-[9.5px]"
                                  title={`✓ ${emp.name} zit met ${empHours}u mooi op contractnorm (42-45u/week).`}
                                >
                                  <Check size={10} className="shrink-0 text-emerald-600 stroke-[3]" />
                                  <span className="truncate">✓ Op norm (42-45u)</span>
                                </div>
                              )}

                              {/* Niet-vast personeel binnen normale uren */}
                              {!isOvertime && emp.statuut !== 'Vast' && (
                                <div className="mt-0.5 text-[9.5px] font-semibold text-slate-500 flex items-center gap-1">
                                  <Clock size={9} className="shrink-0 text-slate-400" />
                                  <span>{empHours}u deze week</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Days columns */}
                        {DAYS_OF_WEEK.map((day, dayIdx) => {
                          const dayShifts = shifts.filter(s => 
                            s.employeeId === emp.id && 
                            s.day === dayIdx &&
                            (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek
                          );
                          const empAvailResult = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                          const empDayAvail = empAvailResult.availability?.days.find(d => d.day === dayIdx);
                          const continuity = getContinuityInfo(emp, dayIdx, selectedManagerWeek, shifts, availabilities);
                          return (
                            <td key={dayIdx} className="px-2 py-3 border-r border-b border-orange-100 align-top min-h-[96px] min-w-[135px]">
                            <div className="space-y-2 min-h-[64px] flex flex-col justify-start">
                              {dayShifts.map((sh) => {
                                const candidatesCount = swapRequests.find(r => r.shiftId === sh.id)?.candidates?.length || 0;
                                const isConfirmed = sh.acknowledged;
                                const isCancelled = sh.status === 'draft';
                                const cardColorStyle = isCancelled
                                  ? 'border-2 border-dashed border-red-300 bg-rose-50/90 text-red-700'
                                  : isConfirmed
                                  ? 'border-2 border-emerald-300 bg-emerald-50 text-emerald-950 shadow-2xs'
                                  : 'border-2 border-amber-300 bg-amber-50 text-amber-950 shadow-2xs';

                                return (
                                <div
                                  key={sh.id}
                                  onClick={() => handleOpenEditShift(sh)}
                                  className={`p-2.5 rounded-2xl text-left border cursor-pointer transition relative group/shift hover:shadow-md ${cardColorStyle} ${
                                    sh.isOpenShift ? 'ring-2 ring-amber-400' : ''
                                  }`}
                                >
                                  {/* Shift times and quick action buttons */}
                                  <div className="flex items-center justify-between gap-1">
                                    <span className={`text-xs font-black flex items-center gap-1 ${isCancelled ? 'text-red-600 line-through' : 'text-slate-900'}`}>
                                      <Clock size={11} className={`inline opacity-70 ${isCancelled ? 'text-red-500' : 'text-slate-600'}`} />
                                      {sh.startTime} - {sh.endTime}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {/* 1-Click Shift-Herinnering Knop */}
                                      {!sh.isOpenShift && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleSendSingleShiftReminder(sh);
                                          }}
                                          className={`p-0.5 rounded transition cursor-pointer ${
                                            sh.lastReminderSentAt
                                              ? 'text-amber-800 bg-amber-100 hover:bg-amber-200 ring-1 ring-amber-300'
                                              : 'opacity-100 sm:opacity-0 sm:group-hover/shift:opacity-100 hover:bg-amber-100 text-amber-700'
                                          }`}
                                          title={sh.lastReminderSentAt 
                                            ? `Herinnering verstuurd om ${new Date(sh.lastReminderSentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Klik om opnieuw te sturen.` 
                                            : `Stuur met 1 klik een shift-herinnering naar ${emp.name} ter voorbereiding op de werkdag`
                                          }
                                        >
                                          <Bell size={11} className={sh.lastReminderSentAt ? 'fill-amber-600 text-amber-700' : 'stroke-[2.5]'} />
                                        </button>
                                      )}
                                      {onOpenShiftForSwap && !sh.isOpenShift && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            onOpenShiftForSwap(sh.id, sh.notes || 'Openstaande dienst: wie kan er inspringen?');
                                            setSixWeeksSuccessMsg(`📢 Dienst op ${DAYS_OF_WEEK[sh.day]} opengesteld voor intekening op het Ruilbord!`);
                                            setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
                                          }}
                                          className="opacity-100 sm:opacity-0 sm:group-hover/shift:opacity-100 p-0.5 hover:bg-amber-200 text-amber-800 rounded transition cursor-pointer"
                                          title="Stel deze dienst direct open voor intekening op het Ruilbord"
                                        >
                                          <Megaphone size={11} className="stroke-[2.5]" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onDeleteShift(sh.id);
                                          setSixWeeksSuccessMsg(`Dienst verwijderd voor ${emp.name}`);
                                          setTimeout(() => setSixWeeksSuccessMsg(null), 3000);
                                        }}
                                        className="opacity-100 sm:opacity-0 sm:group-hover/shift:opacity-100 p-0.5 hover:bg-rose-200 text-rose-700 rounded transition cursor-pointer"
                                        title="Dienst direct wissen"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Visuele Status Indicator Chip: 'Open', 'Ontwerp', 'Gepubliceerd' */}
                                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                    {sh.isOpenShift ? (
                                      <span 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveSubTab('verzoeken');
                                        }}
                                        className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 shadow-2xs transition cursor-pointer"
                                        title="Openstaande dienst op het ruilbord. Klik om kandidaten te bekijken."
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                        <span>Open</span>
                                        {candidatesCount > 0 ? (
                                          <span className="text-[8px] bg-amber-200 text-amber-900 px-1 py-0.2 rounded font-extrabold ml-0.5">
                                            {candidatesCount} kand.
                                          </span>
                                        ) : null}
                                      </span>
                                    ) : sh.status === 'draft' ? (
                                      <span 
                                        className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs"
                                        title="Ontwerp status: conceptversie, nog niet gepubliceerd"
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                        <span>Ontwerp</span>
                                      </span>
                                    ) : (
                                      <span 
                                        className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs"
                                        title="Gepubliceerd: definitief ingepland en zichtbaar voor personeel"
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                        <span>Gepubliceerd</span>
                                        {/* 1-Click Bevestiging door Beheerder / Personeel Toggle */}
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const newAck = !sh.acknowledged;
                                            if (onAcknowledgeShift) {
                                              onAcknowledgeShift(sh.id, newAck, 'Hans Stevens (Beheerder)');
                                            } else {
                                              onUpdateShift({
                                                ...sh,
                                                acknowledged: newAck,
                                                acknowledgedBy: newAck ? 'Hans Stevens (Beheerder)' : undefined,
                                                acknowledgedAt: newAck ? Date.now() : undefined
                                              });
                                            }
                                          }}
                                          className={`ml-1 inline-flex items-center gap-0.5 text-[8px] font-black uppercase px-1.5 py-0.2 rounded-md transition active:scale-95 cursor-pointer shadow-2xs ${
                                            sh.acknowledged
                                              ? 'bg-emerald-200 hover:bg-amber-200 text-emerald-950 hover:text-amber-950 border border-emerald-400'
                                              : 'bg-amber-200 hover:bg-emerald-200 text-amber-950 hover:text-emerald-950 border border-amber-400'
                                          }`}
                                          title={
                                            sh.acknowledged
                                              ? `Dienst is bevestigd (${sh.acknowledgedBy || 'medewerker'}). Klik om te herroepen.`
                                              : 'Dienst is nog niet bevestigd. Klik om als beheerder direct te bevestigen (Gezien)!'
                                          }
                                        >
                                          {sh.acknowledged ? (
                                            <>
                                              <span className="text-emerald-800 font-black">✓</span>
                                              <span>Bevestigd</span>
                                            </>
                                          ) : (
                                            <>
                                              <span className="w-1.5 h-1.5 bg-amber-600 rounded-full" />
                                              <span>Niet bevestigd</span>
                                            </>
                                          )}
                                        </button>
                                      </span>
                                    )}

                                    {/* Role badge (Sluit, Hulpsluit, Overdag) */}
                                    {(sh.endTime === 'Sluit' || (sh.notes?.toLowerCase().includes('sluit') && !sh.notes?.toLowerCase().includes('hulpsluit'))) && (() => {
                                      const timing = getShiftTimingDetails(sh);
                                      return (
                                        <span 
                                          className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200"
                                          title={timing.explanation}
                                        >
                                          🌙 Sluit ({timing.calculatedEndTimeStr} • {timing.durationHours}u)
                                        </span>
                                      );
                                    })()}
                                    {(sh.endTime === 'Hulpsluit' || sh.notes?.toLowerCase().includes('hulpsluit')) && (() => {
                                      const timing = getShiftTimingDetails(sh);
                                      return (
                                        <span 
                                          className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200"
                                          title={timing.explanation}
                                        >
                                          🌓 Hulpsluit (00u00 • {timing.durationHours}u)
                                        </span>
                                      );
                                    })()}
                                    {(sh.endTime === '18u00' || sh.notes?.toLowerCase().includes('overdag') || sh.notes?.toLowerCase().includes('dagdienst')) && (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                        ☀️ Overdag
                                      </span>
                                    )}

                                    {/* Shift-Herinnering Indicator Chip */}
                                    {sh.lastReminderSentAt && (
                                      <span 
                                        className="inline-flex items-center gap-0.5 text-[8.5px] font-black uppercase tracking-tight px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs"
                                        title={`Shift-herinnering verstuurd op ${new Date(sh.lastReminderSentAt).toLocaleString('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
                                      >
                                        <BellRing size={8} className="text-amber-700 shrink-0" />
                                        <span>Herinnerd</span>
                                      </span>
                                    )}

                                    {/* Continuïteit Badge als de shift aansluit op vorige week */}
                                    {continuity && (
                                      <span 
                                        className="inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-tight px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-950 border border-indigo-300 shadow-2xs"
                                        title={`🔁 Continuïteit: ${emp.name} stond vorige week (Week ${continuity.previousWeekNumber}) ook op ${day}!`}
                                      >
                                        <Repeat size={8} className="text-indigo-700" />
                                        <span>Continuïteit W{continuity.previousWeekNumber}</span>
                                      </span>
                                    )}
                                  </div>

                                  {/* Notes summary */}
                                  {sh.notes && (
                                    <p className="text-[10px] italic text-slate-500 truncate mt-1">
                                      "{sh.notes}"
                                    </p>
                                  )}

                                  {/* Visual decoration */}
                                  <span 
                                    className="absolute left-0 top-1/4 h-1/2 w-1 rounded-r-md" 
                                    style={{ backgroundColor: emp.color }}
                                  />
                                </div>
                                );
                              })}

                              {/* 🔁 CONTINUÏTEIT SUGGESTIE CARD: Vorige week gewerkt op deze dag én nu beschikbaar! */}
                              {dayShifts.length === 0 && continuity && continuity.isAvailableNow && !continuity.isAlreadyScheduledThisWeek && (
                                <div 
                                  onClick={() => {
                                    setSelectedShift({
                                      isNew: true,
                                      employeeId: emp.id,
                                      day: dayIdx,
                                      startTime: continuity.previousShift.startTime,
                                      endTime: continuity.previousShift.endTime,
                                      department: continuity.previousShift.department || (isZaal ? 'zaal' : 'keuken'),
                                      role: continuity.previousShift.role,
                                      weekNumber: selectedManagerWeek,
                                      status: 'draft',
                                      acknowledged: false,
                                      notes: continuity.previousShift.notes ? `${continuity.previousShift.notes} (Continuïteit W${continuity.previousWeekNumber})` : `Continuïteit uit Week ${continuity.previousWeekNumber}`
                                    });
                                    setShowShiftModal(true);
                                  }}
                                  className="p-2 rounded-xl border-2 border-indigo-400 bg-gradient-to-br from-indigo-50 via-purple-50 to-sky-50 text-indigo-950 hover:from-indigo-100 hover:to-purple-100 shadow-xs transition cursor-pointer mb-1.5 text-left ring-2 ring-indigo-200/60 group/cont"
                                  title={`🔁 Continuïteit in de bezetting: ${emp.name} stond vorige week (Week ${continuity.previousWeekNumber}) ook op ${day} (${continuity.previousShift.startTime} - ${continuity.previousShift.endTime}) en is deze week beschikbaar! Klik om direct in te plannen.`}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight text-indigo-950 bg-indigo-200/90 px-1.5 py-0.5 rounded-md border border-indigo-300">
                                      <Repeat size={10} className="text-indigo-800" />
                                      <span>Continuïteit W{continuity.previousWeekNumber}</span>
                                    </span>
                                    <span className="text-[8.5px] font-black text-indigo-800 bg-white px-1.5 py-0.5 rounded border border-indigo-300 shadow-2xs group-hover/cont:bg-indigo-600 group-hover/cont:text-white transition">
                                      ⚡ Plan in
                                    </span>
                                  </div>
                                  <div className="text-[10px] font-extrabold text-slate-800 truncate">
                                    Vorige week: {continuity.previousShift.startTime} - {continuity.previousShift.endTime}
                                  </div>
                                  <div className="text-[9px] font-bold text-emerald-850 flex items-center gap-1 mt-0.5">
                                    <span>✓ Nu beschikbaar: {continuity.currentAvailabilityHours || 'Gehele dag'}</span>
                                  </div>
                                </div>
                              )}

                              {/* Availability & Preference chip if no shift yet */}
                              {dayShifts.length === 0 && empDayAvail && (
                                <div 
                                  onClick={() => handleOpenAddShift(emp.id, dayIdx)}
                                  className={`p-1.5 rounded-xl border text-center transition cursor-pointer hover:shadow-xs mb-1 ${
                                    empDayAvail.status === 'preferred'
                                      ? 'bg-amber-50/90 border-amber-250 text-amber-950 hover:bg-amber-100'
                                      : empDayAvail.status === 'available'
                                        ? 'bg-emerald-50/80 border-emerald-250 text-emerald-950 hover:bg-emerald-100'
                                        : 'bg-rose-50/80 border-rose-250 text-rose-800 hover:bg-rose-100'
                                  }`}
                                  title={`Opgegeven beschikbaarheid: ${empDayAvail.status === 'preferred' ? 'Voorkeur' : empDayAvail.status === 'available' ? 'Beschikbaar' : 'Niet-beschikbaar'}${empDayAvail.status !== 'unavailable' ? ` (${empDayAvail.startTime || 'Open'} - ${empDayAvail.endTime || 'Sluit'})` : ''}${empDayAvail.notes ? `\n"${empDayAvail.notes}"` : ''}. Klik om dienst in te plannen.`}
                                >
                                  <div className="flex items-center justify-center gap-1 font-black text-[10px] leading-tight">
                                    <span>{empDayAvail.status === 'preferred' ? '⭐ Voorkeur' : empDayAvail.status === 'available' ? '✓ Beschikbaar' : '✕ Niet-beschikbaar'}</span>
                                  </div>
                                  {empDayAvail.status !== 'unavailable' && (
                                    <div className="text-[9px] font-black text-slate-700 tracking-tight mt-0.5">
                                      {empDayAvail.startTime || 'Open'} - {empDayAvail.endTime || 'Sluit'}
                                    </div>
                                  )}
                                  {empDayAvail.notes && (
                                    <div className="text-[8.5px] italic text-slate-500 truncate mt-0.5 max-w-[120px] mx-auto">
                                      "{empDayAvail.notes}"
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Create button shown on cell focus/hover */}
                              <button
                                onClick={() => handleOpenAddShift(emp.id, dayIdx)}
                                className="w-full py-2 border-2 border-orange-100 border-dashed rounded-xl flex items-center justify-center text-orange-400 hover:text-orange-600 hover:border-orange-300 hover:bg-orange-50/40 transition text-xs opacity-0 group-hover:opacity-100 focus:opacity-100 md:opacity-30 cursor-pointer"
                              >
                                <Plus size={14} className="stroke-[3]" />
                              </button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>

          {/* Color hints - Status Legenda */}
          <div className="flex flex-wrap items-center gap-3.5 text-xs text-slate-600 pt-2 bg-orange-50/50 p-4 rounded-3xl border-2 border-orange-100">
            <span className="font-black text-orange-600 uppercase tracking-tight text-[11px]">Status Legenda:</span>
            
            {/* Open Chip */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-amber-950">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span>Open</span>
              </span>
              <span>Openstaande dienst (Ruilbord)</span>
            </span>

            {/* Ontwerp Chip */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-slate-700">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                <span>Ontwerp</span>
              </span>
              <span>Concept (Nog niet gepubliceerd)</span>
            </span>

            {/* Gepubliceerd Chip */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-emerald-900">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Gepubliceerd</span>
              </span>
              <span>Definitief & Zichtbaar</span>
            </span>

            {/* Acknowledged / Read status */}
            <span className="flex items-center space-x-1 font-bold text-[11px] text-slate-600 border-l border-orange-200 pl-3">
              <span className="text-emerald-600 font-black">✓</span>
              <span>Gezien door medewerker</span>
            </span>
            <span className="flex items-center space-x-1 font-bold text-[11px] text-slate-500">
              <span className="inline-block w-2 h-2 bg-rose-500 rounded-full animate-ping" />
              <span>Nog niet bevestigd</span>
            </span>

            {/* Overwerk Legenda (> 45u) */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-rose-900 border-l border-orange-200 pl-3">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-rose-100 text-rose-950 border border-rose-300 shadow-2xs">
                <AlertTriangle size={10} className="text-rose-600" />
                <span>&gt;45u Overwerk</span>
              </span>
              <span>Overwerk voorkomen (&gt;45u limiet)</span>
            </span>

            {/* Vaste Kracht Onder Norm Legenda (< 42u) */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-amber-900 border-l border-orange-200 pl-3">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs">
                <CircleAlert size={10} className="text-amber-700" />
                <span>&lt;42u Vast</span>
              </span>
              <span>Vaste kracht onder norm (&lt;42u contract)</span>
            </span>
          </div>
        </div>
        );
      })()}

      {/* 1c. VISUELE TIJDLIJN & BEZETTING PER UUR (GANTT) TAB */}
      {activeSubTab === 'tijdlijn' && (
        <div className="space-y-4">
          {/* Dual Mode Switcher: Beschikbaarheden (Roosterplanner) vs Rooster (Diensten) */}
          <div className="bg-slate-100 p-1 rounded-2xl flex flex-wrap items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-1 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setGanttViewMode('beschikbaarheid')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight flex items-center justify-center gap-2 transition cursor-pointer ${
                  ganttViewMode === 'beschikbaarheid'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Sparkles size={15} className={ganttViewMode === 'beschikbaarheid' ? 'text-white' : 'text-amber-500'} />
                <span>Beschikbaarheden & Inplannen</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-black uppercase ${
                  ganttViewMode === 'beschikbaarheid' ? 'bg-amber-600 text-white' : 'bg-amber-100 text-amber-900'
                }`}>
                  Planner
                </span>
              </button>

              <button
                type="button"
                onClick={() => setGanttViewMode('rooster')}
                className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight flex items-center justify-center gap-2 transition cursor-pointer ${
                  ganttViewMode === 'rooster'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <BarChart3 size={15} className={ganttViewMode === 'rooster' ? 'text-white' : 'text-indigo-600'} />
                <span>Rooster Tijdlijn (Diensten)</span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 font-bold px-3">
              <CalendarIcon size={13} className="text-orange-600" />
              <span>Geselecteerd: Week {selectedManagerWeek} ({getWeekMeta(selectedManagerWeek).dateRange})</span>
            </div>
          </div>

          {ganttViewMode === 'beschikbaarheid' ? (
            <AvailabilityGanttTimeline
              shifts={shifts}
              employees={employees}
              selectedWeek={selectedManagerWeek}
              availabilities={availabilities}
              onSelectWeek={(wk) => setSelectedManagerWeek(wk)}
              onOpenShiftModal={(shiftOrNew) => {
                if (shiftOrNew && 'id' in shiftOrNew && shiftOrNew.id) {
                  handleOpenEditShift(shiftOrNew as Shift);
                } else if (shiftOrNew?.employeeId && shiftOrNew?.day !== undefined) {
                  handleOpenAddShift(shiftOrNew.employeeId, shiftOrNew.day, {
                    startTime: shiftOrNew.startTime,
                    endTime: shiftOrNew.endTime,
                    department: shiftOrNew.department,
                    notes: shiftOrNew.notes
                  });
                } else {
                  handleOpenCreateShiftQuickAction();
                }
              }}
              onQuickCreateShift={(shiftData) => {
                if (shiftData.employeeId && shiftData.day !== undefined) {
                  const emp = employees.find(e => e.id === shiftData.employeeId);
                  const newShift: Shift = {
                    id: `shift_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                    employeeId: shiftData.employeeId,
                    department: shiftData.department || emp?.department || 'zaal',
                    weekNumber: selectedManagerWeek,
                    day: shiftData.day,
                    startTime: shiftData.startTime || '16:00',
                    endTime: shiftData.endTime || '23:00',
                    notes: shiftData.notes || '',
                    status: 'draft',
                    acknowledged: false,
                    role: shiftData.role || (shiftData.department === 'keuken' ? 'Keuken' : 'Zaal')
                  };
                  onAddShift(newShift);
                  setSixWeeksSuccessMsg(`✅ Concept-dienst (${newShift.startTime} - ${newShift.endTime}) ingepland voor ${emp?.name}!`);
                  setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
                }
              }}
              onDeleteShift={(shiftId) => {
                onDeleteShift(shiftId);
                setSixWeeksSuccessMsg('Dienst succesvol verwijderd');
                setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
              }}
              onSwitchToScheduleView={() => setGanttViewMode('rooster')}
            />
          ) : (
            <ScheduleGanttTimeline
              shifts={shifts}
              employees={employees}
              selectedWeek={selectedManagerWeek}
              onSelectWeek={(wk) => setSelectedManagerWeek(wk)}
              onOpenShiftModal={(shiftOrNew) => {
                if (shiftOrNew && 'id' in shiftOrNew && shiftOrNew.id) {
                  handleOpenEditShift(shiftOrNew as Shift);
                } else if (shiftOrNew?.employeeId && shiftOrNew?.day !== undefined) {
                  handleOpenAddShift(shiftOrNew.employeeId, shiftOrNew.day, {
                    startTime: shiftOrNew.startTime,
                    endTime: shiftOrNew.endTime,
                    department: shiftOrNew.department,
                    notes: shiftOrNew.notes
                  });
                } else {
                  handleOpenCreateShiftQuickAction();
                }
              }}
              onDeleteShift={(shiftId) => {
                onDeleteShift(shiftId);
                setSixWeeksSuccessMsg('Dienst succesvol verwijderd uit het rooster');
                setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
              }}
              availabilities={availabilities}
              onSwitchToAvailabilityView={() => setGanttViewMode('beschikbaarheid')}
            />
          )}
        </div>
      )}

      {/* 1b. BESCHIKBAARHEID TAB - STRICTLY ADMIN ONLY */}
      {activeSubTab === 'beschikbaarheid' && (() => {
        const weekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
        const scheduledEmpIdsInWeek = new Set(weekShifts.map(s => s.employeeId));
        const allTeamStaff = deduplicateEmployees(employees).filter(e => e.id !== 'emp1' && e.id !== 'open_shift');
        const scheduledTeamCount = allTeamStaff.filter(e => scheduledEmpIdsInWeek.has(e.id)).length;
        const unscheduledTeamCount = allTeamStaff.filter(e => !scheduledEmpIdsInWeek.has(e.id)).length;

        const baseFiltered = deduplicateEmployees(employees).filter(emp => {
          const matchSearch = emp.name.toLowerCase().includes(managerAvailSearch.toLowerCase());
          const matchStatuut = managerAvailStatuutFilter === 'all' || emp.statuut === managerAvailStatuutFilter;
          const matchExperience = managerAvailExperienceFilter === 'all' || emp.experience === managerAvailExperienceFilter;
          const isScheduled = scheduledEmpIdsInWeek.has(emp.id);
          const matchScheduled = managerAvailScheduledFilter === 'all'
            ? true
            : managerAvailScheduledFilter === 'scheduled'
              ? isScheduled
              : !isScheduled;
          return matchSearch && matchStatuut && matchExperience && matchScheduled && emp.id !== 'emp1';
        });

        let filteredEmployees: Employee[] = [];
        if (managerAvailSortDay === 'name') {
          filteredEmployees = sortEmployeesByFirstName(baseFiltered);
        } else if (managerAvailSortDay === 'scheduled_first') {
          filteredEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, shifts, true);
        } else if (managerAvailSortDay === 'unscheduled_first') {
          filteredEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, shifts, false);
        } else if (typeof managerAvailSortDay === 'number') {
          filteredEmployees = sortEmployeesByDayAvailability(baseFiltered, managerAvailSortDay, selectedManagerWeek, availabilities);
        } else {
          filteredEmployees = sortEmployeesByFirstName(baseFiltered);
        }

        const totalSubmittedThisWeek = employees.filter(emp => 
          emp.id !== 'emp1' && availabilities.some(a => a.employeeId === emp.id && a.weekNumber === selectedManagerWeek)
        ).length;

        return (
          <div className="space-y-6 font-sans text-left">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h2 className="text-xl font-black text-slate-800 tracking-tight">Beschikbaarheden</h2>
                <p className="text-xs text-slate-500">
                  Bekijk welke medewerkers hun beschikbaarheden hebben doorgegeven.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleOpenEnterAvailabilityModal()}
                  className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                  title="Geef namens een medewerker beschikbaarheden in"
                >
                  <PenLine size={14} />
                  <span>Beschikbaarheid Ingeven</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAvailabilityChart(prev => !prev)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border whitespace-nowrap ${
                    showAvailabilityChart
                      ? 'bg-orange-500 text-white border-orange-600'
                      : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300'
                  }`}
                >
                  <BarChart3 size={14} />
                  <span>{showAvailabilityChart ? 'Grafiek Verbergen' : 'Grafiek Tonen'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExcelAvailabilityModal(true)}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                  title="Excel uploaden of sjabloon downloaden"
                >
                  <FileSpreadsheet size={14} />
                  <span>Excel Upload / Download</span>
                </button>
              </div>
            </div>

            {/* Master Toggle: Beschikbaarheden Doorgeven Inschakelen / Uitschakelen */}
            <div className={`p-4 sm:p-5 rounded-3xl border-2 transition-all shadow-sm ${
              appSettings?.availabilitySubmissionEnabled !== false
                ? 'bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100 border-emerald-300'
                : 'bg-gradient-to-r from-rose-50 via-amber-50 to-rose-100 border-rose-300'
            }`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3.5">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm ${
                    appSettings?.availabilitySubmissionEnabled !== false
                      ? 'bg-emerald-600 text-white shadow-emerald-200'
                      : 'bg-rose-600 text-white shadow-rose-200'
                  }`}>
                    {appSettings?.availabilitySubmissionEnabled !== false ? <Sparkles size={24} /> : <Lock size={24} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        appSettings?.availabilitySubmissionEnabled !== false
                          ? 'bg-emerald-200 text-emerald-900 border border-emerald-300'
                          : 'bg-rose-200 text-rose-900 border border-rose-300'
                      }`}>
                        {appSettings?.availabilitySubmissionEnabled !== false ? '🟢 Doorgeven Geopend' : '🔒 Doorgeven Uitgeschakeld'}
                      </span>
                      <span className="text-[11px] text-slate-500 font-bold">Beheerders-controle</span>
                    </div>
                    <h3 className="text-base font-black text-slate-900 tracking-tight mt-1">
                      {appSettings?.availabilitySubmissionEnabled !== false
                        ? 'Personeel kan momenteel beschikbaarheden invullen'
                        : 'Doorgeven van beschikbaarheden is vergrendeld voor personeel'}
                    </h3>
                    <p className="text-xs text-slate-600 font-medium">
                      {appSettings?.availabilitySubmissionEnabled !== false
                        ? 'Collega\'s (flexi, extra, student) kunnen via hun personeelsportaal beschikbaarheden voor komende weken doorgeven.'
                        : 'Medewerkers kunnen momenteel geen nieuwe beschikbaarheden indienen of aanpassen in hun portaal.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const current = appSettings?.availabilitySubmissionEnabled !== false;
                      onUpdateAppSettings?.({ availabilitySubmissionEnabled: !current });
                    }}
                    className={`px-5 py-3 rounded-2xl font-black text-xs uppercase tracking-tight flex items-center gap-2 transition cursor-pointer shadow-md active:scale-95 text-white ${
                      appSettings?.availabilitySubmissionEnabled !== false
                        ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/25'
                        : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25'
                    }`}
                  >
                    {appSettings?.availabilitySubmissionEnabled !== false ? (
                      <>
                        <Lock size={15} />
                        <span>Nu Uitschakelen (Vergrendelen)</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} />
                        <span>Nu Openstellen voor Personeel</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Dedicated Week-per-Week Availability Lock Control Card */}
            <div className="bg-white rounded-3xl border-2 border-orange-200/90 p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-orange-100 pb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xl">🗓️</span>
                    <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                      Week-per-week Vergrendeling Beschikbaarheden
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-900 border border-orange-200">
                      Beheerderspaneel
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    Kies per week of medewerkers (flexi, extra, student) nog beschikbaarheden kunnen doorgeven of wijzigen.
                  </p>
                </div>

                {/* Batch action buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleLockAllWeeks}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title="Vergrendel alle actieve weken tegelijk"
                  >
                    <Lock size={12} />
                    <span>Alles Dicht</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUnlockAllWeeks}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title="Open alle actieve weken tegelijk voor personeel"
                  >
                    <span>🟢 Alles Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDefaultWeeksLock}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title="Standaard instelling: huidige week en volgende week vergrendeld, rest open"
                  >
                    <span>⚡ Standaard</span>
                  </button>
                </div>
              </div>

              {/* Grid of Active Weeks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeWeeks.map((w) => {
                  const wk = w.weekNumber;
                  const isLocked = isWeekAvailabilityLocked(wk, CURRENT_WEEK_NUMBER, appSettings);
                  const isCurrent = wk === CURRENT_WEEK_NUMBER;
                  const isNext = wk === NEXT_WEEK_NUMBER;

                  return (
                    <div
                      key={wk}
                      className={`p-3.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 ${
                        isLocked
                          ? 'bg-rose-50/70 border-rose-200'
                          : 'bg-emerald-50/70 border-emerald-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-sm text-slate-900">
                            {wk === SPECIAL_DAYS_WEEK_NUMBER ? '⭐ Speciale dagen' : `Week ${wk}`}
                          </span>
                          {wk === SPECIAL_DAYS_WEEK_NUMBER && (
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 border border-amber-300">
                              Feestdagen 2026/2027
                            </span>
                          )}
                          {isCurrent && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                              Huidig
                            </span>
                          )}
                          {isNext && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-slate-200 text-slate-800 border border-slate-300">
                              Volgende
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 font-semibold truncate mt-0.5">
                          {w.dateRange}
                        </p>
                        <div className="mt-1 flex items-center gap-1">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            isLocked
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          }`}>
                            {isLocked ? <><Lock size={9} /> Vergrendeld</> : <>🟢 Open voor invoer</>}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleWeekLock(wk)}
                        className={`px-3 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition active:scale-95 cursor-pointer shrink-0 shadow-xs flex items-center gap-1 ${
                          isLocked
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200'
                            : 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-200'
                        }`}
                      >
                        {isLocked ? (
                          <>
                            <span>Openen</span>
                          </>
                        ) : (
                          <>
                            <Lock size={12} />
                            <span>Vergrendelen</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ⏰ AUTOMATISCHE HERINNERINGSFUNCTIE VOOR ONVOLLEDIGE BESCHIKBAARHEID (2 WEKEN VOORAF OP WOENSDAG) */}
            {(() => {
              const reminderResult = checkUpcomingAvailabilityReminders(employees, availabilities, appSettings);
              const {
                targetWeekNumber,
                targetWeekMeta,
                isReminderDay,
                reminderDayName,
                missingEmployees,
                submittedEmployees,
                alreadyRunToday,
                lastRunDate
              } = reminderResult;

              const handleSendBatchAvailabilityReminders = () => {
                if (missingEmployees.length === 0) return;

                if (onAddNotice) {
                  // 1. Algemene mededeling op het prikbord
                  const groupNotice = createGroupAvailabilityReminderNotice(missingEmployees.length, targetWeekNumber);
                  onAddNotice(groupNotice);

                  // 2. Gerichte persoonlijke notificatie naar elke ontbrekende medewerker
                  missingEmployees.forEach(emp => {
                    const singleNotice = createAvailabilityReminderNotice(emp, targetWeekNumber);
                    onAddNotice(singleNotice);
                  });
                }

                // 3. Update AppSettings timestamp
                const todayStr = new Date().toISOString().split('T')[0];
                if (onUpdateAppSettings) {
                  onUpdateAppSettings({
                    lastAutoReminderRunDate: todayStr,
                    lastAutoReminderSentCount: missingEmployees.length,
                    lastAutoReminderTimestamp: Date.now()
                  });
                }

                setSixWeeksSuccessMsg(`🔔 Herinneringsnotificaties succesvol verzonden naar alle ${missingEmployees.length} medewerkers voor Week ${targetWeekNumber}!`);
                setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
              };

              return (
                <div className={`p-4 sm:p-5 rounded-3xl border-2 transition-all shadow-sm ${
                  isReminderDay 
                    ? 'bg-gradient-to-r from-amber-500/10 via-orange-500/15 to-amber-500/10 border-amber-400 ring-2 ring-amber-300' 
                    : 'bg-white border-orange-200'
                }`}>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
                        ⏰
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black uppercase tracking-tight text-amber-950">
                            Automatische Herinnering Beschikbaarheid
                          </span>
                          <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                            Planning wordt 2 weken vooraf op woensdag opgesteld
                          </span>
                          {isReminderDay && (
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white animate-pulse">
                              🎯 Vandaag is {reminderDayName} (Opsteldag)!
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-black text-slate-900 mt-1">
                          Doelweek voor inplanning: <span className="text-orange-600">Week {targetWeekNumber} ({targetWeekMeta.dateRange})</span>
                        </h4>
                        <p className="text-xs text-slate-600 font-medium mt-0.5">
                          {missingEmployees.length > 0 ? (
                            <>
                              Er zijn momenteel <strong className="text-rose-600 font-extrabold">{missingEmployees.length} medewerkers</strong> die hun beschikbaarheid voor Week {targetWeekNumber} nog niet hebben ingevuld.
                            </>
                          ) : (
                            <>
                              <strong className="text-emerald-700">Alle {submittedEmployees.length} medewerkers</strong> hebben hun beschikbaarheid voor Week {targetWeekNumber} reeds ingevuld of hebben een vaste regeling!
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {missingEmployees.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSendBatchAvailabilityReminders}
                          className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-sm transition active:scale-95 cursor-pointer flex items-center gap-1.5"
                          title={`Stuur direct herinneringsnotificaties naar alle ${missingEmployees.length} medewerkers voor Week ${targetWeekNumber}`}
                        >
                          <Bell size={14} className="stroke-[2.5]" />
                          <span>Verstuur Herinnering ({missingEmployees.length})</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowNotificationModal(true)}
                        className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition active:scale-95 cursor-pointer flex items-center gap-1.5"
                        title="Open het notificatie-overzicht om individueel per WhatsApp of portaal te herinneren"
                      >
                        <Share2 size={14} className="text-amber-400" />
                        <span>Herinneringen Hub 📲</span>
                      </button>
                    </div>
                  </div>

                  {/* Badges / Quick chips of missing employees */}
                  {missingEmployees.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-amber-200/80 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[11px] font-black uppercase text-slate-500 mr-1">Nog in te vullen:</span>
                      {missingEmployees.slice(0, 10).map(emp => (
                        <span key={emp.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-900 border border-rose-200 text-[11px] font-bold">
                          <span>{emp.name}</span>
                          <span className="text-[9px] text-rose-500 font-semibold">({emp.statuut})</span>
                        </span>
                      ))}
                      {missingEmployees.length > 10 && (
                        <span className="text-[11px] font-extrabold text-slate-500">
                          +{missingEmployees.length - 10} anderen
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Stats Dashboard */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border-2 border-orange-100 p-5 rounded-3xl flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[10px] font-black uppercase text-slate-500 tracking-wide">Status week {selectedManagerWeek}</p>
                  <p className="text-2xl font-black text-slate-800 mt-1">
                    {totalSubmittedThisWeek} <span className="text-xs font-semibold text-slate-550">/ {employees.filter(e => e.id !== 'emp1').length} ingediend</span>
                  </p>
                </div>
                <span className="text-2xl bg-orange-50 p-3 rounded-2xl border-2 border-orange-100">📋</span>
              </div>
              <div className="bg-white border-2 border-emerald-100 p-5 rounded-3xl flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[10px] font-black uppercase text-emerald-700 tracking-wide">Deelname Percentage</p>
                  <p className="text-2xl font-black text-emerald-800 mt-1">
                    {Math.round((totalSubmittedThisWeek / (employees.filter(e => e.id !== 'emp1').length || 1)) * 100)}%
                  </p>
                </div>
                <span className="text-2xl bg-emerald-50 p-3 rounded-2xl border-2 border-emerald-100">📈</span>
              </div>
              <div className="bg-white border-2 border-blue-100 p-5 rounded-3xl flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[10px] font-black uppercase text-blue-700 tracking-wide">Eerste login compleet</p>
                  <p className="text-2xl font-black text-blue-800 mt-1">
                    {employees.filter(e => e.firstLoginComplete && e.id !== 'emp1').length} <span className="text-xs font-semibold text-slate-550 font-sans">collega's</span>
                  </p>
                </div>
                <span className="text-2xl bg-blue-50 p-3 rounded-2xl border-2 border-blue-100 border bg-slate-50">🔒</span>
              </div>
            </div>

            {/* Visuele Grafiek Personeelsbeschikbaarheid per Dag (Recharts) */}
            {showAvailabilityChart && (
              <StaffAvailabilityChart
                employees={employees}
                shifts={shifts}
                availabilities={availabilities}
                weekNumber={selectedManagerWeek}
                onSelectEmployeeDetail={(emp, wk) => setSelectedAvailabilityDetail({ employee: emp, weekNumber: wk })}
              />
            )}

            {/* Control Filters Area */}
            <div className="bg-white p-5 rounded-3xl border-2 border-orange-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              
              {/* Select Week selector */}
              <div className="space-y-1.5 w-full md:w-auto text-left">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="block text-[10px] font-black text-slate-600 uppercase tracking-widest">Selecteer Week:</span>
                  
                  {/* Quick toggle for currently selected manager week */}
                  <div className="flex items-center gap-1.5">
                    {isWeekAvailabilityLocked(selectedManagerWeek, CURRENT_WEEK_NUMBER, appSettings) ? (
                      <button
                        type="button"
                        onClick={() => handleToggleWeekLock(selectedManagerWeek)}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-900 rounded-lg text-[10px] font-black uppercase tracking-tight flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-2xs"
                        title={`Week ${selectedManagerWeek} is vergrendeld. Klik om te openen voor personeel.`}
                      >
                        <Lock size={10} className="text-rose-600" />
                        <span>Week {selectedManagerWeek} Vergrendeld (Klik om te openen)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleToggleWeekLock(selectedManagerWeek)}
                        className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 rounded-lg text-[10px] font-black uppercase tracking-tight flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-2xs"
                        title={`Week ${selectedManagerWeek} staat open. Klik om te vergrendelen.`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        <span>Week {selectedManagerWeek} Open (Klik om te sluiten)</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {activeWeeks.map(w => {
                    const wk = w.weekNumber;
                    const isLocked = isWeekAvailabilityLocked(wk, CURRENT_WEEK_NUMBER, appSettings);
                    const isSelected = selectedManagerWeek === wk;
                    const isSpecial = wk === SPECIAL_DAYS_WEEK_NUMBER;
                    return (
                      <button
                        key={wk}
                        type="button"
                        onClick={() => {
                          setSelectedManagerWeek(wk);
                        }}
                        title={`${w.label}: ${w.dateRange} • ${isLocked ? 'Vergrendeld' : 'Open voor personeel'}`}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition duration-100 active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                          isSelected
                            ? isSpecial
                              ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md ring-2 ring-amber-300'
                              : 'bg-orange-500 text-white shadow-md shadow-orange-100'
                            : isSpecial
                              ? 'bg-amber-50 text-amber-950 hover:bg-amber-100 border border-amber-300'
                              : 'bg-slate-50 text-slate-700 hover:bg-orange-50 hover:text-orange-700 border border-slate-200'
                        }`}
                      >
                        {isSpecial ? (
                          <>
                            <Sparkles size={11} className={isSelected ? 'text-amber-200' : 'text-amber-600'} />
                            <span>Speciale dagen</span>
                          </>
                        ) : (
                          <span>Week {wk}</span>
                        )}
                        {isLocked ? (
                          <span className={`text-[8px] px-1 py-0.2 rounded font-black flex items-center gap-0.5 ${
                            isSelected ? 'bg-rose-200 text-rose-950' : 'bg-rose-100 text-rose-800 border border-rose-300'
                          }`}>
                            <Lock size={7} /> Dicht
                          </span>
                        ) : (
                          <span className={`text-[8px] px-1 py-0.2 rounded font-black flex items-center gap-0.5 ${
                            isSelected ? 'bg-emerald-300 text-emerald-950' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}>
                            Open
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Archive dropdown for past weeks */}
                  {archivedWeeks.length > 0 && (
                    <div className="relative inline-block">
                      <button
                        type="button"
                        onClick={() => setShowAvailArchiveMenu(prev => !prev)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition duration-100 active:scale-95 flex items-center gap-1.5 border cursor-pointer ${
                          isCurrentWeekSelectedArchived
                            ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300'
                        }`}
                        title="Vorige weken worden automatisch gearchiveerd"
                      >
                        <Archive size={12} />
                        <span>Archief ({archivedWeeks.length})</span>
                        <ChevronDown size={11} className={`transition-transform duration-200 ${showAvailArchiveMenu ? 'rotate-180' : ''}`} />
                      </button>

                      {showAvailArchiveMenu && (
                        <div className="absolute left-0 mt-1.5 w-64 bg-white rounded-2xl shadow-xl border-2 border-slate-200 py-1.5 z-40 animate-in fade-in slide-in-from-top-2 duration-150">
                          <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-500">
                            📦 Vorige Weken (Automatisch Gearchiveerd)
                          </div>
                          <div className="max-h-56 overflow-y-auto divide-y divide-slate-50">
                            {archivedWeeks.map(aw => {
                              const isSel = selectedManagerWeek === aw.weekNumber;
                              const pastAvails = availabilities.filter(a => a.weekNumber === aw.weekNumber).length;
                              return (
                                <button
                                  key={aw.weekNumber}
                                  type="button"
                                  onClick={() => {
                                    setSelectedManagerWeek(aw.weekNumber);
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
                                    {pastAvails} inzendingen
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
              </div>

              {/* Filters Search and Role */}
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                {/* Search */}
                <div className="w-full sm:w-60 relative">
                  <input
                    type="text"
                    placeholder="Zoek medewerker..."
                    value={managerAvailSearch}
                    onChange={(e) => setManagerAvailSearch(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 rounded-xl px-3.5 py-2 text-xs font-bold tracking-normal focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                {/* Statuut select */}
                <select
                  value={managerAvailStatuutFilter}
                  onChange={(e) => setManagerAvailStatuutFilter(e.target.value as any)}
                  className="w-full sm:w-auto bg-slate-50 border-2 border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-black uppercase tracking-tight focus:outline-none cursor-pointer"
                >
                  <option value="all">Alle Statuten</option>
                  <option value="Student">Student</option>
                  <option value="Flexi">Flexi</option>
                  <option value="Vast">Vast</option>
                  <option value="Extra">Extra</option>
                </select>

                {/* Experience select */}
                <select
                  value={managerAvailExperienceFilter}
                  onChange={(e) => setManagerAvailExperienceFilter(e.target.value as any)}
                  className="w-full sm:w-auto bg-slate-50 border-2 border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-black uppercase tracking-tight focus:outline-none cursor-pointer"
                >
                  <option value="all">Alle Ervaring</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Gemiddeld">Gemiddeld</option>
                  <option value="Ervaren">Ervaren</option>
                  <option value="Verantwoordelijke">Verantwoordelijke</option>
                </select>

                {/* Sorteren per dag (Wie beschikbaar is bovenaan, beginnende met vaste werknemers) */}
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  <label className="text-[10px] font-black uppercase text-slate-500 whitespace-nowrap">
                    Sorteer:
                  </label>
                  <select
                    value={managerAvailSortDay === 'name' ? 'name' : managerAvailSortDay.toString()}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'name' || val === 'scheduled_first' || val === 'unscheduled_first') {
                        setManagerAvailSortDay(val);
                      } else {
                        setManagerAvailSortDay(parseInt(val, 10));
                      }
                    }}
                    className="w-full sm:w-auto bg-orange-50 border-2 border-orange-300 text-orange-950 font-black rounded-xl px-3 py-2 text-xs uppercase tracking-tight focus:outline-none cursor-pointer shadow-xs"
                    title="Sorteer de beschikbaarheden per dag: wie beschikbaar is komt bovenaan, beginnende met de vaste werknemers"
                  >
                    <option value="name">Standaard (A-Z op naam)</option>
                    <option value="scheduled_first">✅ Al ingepland eerst</option>
                    <option value="unscheduled_first">⏳ Nog niet ingepland eerst</option>
                    {DAYS_OF_WEEK.map((d, dIdx) => (
                      <option key={dIdx} value={dIdx.toString()}>
                        📅 {d} (Beschikbaar bovenaan, vaste eerst)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

            </div>

            {/* Quick Status Filters for Availability Tab */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-3xl border-2 border-orange-100 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManagerAvailScheduledFilter("all")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-2 cursor-pointer ${
                    managerAvailScheduledFilter === "all"
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                  }`}
                >
                  <span>👥 Alle Personeel</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                    managerAvailScheduledFilter === "all" ? "bg-slate-700 text-white" : "bg-white text-slate-700"
                  }`}>
                    {allTeamStaff.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setManagerAvailScheduledFilter("scheduled")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-2 cursor-pointer ${
                    managerAvailScheduledFilter === "scheduled"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300"
                  }`}
                >
                  <span>✅ Al Ingepland</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                    managerAvailScheduledFilter === "scheduled" ? "bg-emerald-800 text-emerald-100" : "bg-emerald-200 text-emerald-950"
                  }`}>
                    {scheduledTeamCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setManagerAvailScheduledFilter("unscheduled")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition flex items-center gap-2 cursor-pointer ${
                    managerAvailScheduledFilter === "unscheduled"
                      ? "bg-amber-500 text-white shadow-xs"
                      : "bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300"
                  }`}
                >
                  <span>⏳ Nog Niet Ingepland</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                    managerAvailScheduledFilter === "unscheduled" ? "bg-amber-700 text-amber-100" : "bg-amber-200 text-amber-950"
                  }`}>
                    {unscheduledTeamCount}
                  </span>
                </button>
              </div>

              <div className="text-xs font-bold text-slate-500">
                Toont <span className="font-black text-slate-800">{filteredEmployees.length}</span> van {allTeamStaff.length} teamleden
              </div>
            </div>

            {/* 📱 SMARTPHONE DAG-PER-DAG BESCHIKBAARHEDEN (< md) */}
            <div className="md:hidden space-y-3">
              <div className="flex items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-2xl border border-orange-100 shadow-2xs">
                <span className="text-xs font-black text-slate-800">
                  {DAYS_OF_WEEK[mobileAvailDayIdx]} • {getDayDateInfo(selectedManagerWeek, mobileAvailDayIdx).shortDate}
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setMobileAvailMode('cards')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                      mobileAvailMode === 'cards' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Dagkaarten
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileAvailMode('table')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                      mobileAvailMode === 'table' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    Tabel
                  </button>
                </div>
              </div>

              {mobileAvailMode === 'cards' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-7 gap-1 bg-white p-1.5 rounded-2xl border border-orange-200 shadow-xs">
                    {DAYS_SHORT_NL.map((dShort, idx) => {
                      const availCount = filteredEmployees.filter(emp => {
                        const eff = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                        const dAv = eff.availability?.days.find(d => d.day === idx);
                        return dAv?.status === 'available' || dAv?.status === 'preferred';
                      }).length;
                      const isSel = mobileAvailDayIdx === idx;
                      return (
                        <button
                          key={dShort}
                          type="button"
                          onClick={() => setMobileAvailDayIdx(idx)}
                          className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center min-h-[52px] transition cursor-pointer ${
                            isSel ? 'bg-orange-500 text-white shadow-xs' : 'text-slate-700 hover:bg-orange-50'
                          }`}
                        >
                          <span className="text-[10px] font-black uppercase leading-none">{dShort}</span>
                          <span className={`text-[9px] font-black mt-1 px-1.5 rounded-full tabular-nums ${
                            isSel ? 'bg-white/25 text-white' : availCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {availCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    {filteredEmployees.map(emp => {
                      const eff = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                      const dAvail = eff.availability?.days.find(d => d.day === mobileAvailDayIdx);
                      const dayShifts = shifts.filter(
                        s => s.employeeId === emp.id && s.day === mobileAvailDayIdx && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek
                      );
                      const isPref = dAvail?.status === 'preferred';
                      const isAvail = dAvail?.status === 'available';
                      const isUnavail = dAvail?.status === 'unavailable';

                      return (
                        <div
                          key={`mob_avail_${emp.id}`}
                          className={`p-3.5 rounded-2xl border-2 space-y-2.5 bg-white ${
                            dayShifts.length > 0
                              ? 'border-emerald-400'
                              : isPref
                              ? 'border-amber-300'
                              : isAvail
                              ? 'border-emerald-200'
                              : isUnavail
                              ? 'border-rose-200 opacity-80'
                              : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center font-black text-xs text-white uppercase shrink-0"
                                style={{ backgroundColor: emp.color }}
                              >
                                {emp.avatarUrl ? (
                                  <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                                ) : (
                                  emp.name.split(' ').map(n => n[0]).join('')
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-black text-slate-900 truncate">{emp.name}</div>
                                <div className="text-[11px] font-bold text-orange-600 uppercase">
                                  {emp.statuut} • {emp.experience}
                                </div>
                              </div>
                            </div>

                            <div>
                              {isPref ? (
                                <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-950 font-black text-[11px]">
                                  ⭐ Voorkeur
                                </span>
                              ) : isAvail ? (
                                <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-950 font-black text-[11px]">
                                  ✓ Beschikbaar
                                </span>
                              ) : isUnavail ? (
                                <span className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-900 font-black text-[11px]">
                                  ✕ Niet vrij
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-500 font-bold text-[11px]">
                                  Geen opgave
                                </span>
                              )}
                            </div>
                          </div>

                          {dAvail && dAvail.status !== 'unavailable' && (
                            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                              <Clock size={12} className="text-orange-600" />
                              <span>Tijd: {dAvail.startTime || 'Open'} – {dAvail.endTime || 'Sluit'}</span>
                            </div>
                          )}

                          {dAvail?.notes && (
                            <p className="text-[11px] italic text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-xl">
                              "{dAvail.notes}"
                            </p>
                          )}

                          {dayShifts.length > 0 && (
                            <div className="space-y-1">
                              {dayShifts.map(sh => (
                                <button
                                  key={sh.id}
                                  type="button"
                                  onClick={() => handleOpenEditShift(sh)}
                                  className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-black flex items-center justify-between cursor-pointer"
                                >
                                  <span>Ingepland: {sh.startTime} - {sh.endTime}</span>
                                  <span className="underline">Bewerk</span>
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                            {dayShifts.length === 0 && (isAvail || isPref) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedShift({
                                    isNew: true,
                                    employeeId: emp.id,
                                    department: emp.department || 'zaal',
                                    weekNumber: selectedManagerWeek,
                                    day: mobileAvailDayIdx,
                                    startTime: dAvail?.startTime || '17:00',
                                    endTime: dAvail?.endTime || '01:00',
                                    notes: dAvail?.notes || '',
                                    status: 'published',
                                    acknowledged: false
                                  });
                                  setShowShiftModal(true);
                                }}
                                className="flex-1 min-h-[42px] px-3 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Plus size={14} />
                                <span>Plan in</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleOpenEnterAvailabilityModal(emp, selectedManagerWeek)}
                              className="flex-1 min-h-[42px] px-3 py-2 bg-orange-50 hover:bg-orange-100 text-orange-900 border border-orange-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <PenLine size={13} />
                              <span>Aanpassen</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setSelectedAvailabilityDetail({ employee: emp, weekNumber: selectedManagerWeek })}
                              className="min-h-[42px] min-w-[42px] px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center cursor-pointer"
                              title="Bekijk hele week"
                            >
                              <Eye size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Matrix Table with Sticky Column (Names) and Sticky Row (Days) */}
            <div className={`${mobileAvailMode === 'table' ? 'flex' : 'hidden md:flex'} bg-white rounded-3xl border-2 border-orange-100 shadow-sm overflow-hidden flex-col`}>
              <div className="overflow-auto max-h-[72vh] relative">
                <table className="min-w-full table-fixed border-separate border-spacing-0">
                  <thead className="sticky top-0 z-20 bg-slate-100 shadow-xs">
                    <tr>
                      <th 
                        scope="col" 
                        onClick={() => setManagerAvailSortDay('name')}
                        className={`sticky left-0 top-0 z-30 w-56 min-w-[220px] max-w-[220px] px-5 py-4 text-left text-xs font-black uppercase tracking-wider border-b-2 border-r-2 border-orange-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] cursor-pointer select-none transition-colors ${
                          managerAvailSortDay === 'name' ? 'bg-orange-50 text-orange-950' : 'bg-slate-100 text-slate-700 hover:bg-orange-50/50'
                        }`}
                        title="Klik om te sorteren op naam (A-Z)"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span>Medewerker</span>
                            {managerAvailSortDay === 'name' && (
                              <span className="text-[10px] text-orange-600 font-black">A-Z</span>
                            )}
                          </div>
                          <span className="text-[9px] font-black text-orange-600 bg-orange-100/70 border border-orange-200 px-1.5 py-0.5 rounded-md normal-case">
                            📌 Vastgezet
                          </span>
                        </div>
                      </th>
                      {DAYS_OF_WEEK.map((day, idx) => {
                        const dayDateInfo = getDayDateInfo(selectedManagerWeek, idx);
                        const isSortedThisDay = managerAvailSortDay === idx;
                        const isSpecial = selectedManagerWeek === SPECIAL_DAYS_WEEK_NUMBER;
                        const specialDay = isSpecial ? SPECIAL_DAYS_LIST[idx] : null;
                        const dayColTitle = specialDay ? specialDay.title : day;

                        return (
                          <th 
                            key={idx} 
                            scope="col" 
                            onClick={() => setManagerAvailSortDay(prev => prev === idx ? 'name' : idx)}
                            className={`sticky top-0 z-20 px-3 py-3 text-center text-xs font-black uppercase tracking-wider border-b-2 border-r min-w-[135px] cursor-pointer select-none transition-colors ${
                              isSortedThisDay 
                                ? 'bg-orange-100 text-orange-950 ring-2 ring-orange-400 inset-0 shadow-inner' 
                                : isSpecial
                                  ? 'bg-amber-50/90 text-amber-950 hover:bg-amber-100 border-amber-200'
                                  : 'bg-slate-100 text-slate-700 hover:bg-orange-100/60 border-orange-200'
                            }`}
                            title={`Klik om te sorteren op ${dayColTitle}: wie beschikbaar is komt bovenaan, beginnende met de vaste werknemers.`}
                          >
                            <div className="flex flex-col items-center justify-center gap-1">
                              <div className="flex items-center gap-1">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-700">{dayColTitle}</span>
                                {isSortedThisDay ? (
                                  <span className="text-[10px] text-orange-600 font-black" title="Sorteert wie beschikbaar is bovenaan, vaste krachten eerst">▲</span>
                                ) : (
                                  <span className="text-[9px] text-slate-400 opacity-60">⇅</span>
                                )}
                              </div>
                              <span className={`px-2.5 py-0.5 rounded-lg font-black text-xs border shadow-2xs ${
                                isSortedThisDay 
                                  ? 'bg-orange-500 text-white border-orange-600 shadow-xs' 
                                  : isSpecial
                                    ? 'bg-amber-200 text-amber-950 border-amber-300'
                                    : 'bg-orange-100 text-orange-950 border-orange-200'
                              }`}>
                                {dayDateInfo.shortDate}
                              </span>
                              {specialDay?.closingNote && (
                                <span className="text-[8px] bg-rose-100 text-rose-800 border border-rose-300 font-black px-1.5 py-0.2 rounded-md uppercase tracking-tight">
                                  ⚠️ {specialDay.closingNote}
                                </span>
                              )}
                              {isSortedThisDay && (
                                <span className="text-[8px] bg-orange-600 text-white font-black px-1.5 py-0.2 rounded-full uppercase tracking-tight">
                                  ✓ Beschikbaar eerst
                                </span>
                              )}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  
                  <tbody className="bg-white">
                    {filteredEmployees.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-6 py-12 text-center text-xs text-slate-500 font-bold uppercase tracking-tight border-b border-slate-200">
                          Geen medewerkers gevonden voor deze zoekfilters.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map(emp => {
                        const effectiveResult = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                        const employeeAvail = effectiveResult.availability;
                        const isFromRecurring = effectiveResult.source === 'recurring';
                        const empWeekShifts = shifts.filter(s => s.employeeId === emp.id && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
                        const empWeekHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, shifts);
                        const isScheduledThisWeek = empWeekShifts.length > 0;
                        
                        return (
                          <tr key={emp.id} className="hover:bg-orange-50/30 transition-all group">
                            
                            {/* Employee Bio details - Sticky First Column */}
                            <td className="sticky left-0 z-10 w-56 min-w-[220px] max-w-[220px] px-5 py-3.5 whitespace-nowrap bg-white group-hover:bg-orange-50/90 border-r-2 border-b border-orange-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] transition-colors">
                              <div className="flex items-center space-x-3 text-left">
                                <span 
                                  className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-black text-[10px] text-white uppercase shadow-sm border border-white shrink-0"
                                  style={{ backgroundColor: emp.color }}
                                >
                                  {emp.avatarUrl ? (
                                    <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                                  ) : (
                                    emp.name.split(' ').map(n => n[0]).join('')
                                  )}
                                </span>
                                <div className="truncate flex-1 min-w-0">
                                  <div className="flex items-center justify-between gap-1">
                                    <p className="text-xs font-black text-slate-800 leading-tight uppercase truncate max-w-[100px]" title={emp.name}>{emp.name}</p>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEnterAvailabilityModal(emp, selectedManagerWeek)}
                                        className="p-1 rounded-lg bg-orange-100 hover:bg-orange-200 text-orange-850 border border-orange-300 transition cursor-pointer shrink-0"
                                        title={`Geef/bewerk beschikbaarheid voor ${emp.name} (Week ${selectedManagerWeek} of vast)`}
                                      >
                                        <PenLine size={12} className="text-orange-700" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedAvailabilityDetail({ employee: emp, weekNumber: selectedManagerWeek })}
                                        className="p-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer shrink-0"
                                        title="Bekijk alle weekdetails en uren van deze medewerker"
                                      >
                                        <Eye size={12} />
                                      </button>
                                    </div>
                                  </div>
                                  <span className="text-[9px] font-black uppercase text-orange-600 tracking-wider block truncate">
                                    {emp.statuut} {emp.contractDaysPerWeek === 4 ? '(4d)' : ''} ({emp.experience})
                                  </span>
                                  <div className="mt-1 flex flex-wrap items-center gap-1">
                                    {isScheduledThisWeek ? (
                                      <span className="text-[9px] font-black text-emerald-950 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-md inline-flex items-center gap-1 shadow-2xs">
                                        <span>✅</span>
                                        <span>Ingepland: {empWeekShifts.length} {empWeekShifts.length === 1 ? 'shift' : 'shifts'} ({empWeekHours}u)</span>
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-bold text-amber-950 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md inline-flex items-center gap-1 shadow-2xs">
                                        <span>⏳</span>
                                        <span>Niet ingepland</span>
                                      </span>
                                    )}
                                  </div>
                                  {employeeAvail ? (
                                    <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                      {isFromRecurring ? (
                                        <span className="text-[8px] font-black text-indigo-900 bg-indigo-100 border border-indigo-300 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5" title="Automatisch overgenomen van vaste beschikbaarheid van deze medewerker">
                                          🔁 Vaste herhaling
                                        </span>
                                      ) : selectedManagerWeek === CURRENT_WEEK_NUMBER ? (
                                        <span className="text-[8px] font-black text-amber-900 bg-amber-100 border border-amber-300 px-1 py-0.2 rounded inline-flex items-center gap-0.5" title="Huidige week (vastgelegd)">
                                          <Lock size={7} /> Huidig (Vast)
                                        </span>
                                      ) : selectedManagerWeek === NEXT_WEEK_NUMBER ? (
                                        <span className="text-[8px] font-black text-slate-800 bg-slate-200 border border-slate-300 px-1 py-0.2 rounded inline-flex items-center gap-0.5" title="Volgende week (vastgelegd)">
                                          <Lock size={7} /> Volgende (Vast)
                                        </span>
                                      ) : selectedManagerWeek < CURRENT_WEEK_NUMBER ? (
                                        <span className="text-[8px] font-black text-slate-600 bg-slate-100 border border-slate-300 px-1 py-0.2 rounded inline-block" title="Gearchiveerde week">
                                          Archief
                                        </span>
                                      ) : (
                                        <span className="text-[8px] font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-1 py-0.2 rounded inline-block" title="Komende week (specifiek ingediend)">
                                          ✓ Specifiek
                                        </span>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="mt-0.5">
                                      <span className="text-[8px] font-bold text-slate-400 bg-slate-100 px-1 py-0.2 rounded inline-block">
                                        Niet ingevuld
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Mon — Sun availability blocks */}
                            {Array.from({ length: 7 }).map((_, dayIdx) => {
                              const dayAvail = employeeAvail?.days.find(d => d.day === dayIdx);
                              const dayEmpShifts = shifts.filter(s => s.employeeId === emp.id && s.day === dayIdx && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
                              const hasDayShift = dayEmpShifts.length > 0;
                              
                              let bgClass = 'bg-slate-50/50 text-slate-400';
                              let badgeText = 'Geen opgave';
                              let icon = '⚪';
                              let hasNotes = false;

                              if (dayAvail) {
                                hasNotes = !!dayAvail.notes?.trim();
                                if (dayAvail.status === 'preferred') {
                                  bgClass = hasDayShift ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950' : 'bg-amber-50/70 border-amber-300 text-amber-950 font-extrabold';
                                  badgeText = 'Voorkeur';
                                  icon = '⭐';
                                } else if (dayAvail.status === 'available') {
                                  bgClass = 'bg-emerald-50/60 border-emerald-300 text-emerald-950';
                                  badgeText = 'Beschikbaar';
                                  icon = '✓';
                                } else if (dayAvail.status === 'unavailable') {
                                  bgClass = hasDayShift ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-rose-50/60 border-rose-300 text-rose-800';
                                  badgeText = 'Niet-beschikbaar';
                                  icon = '✕';
                                }
                              }

                              return (
                                <td 
                                  key={dayIdx} 
                                  onClick={() => setSelectedAvailabilityDetail({ employee: emp, weekNumber: selectedManagerWeek })}
                                  className={`px-2 py-2 border-r border-b border-slate-200/70 text-center min-w-[140px] cursor-pointer transition hover:bg-orange-100/50 hover:shadow-xs group/cell ${hasDayShift ? 'bg-emerald-50/40 ring-1 ring-emerald-300/60' : bgClass}`}
                                  title="Klik om alle weekdetails te bekijken"
                                >
                                  <div className="flex flex-col items-center justify-center space-y-1.5">
                                    {/* 1. If scheduled on this day, show the shift card prominently! */}
                                    {hasDayShift && (
                                      <div className="w-full space-y-1">
                                        {dayEmpShifts.map(sh => (
                                          <div
                                            key={sh.id}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleOpenEditShift(sh);
                                            }}
                                            className="w-full bg-gradient-to-r from-emerald-100 to-teal-50 border-2 border-emerald-500 text-emerald-950 rounded-xl p-1.5 shadow-2xs text-[10px] font-black flex flex-col gap-0.5 hover:shadow-sm transition cursor-pointer text-left ring-2 ring-emerald-300/40"
                                            title="Ingeplande dienst (klik om te bewerken)"
                                          >
                                            <div className="flex items-center justify-between gap-1">
                                              <span className="flex items-center gap-1 text-[10.5px] font-extrabold text-emerald-950">
                                                <span>📋</span>
                                                <span>{sh.startTime} - {sh.endTime}</span>
                                              </span>
                                              <span className={`text-[8px] font-black uppercase px-1 rounded border ${sh.department === 'keuken' ? 'bg-amber-200 text-amber-950 border-amber-300' : 'bg-orange-200 text-orange-950 border-orange-300'}`}>
                                                {sh.department === 'keuken' ? 'Keuk' : 'Zaal'}
                                              </span>
                                            </div>
                                            <div className="flex items-center justify-between text-[8px] text-emerald-800 font-bold">
                                              <span>{sh.acknowledged ? '✓ Bevestigd' : '⏳ Niet bevestigd'}</span>
                                              <span className="text-[7.5px] uppercase text-emerald-700 underline font-black">Bewerk ➔</span>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {/* 2. Availability status */}
                                    <div className="flex items-center justify-center gap-1">
                                      {isFromRecurring && <span className="text-[10px]" title="Vaste herhaling">🔁</span>}
                                      {dayAvail ? (
                                        dayAvail.status === 'preferred' ? (
                                          <span className="px-2 py-0.5 rounded-full bg-amber-200/95 text-amber-950 font-black text-[10px] inline-flex items-center gap-1 shadow-2xs border border-amber-300">
                                            <span>⭐</span>
                                            <span>Voorkeur</span>
                                          </span>
                                        ) : dayAvail.status === 'available' ? (
                                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-950 font-black text-[10px] inline-flex items-center gap-1 shadow-2xs border border-emerald-300">
                                            <span>✓</span>
                                            <span>Beschikbaar</span>
                                          </span>
                                        ) : (
                                          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 font-black text-[9.5px] inline-flex items-center gap-0.5 shadow-2xs border border-rose-200">
                                            <span>✕</span>
                                            <span>Niet-beschikbaar</span>
                                          </span>
                                        )
                                      ) : (
                                        <span className="text-slate-400 text-[10px] font-semibold italic">Geen opgave</span>
                                      )}
                                    </div>

                                    {/* Uren / Tijdsvenster: Van wanneer tot wanneer */}
                                    {dayAvail && dayAvail.status !== 'unavailable' && (dayAvail.startTime || dayAvail.endTime) && (
                                      <div className="inline-flex items-center gap-1 text-[9.5px] font-black text-slate-900 bg-white/95 border border-slate-300 px-1.5 py-0.5 rounded-md shadow-2xs">
                                        <Clock size={9} className="text-orange-600 shrink-0" />
                                        <span>{dayAvail.startTime || 'Open'} - {dayAvail.endTime || 'Sluit'}</span>
                                      </div>
                                    )}

                                    {/* Opmerkingen / Toelichting */}
                                    {hasNotes && (
                                      <div className="text-[9px] text-slate-600 bg-white/90 px-1.5 py-0.5 rounded border border-slate-200 truncate max-w-[120px] font-medium" title={dayAvail.notes}>
                                        💬 {dayAvail.notes}
                                      </div>
                                    )}

                                    {/* Quick Plan in action if NOT yet scheduled on this day and is available/preferred */}
                                    {!hasDayShift && (dayAvail?.status === 'available' || dayAvail?.status === 'preferred') && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedShift({
                                            isNew: true,
                                            employeeId: emp.id,
                                            department: emp.department || 'zaal',
                                            weekNumber: selectedManagerWeek,
                                            day: dayIdx,
                                            startTime: dayAvail?.startTime || '17:00',
                                            endTime: dayAvail?.endTime || '01:00',
                                            notes: dayAvail?.notes || '',
                                            status: 'published',
                                            acknowledged: false
                                          });
                                          setShowShiftModal(true);
                                        }}
                                        className="mt-0.5 px-2 py-0.5 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-[9px] font-black uppercase tracking-tight shadow-2xs active:scale-95 transition cursor-pointer flex items-center justify-center gap-1 mx-auto"
                                        title={`Plan ${emp.name} direct in op ${DAYS_OF_WEEK[dayIdx]}`}
                                      >
                                        <Plus size={9} className="stroke-[3]" />
                                        <span>Plan in</span>
                                      </button>
                                    )}
                                  </div>
                                </td>
                              );
                            })}

                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* Pagination/Filter helper message */}
              <div className="bg-slate-50 px-5 py-3 border-t border-orange-100 flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                <span>Weergave: {filteredEmployees.length} van {employees.filter(e => e.id !== 'emp1').length} medewerkers</span>
                <span>💡 Tip: Gebruik de filters bovenaan om snel per statuut & ervaring te coördineren.</span>
              </div>
            </div>

          </div>
        );
      })()}

      {/* 2. RUILVERZOEKEN & OPENSTAANDE SHIFTEN TAB */}
      {activeSubTab === 'verzoeken' && (
        <div className="space-y-6 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-orange-100 pb-4">
            <div>
              <h2 className="text-xl font-black text-slate-800 font-sans tracking-tight uppercase flex items-center gap-2">
                <span>Ruilverzoeken & Openstaande Shiften</span>
                {swapRequests.filter(r => r.status === 'pending').length > 0 && (
                  <span className="text-xs bg-orange-500 text-white px-2.5 py-0.5 rounded-full font-black">
                    {swapRequests.filter(r => r.status === 'pending').length} open
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500">Beheer openstaande shiften waarop teamleden kunnen intekenen en keur onderlinge ruilverzoeken goed.</p>
            </div>
            
            <button
              type="button"
              onClick={() => {
                setSelectedShift({
                  isNew: true,
                  weekNumber: selectedManagerWeek,
                  status: 'draft',
                  day: 4,
                  startTime: '17:00',
                  endTime: '02:00',
                  notes: 'Openstaande shift: wie kan inspringen?'
                });
                setShowShiftModal(true);
              }}
              className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1.5 shadow-md transition cursor-pointer self-start sm:self-auto"
            >
              <Plus size={15} className="stroke-[3]" />
              <span>Nieuwe Openstaande Shift +</span>
            </button>
          </div>

          {/* SECTION A: OPENSTAANDE SHIFTEN MET INTEKENINGEN */}
          {(() => {
            const openShifts = swapRequests.filter(r => r.isOpenShift || r.requesterId === 'beheerder');
            const pendingOpenShifts = openShifts.filter(r => r.status === 'pending');
            return (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                    <span>📢 Openstaande Shiften voor Intekening</span>
                    <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                      {pendingOpenShifts.length} actief
                    </span>
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">Kandidaten kunnen hierop solliciteren via het Ruilbord in hun portaal</span>
                </div>

                {pendingOpenShifts.length === 0 ? (
                  <div className="bg-amber-50/50 border-2 border-dashed border-amber-200 rounded-3xl p-6 text-center text-xs text-slate-600 space-y-1.5">
                    <p className="font-bold text-slate-800">Geen actieve openstaande shiften</p>
                    <p className="text-[11px] text-slate-500">
                      Wil je een dienst openstellen zodat medewerkers kunnen intekenen? Klik op een dienst in het rooster en kies <strong>"📢 Openstellen voor Intekening"</strong> of klik rechtsboven op <strong>"Nieuwe Openstaande Shift +"</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingOpenShifts.map((req) => {
                      const shift = shifts.find(s => s.id === req.shiftId);
                      if (!shift) return null;
                      const originalEmp = employees.find(e => e.id === shift.employeeId);
                      const candidates = req.candidates || [];
                      const dayDateInfo = getDayDateInfo(shift.weekNumber || selectedManagerWeek, shift.day);

                      return (
                        <div 
                          key={req.id}
                          className="bg-white rounded-3xl p-5 border-2 border-amber-300 shadow-sm space-y-4 relative overflow-hidden"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500 text-white shadow-2xs">
                                  📢 Open Dienst
                                </span>
                                <span className="text-[10px] font-bold text-slate-400">Week {shift.weekNumber || selectedManagerWeek}</span>
                              </div>
                              <h4 className="font-black text-sm text-slate-800 tracking-tight mt-1">
                                {dayDateInfo.dayNameFull} {dayDateInfo.shortDate}
                              </h4>
                              <p className="text-xs font-bold text-orange-600">
                                {shift.startTime} - {shift.endTime} • {shift.department === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
                              </p>
                            </div>

                            <span className={`px-2.5 py-1 text-[10px] font-black uppercase rounded-full border ${
                              candidates.length > 0 ? 'bg-emerald-100 border-emerald-300 text-emerald-800' : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}>
                              {candidates.length} {candidates.length === 1 ? 'kandidaat' : 'kandidaten'}
                            </span>
                          </div>

                          {originalEmp && (
                            <div className="text-[11px] text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                              Oorspronkelijk gepland: <strong className="text-slate-800">{originalEmp.name}</strong>
                            </div>
                          )}

                          {req.reason && (
                            <div className="text-xs italic bg-amber-50/70 border border-amber-200 text-amber-950 p-2.5 rounded-xl">
                              "{req.reason}"
                            </div>
                          )}

                          {/* Candidates list & assignment */}
                          <div className="space-y-2 pt-1 border-t border-slate-100">
                            <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center justify-between">
                              <span>Ingetekende teamleden ({candidates.length}):</span>
                              <span className="text-[9px] font-medium text-slate-400">Kies wie de dienst krijgt</span>
                            </label>

                            {candidates.length === 0 ? (
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center text-xs text-slate-400 italic">
                                Nog geen kandidaten. Medewerkers zien deze dienst op hun portaal en kunnen direct intekenen.
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {candidates.map((cand) => {
                                  const candEmp = employees.find(e => e.id === cand.employeeId);
                                  return (
                                    <div 
                                      key={cand.employeeId}
                                      className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                                    >
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-black text-xs text-slate-850">{cand.employeeName}</span>
                                          {candEmp && renderStatuutBadge(candEmp.statuut)}
                                          {candEmp?.experience && (
                                            <span className="text-[9px] text-slate-500 font-semibold">({candEmp.experience})</span>
                                          )}
                                        </div>
                                        {cand.note && (
                                          <p className="text-[11px] text-slate-600 italic mt-0.5">"{cand.note}"</p>
                                        )}
                                        <p className="text-[9px] text-slate-400 font-medium mt-0.5">
                                          Ingetekend op: {new Date(cand.signedUpAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => {
                                          onApproveSwap(req.id, cand.employeeId);
                                          setSixWeeksSuccessMsg(`🎉 Openstaande dienst succesvol toegewezen aan ${cand.employeeName}!`);
                                          setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
                                        }}
                                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-tight flex items-center justify-center gap-1 shadow-xs transition active:scale-95 cursor-pointer shrink-0"
                                      >
                                        <Check size={13} className="stroke-[3]" />
                                        <span>Toewijzen ✓</span>
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="flex gap-2 pt-2 border-t border-slate-100">
                            <button
                              type="button"
                              onClick={() => {
                                onDeclineSwap(req.id);
                                setSixWeeksSuccessMsg('Openstelling geannuleerd.');
                                setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
                              }}
                              className="w-full py-2 border border-slate-300 hover:bg-slate-100 text-slate-600 rounded-xl text-xs font-bold transition cursor-pointer"
                            >
                              Sluiten / Verwijderen
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* SECTION B: ONDERLINGE RUILVERZOEKEN TUSSEN MEDEWERKERS */}
          {(() => {
            const peerSwaps = swapRequests.filter(r => !r.isOpenShift && r.requesterId !== 'beheerder');
            return (
              <div className="space-y-3 pt-4 border-t-2 border-slate-100">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                  <span>🔄 Onderlinge Ruilverzoeken tussen Collega's</span>
                  <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                    {peerSwaps.length} totaal
                  </span>
                </h3>

                {peerSwaps.length === 0 ? (
                  <div className="bg-white p-8 text-center rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                    <Check size={20} className="text-emerald-500 mx-auto" />
                    <h4 className="font-bold text-xs text-slate-700">Geen openstaande onderlinge verzoeken</h4>
                    <p className="text-[11px] text-slate-400">Alle onderlinge ruilingen zijn momenteel verwerkt.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {peerSwaps.map((req) => {
                      const requester = employees.find(e => e.id === req.requesterId);
                      const shift = shifts.find(s => s.id === req.shiftId);
                      const targetEmp = req.targetEmployeeId ? employees.find(e => e.id === req.targetEmployeeId) : null;
                      
                      if (!requester || !shift) return null;

                      return (
                        <div 
                          key={req.id} 
                          className={`bg-white rounded-3xl p-5 border-2 shadow-sm space-y-4 relative overflow-hidden ${
                            req.status === 'approved' ? 'border-emerald-500' : req.status === 'geweigerd' ? 'border-slate-300 bg-slate-50/50' : 'border-orange-100'
                          }`}
                        >
                          <div className="absolute top-4 right-4">
                            {req.status === 'pending' ? (
                              <span className="px-2.5 py-1 text-[10px] font-black uppercase tracking-tight rounded-full bg-orange-100 border border-orange-200 text-orange-950">Wacht op beheerder</span>
                            ) : req.status === 'approved' ? (
                              <span className="px-2.5 py-1 text-[10px] font-black uppercase tracking-tight rounded-full bg-emerald-100 border border-emerald-300 text-emerald-850">Goedgekeurd</span>
                            ) : (
                              <span className="px-2.5 py-1 text-[10px] font-black uppercase tracking-tight rounded-full bg-slate-100 border border-slate-200 text-slate-600">Geweigerd</span>
                            )}
                          </div>

                          <div className="flex items-center space-x-3">
                            <div 
                              className="w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-sm uppercase ring-2 ring-orange-200 border border-white"
                              style={{ backgroundColor: requester.color }}
                            >
                              {requester.name.split(' ').map(n => n[0]).join('')}
                            </div>
                            <div>
                              <h4 className="font-black text-xs text-slate-800 uppercase tracking-tight">{requester.name}</h4>
                              <p className="text-[10px] text-slate-400 font-bold uppercase">Aangevraagd: {req.date}</p>
                            </div>
                          </div>

                          <div className="bg-orange-50/40 p-4 rounded-xl border border-orange-100 text-xs text-slate-755 space-y-2 font-medium">
                            <div className="flex justify-between font-black text-slate-800 uppercase tracking-tight">
                              <span>Originele Dienst:</span>
                              <span className="text-orange-600">{DAYS_OF_WEEK[shift.day]}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Tijdstip:</span>
                              <span className="font-bold text-slate-700">{shift.startTime} - {shift.endTime}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-slate-750">Ruilen met / Overname door:</span>
                              {targetEmp ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-100 border border-orange-200 text-orange-950">
                                  {targetEmp.name}
                                </span>
                              ) : (
                                <span className="text-[11px] font-black uppercase text-orange-500 tracking-tight bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-100">Open Aanbod</span>
                              )}
                            </div>
                            {shift.notes && (
                              <div className="pt-2 border-t border-orange-100 text-slate-500 italic">
                                "{shift.notes}"
                              </div>
                            )}
                          </div>

                          <div className="space-y-1">
                            <p className="text-[10px] text-orange-650 uppercase tracking-wide font-black">Opgegeven Reden:</p>
                            <blockquote className="bg-orange-100/50 text-orange-950 px-3.5 py-2.5 rounded-xl text-xs italic border border-orange-200/50 font-medium">
                              "{req.reason}"
                            </blockquote>
                          </div>

                          {req.status === 'pending' && (
                            <div className="flex space-x-2 pt-2">
                              <button
                                onClick={() => onDeclineSwap(req.id)}
                                className="flex-1 py-2.5 border-2 border-orange-200 hover:bg-orange-50 text-orange-700 hover:text-orange-900 text-xs font-black uppercase tracking-tight rounded-xl transition"
                              >
                                Weigeren
                              </button>
                              <button
                                onClick={() => onApproveSwap(req.id)}
                                className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-lg transition flex items-center justify-center space-x-1.5"
                              >
                                <Check size={14} className="stroke-[3]" />
                                <span>Goedkeuren +</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* 3. BERICHETEN TAB */}
      {activeSubTab === 'berichten' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-sans">
          
          {/* Post notice form - Vibrant Palette Theme */}
          <div className="bg-white p-5 rounded-3xl shadow-sm border-2 border-orange-100 space-y-4 md:col-span-1 h-fit">
            <div>
              <h3 className="font-extrabold text-sm text-slate-850 flex items-center gap-2 uppercase tracking-tight">
                <Megaphone size={16} className="text-orange-500 shrink-0" />
                <span>Nieuw bericht plaatsen</span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">Medewerkers zien dit direct opvallend op hun startscherm.</p>
            </div>

            <form onSubmit={handleCreateNotice} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">Titel</label>
                <input
                  type="text"
                  required
                  placeholder="Bijv. Gewijzigde sluitdiensttijden"
                  value={newNotice.title}
                  onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
                  className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 placeholder-slate-400 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">Categorie</label>
                <select
                  value={newNotice.category}
                  onChange={(e) => setNewNotice({ ...newNotice, category: e.target.value as any })}
                  className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-black uppercase focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="planning">Planningsupdate 📅</option>
                  <option value="wijziging">Belangrijke Wijziging 🔄</option>
                  <option value="belangrijk">Urgent / Belangrijk ⚠️</option>
                  <option value="algemeen">Algemeen 💬</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">Inhoud mededeling</label>
                <textarea
                  required
                  rows={4}
                  placeholder="Type hier je mededeling voor het team..."
                  value={newNotice.content}
                  onChange={(e) => setNewNotice({ ...newNotice, content: e.target.value })}
                  className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 placeholder-slate-400 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-lg transition duration-150 active:scale-95 cursor-pointer"
              >
                Groepsbericht Verzenden +
              </button>
            </form>
          </div>

          {/* Active Notices list */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-tight">Actieve Berichten op het Personeelspaneel</h3>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {notices.length} {notices.length === 1 ? 'bericht' : 'berichten'}
              </span>
            </div>
            
            <div className="space-y-4">
              {notices.length === 0 ? (
                <div className="bg-white p-8 text-center rounded-3xl border-2 border-dashed border-orange-200 text-slate-400 text-xs font-bold uppercase">
                  Er zijn momenteel geen actieve mededelingen.
                </div>
              ) : (
                notices.map((not) => {
                  const replyText = managerNoticeReplyText[not.id] || '';
                  const totalComments = not.comments?.length || 0;
                  const reactions = not.reactions || {};
                  const reactionEntries = Object.entries(reactions).filter(([_, users]) => users.length > 0);

                  return (
                    <div key={not.id} className="bg-white p-5 rounded-3xl shadow-sm border-2 border-orange-100 space-y-4 relative">
                      <div className="flex items-start space-x-3.5">
                        <span className={`w-2.5 h-12 rounded-full shrink-0 ${
                          not.category === 'planning' ? 'bg-blue-400' : 
                          not.category === 'wijziging' ? 'bg-orange-400' : 
                          not.category === 'belangrijk' ? 'bg-rose-500' : 'bg-slate-400'
                        }`} />
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center justify-between">
                            <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border border-current ${CATEGORY_COLORS[not.category]}`}>
                              {not.category}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-400 font-bold uppercase">{not.date}</span>

                              {/* Direct Share button for Notice (WhatsApp & Messenger) */}
                              {onShareWhatsAppNotice && (
                                <button
                                  type="button"
                                  onClick={() => onShareWhatsAppNotice(not)}
                                  className="flex items-center gap-1 px-2.5 py-1 bg-gradient-to-r from-emerald-50 to-blue-50 hover:from-emerald-100 hover:to-blue-100 text-slate-800 border border-slate-300 rounded-xl text-[10px] font-black transition cursor-pointer active:scale-95"
                                  title="Deel deze mededeling via WhatsApp of Facebook Messenger in de teamgroep"
                                >
                                  <MessageSquare size={11} className="text-emerald-600" />
                                  <span>Deel (WhatsApp / Messenger)</span>
                                </button>
                              )}
                              
                              {/* Delete Notice Button for Manager */}
                              {onDeleteNotice && (
                                noticeToDeleteId === not.id ? (
                                  <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2 py-1 rounded-xl shadow-xs">
                                    <span className="text-[10px] font-black text-rose-700">Wissen?</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteNotice(not.id);
                                        setNoticeToDeleteId(null);
                                      }}
                                      className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black cursor-pointer shadow-xs transition active:scale-95"
                                    >
                                      Ja, wis
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setNoticeToDeleteId(null)}
                                      className="px-1.5 py-0.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-[10px] font-bold cursor-pointer transition"
                                    >
                                      Nee
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setNoticeToDeleteId(not.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                                    title="Mededeling verwijderen"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          <h4 className="font-black text-xs text-slate-800 font-sans uppercase tracking-tight">{not.title}</h4>
                          <p className="text-xs text-slate-650 leading-relaxed font-sans">{not.content}</p>

                          <div className="pt-2 border-t border-slate-100 flex flex-wrap justify-between items-center text-[10px] text-slate-400 gap-2">
                            <span className="font-bold">Geplaatst door: <strong className="text-slate-600">{not.author}</strong></span>
                            
                            {/* Reactions Summary */}
                            {reactionEntries.length > 0 && (
                              <div className="flex items-center gap-1.5">
                                {reactionEntries.map(([emoji, userIds]) => (
                                  <span key={emoji} className="bg-orange-50 border border-orange-200 text-slate-700 px-2 py-0.5 rounded-full font-bold text-[10px]">
                                    {emoji} {userIds.length}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Comments & Replies Section */}
                      <div className="bg-slate-50/80 rounded-2xl p-3.5 border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black uppercase tracking-tight text-slate-700 flex items-center gap-1.5">
                            <MessageCircle size={13} className="text-orange-500" />
                            <span>Reacties van Medewerkers ({totalComments})</span>
                          </span>
                        </div>

                        {/* List existing comments */}
                        {not.comments && not.comments.length > 0 ? (
                          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                            {not.comments.map((cmt) => (
                              <div key={cmt.id} className="bg-white p-2.5 rounded-xl border border-slate-200 text-xs shadow-2xs space-y-1">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-black text-slate-800 text-[11px]">{cmt.authorName}</span>
                                    <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase ${
                                      cmt.authorRole === 'beheerder'
                                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}>
                                      {cmt.authorRole === 'beheerder' ? '👑 Beheerder' : 'Medewerker'}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[9px] text-slate-400">
                                      {new Date(cmt.createdAt).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' })} • {new Date(cmt.createdAt).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })}
                                    </span>
                                    {onDeleteNoticeComment && (
                                      <button
                                        type="button"
                                        onClick={() => onDeleteNoticeComment(not.id, cmt.id)}
                                        className="text-slate-300 hover:text-rose-500 p-0.5 rounded transition cursor-pointer"
                                        title="Verwijder deze reactie"
                                      >
                                        <X size={12} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <p className="text-slate-700 text-xs font-medium leading-snug">{cmt.content}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-400 italic">Nog geen reacties geplaatst op dit bericht.</p>
                        )}

                        {/* Manager quick reply form */}
                        {onAddNoticeComment && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!replyText.trim()) return;
                              onAddNoticeComment(
                                not.id,
                                'beheerder_hans',
                                'Hans Stevens',
                                'beheerder',
                                replyText.trim()
                              );
                              setManagerNoticeReplyText(prev => ({ ...prev, [not.id]: '' }));
                            }}
                            className="flex gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => {
                                const val = e.target.value;
                                setManagerNoticeReplyText(prev => ({ ...prev, [not.id]: val }));
                              }}
                              placeholder="Reageer als beheerder (Hans Stevens)..."
                              className="flex-1 bg-white border border-slate-250 text-slate-800 placeholder-slate-400 rounded-xl px-3 py-1.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
                            />
                            <button
                              type="submit"
                              disabled={!replyText.trim()}
                              className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1 transition cursor-pointer shadow-xs active:scale-95 shrink-0"
                            >
                              <Send size={12} />
                              <span>Reageren</span>
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. PERSOONEEL TAB */}
      {activeSubTab === 'team' && (
        <div className="space-y-4 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">Team Overzicht</h2>
              <p className="text-xs text-slate-500 font-medium">Beheer medewerkers, contactgegevens, rechten en pincodes.</p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowExcelSyncModal(true)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                title="Personeel importeren of exporteren via Excel"
              >
                <FileSpreadsheet size={15} />
                <span>Excel Beheer</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewEmp({
                    name: '',
                    department: 'zaal',
                    statuut: 'Student',
                    experience: 'Beginner',
                    role: 'medewerker',
                    email: '',
                    phone: '',
                    facebookUrl: '',
                    birthDate: '',
                    pin: '1234'
                  });
                  setShowEmployeeModal(true);
                }}
                className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <UserPlus size={15} />
                <span>Nieuw Teamlid</span>
              </button>
            </div>
          </div>

          {/* Actieve Beheerders Overzicht Banner */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200/80 rounded-2xl p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black shadow-sm">
                  <Crown size={16} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-tight text-amber-950">
                    Actieve Beheerders met Dashboard-Toegang
                  </h3>
                  <p className="text-[11px] text-amber-900 font-medium">
                    Deze personen kunnen inloggen op het Beheerdersdashboard met hun naam/e-mail en persoonlijke PIN.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {deduplicateEmployees(employees).filter(e => e.role === 'beheerder').map(admin => (
                  <span 
                    key={admin.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-black bg-white border border-amber-300 text-amber-950 shadow-2xs"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span>{admin.name}</span>
                    <span className="text-[10px] text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded font-mono">PIN: {admin.pin || '1234'}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sortEmployeesByFirstName(deduplicateEmployees(employees)).map((emp) => {
              const empShifts = shifts.filter(s => s.employeeId === emp.id);
              const publishedShifts = empShifts.filter(s => s.status === 'published');
              const publishedCount = publishedShifts.length;
              const unconfirmedCount = publishedShifts.filter(s => !s.acknowledged).length;

              // Acceptance status for current week
              const hasAcceptedWeekly = publishedCount > 0 && unconfirmedCount === 0;
              const hasUnconfirmedWeekly = publishedCount > 0 && unconfirmedCount > 0;

              const isEditing = editingEmployeeId === emp.id;

              return (
                <div key={emp.id} className="bg-white p-5 rounded-3xl shadow-sm border-2 border-orange-100 flex flex-col justify-between space-y-4 hover:shadow-md transition duration-150 text-left">
                  {isEditing ? (
                    // EDIT MODE
                    <div className="space-y-3 w-full">
                      <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                        <span className="text-[10px] font-black uppercase text-orange-600">Teamlid Bewerken</span>
                        <span className="text-[10px] text-slate-400 font-bold">ID: {emp.id}</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Naam</label>
                          <input
                            type="text"
                            value={editEmpName}
                            onChange={(e) => setEditEmpName(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-extrabold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Afdeling</label>
                          <select
                            value={editEmpDepartment}
                            onChange={(e) => setEditEmpDepartment(e.target.value as Department)}
                            className="w-full bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold cursor-pointer"
                          >
                            <option value="zaal">🍽️ Zaal</option>
                            <option value="keuken">🍳 Keuken</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Statuut</label>
                          <select
                            value={editEmpStatuut}
                            onChange={(e) => setEditEmpStatuut(e.target.value as EmployeeStatuut)}
                            className="w-full bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-semibold cursor-pointer"
                          >
                            <option value="Student">Student</option>
                            <option value="Flexi">Flexi</option>
                            <option value="Vast">Vast</option>
                            <option value="Extra">Extra</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Ervaring</label>
                          <select
                            value={editEmpExperience}
                            onChange={(e) => setEditEmpExperience(e.target.value as ExperienceLevel)}
                            className="w-full bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-semibold cursor-pointer"
                          >
                            <option value="Beginner">Beginner</option>
                            <option value="Gemiddeld">Gemiddeld</option>
                            <option value="Ervaren">Ervaren</option>
                            <option value="Verantwoordelijke">Verantwoordelijke</option>
                          </select>
                        </div>
                      </div>

                      {/* Geboortedatum (verplicht voor studenten) */}
                      <div className="space-y-1 bg-amber-50/60 border border-amber-200/80 rounded-xl p-2.5">
                        <label className="text-[10px] font-bold text-slate-700 uppercase flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <span>🎂 Geboortedatum</span>
                            {editEmpStatuut === 'Student' && (
                              <span className="text-[8px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded border border-rose-200 uppercase">
                                Verplicht voor studenten
                              </span>
                            )}
                          </span>
                          {editEmpBirthDate && calculateAge(editEmpBirthDate) !== null && (
                            <span className="text-[10px] font-black text-slate-800">
                              {calculateAge(editEmpBirthDate)} jaar
                            </span>
                          )}
                        </label>
                        <input
                          type="date"
                          value={editEmpBirthDate}
                          onChange={(e) => setEditEmpBirthDate(e.target.value)}
                          className="w-full bg-white border border-slate-300 text-slate-850 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold"
                        />
                        {editEmpBirthDate && calculateAge(editEmpBirthDate) !== null && (
                          <div className="pt-0.5">
                            {calculateAge(editEmpBirthDate)! < 18 ? (
                              <p className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1 flex items-center gap-1">
                                <span>🔞</span>
                                <span>Minderjarig (&lt;18 jaar): mag niet na 23u00 werken en max. 8 uur per dag.</span>
                              </p>
                            ) : (
                              <p className="text-[10px] font-semibold text-emerald-700 flex items-center gap-1">
                                <span>✓</span>
                                <span>Meerderjarig (18+ jaar)</span>
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">E-mail</label>
                          <input
                            type="email"
                            placeholder="mail@example.com"
                            value={editEmpEmail}
                            onChange={(e) => setEditEmpEmail(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Telefoon</label>
                          <input
                            type="text"
                            placeholder="0470..."
                            value={editEmpPhone}
                            onChange={(e) => setEditEmpPhone(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
                          <Facebook size={10} className="text-[#1877F2]" />
                          <span>Facebook Profiel URL</span>
                        </label>
                        <input
                          type="text"
                          placeholder="bijv. facebook.com/naam of https://..."
                          value={editEmpFacebook}
                          onChange={(e) => setEditEmpFacebook(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-semibold"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-700 uppercase flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <KeyRound size={11} className="text-orange-600" />
                            <span>Persoonlijke Pincode (PIN)</span>
                          </span>
                          <span className="text-[9px] text-slate-400 font-medium">4 cijfers</span>
                        </label>
                        <div className="flex gap-2 items-center">
                          <input
                            type="text"
                            maxLength={4}
                            placeholder="1234"
                            value={editEmpPin}
                            onChange={(e) => setEditEmpPin(e.target.value.replace(/[^0-9]/g, ''))}
                            className="w-24 bg-slate-50 border border-slate-250 text-slate-850 rounded-xl px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-mono font-bold text-center tracking-widest"
                          />
                          <button
                            type="button"
                            onClick={() => setEditEmpPin('1234')}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-bold transition cursor-pointer"
                          >
                            Reset naar 1234
                          </button>
                        </div>
                      </div>

                      {/* Rol & Rechten (Beheerder toewijzen) */}
                      <div className="space-y-1 bg-amber-50/70 border border-amber-200 rounded-xl p-2.5">
                        <label className="text-[10px] font-bold text-slate-700 uppercase flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <ShieldCheck size={12} className="text-amber-600" />
                            <span>Rol & Rechten</span>
                          </span>
                          {editEmpRole === 'beheerder' && (
                            <span className="text-[9px] font-black text-amber-900 bg-amber-200 px-1.5 py-0.2 rounded border border-amber-300">
                              👑 Beheerder
                            </span>
                          )}
                        </label>
                        <select
                          value={editEmpRole}
                          onChange={(e) => setEditEmpRole(e.target.value as 'medewerker' | 'beheerder')}
                          className="w-full bg-white border border-slate-300 text-slate-850 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold cursor-pointer"
                        >
                          <option value="medewerker">Medewerker (Personeelsportaal)</option>
                          <option value="beheerder">👑 Beheerder (Beheerdersdashboard toegang)</option>
                        </select>
                      </div>

                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setSelectedAvatarEmployee(emp)}
                          className="w-full py-1.5 px-2.5 bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 rounded-xl text-xs font-black uppercase tracking-tight flex items-center justify-center space-x-1.5 transition cursor-pointer"
                          title="Profielfoto maken met camera of uploaden"
                        >
                          <Camera size={13} className="stroke-[2.5]" />
                          <span>{emp.avatarUrl ? 'Foto Wijzigen (Camera)' : 'Foto Toevoegen (Camera)'}</span>
                        </button>
                      </div>

                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleSaveEmployeeEdit(emp)}
                          className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md transition duration-100 active:scale-95 cursor-pointer text-center"
                        >
                          Opslaan ✓
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingEmployeeId(null)}
                          className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold uppercase transition duration-100 active:scale-95 cursor-pointer text-center"
                        >
                          Annuleer
                        </button>
                      </div>
                    </div>
                  ) : (
                    // VIEW MODE
                    <>
                      <div className="flex justify-between items-start">
                        <div className="flex items-center space-x-3 text-left">
                          {/* AVATAR PLACEHOLDER / PHOTO WITH CAMERA BUTTON OVERLAY */}
                          <button
                            type="button"
                            onClick={() => setSelectedAvatarEmployee(emp)}
                            className="group relative cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-500 focus:ring-offset-2 rounded-full shrink-0"
                            title="Klik om profielfoto via camera te maken of aan te passen"
                          >
                            <div 
                              className="w-13 h-13 rounded-full overflow-hidden flex items-center justify-center font-black text-sm text-white uppercase shadow-md ring-2 ring-orange-200 border-2 border-white relative transition duration-150 group-hover:scale-105"
                              style={{ backgroundColor: emp.color }}
                            >
                              {emp.avatarUrl ? (
                                <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                              ) : (
                                emp.name.split(' ').map(n => n[0]).join('')
                              )}
                              
                              {/* Hover Camera Overlay */}
                              <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                <Camera size={18} className="stroke-[2.5]" />
                              </div>
                            </div>

                            {/* Camera Indicator Badge */}
                            <span 
                              className={`absolute -bottom-1 -right-1 p-1 rounded-full shadow-md border transition ${
                                emp.avatarUrl 
                                  ? 'bg-emerald-500 text-white border-white' 
                                  : 'bg-white text-orange-600 border-orange-200 group-hover:bg-orange-500 group-hover:text-white'
                              }`}
                              title={emp.avatarUrl ? 'Foto actief in Firebase (klik om te wijzigen)' : 'Geen foto (klik om met camera te maken)'}
                            >
                              <Camera size={11} className="stroke-[2.5]" />
                            </span>
                          </button>

                          <div>
                            <div className="flex items-center space-x-1.5">
                              <h4 className="font-extrabold text-xs text-slate-800 uppercase tracking-tight">{emp.name}</h4>
                              {emp.avatarUrl && (
                                <span className="inline-flex items-center px-1.5 py-0.2 rounded-full text-[8px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200" title="Profielfoto opgeslagen in Firebase">
                                  📸 Foto
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1.5 items-center">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                emp.department === 'keuken' 
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300' 
                                  : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                              }`}>
                                {emp.department === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
                              </span>
                              {emp.role === 'beheerder' && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-200 text-amber-950 border border-amber-300 shadow-2xs">
                                  👑 Beheerder
                                </span>
                              )}
                              {renderStatuutBadge(emp.statuut)}
                              {emp.birthDate ? (
                                <span 
                                  className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight ${
                                    isMinorStudent(emp)
                                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  }`}
                                  title={isMinorStudent(emp) ? 'Minderjarige student: mag niet na 23u00 werken en max 8u per dag' : '18+ medewerker'}
                                >
                                  🎂 {calculateAge(emp.birthDate)}j {isMinorStudent(emp) ? '(-18 Jr: max 23u)' : ''}
                                </span>
                              ) : isStudent(emp) ? (
                                <span 
                                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-amber-100 text-amber-900 border border-amber-300"
                                  title="Geboortedatum is verplicht voor studenten om wettelijke -18 regels te controleren"
                                >
                                  ⚠️ Geboortedatum ontbreekt
                                </span>
                              ) : null}
                              {renderExperienceBadge(emp.experience)}
                              {(() => {
                                const empHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, shifts);
                                const compliance = checkWeeklyHoursCompliance(emp, empHours);
                                if (compliance.isOvertime) {
                                  return (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-rose-100 text-rose-950 border border-rose-300" title={`Week ${selectedManagerWeek}: ${empHours}u (>45u limiet)`}>
                                      <AlertTriangle size={10} className="text-rose-600" />
                                      <span>Wk {selectedManagerWeek}: {empHours}u (&gt;45u)</span>
                                    </span>
                                  );
                                }
                                if (compliance.isVastUnderhours) {
                                  return (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-amber-100 text-amber-950 border border-amber-300" title={`Week ${selectedManagerWeek}: ${empHours}u / 42u`}>
                                      <CircleAlert size={10} className="text-amber-700" />
                                      <span>Wk {selectedManagerWeek}: {empHours}u (&lt;42u)</span>
                                    </span>
                                  );
                                }
                                if (compliance.isVastOptimal) {
                                  return (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tight bg-emerald-50 text-emerald-900 border border-emerald-300">
                                      <span>✓ Wk {selectedManagerWeek}: {empHours}u</span>
                                    </span>
                                  );
                                }
                                if (empHours > 0) {
                                  return (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tight bg-slate-50 text-slate-600 border border-slate-200">
                                      <span>Wk {selectedManagerWeek}: {empHours}u</span>
                                    </span>
                                  );
                                }
                                return null;
                              })()}
                              {hasAcceptedWeekly ? (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  ✓ Akkoord
                                </span>
                              ) : hasUnconfirmedWeekly ? (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-amber-50 text-amber-800 border border-amber-200">
                                  Te Bevestigen
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tight bg-slate-50 text-slate-500 border border-slate-200">
                                  Ongepland
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`w-2.5 h-2.5 rounded-full border border-white ring-2 ${emp.active ? 'bg-emerald-500 ring-emerald-100' : 'bg-slate-300 ring-slate-100'}`} title={emp.active ? "Actief" : "Standby"} />

                          {/* TOGGLE BEHEERDER BUTTON */}
                          <button
                            type="button"
                            onClick={() => {
                              const nextRole = emp.role === 'beheerder' ? 'medewerker' : 'beheerder';
                              onUpdateEmployee({ ...emp, role: nextRole });
                              setSixWeeksSuccessMsg(nextRole === 'beheerder' 
                                ? `👑 ${emp.name} is nu Beheerder en kan inloggen in het Beheerdersdashboard!`
                                : `${emp.name} is nu ingesteld als gewone medewerker.`);
                              setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
                            }}
                            className={`p-2 sm:p-1.5 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center rounded-xl border transition cursor-pointer ${
                              emp.role === 'beheerder'
                                ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
                                : 'bg-slate-50 hover:bg-amber-50 text-slate-400 hover:text-amber-800 border-slate-200'
                            }`}
                            title={emp.role === 'beheerder' ? "Beheerder (klik om te wijzigen naar medewerker)" : "Promoveer naar Beheerder (toegang tot dashboard)"}
                          >
                            <ShieldCheck size={14} className="stroke-[2.5]" />
                          </button>

                          {/* EDIT BUTTON */}
                          <button
                            onClick={() => handleStartEmployeeEdit(emp)}
                            className="p-2 sm:p-1.5 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-orange-600 hover:text-orange-800 bg-orange-50 hover:bg-orange-100 border border-orange-100 rounded-xl transition cursor-pointer"
                            title="Medewerker bewerken (statuut, ervaring, etc.)"
                          >
                            <Tag size={14} className="stroke-[2.5]" />
                          </button>

                          {onDeleteEmployee && emp.id !== 'emp1' && (
                            <button
                              onClick={() => onDeleteEmployee(emp.id)}
                              className="p-2 sm:p-1.5 min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 flex items-center justify-center text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition cursor-pointer"
                              title="Medewerker definitief verwijderen"
                            >
                              <Trash2 size={14} className="stroke-[2.5]" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Display contact details if filled */}
                      {(emp.email || emp.phone || emp.facebookUrl) && (
                        <div className="text-[10px] text-slate-500 space-y-0.5 bg-slate-50 p-2 rounded-2xl border border-slate-100 text-left">
                          {emp.email && <div className="flex items-center gap-1"><span className="text-slate-400">✉</span> {emp.email}</div>}
                          {emp.phone && <div className="flex items-center gap-1"><span className="text-slate-400">📞</span> {emp.phone}</div>}
                          {emp.facebookUrl && (
                            <div className="flex items-center gap-1">
                              <Facebook size={10} className="text-[#1877F2] shrink-0" />
                              <a href={emp.facebookUrl} target="_blank" rel="noopener noreferrer" className="text-[#1877F2] hover:underline truncate max-w-[200px]">
                                Facebook Profiel ↗
                              </a>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Personal Staff PIN code row */}
                      <div className="flex items-center justify-between text-[10px] bg-orange-50/70 p-1.5 rounded-xl border border-orange-200/60 mt-1">
                        <div className="flex items-center gap-1.5 text-slate-700">
                          <KeyRound size={12} className="text-orange-600 shrink-0" />
                          <span className="font-bold text-slate-600">Login PIN:</span>
                          <span className="font-mono font-black text-xs text-orange-950 bg-white px-1.5 py-0.5 rounded border border-orange-200 shadow-xs tracking-wider">
                            {emp.pin || '1234'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleResetEmployeePin(emp)}
                          className="text-[9px] font-black uppercase text-orange-700 hover:text-orange-900 bg-white hover:bg-orange-100 border border-orange-250 px-2 py-0.5 rounded-lg transition cursor-pointer"
                          title="Reset deze pincode terug naar 1234"
                        >
                          Reset naar 1234
                        </button>
                      </div>

                      <div className="border-t border-orange-50 my-1 py-1" />

                      <div className="flex items-center justify-between text-[11px]">
                        <div className="text-slate-500 font-bold uppercase tracking-tight">
                          Totaal: <strong className="text-orange-600 font-black">{empShifts.length}</strong> diensten
                        </div>

                        {publishedCount === 0 ? (
                          <span className="px-2.5 py-1 text-[10px] rounded-full bg-slate-100 text-slate-500 font-black border border-slate-200 uppercase tracking-tight text-center">
                            Geen shifts
                          </span>
                        ) : unconfirmedCount > 0 ? (
                          <span className="px-2.5 py-1 text-[10px] rounded-full bg-rose-100 text-rose-800 font-black border border-rose-200 uppercase tracking-tight">
                            {unconfirmedCount} Onbevestigd
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 text-[10px] rounded-full bg-emerald-100 text-emerald-800 font-black border border-emerald-200 uppercase tracking-tight text-center flex items-center gap-0.5 justify-center">
                            <Check size={11} className="stroke-[3.5]" /> Akkoord ✓
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}

            {employees.filter(e => e.id !== 'emp1').length === 0 && (
              <div className="col-span-full bg-white rounded-3xl p-10 text-center border-2 border-dashed border-orange-200 shadow-sm space-y-3">
                <div className="w-14 h-14 bg-orange-50 text-orange-600 rounded-2xl mx-auto flex items-center justify-center border border-orange-200">
                  <Users size={28} />
                </div>
                <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">Geen personeelsleden geregistreerd</h3>
                <p className="text-xs text-slate-500 font-semibold max-w-md mx-auto">
                  Er zijn momenteel geen medewerkers in het systeem. Klik hierboven op <strong className="text-orange-600">"Nieuw Teamlid +"</strong> of gebruik <strong className="text-orange-600">"Excel Beheer (.xlsx / .csv)"</strong> om uw team in bulk in te laden.
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowEmployeeModal(true)}
                    className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-md transition cursor-pointer"
                  >
                    + Teamlid Toevoegen
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExcelSyncModal(true)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase tracking-tight rounded-xl transition border border-slate-200 cursor-pointer"
                  >
                    📊 Excel Importeren
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. UREN ANALYSE TAB (DAGOVERZICHT EFFECTIEVE UREN + 4 WEKEN GRAFIEK + MIJN APP-TIJD) */}
      {activeSubTab === 'uren_analyse' && (
        <div className="space-y-4 font-sans animate-in fade-in duration-200">
          <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-2xs overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setUrenSubView('dagoverzicht')}
              className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer whitespace-nowrap shrink-0 ${
                urenSubView === 'dagoverzicht'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Dagoverzicht per Dag
            </button>
            <button
              type="button"
              onClick={() => setUrenSubView('vier_weken')}
              className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer whitespace-nowrap shrink-0 ${
                urenSubView === 'vier_weken'
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              4-Weken Overzicht
            </button>
            <button
              type="button"
              onClick={() => setUrenSubView('app_tijd')}
              className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                urenSubView === 'app_tijd'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Clock size={13} />
              <span>Mijn App-Tijd</span>
            </button>
          </div>

          {urenSubView === 'dagoverzicht' ? (
            <ManagerDailyWorkedHoursOverview
              employees={employees}
              shifts={shifts}
              workedHours={workedHours}
              initialWeekNumber={selectedManagerWeek}
              onSaveWorkedHours={onSaveWorkedHours}
              onDeleteWorkedHours={onDeleteWorkedHours}
            />
          ) : urenSubView === 'vier_weken' ? (
            <StaffWorkedHoursPast4WeeksChart
              employees={employees}
              shifts={shifts}
              workedHours={workedHours}
              defaultReferenceWeek={selectedManagerWeek}
            />
          ) : (
            <ManagerAppTimeTracker
              logs={managerWorkLogs}
              todayDateStr={getLocalDateStr()}
              isTimerPaused={isManagerTimerPaused}
              isActivelyTracking={isManagerActivelyTracking}
              onTogglePause={() => onToggleManagerTimerPause && onToggleManagerTimerPause()}
              onSaveLog={(entry) => onSaveManagerWorkLog && onSaveManagerWorkLog(entry)}
              onDeleteLog={(logId) => onDeleteManagerWorkLog && onDeleteManagerWorkLog(logId)}
            />
          )}
        </div>
      )}


      {/* BEHEERDER BESCHIKBAARHEID INGEVEN / BEWERKEN MODAL */}
      {showEnterAvailabilityModal && (() => {
        const targetEmp = employees.find(e => e.id === managerAvailTargetEmpId) || employees[0];
        const targetWk = managerAvailTargetWeek;
        const meta = getWeekMeta(targetWk);

        const setAllDaysStatus = (status: DayAvailability['status'], startTime = 'Open', endTime = 'Sluit') => {
          setManagerAvailDays(Array.from({ length: 7 }, (_, i) => ({
            day: i,
            status,
            startTime: status !== 'unavailable' ? startTime : undefined,
            endTime: status !== 'unavailable' ? endTime : undefined,
            notes: ''
          })));
        };

        const setWeekendAvailable = () => {
          setManagerAvailDays(prev => prev.map(d => {
            // 4 = Vrijdag, 5 = Zaterdag, 6 = Zondag
            if (d.day >= 4) {
              return { ...d, status: 'available', startTime: '16:00', endTime: 'Sluit' };
            }
            return { ...d, status: 'unavailable', startTime: undefined, endTime: undefined };
          }));
        };

        const updateDayField = (dayIdx: number, updates: Partial<DayAvailability>) => {
          setManagerAvailDays(prev => prev.map(d => d.day === dayIdx ? { ...d, ...updates } : d));
        };

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="bg-white w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-orange-200 overflow-hidden flex flex-col max-h-[92dvh]">
              {/* Header */}
              <div className="px-6 py-4 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center text-xl shrink-0">
                    📝
                  </div>
                  <div>
                    <h3 className="text-lg font-black uppercase tracking-tight">
                      Beschikbaarheid Ingeven door Beheerder
                    </h3>
                    <p className="text-xs text-orange-100 font-medium">
                      Geef hier namens personeelsleden hun beschikbaarheid op voor een specifieke week of als wekelijks vaste shiften.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEnterAvailabilityModal(false)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form Body */}
              <div className="p-6 space-y-5 overflow-y-auto flex-1 text-left">
                {/* Top row: Employee selector & Type selector */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-orange-50/60 p-4 rounded-2xl border border-orange-200">
                  <div>
                    <label className="text-xs font-black uppercase text-slate-700 tracking-tight block mb-1.5">
                      Kies Personeelslid:
                    </label>
                    <select
                      value={managerAvailTargetEmpId}
                      onChange={(e) => {
                        const empId = e.target.value;
                        setManagerAvailTargetEmpId(empId);
                        const newEmp = employees.find(em => em.id === empId);
                        if (newEmp) {
                          loadAvailForEmployee(newEmp, managerAvailTargetWeek, managerAvailIsRecurring);
                        }
                      }}
                      className="w-full bg-white border-2 border-orange-300 text-slate-800 font-black rounded-xl px-3 py-2 text-xs uppercase tracking-tight focus:outline-none focus:ring-2 focus:ring-orange-400 cursor-pointer shadow-xs"
                    >
                      {sortEmployeesByFirstName(deduplicateEmployees(employees.filter(e => e.id !== 'emp1'))).map(emp => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.statuut} • {emp.department === 'keuken' ? 'Keuken' : 'Zaal'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-black uppercase text-slate-700 tracking-tight block mb-1.5">
                      Type Invoer:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setManagerAvailIsRecurring(false);
                          if (targetEmp) loadAvailForEmployee(targetEmp, managerAvailTargetWeek, false);
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer flex items-center justify-center gap-1 border ${
                          !managerAvailIsRecurring
                            ? 'bg-orange-500 text-white border-orange-600 shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300'
                        }`}
                      >
                        <CalendarIcon size={12} />
                        <span>Specifieke Week</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setManagerAvailIsRecurring(true);
                          if (targetEmp) loadAvailForEmployee(targetEmp, managerAvailTargetWeek, true);
                        }}
                        className={`py-2 px-3 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer flex items-center justify-center gap-1 border ${
                          managerAvailIsRecurring
                            ? 'bg-orange-500 text-white border-orange-600 shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300'
                        }`}
                      >
                        <span>🔁 Vaste Herhaling</span>
                      </button>
                    </div>
                  </div>
                </div>

                {!managerAvailIsRecurring ? (
                  <div className="flex items-center gap-2 flex-wrap bg-slate-50 p-3 rounded-2xl border border-slate-200">
                    <span className="text-xs font-black uppercase text-slate-600 mr-2">Selecteer Week:</span>
                    {activeWeeks.map(w => {
                      const isSpecial = w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER;
                      return (
                        <button
                          key={w.weekNumber}
                          type="button"
                          onClick={() => {
                            setManagerAvailTargetWeek(w.weekNumber);
                            if (targetEmp) loadAvailForEmployee(targetEmp, w.weekNumber, false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                            managerAvailTargetWeek === w.weekNumber
                              ? isSpecial 
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs ring-2 ring-amber-300'
                                : 'bg-orange-500 text-white shadow-xs'
                              : isSpecial
                                ? 'bg-amber-50 text-amber-950 border border-amber-300 hover:bg-amber-100'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSpecial ? '⭐ Speciale dagen' : `Week ${w.weekNumber}`}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-indigo-50/70 p-3 rounded-2xl border border-indigo-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base">🔁</span>
                      <div>
                        <p className="font-extrabold text-indigo-950">Vaste wekelijkse beschikbaarheid (terugkerend patroon)</p>
                        <p className="text-[11px] text-indigo-800">Wordt automatisch toegepast op alle toekomstige weken waarvoor geen specifieke invoer is.</p>
                      </div>
                    </div>
                    <select
                      value={managerAvailFrequency}
                      onChange={(e) => setManagerAvailFrequency(e.target.value as any)}
                      className="bg-white border border-indigo-300 text-indigo-950 font-bold rounded-xl px-2.5 py-1 text-xs"
                    >
                      <option value="every_week">Elke week herhalen</option>
                      <option value="even_weeks">Om de 2 weken (Even)</option>
                      <option value="odd_weeks">Om de 2 weken (Oneven)</option>
                    </select>
                  </div>
                )}

                {/* Quick Preset Buttons */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase text-slate-500">Snel-knoppen:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setManagerAvailDays(prev => prev.map(d => {
                        const isFriSat = d.day === 4 || d.day === 5;
                        return {
                          ...d,
                          status: isFriSat ? 'available' : 'unavailable',
                          startTime: isFriSat ? '18:00' : undefined,
                          endTime: isFriSat ? 'Sluit' : undefined
                        };
                      }));
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-black uppercase transition cursor-pointer"
                  >
                    🍻 Enkel Vrijdag & Zaterdag
                  </button>
                  <button
                    type="button"
                    onClick={setWeekendAvailable}
                    className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-300 text-[10.5px] font-black uppercase transition cursor-pointer"
                  >
                    📅 Enkel Weekend (Vr-Zo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllDaysStatus('available', 'Open', 'Sluit')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10.5px] font-black uppercase transition cursor-pointer"
                  >
                    ✓ Alles Beschikbaar (Open-Sluit)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllDaysStatus('available', '16:00', '23:00')}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 text-[10.5px] font-black uppercase transition cursor-pointer"
                  >
                    🕒 Avonddienst (16u - 23u)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllDaysStatus('unavailable')}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-300 text-[10.5px] font-black uppercase transition cursor-pointer"
                  >
                    ✕ Alles Niet-Beschikbaar (Geen vaste dagen)
                  </button>
                </div>

                {/* Days of the Week configuration */}
                <div className="space-y-3">
                  {DAYS_OF_WEEK.map((dName, dIdx) => {
                    const isSpecial = managerAvailTargetWeek === SPECIAL_DAYS_WEEK_NUMBER && !managerAvailIsRecurring;
                    const specialDay = isSpecial ? SPECIAL_DAYS_LIST[dIdx] : null;
                    const displayDayName = specialDay ? specialDay.title : dName;
                    const dInfo = getDayDateInfo(managerAvailTargetWeek, dIdx);
                    const dayData = managerAvailDays.find(d => d.day === dIdx) || {
                      day: dIdx,
                      status: 'available' as const,
                      startTime: 'Open',
                      endTime: 'Sluit',
                      notes: ''
                    };

                    return (
                      <div
                        key={dIdx}
                        className={`p-3.5 rounded-2xl border-2 transition ${
                          dayData.status === 'preferred' ? 'bg-amber-50/80 border-amber-300' :
                          dayData.status === 'available' ? 'bg-emerald-50/70 border-emerald-300' :
                          dayData.status === 'unavailable' ? 'bg-rose-50/70 border-rose-300' :
                          'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="w-36 shrink-0">
                            <span className="font-black text-xs uppercase text-slate-800 block">{displayDayName}</span>
                            {!managerAvailIsRecurring && (
                              <div className="flex items-center gap-1 mt-0.5">
                                <span className="text-[11px] font-bold text-orange-700">{dInfo.shortDate}</span>
                                {specialDay?.closingNote && (
                                  <span className="text-[8px] font-black text-rose-700 bg-rose-100 px-1 py-0.2 rounded">
                                    ⚠️ {specialDay.closingNote}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Status Options */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => updateDayField(dIdx, { 
                                status: 'available', 
                                startTime: dayData.startTime || 'Open', 
                                endTime: dayData.endTime || 'Sluit' 
                              })}
                              className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer border ${
                                dayData.status === 'available'
                                  ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                  : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
                              }`}
                            >
                              ✓ Beschikbaar
                            </button>
                            <button
                              type="button"
                              onClick={() => updateDayField(dIdx, { 
                                status: 'preferred', 
                                startTime: dayData.startTime || 'Open', 
                                endTime: dayData.endTime || 'Sluit' 
                              })}
                              className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer border ${
                                dayData.status === 'preferred'
                                  ? 'bg-amber-500 text-amber-950 border-amber-600 shadow-xs font-black'
                                  : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
                              }`}
                            >
                              ⭐ Voorkeur
                            </button>
                            <button
                              type="button"
                              onClick={() => updateDayField(dIdx, { 
                                status: 'unavailable', 
                                startTime: undefined, 
                                endTime: undefined 
                              })}
                              className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer border ${
                                dayData.status === 'unavailable'
                                  ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                                  : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-50'
                              }`}
                            >
                              ✕ Niet-beschikbaar
                            </button>
                          </div>

                          {/* Time fields (only for available/preferred) */}
                          {dayData.status !== 'unavailable' ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={dayData.startTime || ''}
                                onChange={(e) => updateDayField(dIdx, { startTime: e.target.value })}
                                placeholder="Van (16:00)"
                                className="w-24 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 text-center"
                              />
                              <span className="text-slate-400 font-bold">-</span>
                              <input
                                type="text"
                                value={dayData.endTime || ''}
                                onChange={(e) => updateDayField(dIdx, { endTime: e.target.value })}
                                placeholder="Tot (23:00)"
                                className="w-24 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 text-center"
                              />
                            </div>
                          ) : (
                            <div className="text-xs text-rose-600 font-bold italic px-2">
                              Hele dag niet inzetbaar
                            </div>
                          )}
                        </div>

                        {/* Day note input */}
                        <div className="mt-2 pt-2 border-t border-black/5 flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Notitie:</span>
                          <input
                            type="text"
                            value={dayData.notes || ''}
                            onChange={(e) => updateDayField(dIdx, { notes: e.target.value })}
                            placeholder="Optionele opmerking (bijv. 'Moet op tijd weg ivm trein')"
                            className="flex-1 bg-white/90 border border-slate-200 rounded-lg px-2 py-0.5 text-xs text-slate-700 placeholder:text-slate-350"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Overall notes */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                  <label className="text-xs font-black uppercase text-slate-700 tracking-tight block mb-1">
                    Algemene toelichting / afspraak door beheerder Hans Stevens:
                  </label>
                  <input
                    type="text"
                    value={managerAvailNotes}
                    onChange={(e) => setManagerAvailNotes(e.target.value)}
                    placeholder="Bijv: 'Telefonisch afgesproken met medewerker op 29/09'"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800"
                  />
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-slate-500 font-medium">
                  🔒 Beschikbaarheid wordt direct opgeslagen in Google Cloud Firestore en bijgewerkt in alle roosters.
                </p>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => setShowEnterAvailabilityModal(false)}
                    className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs uppercase tracking-tight rounded-xl transition cursor-pointer"
                  >
                    Annuleren
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveManagerAvailability}
                    className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-lg transition active:scale-95 cursor-pointer flex items-center gap-1.5"
                  >
                    <Check size={14} className="stroke-[3]" />
                    <span>Opslaan & Toepassen ✓</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MEDEWERKER BESCHIKBAARHEID DETAIL OVERZICHT MODAL */}
      {selectedAvailabilityDetail && (() => {
        const targetEmp = selectedAvailabilityDetail.employee;
        const targetWk = selectedAvailabilityDetail.weekNumber;
        const meta = getWeekMeta(targetWk);
        const effResult = getEffectiveEmployeeAvailability(targetEmp, targetWk, availabilities);
        const effAvail = effResult.availability;
        const isFromRec = effResult.source === 'recurring';

        const scheduledShifts = shifts.filter(s => 
          s.employeeId === targetEmp.id && 
          (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWk
        );

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl border-2 border-orange-200 overflow-hidden flex flex-col max-h-[92dvh]">
              {/* Header */}
              <div className="px-6 py-4 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span 
                    className="w-10 h-10 rounded-2xl overflow-hidden flex items-center justify-center font-black text-sm text-white uppercase shadow-md border-2 border-white/80 shrink-0"
                    style={{ backgroundColor: targetEmp.color }}
                  >
                    {targetEmp.avatarUrl ? (
                      <img src={targetEmp.avatarUrl} alt={targetEmp.name} className="w-full h-full object-cover" />
                    ) : (
                      targetEmp.name.split(' ').map(n => n[0]).join('')
                    )}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black uppercase tracking-tight">{targetEmp.name}</h3>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/30">
                        {targetEmp.statuut}
                      </span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/30">
                        {targetEmp.department === 'keuken' ? 'Keuken' : 'Zaal'}
                      </span>
                    </div>
                    <p className="text-xs text-orange-100 font-medium">
                      Beschikbaarheidsdetails • <strong>Week {targetWk}</strong> ({meta.dateRange})
                      {isFromRec && ' • 🔁 Vaste herhaling'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAvailabilityDetail(null)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-4 overflow-y-auto flex-1 text-left">
                <div className="flex items-center justify-between text-xs text-slate-600 pb-2 border-b border-slate-100">
                  <span>Overzicht van alle ingediende voorkeuren & beschikbare uren:</span>
                  {effAvail ? (
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      ✓ Beschikbaarheid ingediend
                    </span>
                  ) : (
                    <span className="font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      ⚠️ Nog niet ingediend door medewerker
                    </span>
                  )}
                </div>

                <div className="space-y-2.5">
                  {DAYS_OF_WEEK.map((dName, dIdx) => {
                    const dInfo = getDayDateInfo(targetWk, dIdx);
                    const dAvail = effAvail?.days.find(d => d.day === dIdx);
                    const dShifts = scheduledShifts.filter(s => s.day === dIdx);

                    const status = dAvail?.status || 'none';
                    const isPref = status === 'preferred';
                    const isAv = status === 'available';
                    const isUn = status === 'unavailable';

                    return (
                      <div 
                        key={dIdx}
                        className={`p-3.5 rounded-2xl border transition ${
                          isPref ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-200' :
                          isAv ? 'bg-emerald-50/60 border-emerald-300 ring-1 ring-emerald-200' :
                          isUn ? 'bg-rose-50/60 border-rose-250 text-rose-950' :
                          'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-24 shrink-0">
                              <span className="font-black text-xs uppercase text-slate-800 block">{dName}</span>
                              <span className="text-[11px] font-bold text-orange-700">{dInfo.shortDate}</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isPref ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950 font-black text-xs inline-flex items-center gap-1 border border-amber-300 shadow-2xs">
                                  ⭐ Voorkeur
                                </span>
                              ) : isAv ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-950 font-black text-xs inline-flex items-center gap-1 border border-emerald-300 shadow-2xs">
                                  ✓ Beschikbaar
                                </span>
                              ) : isUn ? (
                                <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 font-black text-xs inline-flex items-center gap-1 border border-rose-200 shadow-2xs">
                                  ✕ Niet-beschikbaar
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 italic">Geen opgave</span>
                              )}
                            </div>
                          </div>

                          {/* Uren & Shift status */}
                          <div className="flex flex-wrap items-center gap-2">
                            {(isPref || isAv) && (
                              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 shadow-2xs text-xs font-black text-slate-800">
                                <Clock size={12} className="text-orange-600" />
                                <span>Van: <strong>{dAvail?.startTime || 'Open'}</strong> tot <strong>{dAvail?.endTime || 'Sluit'}</strong></span>
                              </div>
                            )}

                            {dShifts.length > 0 ? (
                              <span className="text-[11px] font-black px-2.5 py-1 rounded-xl bg-purple-100 text-purple-900 border border-purple-200">
                                📅 Shift ingepland: {dShifts.map(s => `${s.startTime}-${s.endTime}`).join(', ')}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAvailabilityDetail(null);
                                  handleOpenAddShift(targetEmp.id, dIdx);
                                }}
                                className="px-2.5 py-1 text-[11px] font-black rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-950 border border-orange-300 transition cursor-pointer active:scale-95 flex items-center gap-1"
                              >
                                <Plus size={12} className="stroke-[3]" />
                                <span>Plan Dienst</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {dAvail?.notes && (
                          <div className="mt-2 text-xs italic text-slate-700 bg-white/80 p-2 rounded-xl border border-slate-200/80">
                            💬 Toelichting van {targetEmp.name}: "{dAvail.notes}"
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-slate-500 font-medium">
                  💡 Tip: Je kunt in het toevoegen/bewerken venster van een dienst direct met één klik de gewenste uren overnemen.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const emp = targetEmp;
                      const wk = targetWk;
                      setSelectedAvailabilityDetail(null);
                      handleOpenEnterAvailabilityModal(emp, wk);
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-tight rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-md active:scale-95"
                  >
                    <PenLine size={13} />
                    <span>Beschikbaarheid Aanpassen / Ingeven</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAvailabilityDetail(null)}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    Sluiten
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* SHIFT TOEVOEGEN/BEWERKEN MODAL */}
      {showShiftModal && (() => {
        const modalWeekNumber = selectedShift.weekNumber !== undefined ? selectedShift.weekNumber : selectedManagerWeek;
        const currentDayIndex = selectedShift.day !== undefined ? selectedShift.day : 0;
        const currentAssignedEmp = employees.find(e => e.id === selectedShift.employeeId);
        const currentEmpAge = currentAssignedEmp ? calculateAge(currentAssignedEmp.birthDate) : null;
        const isSelectedEmpMinor = currentAssignedEmp ? isMinorStudent(currentAssignedEmp) : false;
        const isSelectedEmpMissingDob = currentAssignedEmp ? isStudentMissingBirthDate(currentAssignedEmp) : false;

        const currentShiftValidation = selectedShift.employeeId && selectedShift.startTime && selectedShift.endTime && selectedShift.day !== undefined
          ? validateMinorShift(
              currentAssignedEmp,
              { startTime: selectedShift.startTime, endTime: selectedShift.endTime, day: selectedShift.day },
              shifts.filter(s => s.weekNumber === modalWeekNumber),
              selectedShift.id
            )
          : { valid: true, isMinor: false, age: null, shiftHours: 0, error: undefined };

        const hasValidationError = !currentShiftValidation.valid || Boolean(shiftValidationError);
        const activeErrorMessage = currentShiftValidation.error || shiftValidationError;

        // Urenberekening voor deze dienst & week om overwerk (>45u) en contractnorm (<42u) live te bewaken
        const otherShiftsInWeek = shifts.filter(s =>
          s.employeeId === currentAssignedEmp?.id &&
          (s.weekNumber || CURRENT_WEEK_NUMBER) === modalWeekNumber &&
          s.id !== selectedShift.id
        );
        const existingWeekHours = Math.round(
          otherShiftsInWeek.reduce((sum, s) => sum + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes), 0) * 10
        ) / 10;
        const currentShiftDuration = calculateShiftDurationHours(
          selectedShift.startTime || '17:00',
          selectedShift.endTime || '01:00',
          selectedShift.day !== undefined ? selectedShift.day : 0,
          selectedShift.notes
        );
        const shiftTiming = getShiftTimingDetails({
          startTime: selectedShift.startTime || '17:00',
          endTime: selectedShift.endTime || '01:00',
          day: selectedShift.day !== undefined ? selectedShift.day : 0,
          notes: selectedShift.notes
        });
        const projectedWeekHours = Math.round((existingWeekHours + currentShiftDuration) * 10) / 10;
        const projectedCompliance = checkWeeklyHoursCompliance(currentAssignedEmp, projectedWeekHours);

        // Ensure all weeks including current week, upcoming weeks, archived weeks, and modalWeek are available
        const modalWeeks = (() => {
          const map = new Map<number, WeekMeta>();
          activeWeeks.forEach(w => map.set(w.weekNumber, w));
          archivedWeeks.forEach(w => {
            if (!map.has(w.weekNumber)) map.set(w.weekNumber, w);
          });
          if (!map.has(modalWeekNumber)) {
            map.set(modalWeekNumber, getWeekMeta(modalWeekNumber));
          }
          return Array.from(map.values()).sort((a, b) => a.weekNumber - b.weekNumber);
        })();

        return (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 p-0 sm:p-4">
            <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full sm:max-w-md p-5 sm:p-6 shadow-xl space-y-4 max-h-[92dvh] overflow-y-auto">
              <div className="flex justify-between items-center">
                <h3 className="text-base font-bold text-slate-800">
                  {selectedShift.isNew ? 'Nieuwe Dienst Toevoegen' : 'Dienst Bewerken'}
                </h3>
                <button 
                  onClick={() => setShowShiftModal(false)}
                  className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full transition cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Wettelijke waarschuwingen voor minderjarigen & studenten */}
              {isSelectedEmpMissingDob && (
                <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Geboortedatum ontbreekt voor {currentAssignedEmp?.name}</p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Studenten &lt; 18 jaar mogen niet na 23u00 werken en maximaal 8u per dag. Vul de geboortedatum in via Medewerkers om de regels automatisch te handhaven.
                    </p>
                  </div>
                </div>
              )}

              {isSelectedEmpMinor && (
                <div className="bg-rose-50 border-2 border-rose-300 rounded-2xl p-3 text-xs text-rose-950 flex items-start gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black flex items-center gap-1.5">
                      <span>🔞 Minderjarige student ({currentAssignedEmp?.name}, {currentEmpAge} jaar)</span>
                    </p>
                    <p className="text-[11px] text-rose-800 mt-0.5 font-medium">
                      Arbeidswetgeving: verboden te werken na <strong>23u00</strong> (geen Sluit/Hulpsluit) en maximaal <strong>8 uur per dag</strong>.
                    </p>
                  </div>
                </div>
              )}

              {hasValidationError && (
                <div className="bg-red-50 border-2 border-red-500 rounded-2xl p-3 text-xs text-red-900 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-red-650 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-red-700 uppercase tracking-tight">Wettelijke Arbeidsbeperking (-18 Jaar)</p>
                    <p className="text-[11px] font-bold text-red-800 mt-0.5">{activeErrorMessage}</p>
                  </div>
                </div>
              )}

              {/* Visuele Waarschuwing Overwerk (> 45 uur) in Dienstvenster */}
              {currentAssignedEmp && projectedCompliance.isOvertime && (
                <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-3 text-xs text-rose-950 flex items-start gap-2.5 shadow-xs animate-in fade-in">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-rose-700 uppercase tracking-tight flex items-center gap-1.5">
                      <span>⚠️ Overwerk Waarschuwing: &gt; 45 uur in Week {modalWeekNumber}</span>
                    </p>
                    <p className="text-[11px] font-bold text-rose-900 mt-0.5">
                      Met deze dienst ({currentShiftDuration}u) heeft <strong>{currentAssignedEmp.name}</strong> in totaal <strong>{projectedWeekHours} uur</strong> ingepland in Week {modalWeekNumber} (reeds {existingWeekHours}u ingepland). Dit overschrijdt de maximale norm van 45u om overwerk te voorkomen (+{projectedCompliance.excessHours}u te veel)!
                    </p>
                  </div>
                </div>
              )}

              {/* Visuele Waarschuwing Vaste Kracht Onder Norm (< 42 uur) in Dienstvenster */}
              {currentAssignedEmp && projectedCompliance.isVastUnderhours && (
                <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-3 text-xs text-amber-950 flex items-start gap-2.5 shadow-xs animate-in fade-in">
                  <CircleAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-amber-850 uppercase tracking-tight flex items-center gap-1.5">
                      <span>⚠️ Vaste Medewerker: Onder 42 uur Contractnorm</span>
                    </p>
                    <p className="text-[11px] font-bold text-amber-900 mt-0.5">
                      <strong>{currentAssignedEmp.name}</strong> is een vaste kracht. Na deze dienst ({currentShiftDuration}u) staat het weektotaal op <strong>{projectedWeekHours} uur</strong> in Week {modalWeekNumber}. Dit is nog onder de voltijdse contractnorm van 42 uur per week (tekort van {projectedCompliance.shortageHours}u).
                    </p>
                  </div>
                </div>
              )}

              {/* Vaste Kracht Optimaal Bereikt in Dienstvenster (42-45u) */}
              {currentAssignedEmp && projectedCompliance.isVastOptimal && (
                <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-2.5 text-xs text-emerald-900 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 stroke-[3]" />
                  <span className="font-bold text-[11px]">
                    ✓ <strong>{currentAssignedEmp.name}</strong> zit met deze dienst op <strong>{projectedWeekHours} uur</strong> (op contractnorm van 42-45u/week).
                  </span>
                </div>
              )}

              <form onSubmit={handleSaveShift} className="space-y-4">
                
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-600">Weekrooster</label>
                    <span className="text-[11px] font-bold text-orange-600">
                      {getWeekMeta(modalWeekNumber).dateRange}
                    </span>
                  </div>
                  <select
                    value={modalWeekNumber}
                    onChange={(e) => {
                      const newWeek = parseInt(e.target.value);
                      setShiftValidationError(null);
                      setSelectedShift({ ...selectedShift, weekNumber: newWeek });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold cursor-pointer"
                  >
                    {modalWeeks.map(w => (
                      <option key={w.weekNumber} value={w.weekNumber}>
                        {w.label} ({w.dateRange}) {w.isUpcoming ? '• (Vanaf volgende week)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 🔁 CONTINUÏTEITS-TIP IN DIENSTVENSTER */}
                {(() => {
                  const modalContinuityCandidates = getDayContinuityCandidates(
                    currentDayIndex,
                    modalWeekNumber,
                    employees,
                    shifts,
                    availabilities
                  );
                  if (modalContinuityCandidates.length === 0) return null;

                  return (
                    <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl border-2 border-indigo-300 p-3 text-xs text-indigo-950 space-y-2 shadow-2xs">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 font-black text-indigo-950 text-[11px] uppercase tracking-tight">
                          <Repeat size={13} className="text-indigo-700" />
                          <span>Continuïteit in de bezetting ({DAYS_OF_WEEK[currentDayIndex]}):</span>
                        </div>
                        <span className="text-[9.5px] font-bold text-indigo-700 bg-indigo-100 px-1.5 py-0.2 rounded border border-indigo-200">
                          W{modalWeekNumber - 1} ➔ W{modalWeekNumber}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-indigo-900/80 leading-tight">
                        Onderstaande medewerkers stonden vorige week op deze dag ingepland én zijn nu beschikbaar:
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {modalContinuityCandidates.map(c => {
                          const cEmp = employees.find(e => e.id === c.employeeId);
                          if (!cEmp) return null;
                          const isSelected = selectedShift.employeeId === c.employeeId;
                          return (
                            <button
                              key={c.employeeId}
                              type="button"
                              onClick={() => {
                                setSelectedShift({
                                  ...selectedShift,
                                  employeeId: c.employeeId,
                                  department: c.previousShift.department || (cEmp.department === 'keuken' ? 'keuken' : 'zaal'),
                                  startTime: c.previousShift.startTime,
                                  endTime: c.previousShift.endTime,
                                  role: c.previousShift.role || selectedShift.role,
                                  notes: c.previousShift.notes ? `${c.previousShift.notes} (Continuïteit W${c.previousWeekNumber})` : `Continuïteit uit Week ${c.previousWeekNumber}`
                                });
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black transition cursor-pointer flex items-center gap-1.5 border shadow-2xs ${
                                isSelected 
                                  ? 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-300' 
                                  : 'bg-white hover:bg-indigo-100 text-indigo-950 border-indigo-200'
                              }`}
                              title={`Vorige week (W${c.previousWeekNumber}): ${c.previousShift.startTime} - ${c.previousShift.endTime}. Klik om direct ${cEmp.name} te selecteren!`}
                            >
                              <Repeat size={11} className={isSelected ? 'text-white' : 'text-indigo-600'} />
                              <span>{cEmp.name}</span>
                              <span className="text-[9.5px] font-bold opacity-80">({c.previousShift.startTime}-{c.previousShift.endTime})</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Medewerker</label>
                    <select
                      required
                      value={selectedShift.isOpenShift && (!selectedShift.employeeId || selectedShift.employeeId === 'open_shift') ? 'open_shift' : (selectedShift.employeeId || '')}
                      onChange={(e) => {
                        setShiftValidationError(null);
                        const empId = e.target.value;
                        if (empId === 'open_shift') {
                          setSelectedShift({
                            ...selectedShift,
                            employeeId: 'open_shift',
                            isOpenShift: true,
                            status: 'published'
                          });
                        } else {
                          const emp = employees.find(x => x.id === empId);
                          setSelectedShift({ 
                            ...selectedShift, 
                            employeeId: empId,
                            department: emp?.department || selectedShift.department || 'zaal'
                          });
                        }
                      }}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="" disabled>Kies medewerker...</option>
                      <option value="open_shift" className="font-black text-amber-900 bg-amber-100">
                        📢 OPEN DIENST (Zelf inplannen door medewerkers)
                      </option>
                      {sortEmployeesByFirstName(employees).map(e => {
                        const isContinuityCandidate = getDayContinuityCandidates(
                          currentDayIndex,
                          modalWeekNumber,
                          [e],
                          shifts,
                          availabilities
                        ).length > 0;

                        return (
                          <option key={e.id} value={e.id}>
                            {isContinuityCandidate ? '🔁 ' : ''}{e.name} ({e.department === 'keuken' ? 'Keuken' : 'Zaal'} - {e.statuut}{isContinuityCandidate ? ' • CONTINUÏTEIT ✨' : ''}{e.birthDate && calculateAge(e.birthDate) ? ` - ${calculateAge(e.birthDate)}j` : ''})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Afdeling (Tabblad)</label>
                    <select
                      required
                      value={selectedShift.department || 'zaal'}
                      onChange={(e) => setSelectedShift({ ...selectedShift, department: e.target.value as Department })}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                    >
                      <option value="zaal">🍽️ Zaal (IDM Zaal)</option>
                      <option value="keuken">🍳 Keuken (IDM Keuken)</option>
                    </select>
                  </div>
                </div>

                {/* Banner: Openstellen voor Zelf-Inplannen */}
                <div className={`p-3 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 ${
                  selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift'
                    ? 'bg-amber-50/90 border-amber-300 ring-2 ring-amber-200'
                    : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-black text-xs uppercase tracking-tight text-slate-800">
                      <span>📢 Openstellen voor Zelf-Inplannen</span>
                      {(selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift') && (
                        <span className="text-[9px] bg-amber-400 text-amber-950 font-black px-1.5 py-0.2 rounded-full uppercase">
                          Actief
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Zet deze shift open zodat personeelsleden zichzelf hierop in het portaal kunnen inroosteren.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextOpen = !(selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift');
                      setSelectedShift({
                        ...selectedShift,
                        isOpenShift: nextOpen,
                        employeeId: nextOpen && (!selectedShift.employeeId || selectedShift.employeeId === '') ? 'open_shift' : selectedShift.employeeId,
                        status: nextOpen ? 'published' : selectedShift.status
                      });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer active:scale-95 shrink-0 border ${
                      selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift'
                        ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-sm'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    {selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift' ? '✓ Opengezet' : '+ Openzetten'}
                  </button>
                </div>

                {/* Beschikbare & niet-ingeplande medewerkers live indicator */}
                {Boolean(selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift') && (() => {
                  const candidateShift: Shift = {
                    id: selectedShift.id || 'preview_id',
                    employeeId: selectedShift.employeeId || 'open_shift',
                    day: currentDayIndex,
                    weekNumber: modalWeekNumber,
                    startTime: selectedShift.startTime || '12:00',
                    endTime: selectedShift.endTime || '20:00',
                    department: selectedShift.department || 'zaal',
                    acknowledged: false,
                    status: 'published'
                  };
                  const eligibleStaff = findAvailableUnscheduledStaffForShift(candidateShift, employees, shifts, availabilities);

                  return (
                    <div className="bg-emerald-50/90 border border-emerald-300 rounded-2xl p-3 text-xs space-y-2 animate-in fade-in">
                      <div className="flex items-center justify-between font-bold text-emerald-900">
                        <span className="flex items-center gap-1.5 font-black uppercase text-[11px]">
                          <span>🔔 Beschikbare personen voor deze dienst:</span>
                          <span className="bg-emerald-200 text-emerald-950 px-2 py-0.5 rounded-full text-[10px]">
                            {eligibleStaff.length} beschikbaar
                          </span>
                        </span>
                        <span className="text-[10px] text-emerald-800 font-semibold">
                          Niet ingepland op {DAYS_OF_WEEK[currentDayIndex]}
                        </span>
                      </div>
                      {eligibleStaff.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {eligibleStaff.map(emp => (
                            <span key={emp.id} className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-xl border border-emerald-250 text-emerald-950 text-[11px] font-bold shadow-2xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>{emp.name}</span>
                              <span className="text-[10px] text-slate-500 font-normal">({emp.department})</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-emerald-800 italic">
                          Er zijn momenteel geen medewerkers die beschikbaar hebben opgegeven en nog vrij zijn op {DAYS_OF_WEEK[currentDayIndex]}.
                        </p>
                      )}
                      <p className="text-[10px] text-emerald-700 font-medium">
                        💡 Deze beschikbare personen ontvangen automatisch een direct bericht in hun portaal zodra deze dienst wordt vrijgegeven!
                      </p>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-600">Dag van de week</label>
                      <span className="text-[11px] font-black text-orange-600">
                        {getDayDateInfo(modalWeekNumber, currentDayIndex).shortDate}
                      </span>
                    </div>
                    <select
                      required
                      value={selectedShift.day !== undefined ? selectedShift.day : 0}
                      onChange={(e) => {
                        setShiftValidationError(null);
                        setSelectedShift({ ...selectedShift, day: parseInt(e.target.value) });
                      }}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                    >
                      {DAYS_OF_WEEK.map((d, idx) => {
                        const dayInfo = getDayDateInfo(modalWeekNumber, idx);
                        return (
                          <option key={idx} value={idx}>
                            {d} ({dayInfo.shortDate})
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Dienststatus</label>
                    <select
                      required
                      value={selectedShift.status || 'draft'}
                      onChange={(e) => setSelectedShift({ ...selectedShift, status: e.target.value as any })}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="draft">Ontwerp (Geheim)</option>
                      <option value="published">Gepubliceerd (Zichtbaar)</option>
                    </select>
                  </div>
                </div>

                {/* Medewerker Beschikbaarheidsindicator & 1-Klik Uren Overname */}
                {currentAssignedEmp && (() => {
                  const empAvailData = getEffectiveEmployeeAvailability(currentAssignedEmp, modalWeekNumber, availabilities);
                  const dayAvailInfo = empAvailData.availability?.days.find(d => d.day === currentDayIndex);
                  
                  if (!dayAvailInfo) {
                    return (
                      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-2.5 flex items-center justify-between text-xs text-slate-600">
                        <span className="flex items-center gap-1.5 font-medium">
                          <Info size={14} className="text-slate-400" />
                          <span>Geen specifieke beschikbaarheid opgegeven voor {DAYS_OF_WEEK[currentDayIndex]}</span>
                        </span>
                      </div>
                    );
                  }

                  const isPreferred = dayAvailInfo.status === 'preferred';
                  const isAvail = dayAvailInfo.status === 'available';
                  const isUnavail = dayAvailInfo.status === 'unavailable';

                  return (
                    <div className={`p-3 rounded-2xl border text-xs space-y-1.5 ${
                      isPreferred ? 'bg-amber-50/90 border-amber-300 text-amber-950 ring-1 ring-amber-200' :
                      isAvail ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950 ring-1 ring-emerald-200' :
                      'bg-rose-50/90 border-rose-300 text-rose-950 ring-1 ring-rose-200'
                    }`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-black uppercase text-[11px]">
                          <span>{isPreferred ? '⭐ Voorkeur Medewerker' : isAvail ? '✓ Beschikbaar' : '✕ Niet-beschikbaar'}</span>
                          {empAvailData.source === 'recurring' && (
                            <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200 font-bold lowercase">
                              🔁 vaste herhaling
                            </span>
                          )}
                        </div>
                        {(isPreferred || isAvail) && (dayAvailInfo.startTime || dayAvailInfo.endTime) && (
                          <button
                            type="button"
                            onClick={() => {
                              setShiftValidationError(null);
                              setSelectedShift({
                                ...selectedShift,
                                startTime: dayAvailInfo.startTime || 'Open',
                                endTime: dayAvailInfo.endTime || 'Sluit'
                              });
                            }}
                            className="text-[10px] font-black uppercase bg-white hover:bg-orange-50 text-orange-700 border border-orange-300 px-2 py-1 rounded-lg shadow-2xs transition cursor-pointer flex items-center gap-1 active:scale-95"
                            title="Klik om de opgegeven uren direct in te vullen"
                          >
                            <Zap size={11} className="fill-orange-500 text-orange-500" />
                            <span>Neem uren over ({dayAvailInfo.startTime || 'Open'} - {dayAvailInfo.endTime || 'Sluit'})</span>
                          </button>
                        )}
                      </div>

                      {(isPreferred || isAvail) && (
                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-800">
                          <Clock size={12} className="text-orange-600 shrink-0" />
                          <span>Opgegeven uren: <strong className="text-orange-950 bg-white/90 px-1.5 py-0.5 rounded border border-orange-200">{dayAvailInfo.startTime || 'Open'} tot {dayAvailInfo.endTime || 'Sluit'}</strong></span>
                        </div>
                      )}

                      {dayAvailInfo.notes && (
                        <p className="text-[10.5px] italic text-slate-700 bg-white/80 p-1.5 rounded-lg border border-slate-200/80">
                          Toelichting: "{dayAvailInfo.notes}"
                        </p>
                      )}

                      {isUnavail && (
                        <p className="text-[11px] font-black text-rose-700">
                          ⚠️ Let op: {currentAssignedEmp.name} heeft aangegeven niet beschikbaar te zijn op {DAYS_OF_WEEK[currentDayIndex]}!
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Begintijd</label>
                    <input
                      type="text"
                      required
                      placeholder="Bijv. Open, 16u00, 17u00"
                      value={selectedShift.startTime || ''}
                      onChange={(e) => {
                        setShiftValidationError(null);
                        setSelectedShift({ ...selectedShift, startTime: e.target.value });
                      }}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {['Open', '10u00', '15u30', '16u00', '16u30', '17u00'].map((time) => (
                        <button
                          type="button"
                          key={time}
                          onClick={() => {
                            setShiftValidationError(null);
                            setSelectedShift({ ...selectedShift, startTime: time });
                          }}
                          className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold transition cursor-pointer ${
                            selectedShift.startTime === time ? 'bg-orange-500 text-white border-orange-600' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {time}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600 flex items-center justify-between">
                      <span>Eindtijd</span>
                      {isSelectedEmpMinor && (
                        <span className="text-[9px] font-black text-rose-600">Max. 23u00</span>
                      )}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={isSelectedEmpMinor ? "Bijv. 18u00, 22u00, 23u00" : "Bijv. 18u00, Sluit, Hulpsluit"}
                      value={selectedShift.endTime || ''}
                      onChange={(e) => {
                        setShiftValidationError(null);
                        setSelectedShift({ ...selectedShift, endTime: e.target.value });
                      }}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(isSelectedEmpMinor 
                        ? ['18u00', '20u00', '21u00', '22u00', '23u00'] 
                        : ['18u00', '23u00', '23u30', 'Sluit', 'Hulpsluit']
                      ).map((time) => (
                        <button
                          type="button"
                          key={time}
                          onClick={() => {
                            setShiftValidationError(null);
                            setSelectedShift({ ...selectedShift, endTime: time });
                          }}
                          className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold transition cursor-pointer ${
                            selectedShift.endTime === time ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {time}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Urenberekening en Sluit/Hulpsluit toelichting */}
                <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
                  shiftTiming.isSluit 
                    ? 'bg-purple-50/90 border-purple-200 text-purple-950'
                    : shiftTiming.isHulpsluit
                    ? 'bg-amber-50/90 border-amber-200 text-amber-950'
                    : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}>
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-bold">
                      {shiftTiming.isSluit && <span className="text-purple-600">🌙</span>}
                      {shiftTiming.isHulpsluit && <span className="text-amber-600">⚡</span>}
                      <span>Berekende dienstduur:</span>
                      <span className="font-black text-orange-600 font-mono text-sm">{currentShiftDuration} uur</span>
                    </div>
                    {shiftTiming.explanation ? (
                      <p className="text-[11px] opacity-80 font-medium">
                        {shiftTiming.explanation}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500 font-medium">
                        Standaard dienstduur ({selectedShift.startTime || 'Open'} tot {selectedShift.endTime || 'Sluit'})
                      </p>
                    )}
                  </div>
                  {shiftTiming.badgeLabel && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-tight bg-white border border-current shadow-2xs shrink-0">
                      {shiftTiming.badgeLabel}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Speciale instructies of opmerkingen</label>
                  <textarea
                    rows={2}
                    placeholder="Bijv: Inclusief opruimen"
                    value={selectedShift.notes || ''}
                    onChange={(e) => setSelectedShift({ ...selectedShift, notes: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none animate-none"
                  />
                </div>

                {/* Openstaande Dienst Toggle */}
                <div className="bg-amber-50/80 border-2 border-amber-300 rounded-2xl p-3 space-y-1.5">
                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <span className="text-xs font-black uppercase tracking-tight text-amber-950 flex items-center gap-1.5">
                      <Megaphone size={14} className="text-amber-600 stroke-[2.5]" />
                      <span>📢 Openstaande Dienst (Ruilbord)</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedShift.isOpenShift)}
                      onChange={(e) => setSelectedShift({ ...selectedShift, isOpenShift: e.target.checked })}
                      className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500 cursor-pointer"
                    />
                  </label>
                  <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                    Stel deze dienst open voor het hele team. Flexi's, studenten en extra's zien dit direct op het Ruilbord en kunnen zich aanmelden als kandidaat.
                  </p>
                </div>

                {!selectedShift.isNew && (
                  <div className="bg-slate-50/50 p-2.5 rounded-xl border border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Bevestigd door medewerker:</span>
                    {selectedShift.acknowledged ? (
                      <span className="text-emerald-700 font-bold flex items-center bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100"><Check size={12} className="mr-0.5 inline" /> Ja</span>
                    ) : (
                      <span className="text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-medium">Nee</span>
                    )}
                  </div>
                )}

                {/* 1-Click Shift-Herinnering voor de Werkdag */}
                {!selectedShift.isNew && !selectedShift.isOpenShift && currentAssignedEmp && (
                  <div className="bg-amber-50/80 border-2 border-amber-300 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-tight text-amber-950 flex items-center gap-1.5">
                        <BellRing size={15} className="text-amber-600 stroke-[2.5]" />
                        <span>Shift-Herinnering Werkdag</span>
                      </span>
                      {selectedShift.lastReminderSentAt && (
                        <span className="text-[10px] text-amber-900 font-black bg-amber-200/90 px-2 py-0.5 rounded-full border border-amber-300">
                          Herinnerd om {new Date(selectedShift.lastReminderSentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                      Stuur met één klik een officiële herinneringsnotificatie naar <strong>{currentAssignedEmp.name}</strong> ter voorbereiding op de komende werkdag.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleSendSingleShiftReminder(selectedShift as Shift);
                        }}
                        className="flex-1 py-2 px-3 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <Bell size={13} className="stroke-[2.5]" />
                        <span>{selectedShift.lastReminderSentAt ? 'Opnieuw Herinnering Sturen' : 'Stuur Shift-Herinnering (1-klik)'}</span>
                      </button>

                      {currentAssignedEmp.phone && (
                        <button
                          type="button"
                          onClick={() => {
                            const wNum = selectedShift.weekNumber || selectedManagerWeek;
                            const dayIdx = selectedShift.day !== undefined ? selectedShift.day : 0;
                            const dayInfo = getDayDateInfo(wNum, dayIdx);
                            const dayName = DAYS_FULL_NL[dayIdx];
                            const deptLabel = (selectedShift.department || currentAssignedEmp.department) === 'keuken' ? 'Keuken' : 'Zaal';
                            const raw = currentAssignedEmp.phone.replace(/[^0-9]/g, '');
                            const intlP = (raw.startsWith('0') && raw.length === 10) ? '32' + raw.substring(1) : raw;
                            const waMsg = encodeURIComponent(
                              `Hallo ${currentAssignedEmp.name}! 👋\n\nHerinnering voor je shift:\n📅 ${dayName} ${dayInfo.shortDate}\n⏰ ${selectedShift.startTime} - ${selectedShift.endTime} (${deptLabel})\n\nGelieve je aanwezigheid tijdig te bevestigen in het personeelsportaal. Tot dan!\n\nGroeten,\nHans`
                            );
                            window.open(`https://wa.me/${intlP}?text=${waMsg}`, '_blank');
                          }}
                          className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-xs transition flex items-center justify-center gap-1 cursor-pointer active:scale-95"
                          title={`Open direct WhatsApp gesprek met ${currentAssignedEmp.phone}`}
                        >
                          <MessageCircle size={13} />
                          <span>WhatsApp</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {!selectedShift.isNew && selectedShift.id && onOpenShiftForSwap && !selectedShift.isOpenShift && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedShift.id && onOpenShiftForSwap) {
                          onOpenShiftForSwap(selectedShift.id, selectedShift.notes || 'Openstaande dienst: wie kan inspringen?');
                          setShowShiftModal(false);
                          setSixWeeksSuccessMsg(`📢 Dienst is nu opengesteld op het Ruilbord! Medewerkers kunnen direct intekenen.`);
                          setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
                        }
                      }}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeftRight size={14} className="stroke-[2.5]" />
                      <span>📢 Openstellen voor Intekening (Ruilbord)</span>
                    </button>
                  </div>
                )}

                <div className="flex space-x-2 pt-2">
                  {!selectedShift.isNew && (
                    <button
                      type="button"
                      onClick={() => handleDeleteShiftClick(selectedShift.id!)}
                      className={`px-3 py-2.5 rounded-xl transition flex items-center justify-center border font-bold text-xs gap-1 cursor-pointer ${
                        isConfirmingDeleteShift 
                          ? 'bg-red-650 hover:bg-red-800 text-white border-red-700 animate-pulse' 
                          : 'bg-red-50 hover:bg-red-100 text-red-650 border-red-100'
                      }`}
                      title={isConfirmingDeleteShift ? "Nogmaals klikken om DEFINITIEF te verwijderen" : "Verwijder Dienst"}
                    >
                      <Trash2 size={16} className="stroke-[2.5]" />
                      {isConfirmingDeleteShift && <span>Zeker?</span>}
                    </button>
                  )}
                  
                  <button
                    type="button"
                    onClick={() => setShowShiftModal(false)}
                    className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition cursor-pointer"
                  >
                    Annuleren
                  </button>
                  <button
                    type="submit"
                    disabled={!currentShiftValidation.valid}
                    className={`flex-1 py-2.5 text-white text-xs font-semibold rounded-xl shadow-sm transition ${
                      !currentShiftValidation.valid
                        ? 'bg-slate-400 cursor-not-allowed opacity-60'
                        : 'bg-indigo-600 hover:bg-indigo-700 cursor-pointer'
                    }`}
                    title={!currentShiftValidation.valid ? currentShiftValidation.error : 'Dienst opslaan'}
                  >
                    Opslaan
                  </button>
                </div>

              </form>
            </div>
          </div>
        );
      })()}


      {/* MEDEWERKER TOEVOEGEN MODAL */}
      {showEmployeeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">Teamlid Registreren</h3>
              <button 
                onClick={() => {
                  setShowEmployeeModal(false);
                  setIsBulkMode(false);
                }}
                className="text-slate-400 hover:text-slate-600 bg-slate-50 p-1.5 rounded-full transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Mode switch */}
            <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setIsBulkMode(false)}
                className={`flex-1 py-1.5 text-xs font-black uppercase tracking-tight rounded-lg transition cursor-pointer ${!isBulkMode ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Enkel toevoegen
              </button>
              <button
                type="button"
                onClick={() => setIsBulkMode(true)}
                className={`flex-1 py-1.5 text-xs font-black uppercase tracking-tight rounded-lg transition cursor-pointer ${isBulkMode ? 'bg-white shadow text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Snelle lijst
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowEmployeeModal(false);
                  setShowExcelSyncModal(true);
                }}
                className="flex-1 py-1.5 text-xs font-black uppercase tracking-tight rounded-lg transition text-emerald-800 hover:text-emerald-950 flex items-center justify-center gap-1 bg-emerald-100/70 hover:bg-emerald-200/80 border border-emerald-300 cursor-pointer"
                title="Open Excel/CSV beheer om te exporteren, importeren en personen te verwijderen of toe te voegen"
              >
                <FileSpreadsheet size={13} />
                <span>Excel (.xlsx)</span>
              </button>
            </div>

            {!isBulkMode ? (
              <form onSubmit={handleCreateEmployee} className="space-y-4">
                
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Volledige Naam</label>
                  <input
                    type="text"
                    required
                    placeholder="Bijv: Thomas Janssen"
                    value={newEmp.name}
                    onChange={(e) => setNewEmp({ ...newEmp, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Afdeling (Tabblad)</label>
                  <select
                    required
                    value={newEmp.department || 'zaal'}
                    onChange={(e) => setNewEmp({ ...newEmp, department: e.target.value as Department })}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold cursor-pointer"
                  >
                    <option value="zaal">🍽️ Zaal (IDM Zaal)</option>
                    <option value="keuken">🍳 Keuken (IDM Keuken)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Statuut</label>
                    <select
                      required
                      value={newEmp.statuut}
                      onChange={(e) => setNewEmp({ ...newEmp, statuut: e.target.value as EmployeeStatuut })}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                    >
                      <option value="Student">Student</option>
                      <option value="Flexi">Flexi</option>
                      <option value="Vast">Vast</option>
                      <option value="Extra">Extra</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Ervaring</label>
                    <select
                      required
                      value={newEmp.experience}
                      onChange={(e) => setNewEmp({ ...newEmp, experience: e.target.value as ExperienceLevel })}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                    >
                      <option value="Beginner">Beginner</option>
                      <option value="Gemiddeld">Gemiddeld</option>
                      <option value="Ervaren">Ervaren</option>
                      <option value="Verantwoordelijke">Verantwoordelijke</option>
                    </select>
                  </div>
                </div>

                {/* Geboortedatum (verplicht voor studenten) */}
                <div className="space-y-1 bg-amber-50/60 border border-amber-200/80 rounded-xl p-2.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <span>🎂 Geboortedatum</span>
                      {newEmp.statuut === 'Student' && (
                        <span className="text-[9px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded border border-rose-200 uppercase">
                          Verplicht voor student
                        </span>
                      )}
                    </span>
                    {newEmp.birthDate && calculateAge(newEmp.birthDate) !== null && (
                      <span className="text-xs font-black text-slate-800">
                        {calculateAge(newEmp.birthDate)} jaar
                      </span>
                    )}
                  </label>
                  <input
                    type="date"
                    required={newEmp.statuut === 'Student'}
                    value={newEmp.birthDate || ''}
                    onChange={(e) => setNewEmp({ ...newEmp, birthDate: e.target.value })}
                    className="w-full bg-white border border-slate-300 text-slate-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  {newEmp.birthDate && calculateAge(newEmp.birthDate) !== null ? (
                    <div className="pt-0.5">
                      {calculateAge(newEmp.birthDate)! < 18 ? (
                        <p className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1 flex items-center gap-1">
                          <span>🔞</span>
                          <span>Minderjarig (&lt;18 jaar): mag niet na 23u00 werken en max. 8u/dag.</span>
                        </p>
                      ) : (
                        <p className="text-[10px] font-semibold text-emerald-700 flex items-center gap-1">
                          <span>✓</span>
                          <span>Meerderjarig (18+ jaar)</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-500">
                      Wettelijk vereist voor studenten om arbeidstijden (&lt;18 regels) automatisch te beveiligen.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Telefoon (GSM)</label>
                    <input
                      type="text"
                      placeholder="0471..."
                      value={newEmp.phone}
                      onChange={(e) => setNewEmp({ ...newEmp, phone: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Facebook URL</label>
                    <input
                      type="text"
                      placeholder="bijv. facebook.com/naam of https://..."
                      value={newEmp.facebookUrl}
                      onChange={(e) => setNewEmp({ ...newEmp, facebookUrl: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <KeyRound size={13} className="text-orange-600" />
                      <span>Persoonlijke Pincode (PIN)</span>
                    </span>
                    <span className="text-[10px] text-slate-400">Standaard: 1234</span>
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="1234"
                    value={newEmp.pin}
                    onChange={(e) => setNewEmp({ ...newEmp, pin: e.target.value.replace(/[^0-9]/g, '') })}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-mono font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <p className="text-[10px] text-slate-500">
                    De medewerker gebruikt deze code om persoonlijk in te loggen op het portaal.
                  </p>
                </div>

                {/* Rol & Beheerrechten */}
                <div className="space-y-1.5 bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-amber-600" />
                      <span>Rol & Bevoegdheden</span>
                    </span>
                    {newEmp.role === 'beheerder' && (
                      <span className="text-[10px] font-black text-amber-900 bg-amber-200 px-2 py-0.5 rounded border border-amber-300">
                        👑 Beheerder
                      </span>
                    )}
                  </label>
                  <select
                    value={newEmp.role || 'medewerker'}
                    onChange={(e) => setNewEmp({ ...newEmp, role: e.target.value as 'medewerker' | 'beheerder' })}
                    className="w-full bg-white border border-slate-300 text-slate-850 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                  >
                    <option value="medewerker">Medewerker (Toegang tot Personeelsportaal)</option>
                    <option value="beheerder">👑 Beheerder (Volledige toegang tot Beheerdersdashboard)</option>
                  </select>
                  <p className="text-[10px] text-slate-600 leading-tight">
                    {newEmp.role === 'beheerder' 
                      ? '👑 Deze beheerder kan inloggen in het Beheerdersdashboard met zijn/haar naam of e-mail en pincode.'
                      : 'Medewerkers hebben toegang tot hun eigen shifts, beschikbaarheden en ruilverzoeken.'}
                  </p>
                </div>

                <div className="bg-orange-50 text-orange-950 rounded-xl p-3 text-[10px] leading-relaxed border border-orange-100">
                  <strong>💡 Let op:</strong> Nieuw personeel logt in met hun naam en deze persoonlijke 4-cijferige pincode!
                </div>

                <div className="flex space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEmployeeModal(false)}
                    className="flex-1 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition"
                  >
                    Annuleren
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-xl shadow-sm transition"
                  >
                    Opslaan
                  </button>
                </div>

              </form>
            ) : (
              <form onSubmit={handleBulkCreateEmployees} className="space-y-4">
                
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 block">Namenlijst (één naam per regel)</label>
                  <p className="text-[10px] text-slate-500 leading-tight">Plak of typ hier een lijst met namen. Elk op een nieuwe regel.</p>
                  <textarea
                    required
                    rows={5}
                    placeholder="Thomas Janssen&#10;Sophie De Smet&#10;Jan Peeters"
                    value={bulkNamesText}
                    onChange={(e) => setBulkNamesText(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-850 rounded-xl px-3 py-2 text-xs font-mono mt-1 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600">Standaard Afdeling</label>
                  <select
                    required
                    value={bulkDepartment}
                    onChange={(e) => setBulkDepartment(e.target.value as Department)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold cursor-pointer"
                  >
                    <option value="zaal">🍽️ Zaal (IDM Zaal)</option>
                    <option value="keuken">🍳 Keuken (IDM Keuken)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Standaard Statuut</label>
                    <select
                      required
                      value={bulkStatuut}
                      onChange={(e) => setBulkStatuut(e.target.value as EmployeeStatuut)}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                    >
                      <option value="Student">Student (Standaard)</option>
                      <option value="Flexi">Flexi</option>
                      <option value="Vast">Vast</option>
                      <option value="Extra">Extra</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">Standaard Ervaring</label>
                    <select
                      required
                      value={bulkExperience}
                      onChange={(e) => setBulkExperience(e.target.value as ExperienceLevel)}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                    >
                      <option value="Beginner">Beginner (Standaard)</option>
                      <option value="Gemiddeld">Gemiddeld</option>
                      <option value="Ervaren">Ervaren</option>
                      <option value="Verantwoordelijke">Verantwoordelijke</option>
                    </select>
                  </div>
                </div>

                <div className="bg-orange-50 text-orange-950 rounded-xl p-3 text-[10px] leading-relaxed border border-orange-100">
                  <strong>💡 Sneltoevoegen:</strong> Alle medewerkers zijn meteen actief en kunnen onmiddellijk worden ingeroosterd!
                </div>

                <div className="flex space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEmployeeModal(false);
                      setIsBulkMode(false);
                    }}
                    className="flex-1 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-xl transition"
                  >
                    Annuleren
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold rounded-xl shadow-sm transition"
                  >
                    Bulk uploaden
                  </button>
                </div>

              </form>
            )}

          </div>
        </div>
      )}

      {/* Personeel Notificeren / Delen Modal (WhatsApp & Outlook) */}
      <NotificationModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
        employees={employees}
        shifts={shifts}
        weekNumber={selectedManagerWeek}
        availableWeeks={activeWeeks.map(w => w.weekNumber)}
        availabilities={availabilities}
        appSettings={appSettings}
        onMarkNotified={(ids, type) => {
          if (onMarkNotified) {
            onMarkNotified(ids, type);
          }
        }}
        onPostNotice={(notice) => {
          if (onAddNotice) {
            onAddNotice(notice);
          }
        }}
        onUpdateAppSettings={onUpdateAppSettings}
      />

      {/* Modal: Kies van welke week je de shiften naar het personeel stuurt */}
      <SendWeekScheduleModal
        isOpen={showSendWeekScheduleModal}
        onClose={() => setShowSendWeekScheduleModal(false)}
        activeWeeks={activeWeeks.map(w => w.weekNumber)}
        initialWeek={sendTargetWeek || selectedManagerWeek}
        shifts={shifts}
        employees={employees}
        onShareWhatsAppSchedule={(week) => {
          if (onShareWhatsAppSchedule) {
            onShareWhatsAppSchedule(week);
          }
        }}
        onOpenNotificationModal={(week) => {
          setSelectedManagerWeek(week);
          setShowNotificationModal(true);
        }}
        onPublishAllDrafts={(week) => {
          if (onPublishAllDrafts) {
            onPublishAllDrafts(week);
          }
        }}
        onPostNotice={(title, content, category) => {
          if (onAddNotice) {
            onAddNotice({
              title,
              content,
              category,
              author: 'Hans Stevens (Beheerder)'
            });
          }
        }}
        onOpenPrintModal={() => setShowSchedulePrintModal(true)}
      />

      {/* Cloud Backup & Archief Modal */}
      <BackupManagerModal
        isOpen={showBackupModal}
        onClose={() => setShowBackupModal(false)}
        currentWeek={selectedManagerWeek}
        shifts={shifts}
        employees={employees}
        onRestoreSchedule={(restoredShifts, weekNum) => {
          if (onRestoreSchedule) {
            onRestoreSchedule(restoredShifts, weekNum);
          }
        }}
        onRestoreFullCloudArchive={onRestoreFullCloudArchive}
      />

      {/* 6-Weken Planning Horizon Modal */}
      {showSixWeeksModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in font-sans">
          <div className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border-2 border-orange-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-500 to-amber-600 p-5 text-white flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-white/20 rounded-2xl">
                  <CalendarIcon size={22} />
                </div>
                <div>
                  <h3 className="font-black text-base uppercase tracking-tight flex items-center gap-2">
                    <span>6-Weken Planning Horizon</span>
                    <span className="bg-white text-orange-600 text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
                      W{UPCOMING_SIX_WEEKS_FROM_NEXT[0]} t/m W{UPCOMING_SIX_WEEKS_FROM_NEXT[UPCOMING_SIX_WEEKS_FROM_NEXT.length - 1]}
                    </span>
                  </h3>
                  <p className="text-xs text-orange-100 font-medium">
                    Vanaf volgende week (Week {NEXT_WEEK_NUMBER}): complete personeelsplanningen 6 weken vooruit klaargezet voor Zaal en Keuken.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSixWeeksModal(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center font-bold transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Content Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {/* Highlights Policy Box */}
              <div className="bg-orange-50/70 border-2 border-orange-200 rounded-2xl p-4 text-xs text-slate-700 space-y-1.5">
                <div className="font-black text-orange-900 flex items-center gap-2 uppercase tracking-wide">
                  <span>⚡</span>
                  <span>In De Molen Personeelsnormen in de 6-Weken Horizon</span>
                </div>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-bold text-slate-600 pt-1">
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500 font-black">✓</span>
                    <span><strong>Pat & Matthias:</strong> Exact 4 dagen fulltime per week</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500 font-black">✓</span>
                    <span><strong>Overig Vast personeel:</strong> 5 dagen / 38u fulltime</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500 font-black">✓</span>
                    <span><strong>Zondagopening:</strong> Vroegdienst va. 09:30/10:00 uur</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500 font-black">✓</span>
                    <span><strong>2-Weken Regel:</strong> Beschikbaarheid deadline tijdig zichtbaar</span>
                  </li>
                </ul>
              </div>

              {/* Weeks Table */}
              <div className="border-2 border-orange-100 rounded-2xl overflow-hidden shadow-xs">
                <table className="min-w-full divide-y-2 divide-orange-100">
                  <thead className="bg-orange-50/50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-black text-slate-700 uppercase">Week</th>
                      <th className="px-4 py-3 text-left text-xs font-black text-slate-700 uppercase">Periode</th>
                      <th className="px-4 py-3 text-left text-xs font-black text-slate-700 uppercase">Totaal Shifts</th>
                      <th className="px-4 py-3 text-left text-xs font-black text-slate-700 uppercase">Zaal / Keuken</th>
                      <th className="px-4 py-3 text-left text-xs font-black text-slate-700 uppercase">Status</th>
                      <th className="px-4 py-3 text-right text-xs font-black text-slate-700 uppercase">Acties</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-orange-50 text-xs">
                    {UPCOMING_SIX_WEEKS_FROM_NEXT.map((wk) => {
                      const meta = getWeekMeta(wk);
                      const weekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === wk);
                      const zaalCount = weekShifts.filter(s => s.department === 'zaal').length;
                      const keukenCount = weekShifts.filter(s => s.department === 'keuken').length;
                      const draftCount = weekShifts.filter(s => s.status === 'draft').length;
                      const isPublished = weekShifts.length > 0 && draftCount === 0;

                      return (
                        <tr key={wk} className="hover:bg-orange-50/30 transition-colors">
                          <td className="px-4 py-3.5 whitespace-nowrap font-black text-slate-900">
                            <div className="flex items-center gap-1.5">
                              <span>Week {wk}</span>
                              {wk === NEXT_WEEK_NUMBER && (
                                <span className="bg-orange-100 text-orange-800 text-[9px] font-black px-1.5 py-0.2 rounded uppercase">
                                  Volgende
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap font-bold text-slate-600">
                            {meta.dateRange}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap font-black text-slate-800">
                            {weekShifts.length} diensten
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap font-bold text-slate-500">
                            <span className="text-orange-600">{zaalCount} Zaal</span>
                            <span className="mx-1">•</span>
                            <span className="text-amber-700">{keukenCount} Keuken</span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            {isPublished ? (
                              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full font-black text-[10px] uppercase">
                                ✓ Gepubliceerd
                              </span>
                            ) : weekShifts.length > 0 ? (
                              <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-full font-black text-[10px] uppercase flex items-center gap-1 w-fit">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                <span>{draftCount} Concept(en)</span>
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 bg-slate-100 text-slate-500 border border-slate-200 rounded-full font-black text-[10px] uppercase">
                                Leeg
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap text-right space-x-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedManagerWeek(wk);
                                setAutoPlanWeek(wk);
                                setShowSixWeeksModal(false);
                              }}
                              className="px-2.5 py-1 bg-orange-50 hover:bg-orange-100 text-orange-700 font-bold rounded-lg transition text-[11px] cursor-pointer"
                            >
                              Bekijk Rooster
                            </button>
                            {draftCount > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onPublishAllDrafts(wk);
                                  setSixWeeksSuccessMsg(`Week ${wk} is succesvol gepubliceerd!`);
                                }}
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded-lg transition text-[11px] cursor-pointer"
                              >
                                Publiceer
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-slate-50 p-4 border-t-2 border-orange-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePrepareSixWeeksHorizon(true, false)}
                  className="px-4 py-2 bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 font-black rounded-xl text-xs uppercase transition cursor-pointer"
                  title="Genereert verse evenwichtige planningen voor alle 6 weken"
                >
                  ⚡ Hergenereer Alle 6 Weken
                </button>
                <button
                  type="button"
                  onClick={handlePublishAllSixWeeks}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs uppercase shadow-sm transition cursor-pointer"
                >
                  📢 Publiceer Alle 6 Weken
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSixWeeksModal(false)}
                className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-black rounded-xl text-xs uppercase transition cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-Planner Confirmation Modal */}
      {showAutoPlanConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center text-orange-600">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    Slimme Planning Genereren
                  </h3>
                  <p className="text-xs text-orange-600 font-bold uppercase tracking-wider">
                    Week {autoPlanWeek}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAutoPlanConfirmModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 mb-6 text-sm text-slate-600">
              <p className="text-xs text-slate-500">
                Het algoritme vult Week {autoPlanWeek} automatisch in volgens de vaste bezettingsnormen en medewerker-beschikbaarheden:
              </p>

              <div className="bg-orange-50/70 border border-orange-200/80 rounded-2xl p-3.5 space-y-1.5 text-xs text-slate-700">
                <div className="font-black text-orange-900 mb-1 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-orange-600" /> Bezettingsregels:
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                  <span><strong>Overdag:</strong> 2 personen per dag (11:00 - 18:00)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                  <span><strong>Avond Ma & Di:</strong> 4 personen (1 sluit + 1 hulpsluit)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                  <span><strong>Avond Wo & Do:</strong> 5 personen (1 sluit + 1 hulpsluit)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
                  <span><strong>Avond Vr, Za & Zo:</strong> 7 personen (1 sluit + 1 hulpsluit)</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Bestaande diensten voor <strong>Week {autoPlanWeek}</strong> worden overschreven door deze nieuwe ontwerp-planning.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAutoPlanConfirmModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={handleExecuteAutoPlan}
                className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white text-xs font-black uppercase rounded-xl shadow-md shadow-orange-600/20 transition cursor-pointer flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Planning Genereren 🪄
              </button>
            </div>
          </div>
        </div>
      )}

      {/* No Team / Empty Employees Warning Modal */}
      {showNoTeamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-600">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    Geen Medewerkers Gevonden
                  </h3>
                  <p className="text-xs text-amber-700 font-bold uppercase tracking-wider">
                    Team vereist voor planning
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNoTeamModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 mb-5 leading-relaxed">
              Er zijn momenteel geen actieve personeelsleden geregistreerd om in te delen in het rooster. Je kunt handmatig medewerkers aanmaken, importeren via Excel, of direct het standaard voorbeeldteam inladen.
            </p>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleLoadSampleTeam}
                className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-black uppercase rounded-xl shadow-md shadow-blue-600/20 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4" />
                Standaard Voorbeeldteam Inladen (12 medewerkers)
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNoTeamModal(false);
                  setActiveSubTab('team');
                }}
                className="w-full px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Naar Medewerkers Beheer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel / CSV Employee Sync Modal */}
      <ExcelEmployeeSyncModal
        isOpen={showExcelSyncModal}
        onClose={() => setShowExcelSyncModal(false)}
        employees={employees}
        shifts={shifts}
        onBulkSyncEmployees={(newEmployees, removedIds) => {
          if (onBulkSyncEmployees) {
            onBulkSyncEmployees(newEmployees, removedIds);
          }
        }}
      />

      {/* Excel Availability Bulk Upload / Download Modal */}
      <ExcelAvailabilityBulkModal
        isOpen={showExcelAvailabilityModal}
        onClose={() => setShowExcelAvailabilityModal(false)}
        employees={employees}
        availabilities={availabilities}
        currentWeekNumber={selectedManagerWeek}
        onBulkUpdateAvailability={(updatedAvailabilities) => {
          if (onBulkUpdateAvailability) {
            onBulkUpdateAvailability(updatedAvailabilities);
          }
        }}
      />

      {/* Gemini AI Rooster Proposal Modal */}
      <GeminiRoosterModal
        isOpen={showGeminiModal}
        onClose={() => setShowGeminiModal(false)}
        employees={employees}
        availabilities={availabilities}
        availableWeeks={AVAILABLE_WEEKS}
        defaultWeekNumber={selectedManagerWeek || autoPlanWeek}
        onApplyProposal={handleApplyGeminiProposal}
      />

      {/* Canteen Schedule PDF / Print Export Modal */}
      <SchedulePrintModal
        isOpen={showSchedulePrintModal}
        onClose={() => setShowSchedulePrintModal(false)}
        employees={employees}
        shifts={shifts}
        initialWeek={selectedManagerWeek}
        initialDepartment={activeSubTab === 'keuken' ? 'keuken' : activeSubTab === 'zaal' ? 'zaal' : 'all'}
      />

      {/* Voorlopige Planning Preview Modal (Concept bekijken vóór publicatie) */}
      <PreliminarySchedulePreviewModal
        isOpen={showPreliminaryPreviewModal}
        onClose={() => setShowPreliminaryPreviewModal(false)}
        weekNumber={selectedManagerWeek}
        shifts={shifts}
        employees={employees}
        onPublishWeek={(week) => {
          onPublishAllDrafts(week);
          setSixWeeksSuccessMsg(`✅ Planning Week ${week} is definitief gepubliceerd! Alle medewerkers kunnen hun rooster nu direct inzien.`);
          setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
        }}
        onOpenPrintModal={() => setShowSchedulePrintModal(true)}
      />

      {/* Confirmation Modal: Clear Week Roster (Wis Knop) */}
      {showClearWeekModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 flex items-center justify-center text-rose-600">
                  <Trash2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    {clearModalMode === 'drafts_only' ? 'Ontwerp / Concept Shiften Wissen' : 'Weekrooster Wissen'}
                  </h3>
                  <p className="text-xs text-rose-600 font-bold uppercase tracking-wider">
                    Week {selectedManagerWeek} ({getWeekMeta(selectedManagerWeek).dateRange})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClearWeekModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selection between drafts only vs all shifts when both exist */}
            {loggedDraftShiftsCount > 0 && publishedShiftsCount > 0 ? (
              <div className="space-y-3 mb-6">
                <p className="text-xs font-bold text-slate-600">
                  Selecteer wat je wilt wissen voor <strong>Week {selectedManagerWeek}</strong>:
                </p>
                <div className="space-y-2">
                  <div 
                    onClick={() => setClearModalMode('drafts_only')}
                    className={`flex items-start gap-3 p-3 rounded-2xl border-2 transition cursor-pointer ${
                      clearModalMode === 'drafts_only'
                        ? 'border-amber-500 bg-amber-50/80 text-amber-950'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="clearModeSelection"
                      checked={clearModalMode === 'drafts_only'}
                      onChange={() => setClearModalMode('drafts_only')}
                      className="mt-1 text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                    <div>
                      <div className="font-black text-xs uppercase tracking-tight flex items-center gap-1.5">
                        <span>Alleen shiften in ontwerp wissen</span>
                        <span className="px-1.5 py-0.2 bg-amber-200 text-amber-900 rounded font-black text-[10px]">
                          {loggedDraftShiftsCount} concept-shiften
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                        Verwijdert alle voorlopige shiften die nog niet gepubliceerd zijn. De {publishedShiftsCount} reeds gepubliceerde diensten blijven actief.
                      </p>
                    </div>
                  </div>

                  <div 
                    onClick={() => setClearModalMode('all')}
                    className={`flex items-start gap-3 p-3 rounded-2xl border-2 transition cursor-pointer ${
                      clearModalMode === 'all'
                        ? 'border-rose-500 bg-rose-50/80 text-rose-950'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="clearModeSelection"
                      checked={clearModalMode === 'all'}
                      onChange={() => setClearModalMode('all')}
                      className="mt-1 text-rose-600 focus:ring-rose-500 cursor-pointer"
                    />
                    <div>
                      <div className="font-black text-xs uppercase tracking-tight flex items-center gap-1.5">
                        <span>Alle diensten van deze week wissen</span>
                        <span className="px-1.5 py-0.2 bg-rose-200 text-rose-900 rounded font-black text-[10px]">
                          {activeWeekShifts.length} shiften
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                        Verwijdert het volledige rooster voor Week {selectedManagerWeek} (zowel concept als gepubliceerde diensten).
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : loggedDraftShiftsCount > 0 && publishedShiftsCount === 0 ? (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 mb-6 text-xs text-amber-950 space-y-1.5">
                <div className="font-black uppercase tracking-tight flex items-center gap-1.5 text-amber-900">
                  <CircleAlert size={15} className="text-amber-700 shrink-0" />
                  <span>Planning in Ontwerp Wissen</span>
                </div>
                <p className="leading-relaxed text-amber-900 text-[11.5px]">
                  Weet je zeker dat je alle <strong>{loggedDraftShiftsCount} shiften in ontwerp (concept)</strong> voor <strong>Week {selectedManagerWeek}</strong> wilt verwijderen? Het volledige conceptrooster wordt hiermee leeggemaakt.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                Weet je zeker dat je alle <strong>{activeWeekShifts.length} ingevulde diensten</strong> voor <strong>Week {selectedManagerWeek}</strong> wilt wissen? Deze actie verwijdert alle geplande uren voor deze week.
              </p>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowClearWeekModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={() => confirmClearWeekRoster(clearModalMode)}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-black uppercase rounded-xl shadow-md shadow-rose-600/20 transition cursor-pointer flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {clearModalMode === 'drafts_only' && loggedDraftShiftsCount > 0
                  ? `Wis Alle ${loggedDraftShiftsCount} Ontwerp-shiften`
                  : `Wis Alle ${activeWeekShifts.length} Diensten`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Copy Previous Week */}
      {showCopyWeekModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-100 flex items-center justify-center text-orange-600">
                  <Copy className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    Diensten Kopiëren
                  </h3>
                  <p className="text-xs text-orange-600 font-bold uppercase tracking-wider">
                    Van Week {selectedManagerWeek - 1} naar Week {selectedManagerWeek}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCopyWeekModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Week {selectedManagerWeek} bevat al <strong>{activeWeekShifts.length} diensten</strong>. Wil je de diensten uit Week {selectedManagerWeek - 1} hieraan toevoegen als nieuwe concept-diensten?
            </p>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCopyWeekModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={executeCopyPreviousWeek}
                className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white text-xs font-black uppercase rounded-xl shadow-md transition cursor-pointer flex items-center gap-2"
              >
                <Copy className="w-4 h-4" />
                Toevoegen als Concept
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Publish Six Weeks Horizon */}
      {showPublishSixWeeksConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-600">
                  <CheckCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    6 Weken Definitief Publiceren
                  </h3>
                  <p className="text-xs text-emerald-600 font-bold uppercase tracking-wider">
                    Week {UPCOMING_SIX_WEEKS_FROM_NEXT[0]} t/m Week {UPCOMING_SIX_WEEKS_FROM_NEXT[UPCOMING_SIX_WEEKS_FROM_NEXT.length - 1]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishSixWeeksConfirmModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Weet je zeker dat je alle concept-diensten voor de komende 6 weken definitief wilt publiceren? Alle medewerkers kunnen hun diensten dan direct inzien en bevestigen.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowPublishSixWeeksConfirmModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={executePublishAllSixWeeks}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-black uppercase rounded-xl shadow-md transition cursor-pointer flex items-center gap-2"
              >
                <CheckCheck className="w-4 h-4" />
                Definitief Publiceren
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Unpublish / Hide Week Roster (Terug naar concept) */}
      {showUnpublishWeekConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center text-amber-700">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    Planning Terugzetten naar Concept
                  </h3>
                  <p className="text-xs text-amber-700 font-bold uppercase tracking-wider">
                    Week {selectedManagerWeek} ({getWeekMeta(selectedManagerWeek).dateRange})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUnpublishWeekConfirmModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 mb-6">
              <p className="text-sm text-slate-600 leading-relaxed">
                Weet je zeker dat je de planning voor <strong>Week {selectedManagerWeek}</strong> wilt terugzetten naar concept?
              </p>
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Lock size={14} className="text-amber-700 shrink-0" />
                  <span>Onzichtbaar voor medewerkers</span>
                </p>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Zodra je bevestigt, wordt dit rooster direct verborgen in het personeelsportaal. Medewerkers zien de melding dat de planning momenteel wordt voorbereid.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowUnpublishWeekConfirmModal(false)}
                className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onUnpublishWeek) {
                    onUnpublishWeek(selectedManagerWeek);
                  }
                  setShowUnpublishWeekConfirmModal(false);
                  setSixWeeksSuccessMsg(`🔒 Planning Week ${selectedManagerWeek} is teruggezet naar concept en nu onzichtbaar voor medewerkers.`);
                  setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
                }}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white text-xs font-black uppercase rounded-xl shadow-md transition cursor-pointer flex items-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>Verberg voor Personeel</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 📢 SNELLE MEDEDELING PLAATSEN MODAL */}
      {showQuickNoticeModal && (
        <div 
          id="quick-notice-modal-backdrop"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs font-sans"
        >
          <div 
            id="quick-notice-modal-content"
            className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border-2 border-orange-200 space-y-4"
          >
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center shadow-inner shrink-0">
                  <Megaphone size={22} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                    Mededeling Plaatsen
                  </h3>
                  <p className="text-xs text-orange-600 font-bold uppercase tracking-wider">
                    Direct zichtbaar op het startscherm van het personeel
                  </p>
                </div>
              </div>
              <button
                id="close-quick-notice-modal-btn"
                type="button"
                onClick={() => setShowQuickNoticeModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateNotice} className="space-y-4">
              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight flex items-center justify-between">
                  <span>Categorie</span>
                  <span className="text-[10px] text-slate-400 font-normal">Kies type bericht</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { val: 'planning', label: 'Planningsupdate 📅', color: 'border-blue-300 bg-blue-50 text-blue-800' },
                    { val: 'wijziging', label: 'Belangrijke Wijziging 🔄', color: 'border-amber-300 bg-amber-50 text-amber-800' },
                    { val: 'belangrijk', label: 'Urgent / Belangrijk ⚠️', color: 'border-red-300 bg-red-50 text-red-800' },
                    { val: 'algemeen', label: 'Algemeen 💬', color: 'border-slate-300 bg-slate-50 text-slate-800' },
                  ].map(c => (
                    <button
                      type="button"
                      key={c.val}
                      onClick={() => setNewNotice({ ...newNotice, category: c.val as any })}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition text-left cursor-pointer ${
                        newNotice.category === c.val
                          ? `${c.color} ring-2 ring-orange-500 shadow-xs font-black`
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black uppercase text-slate-600 tracking-tight">Titel</label>
                  <span className="text-[10px] text-slate-400 font-medium">Snelvoorstellen:</span>
                </div>
                <div className="flex flex-wrap gap-1 mb-1.5">
                  {[
                    `Rooster Week ${selectedManagerWeek} is online!`,
                    'Aangepaste sluitdiensttijden',
                    'Extra drukte verwacht'
                  ].map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setNewNotice({ ...newNotice, title: preset })}
                      className="text-[10px] px-2 py-0.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-850 border border-orange-200 font-semibold transition cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
                <input
                  id="quick-notice-title-input"
                  type="text"
                  required
                  placeholder="Bijv. Gewijzigde sluitingstijden dit weekend"
                  value={newNotice.title}
                  onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
                  className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              {/* Content */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">Inhoud mededeling</label>
                <textarea
                  id="quick-notice-content-input"
                  required
                  rows={4}
                  placeholder="Typ hier de tekst voor het personeelsteam. Iedereen ziet dit direct op het personeelspaneel..."
                  value={newNotice.content}
                  onChange={(e) => setNewNotice({ ...newNotice, content: e.target.value })}
                  className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowQuickNoticeModal(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Annuleren
                </button>
                <button
                  id="quick-notice-submit-btn"
                  type="submit"
                  className="px-5 py-2.5 bg-orange-500 hover:bg-orange-600 active:scale-95 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-lg shadow-orange-500/25 transition flex items-center gap-2 cursor-pointer"
                >
                  <Send size={15} />
                  <span>Mededeling Plaatsen</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Employee Avatar / Camera Profile Photo Modal */}
      {selectedAvatarEmployee && (
        <EmployeeAvatarModal
          isOpen={!!selectedAvatarEmployee}
          onClose={() => setSelectedAvatarEmployee(null)}
          employee={selectedAvatarEmployee}
          onSaveAvatar={(empId, newAvatarUrl) => {
            const target = employees.find(e => e.id === empId);
            if (target) {
              const updated = {
                ...target,
                avatarUrl: newAvatarUrl || undefined
              };
              onUpdateEmployee(updated);
              setSelectedAvatarEmployee(updated);
            }
          }}
        />
      )}

      {/* Shift-Herinneringen Komende Werkdag Modal */}
      <ShiftReminderModal
        isOpen={showShiftReminderModal}
        onClose={() => setShowShiftReminderModal(false)}
        shifts={shifts}
        employees={employees}
        weekNumber={selectedManagerWeek}
        onSendSingleReminder={handleSendSingleShiftReminder}
        onSendBatchReminders={handleSendBatchReminders}
      />

      {/* Rooster Sjablonen & Presets Modal */}
      <ScheduleTemplateModal
        isOpen={showTemplateModal}
        onClose={() => setShowTemplateModal(false)}
        currentWeek={selectedManagerWeek}
        currentShifts={shifts}
        employees={employees}
        availabilities={availabilities}
        onApplyTemplate={handleApplyScheduleTemplate}
      />

      {/* Praktische Richtlijnen, Werkafspraken & Sluitingsprocedure Handboek Modal */}
      <StaffHandbookModal
        isOpen={showHandbookModal}
        onClose={() => setShowHandbookModal(false)}
        initialSection={handbookInitialSection}
      />

      {/* 📱 SMARTPHONE BOTTOM NAVIGATION BAR (md:hidden) */}
      <nav
        aria-label="Mobiele Beheerdersnavigatie"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1.5 pt-1.5 pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.08)] grid grid-cols-5 gap-1"
      >
        <button
          type="button"
          onClick={() => { setActiveSubTab('zaal'); setShowMobileMoreSheet(false); }}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
            activeSubTab === 'zaal' || activeSubTab === 'keuken'
              ? 'text-orange-600 bg-orange-50'
              : 'text-slate-500'
          }`}
        >
          <CalendarIcon size={18} />
          <span>Planning</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('beschikbaarheid'); setShowMobileMoreSheet(false); }}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
            activeSubTab === 'beschikbaarheid'
              ? 'text-orange-600 bg-orange-50'
              : 'text-slate-500'
          }`}
        >
          <Sparkles size={18} />
          <span>Beschikb.</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('uren_analyse'); setShowMobileMoreSheet(false); }}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
            activeSubTab === 'uren_analyse'
              ? 'text-orange-600 bg-orange-50'
              : 'text-slate-500'
          }`}
        >
          <Clock size={18} />
          <span>Uren</span>
        </button>

        <button
          type="button"
          onClick={() => { setActiveSubTab('team'); setShowMobileMoreSheet(false); }}
          className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
            activeSubTab === 'team'
              ? 'text-orange-600 bg-orange-50'
              : 'text-slate-500'
          }`}
        >
          <Users size={18} />
          <span>Team</span>
        </button>

        <button
          type="button"
          onClick={() => setShowMobileMoreSheet(prev => !prev)}
          className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition cursor-pointer ${
            showMobileMoreSheet || ['verzoeken', 'berichten', 'tijdlijn'].includes(activeSubTab)
              ? 'text-orange-600 bg-orange-50'
              : 'text-slate-500'
          }`}
        >
          <MoreHorizontal size={18} />
          <span>Meer</span>
          {loggedPendingSwapsCount > 0 && (
            <span className="absolute top-1 right-2 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-rose-500 text-white">
              {loggedPendingSwapsCount}
            </span>
          )}
        </button>
      </nav>

      {/* 📱 SMARTPHONE SLIDE-UP "MEER" MENU */}
      {showMobileMoreSheet && (
        <div
          onClick={() => setShowMobileMoreSheet(false)}
          className="md:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white rounded-t-3xl border-t-2 border-orange-200 p-4 pb-safe space-y-3 max-h-[82dvh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <span className="text-sm font-black uppercase text-slate-900">Beheerder Menu</span>
              <button
                type="button"
                onClick={() => setShowMobileMoreSheet(false)}
                className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('verzoeken');
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-slate-50 text-left text-xs font-black text-slate-800 flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><ArrowLeftRight size={15} className="text-orange-600" /> Ruilen</span>
                {loggedPendingSwapsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">{loggedPendingSwapsCount}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('berichten');
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-slate-50 text-left text-xs font-black text-slate-800 flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2"><Megaphone size={15} className="text-orange-600" /> Berichten</span>
                {notices.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px]">{notices.length}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('uren_analyse');
                  setUrenSubView('app_tijd');
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-orange-200 bg-orange-50 text-left text-xs font-black text-orange-950 flex items-center justify-between col-span-2 cursor-pointer"
              >
                <span className="flex items-center gap-2"><Clock size={15} className="text-orange-600" /> Mijn App-Werktijd (Beheerder)</span>
                <span className="tabular-nums text-[11px] bg-white px-2 py-0.5 rounded-lg border border-orange-200">
                  {formatDurationCompact(managerWorkLogs.find(l => l.date === getLocalDateStr())?.totalSeconds || 0)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveSubTab('tijdlijn');
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-white text-left text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <BarChart3 size={15} className="text-indigo-600" />
                <span>Tijdlijn</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowShiftReminderModal(true);
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-white text-left text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <BellRing size={15} className="text-amber-500" />
                <span>Herinneringen</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowTemplateModal(true);
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-white text-left text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <BookmarkCheck size={15} className="text-amber-600" />
                <span>Sjablonen</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowQuickNoticeModal(true);
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-white text-left text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <FileText size={15} className="text-blue-600" />
                <span>Mededeling</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowBackupModal(true);
                  setShowMobileMoreSheet(false);
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-white text-left text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <Database size={15} className="text-slate-600" />
                <span>Cloud Backups</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMoreSheet(false);
                  if (onOpenShareModal) onOpenShareModal();
                }}
                className="min-h-[48px] p-3 rounded-2xl border border-slate-200 bg-white text-left text-xs font-bold text-slate-700 flex items-center gap-2 cursor-pointer"
              >
                <Share2 size={15} className="text-emerald-600" />
                <span>Delen met Team</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
