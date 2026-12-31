import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  ShieldAlert,
  ShieldCheck,
  Crown,
  Bell,
  BellRing,
  Eye,
  EyeOff,
  Info,
  BarChart3,
  Edit,
  PenLine,
  Repeat,
  RefreshCw,
  BookmarkCheck,
  BookOpen,
  TrendingUp
} from 'lucide-react';
import { getContinuityInfo, getDayContinuityCandidates, getAllWeekContinuityMatches, ContinuityMatch } from '../utils/continuityUtils';
import { computeLastScheduledMap, formatLastScheduledLabels } from '../utils/lastScheduledUtils';
import { fetchScheduleBackupsFromCloud } from '../services/firebase';
import { 
  checkUpcomingAvailabilityReminders, 
  createAvailabilityReminderNotice, 
  createGroupAvailabilityReminderNotice
} from '../utils/availabilityReminderUtils';
import { useLanguage } from '../contexts/LanguageContext';
import {
  AppMode,
  getDayName,
  getShortDayName,
  getDeptLabel,
  getStatuutLabel,
  getExperienceLabel,
  getNoticeCategoryLabel,
  formatShiftTimeDisplay,
  formatShiftRangeDisplay,
  getLocalizedDayDateInfo,
  getLocalizedWeekLabel,
  KITCHEN_TASK_OPTIONS,
  sanitizeKitchenTasks,
  getKitchenTaskOption,
  getKitchenTaskLabel
} from '../utils/i18n';
import { Employee, Shift, Notice, SwapRequest, ChangeLog, EmployeeStatuut, ExperienceLevel, EmployeeAvailability, DayAvailability, Department, KitchenTask, WeekMeta, AppSettings, WorkedHoursEntry, ManagerWorkLogEntry, ScheduleBackup } from '../types';
import { isKitchenRelatedNotice, resolveNoticeDepartment } from '../utils/noticeUtils';
import { getEmployeeDepartment, getShiftDepartment, isScheduleViewerRole } from '../utils/accessControl';
import NotificationModal from './NotificationModal';
import SendWeekScheduleModal from './SendWeekScheduleModal';
import SendOpenShiftsModal from './SendOpenShiftsModal';
import ManagerFollowUpModal, { FollowUpTab } from './ManagerFollowUpModal';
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
import MenuCardModal from './MenuCardModal';
import StaffWorkedHoursPast4WeeksChart from './StaffWorkedHoursPast4WeeksChart';
import ManagerDailyWorkedHoursOverview from './ManagerDailyWorkedHoursOverview';
import ManagerRevenueForecastView from './ManagerRevenueForecastView';
import ManagerAppTimeTracker, { formatDurationCompact, getLocalDateStr } from './ManagerAppTimeTracker';
import { findAvailableUnscheduledStaffForShift } from '../utils/freedShiftNotificationUtils';
import { downloadInDeMolenPdf } from '../utils/inDeMolenPdfGenerator';
import { EmployeeAvatarModal } from './EmployeeAvatarModal';
import ShiftReminderModal from './ShiftReminderModal';
import StaffAvailabilityChart from './StaffAvailabilityChart';
import WeeklyHoursDrawer from './WeeklyHoursDrawer';
import ManagerActionStrip from './ManagerActionStrip';
import ManagerAlertsPanel from './ManagerAlertsPanel';
import { getShareableAppUrl } from '../utils/notificationUtils';
import PrePublishCheckModal from './PrePublishCheckModal';
import { stripOpenShiftPromoNote } from '../utils/openShiftNoteUtils';
import {
  getComparable2025HoursForDepartment,
  getDecember2026DayForecast,
  getForecastHoursForDepartment,
  getReferenceShortTag
} from '../utils/december2026Forecast';
import { 
  AVAILABLE_WEEKS, 
  HISTORICAL_WEEKS, 
  getWeekMeta, 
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
  isKitchenEarlyCloseDay,
  SPECIAL_DAYS_WEEK_NUMBER,
  SPECIAL_DAYS_LIST,
  addISOWeeks,
  getWeekOrderWeight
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
  isExtraEmployee,
  isMinorStudent,
  isStudentMissingBirthDate,
  validateMinorShift,
  validateExtraConsecutiveDays,
  isShiftEndingAfter23,
  calculateShiftDurationHours,
  calculateEmployeeWeeklyHours,
  calculateEmployeeYearlyPlannedOvertime,
  checkWeeklyHoursCompliance,
  VAST_CONTRACT_WEEKLY_HOURS,
  HORECA_LEGAL_OVERTIME_YEARLY_QUOTA,
  HORECA_LEGAL_MAX_WEEKLY_HOURS,
  NON_VAST_MAX_WEEKLY_HOURS,
  getShiftTimingDetails,
  getOfficialClosingTime,
  getSluitActualEndTime,
  getHulpsluitActualEndTime,
  isFullDayStartTime
} from '../utils/employeeAgeUtils';
import { CAFE_OPENING_HOURS, CAFE_SUMMARY_OPENING_HOURS } from '../utils/openingHours';
import {
  getBeginTimes,
  getEndTimes,
  getSpecialDayBeginTimes,
  getSpecialDayEndTimes,
  getOpenOptionLabel,
  getSluitOptionLabel,
  getKitchenAvailabilityFormChoices,
  getKitchenEarlyCloseEndTimes,
  normalizeAvailabilityTime
} from '../utils/availabilityTimeOptions';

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
  onPublishAllDrafts: (targetWeek?: number, targetDepartment?: Department) => void;
  onUnpublishWeek?: (targetWeek: number, targetDepartment?: Department) => void;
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
  onDismissManagerAlert?: (noticeId: string) => void;
  onDismissAllManagerAlerts?: (noticeIds: string[]) => void;
  externalNavigate?: {
    tab: 'zaal' | 'keuken' | 'verzoeken' | 'berichten' | 'uren_analyse';
    urenView?: 'dagoverzicht' | 'vier_weken' | 'app_tijd';
    weekNumber?: number;
    nonce: number;
  } | null;
  appMode?: AppMode;
}

const DAYS_FULL_NL = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'];
const DAYS_OF_WEEK = DAYS_FULL_NL;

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
  onDismissManagerAlert,
  onDismissAllManagerAlerts,
  externalNavigate,
  appMode: propAppMode
}: ManagerDashboardProps) {
  const { lang, t, appMode: ctxAppMode } = useLanguage();
  const effectiveAppMode: AppMode = propAppMode || ctxAppMode;
  const isKitchenMode = effectiveAppMode === 'keuken';
  const isEn = lang === 'en';
  const hoursUnit = isEn ? 'h' : 'u';
  const localizedDaysOfWeek = useMemo(
    () => Array.from({ length: 7 }, (_, i) => getDayName(i, lang)),
    [lang]
  );
  const localizedDaysShort = useMemo(
    () => Array.from({ length: 7 }, (_, i) => getShortDayName(i, lang)),
    [lang]
  );

  // Notices deletion & comments state for managers
  const [noticeToDeleteId, setNoticeToDeleteId] = useState<string | null>(null);
  const [managerNoticeReplyText, setManagerNoticeReplyText] = useState<{ [noticeId: string]: string }>({});

  // Tabs within manager dashboard: Zaal (IDM zaal), Keuken (IDM keuken), Beschikbaarheden (alleen beheerder!), etc.
  const [activeSubTab, setActiveSubTab] = useState<'zaal' | 'keuken' | 'beschikbaarheid' | 'notificaties' | 'verzoeken' | 'berichten' | 'team' | 'tijdlijn' | 'uren_analyse'>(() =>
    isKitchenMode ? 'keuken' : 'zaal'
  );
  const [urenSubView, setUrenSubView] = useState<'dagoverzicht' | 'omzetprognose' | 'vier_weken' | 'app_tijd'>('dagoverzicht');

  useEffect(() => {
    setActiveSubTab(prev => {
      if (isKitchenMode && prev === 'zaal') return 'keuken';
      return prev;
    });
    setNewEmp(prev => ({
      ...prev,
      department: isKitchenMode ? 'keuken' : 'zaal',
      kitchenTasks: isKitchenMode ? prev.kitchenTasks : []
    }));
    setBulkDepartment(isKitchenMode ? 'keuken' : 'zaal');
    setManagerAvailDeptFilter(isKitchenMode ? 'keuken' : 'all');
    setManagerTeamDeptFilter(isKitchenMode ? 'keuken' : 'all');
    setManagerSwapsDeptFilter(isKitchenMode ? 'keuken' : 'all');
    setManagerNoticesDeptFilter(isKitchenMode ? 'keuken' : 'all');
    if (!isKitchenMode) setSelectedKitchenTaskFilter('all');
  }, [isKitchenMode]);

  // Mobile smartphone day card states
  const [mobilePlanningDayIdx, setMobilePlanningDayIdx] = useState<number>(() => (new Date().getDay() + 6) % 7);
  const [mobileAvailDayIdx, setMobileAvailDayIdx] = useState<number>(() => (new Date().getDay() + 6) % 7);
  const [mobilePlanningMode, setMobilePlanningMode] = useState<'cards' | 'table'>('cards');
  const [mobileAvailMode, setMobileAvailMode] = useState<'cards' | 'table'>('cards');

  const actionsDropdownRef = useRef<HTMLDivElement>(null);

  // Schedule backups for looking back at when staff was last scheduled
  const [scheduleBackups, setScheduleBackups] = useState<ScheduleBackup[]>(() => {
    try {
      const saved = localStorage.getItem('cafe_schedule_backups');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let active = true;
    fetchScheduleBackupsFromCloud()
      .then((backups) => {
        if (active && Array.isArray(backups)) {
          setScheduleBackups(backups);
        }
      })
      .catch(() => {
        // Keep local cache fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const lastScheduledMap = useMemo(
    () => computeLastScheduledMap(employees, shifts, scheduleBackups),
    [employees, shifts, scheduleBackups]
  );

  useEffect(() => {
    if (externalNavigate) {
      setActiveSubTab(externalNavigate.tab);
      if (externalNavigate.urenView) {
        setUrenSubView(externalNavigate.urenView);
      }
      if (externalNavigate.weekNumber) {
        setSelectedManagerWeek(externalNavigate.weekNumber);
      }
    }
  }, [externalNavigate]);

  // Availability overview state for managers
  const [selectedManagerWeek, setSelectedManagerWeek] = useState<number>(NEXT_WEEK_NUMBER);
  const [managerAvailSearch, setManagerAvailSearch] = useState<string>('');
  const [managerAvailDeptFilter, setManagerAvailDeptFilter] = useState<'all' | Department>('all');
  const [managerTeamDeptFilter, setManagerTeamDeptFilter] = useState<'all' | Department>(() => isKitchenMode ? 'keuken' : 'all');
  const [managerSwapsDeptFilter, setManagerSwapsDeptFilter] = useState<'all' | Department>(() => isKitchenMode ? 'keuken' : 'all');
  const [managerNoticesDeptFilter, setManagerNoticesDeptFilter] = useState<'all' | Department | 'general'>(() => isKitchenMode ? 'keuken' : 'all');
  const [managerAvailStatuutFilter, setManagerAvailStatuutFilter] = useState<'all' | EmployeeStatuut>('all');
  const [managerAvailExperienceFilter, setManagerAvailExperienceFilter] = useState<'all' | ExperienceLevel>('all');
  const [managerAvailScheduledFilter, setManagerAvailScheduledFilter] = useState<'all' | 'scheduled' | 'unscheduled'>('all');
  const [managerAvailSortDay, setManagerAvailSortDay] = useState<number | 'name' | 'scheduled_first' | 'unscheduled_first' | 'hours_desc' | 'hours_asc'>('name');
  const [showAvailabilityChart, setShowAvailabilityChart] = useState<boolean>(true);

  // Planning overview & filter state for managers (Zaal & Keuken)
  const [planningSearch, setPlanningSearch] = useState<string>('');
  const [planningScheduledFilter, setPlanningScheduledFilter] = useState<'all' | 'active' | 'scheduled' | 'unscheduled' | 'available'>('all');
  const [planningSort, setPlanningSort] = useState<number | 'name' | 'scheduled_first' | 'unscheduled_first' | 'hours_desc' | 'hours_asc'>('name');
  const [compactScheduleView, setCompactScheduleView] = useState<boolean>(() => {
    try {
      return localStorage.getItem('idm_compact_schedule') === '1';
    } catch {
      return false;
    }
  });
  const [showContinuityExpanded, setShowContinuityExpanded] = useState<boolean>(false);
  const [showPlanningScheduledDrawer, setShowPlanningScheduledDrawer] = useState<boolean>(false);
  const [showWeeklyHoursDrawer, setShowWeeklyHoursDrawer] = useState<boolean>(false);
  const [showPrePublishModal, setShowPrePublishModal] = useState<boolean>(false);

  const toggleCompactScheduleView = () => {
    setCompactScheduleView(prev => {
      const next = !prev;
      try {
        localStorage.setItem('idm_compact_schedule', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  // Six-weeks horizon states
  const [showSixWeeksModal, setShowSixWeeksModal] = useState(false);
  const [sixWeeksSuccessMsg, setSixWeeksSuccessMsg] = useState<string | null>(null);
  const [pdfDownloadToast, setPdfDownloadToast] = useState<string | null>(null);
  const [showMoreActionsMenu, setShowMoreActionsMenu] = useState(false);
  const [showSixWeeksHorizonDrawer, setShowSixWeeksHorizonDrawer] = useState(false);
  const [showAutoPlanPanel, setShowAutoPlanPanel] = useState(false);
  const [showComplianceDetails, setShowComplianceDetails] = useState(false);

  useEffect(() => {
    if (!showMoreActionsMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (actionsDropdownRef.current && !actionsDropdownRef.current.contains(e.target as Node)) {
        setShowMoreActionsMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowMoreActionsMenu(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showMoreActionsMenu]);

  // Dynamic active weeks (inclusief alle weken van januari 2027 zodra we in december zitten)
  const [extraWeekNumbers, setExtraWeekNumbers] = useState<number[]>(() =>
    CURRENT_WEEK_NUMBER >= 48 ? [1, 2, 3, 4] : []
  );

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
  const [showSendOpenShiftsModal, setShowSendOpenShiftsModal] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [followUpInitialTab, setFollowUpInitialTab] = useState<FollowUpTab>('beschikbaarheid');
  const [openShiftsModalDept, setOpenShiftsModalDept] = useState<Department | 'alles'>('alles');
  const [sendTargetWeek, setSendTargetWeek] = useState<number>(selectedManagerWeek);
  const [showShiftReminderModal, setShowShiftReminderModal] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [showHandbookModal, setShowHandbookModal] = useState(false);
  const [handbookInitialSection, setHandbookInitialSection] = useState('all');
  const [showMenuModal, setShowMenuModal] = useState(false);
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
    role: 'medewerker' as 'medewerker' | 'beheerder' | 'planning_kijker',
    manualLastScheduledDate: '',
    kitchenTasks: [] as KitchenTask[]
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
  const [editEmpLastScheduled, setEditEmpLastScheduled] = useState('');
  const [editEmpExperience, setEditEmpExperience] = useState<ExperienceLevel>('Beginner');
  const [editEmpEmail, setEditEmpEmail] = useState('');
  const [editEmpPhone, setEditEmpPhone] = useState('');
  const [editEmpFacebook, setEditEmpFacebook] = useState('');
  const [editEmpPin, setEditEmpPin] = useState('1234');
  const [editEmpRole, setEditEmpRole] = useState<'medewerker' | 'beheerder' | 'planning_kijker'>('medewerker');
  const [editEmpKitchenTasks, setEditEmpKitchenTasks] = useState<KitchenTask[]>([]);
  const [selectedAvatarEmployee, setSelectedAvatarEmployee] = useState<Employee | null>(null);

  const [newNotice, setNewNotice] = useState<{
    title: string;
    content: string;
    category: Notice['category'];
    department: Department | 'all';
  }>({
    title: '',
    content: '',
    category: 'planning',
    department: isKitchenMode ? 'keuken' : 'all'
  });

  useEffect(() => {
    setNewNotice(prev => ({
      ...prev,
      department: isKitchenMode ? 'keuken' : prev.department === 'keuken' ? 'all' : prev.department
    }));
  }, [isKitchenMode]);

  // Filter for roster grid
  const [selectedStatuutFilter, setSelectedStatuutFilter] = useState<'all' | EmployeeStatuut>('all');
  const [selectedExperienceFilter, setSelectedExperienceFilter] = useState<'all' | ExperienceLevel>('all');
  const [selectedKitchenTaskFilter, setSelectedKitchenTaskFilter] = useState<'all' | KitchenTask>('all');

  // Auto-planner state
  const [autoPlanWeek, setAutoPlanWeek] = useState<number>(NEXT_WEEK_NUMBER);
  const [showAutoPlanConfirmModal, setShowAutoPlanConfirmModal] = useState(false);
  const [showNoTeamModal, setShowNoTeamModal] = useState(false);
  const [showGeminiModal, setShowGeminiModal] = useState(false);
  const [showSchedulePrintModal, setShowSchedulePrintModal] = useState(false);
  const [showPreliminaryPreviewModal, setShowPreliminaryPreviewModal] = useState(false);

  // Scoped datasets for Kitchen Mode (preserving Zaal data safely in Firestore; excluding read-only schedule viewers from shift rosters)
  const scopedEmployees = useMemo(() => {
    const deduped = deduplicateEmployees(employees).filter(e => e.id !== 'open_shift' && !isScheduleViewerRole(e));
    return isKitchenMode ? deduped.filter(e => getEmployeeDepartment(e) === 'keuken') : deduped;
  }, [employees, isKitchenMode]);

  const zaalEmployeesCount = useMemo(
    () => scopedEmployees.filter(e => getEmployeeDepartment(e) === 'zaal').length,
    [scopedEmployees]
  );
  const keukenEmployeesCount = useMemo(
    () => scopedEmployees.filter(e => getEmployeeDepartment(e) === 'keuken').length,
    [scopedEmployees]
  );

  const scopedShifts = useMemo(() => {
    return isKitchenMode ? shifts.filter(s => getShiftDepartment(s, employees) === 'keuken') : shifts;
  }, [shifts, isKitchenMode, employees]);

  // Active planning department when manager views Zaalplanning or Keukenplanning (or in kitchen mode)
  const planningActiveDept: Department | null = isKitchenMode
    ? 'keuken'
    : activeSubTab === 'keuken'
      ? 'keuken'
      : activeSubTab === 'zaal'
        ? 'zaal'
        : null;

  const actionScopedEmployees = useMemo(() => {
    if (!planningActiveDept) return scopedEmployees;
    return scopedEmployees.filter(e => getEmployeeDepartment(e) === planningActiveDept);
  }, [scopedEmployees, planningActiveDept]);

  const actionScopedShifts = useMemo(() => {
    if (!planningActiveDept) return scopedShifts;
    return scopedShifts.filter(s => getShiftDepartment(s, employees) === planningActiveDept);
  }, [scopedShifts, planningActiveDept, employees]);

  const scopedSwapRequests = useMemo(() => {
    if (!isKitchenMode) return swapRequests;
    const kitchenEmpIds = new Set(scopedEmployees.map(e => e.id));
    const kitchenShiftIds = new Set(scopedShifts.map(s => s.id));
    return swapRequests.filter(sr => kitchenShiftIds.has(sr.shiftId) || kitchenEmpIds.has(sr.requesterId));
  }, [swapRequests, isKitchenMode, scopedEmployees, scopedShifts]);

  const scopedNotices = useMemo(() => {
    if (!isKitchenMode) return notices;
    return notices.filter(n => isKitchenRelatedNotice(n, shifts, employees));
  }, [notices, isKitchenMode, shifts, employees]);

  const unreadManagerAlerts = useMemo(() => {
    return scopedNotices
      .filter(
        n =>
          n.targetEmployeeId === 'beheerder' &&
          !n.readBy?.includes('beheerder') &&
          !n.dismissedBy?.includes('beheerder')
      )
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [scopedNotices]);

  const handleInspectManagerAlert = (alert: Notice) => {
    onDismissManagerAlert?.(alert.id);
    const isSwapReview =
      alert.managerAlertType === 'swap_requested' ||
      alert.managerAlertType === 'open_shift_signup';
    if (isSwapReview) {
      setActiveSubTab('verzoeken');
      return;
    }
    const targetTab = (alert.department === 'keuken' || isKitchenMode) ? 'keuken' : 'zaal';
    setActiveSubTab(targetTab);
    if (alert.weekNumber) {
      setSelectedManagerWeek(alert.weekNumber);
    }
  };

  const toggleKitchenTaskInList = (currentTasks: KitchenTask[], task: KitchenTask): KitchenTask[] => {
    const clean = sanitizeKitchenTasks(currentTasks);
    if (clean.includes(task)) {
      return clean.filter(tItem => tItem !== task);
    }
    return sanitizeKitchenTasks([...clean, task]);
  };

  const renderKitchenTaskBadges = (emp: Employee, compact = false) => {
    if (emp.department !== 'keuken') return null;
    const tasks = sanitizeKitchenTasks(emp.kitchenTasks);
    if (tasks.length === 0) return null;
    return (
      <div
        className={`flex flex-wrap items-center gap-1 ${compact ? 'mt-0.5' : 'mt-1'}`}
        title={t('Keukentaken (alleen zichtbaar voor beheerder)', 'Kitchen tasks (visible to manager only)')}
      >
        {tasks.map(task => {
          const opt = getKitchenTaskOption(task);
          return (
            <span
              key={task}
              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md font-black border leading-none ${
                compact ? 'text-[8.5px]' : 'text-[9px]'
              } ${opt?.badgeClass || 'bg-amber-100 text-amber-900 border-amber-300'}`}
            >
              <span>{opt?.emoji || '🍳'}</span>
              <span>{getKitchenTaskLabel(task, lang)}</span>
            </span>
          );
        })}
      </div>
    );
  };

  // Active weeks dynamically generated: strictly >= CURRENT_WEEK_NUMBER
  const activeWeeks = getAutoActiveWeeks(CURRENT_WEEK_NUMBER, extraWeekNumbers, shifts);

  // Archived older weeks: all previous weeks strictly prior to CURRENT_WEEK_NUMBER are automatically archived
  const archivedWeeks = getAutoArchivedWeeks(CURRENT_WEEK_NUMBER, shifts, availabilities);

  const isCurrentWeekSelectedArchived = isWeekArchived(selectedManagerWeek, CURRENT_WEEK_NUMBER);

  // Bepaalt of een week al gepubliceerd is (bevat minstens 1 reguliere gepubliceerde shift binnen de huidige scope)
  const isWeekAlreadyPublished = (weekNum: number): boolean => {
    return actionScopedShifts.some(s => {
      const w = s.weekNumber || CURRENT_WEEK_NUMBER;
      if (w !== weekNum) return false;
      if (s.status !== 'published') return false;
      if (s.isOpenShift || s.employeeId === 'open_shift') return false;
      return true;
    });
  };

  // Nieuwe shiften in een al gepubliceerde week worden standaard op 'published' gezet zodat ze meteen zichtbaar zijn
  const getDefaultNewShiftStatus = (weekNum: number): 'draft' | 'published' => {
    return isWeekAlreadyPublished(weekNum) ? 'published' : 'draft';
  };

  // Calculated statistics for the selected active week (department-scoped on Zaal/Keuken planning tabs)
  const headerAllWeekShifts = scopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
  const headerZaalShiftsCount = headerAllWeekShifts.filter(s => getShiftDepartment(s, employees) === 'zaal').length;
  const headerKeukenShiftsCount = headerAllWeekShifts.filter(s => getShiftDepartment(s, employees) === 'keuken').length;

  const activeWeekShifts = actionScopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
  const loggedDraftShiftsCount = activeWeekShifts.filter(s => s.status === 'draft').length;
  const totalDraftShiftsCount = actionScopedShifts.filter(s => s.status === 'draft').length;
  const loggedPendingSwapsCount = scopedSwapRequests.filter(sr => sr.status === 'pending').length;

  const totalShiftsCount = activeWeekShifts.length;
  const confirmedShiftsCount = activeWeekShifts.filter(s => s.acknowledged && s.status === 'published').length;
  const publishedShiftsCount = activeWeekShifts.filter(s => s.status === 'published').length;
  const confirmationRate = publishedShiftsCount > 0 ? Math.round((confirmedShiftsCount / publishedShiftsCount) * 100) : 0;

  // Action: Add Next Week dynamically (wraps cleanly across ISO year boundary)
  const handleAddNewWeek = () => {
    const allActiveNums = activeWeeks.map(w => w.weekNumber).filter(n => n !== SPECIAL_DAYS_WEEK_NUMBER);
    const latestWeek = allActiveNums.reduce(
      (best, cur) => (getWeekOrderWeight(cur) > getWeekOrderWeight(best) ? cur : best),
      CURRENT_WEEK_NUMBER
    );
    const nextW = addISOWeeks(latestWeek, 1);
    setExtraWeekNumbers(prev => (prev.includes(nextW) ? prev : [...prev, nextW]));
    setSelectedManagerWeek(nextW);
    setAutoPlanWeek(nextW);
    setSixWeeksSuccessMsg(
      t(
        `Week ${nextW} (${getLocalizedWeekLabel(nextW, 'nl').dateRange}) is automatisch toegevoegd aan de planningstool!`,
        `Week ${nextW} (${getLocalizedWeekLabel(nextW, 'en').dateRange}) has been added to the scheduling tool!`
      )
    );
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

  // Action: Copy previous week's schedule to current week (scoped to active department)
  const handleCopyPreviousWeekRoster = () => {
    const previousWeek = selectedManagerWeek - 1;
    const sourceShifts = actionScopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === previousWeek);
    if (sourceShifts.length === 0) {
      setSixWeeksSuccessMsg(
        t(
          `Er zijn geen diensten gevonden in Week ${previousWeek} om te kopiëren naar Week ${selectedManagerWeek}.`,
          `No shifts found in Week ${previousWeek} to copy to Week ${selectedManagerWeek}.`
        )
      );
      setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
      return;
    }
    const currentWeekShifts = actionScopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
    if (currentWeekShifts.length > 0) {
      setShowCopyWeekModal(true);
      return;
    }
    executeCopyPreviousWeek();
  };

  const executeCopyPreviousWeek = () => {
    const previousWeek = selectedManagerWeek - 1;
    const sourceShifts = actionScopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === previousWeek);
    const defaultStatus = getDefaultNewShiftStatus(selectedManagerWeek);
    const simulatedShifts: Shift[] = [...shifts];
    let copiedCount = 0;
    const skippedExtraNames: string[] = [];

    sourceShifts.forEach((s, idx) => {
      const sDept = getShiftDepartment(s, employees);
      const emp = employees.find(e => e.id === s.employeeId);
      if (emp && s.employeeId !== 'open_shift') {
        const extraCheck = validateExtraConsecutiveDays(
          emp,
          { day: s.day, weekNumber: selectedManagerWeek },
          simulatedShifts,
          undefined,
          lang
        );
        if (!extraCheck.valid) {
          if (!skippedExtraNames.includes(emp.name)) {
            skippedExtraNames.push(emp.name);
          }
          return;
        }
      }

      const nextShiftData = {
        employeeId: s.employeeId,
        department: sDept,
        weekNumber: selectedManagerWeek,
        day: s.day,
        startTime: s.startTime,
        endTime: sDept === 'keuken' ? '' : s.endTime,
        notes: s.notes ? `${s.notes} (${t('Kopie', 'Copy')} W${previousWeek})` : t(`Kopie uit Week ${previousWeek}`, `Copied from Week ${previousWeek}`),
        status: defaultStatus,
        acknowledged: false
      };
      onAddShift(nextShiftData);
      simulatedShifts.push({ ...nextShiftData, id: `sim_copy_${idx}`, updatedAt: Date.now() });
      copiedCount++;
    });
    setShowCopyWeekModal(false);
    const skippedNote = skippedExtraNames.length > 0
      ? t(
          ` ⚠️ Let op: ${skippedExtraNames.join(', ')} (Extra) werd(en) op een 3e dag op rij overgeslagen.`,
          ` ⚠️ Note: ${skippedExtraNames.join(', ')} (Extra) skipped where it would create a 3rd consecutive day.`
        )
      : '';
    setSixWeeksSuccessMsg(
      (defaultStatus === 'published'
        ? t(
            `Succes! ${copiedCount} diensten uit Week ${previousWeek} zijn gekopieerd naar Week ${selectedManagerWeek} en direct gepubliceerd!`,
            `Success! ${copiedCount} shifts from Week ${previousWeek} were copied to Week ${selectedManagerWeek} and published!`
          )
        : t(
            `Succes! ${copiedCount} diensten uit Week ${previousWeek} zijn gekopieerd naar Week ${selectedManagerWeek} als concept!`,
            `Success! ${copiedCount} shifts from Week ${previousWeek} were copied to Week ${selectedManagerWeek} as drafts!`
          )) + skippedNote
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 6500);
  };

  // Action: Clear active week's schedule (Wis knop / Ontwerp wissen) — scoped to active department when viewing Zaal or Keuken planning
  const handleClearWeekRoster = (preferredMode?: 'drafts_only' | 'all') => {
    const currentWeekShifts = actionScopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
    if (currentWeekShifts.length === 0) {
      setSixWeeksSuccessMsg(
        t(
          `Er zijn momenteel geen ingevulde diensten in Week ${selectedManagerWeek} om te wissen.`,
          `There are currently no scheduled shifts in Week ${selectedManagerWeek} to clear.`
        )
      );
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
    const isTargetScope = (s: Shift) =>
      (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
      (!planningActiveDept || getShiftDepartment(s, employees) === planningActiveDept);
    const currentWeekShifts = shifts.filter(isTargetScope);
    const draftsInWeek = currentWeekShifts.filter(s => s.status === 'draft');
    const deptSuffix = planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : '';

    let remainingShifts: Shift[] = [];
    let count = 0;
    let logMsg = '';

    if (modeToUse === 'drafts_only') {
      remainingShifts = shifts.filter(s => !(isTargetScope(s) && s.status === 'draft'));
      count = draftsInWeek.length;
      logMsg = `Alle ${count} ontwerp/concept-diensten voor Week ${selectedManagerWeek}${deptSuffix} gewist`;
    } else {
      remainingShifts = shifts.filter(s => !isTargetScope(s));
      count = currentWeekShifts.length;
      logMsg = `Alle ${count} diensten voor Week ${selectedManagerWeek}${deptSuffix} gewist`;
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
        ? t(
            `🗑️ Alle ${count} ontwerp/concept-shiften voor Week ${selectedManagerWeek}${deptSuffix} zijn succesvol gewist.`,
            `🗑️ Cleared all ${count} draft shifts for Week ${selectedManagerWeek}${deptSuffix}.`
          )
        : t(
            `🗑️ Alle ${count} diensten voor Week ${selectedManagerWeek}${deptSuffix} zijn succesvol gewist.`,
            `🗑️ Cleared all ${count} shifts for Week ${selectedManagerWeek}${deptSuffix}.`
          )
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
    setSixWeeksSuccessMsg(
      t(
        `✅ Sjabloon "${templateName}" succesvol toegepast! ${appliedCount} diensten ingeladen voor Week ${selectedManagerWeek}.`,
        `✅ Template "${templateName}" applied! ${appliedCount} shifts loaded for Week ${selectedManagerWeek}.`
      )
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // 6-Weken Horizon Management: Prepare/Fill and Publish (strictly preserves the other department)
  const handlePrepareSixWeeksHorizon = (forceOverwrite = false, publishDirectly = false) => {
    const targetWeeks = UPCOMING_SIX_WEEKS_FROM_NEXT;
    let updatedShifts = [...shifts];
    let totalAdded = 0;
    const planEmployees = planningActiveDept ? actionScopedEmployees : employees;
    const deptSuffix = planningActiveDept ? ` ${getDeptLabel(planningActiveDept, lang)}` : '';

    targetWeeks.forEach(wk => {
      const matchesScope = (s: Shift) =>
        (s.weekNumber || CURRENT_WEEK_NUMBER) === wk &&
        (!planningActiveDept || getShiftDepartment(s, employees) === planningActiveDept);
      const existingInWeek = updatedShifts.filter(matchesScope);
      const minThreshold = planningActiveDept === 'keuken' ? 5 : planningActiveDept === 'zaal' ? 10 : 15;

      if (forceOverwrite || existingInWeek.length < minThreshold) {
        if (forceOverwrite) {
          updatedShifts = updatedShifts.filter(s => !matchesScope(s));
        }
        const generated = generateSmartAutoPlan(
          wk,
          planEmployees,
          availabilities,
          publishDirectly,
          planningActiveDept || undefined
        );
        updatedShifts.push(...generated);
        totalAdded += generated.length;
      } else if (publishDirectly) {
        updatedShifts = updatedShifts.map(s => {
          if (matchesScope(s) && s.status === 'draft') {
            return { ...s, status: 'published' };
          }
          return s;
        });
      }
    });

    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(
        updatedShifts,
        `6-weken planning klaargezet (W${targetWeeks[0]} t/m W${targetWeeks[targetWeeks.length - 1]}${deptSuffix}): ${totalAdded} diensten gegenereerd/aangevuld`
      );
    } else if (onRestoreSchedule) {
      onRestoreSchedule(updatedShifts, NEXT_WEEK_NUMBER);
    }

    setSixWeeksSuccessMsg(
      publishDirectly
        ? t(
            `Geweldig! Alle planningen${deptSuffix} voor de komende 6 weken (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]}) zijn klaargezet én direct gepubliceerd voor het personeel!`,
            `Great! All schedules${deptSuffix} for the next 6 weeks (Week ${targetWeeks[0]} to ${targetWeeks[targetWeeks.length - 1]}) have been prepared and published!`
          )
        : t(
            `Succes! De planningshorizon${deptSuffix} voor de komende 6 weken (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]}) is volledig voorbereid!`,
            `Success! The 6-week planning horizon${deptSuffix} (Week ${targetWeeks[0]} to ${targetWeeks[targetWeeks.length - 1]}) is prepared!`
          )
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 8000);
  };

  const handlePublishAllSixWeeks = () => {
    const targetWeeks = UPCOMING_SIX_WEEKS_FROM_NEXT;
    const draftCount = actionScopedShifts.filter(s => targetWeeks.includes(s.weekNumber || CURRENT_WEEK_NUMBER) && s.status === 'draft').length;
    if (draftCount === 0) {
      setSixWeeksSuccessMsg(
        t(
          'Alle diensten voor de komende 6 weken zijn al definitief gepubliceerd!',
          'All shifts for the next 6 weeks are already published!'
        )
      );
      setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
      return;
    }
    setShowPublishSixWeeksConfirmModal(true);
  };

  const executePublishAllSixWeeks = () => {
    const targetWeeks = UPCOMING_SIX_WEEKS_FROM_NEXT;
    const isTargetScope = (s: Shift) =>
      targetWeeks.includes(s.weekNumber || CURRENT_WEEK_NUMBER) &&
      s.status === 'draft' &&
      (!planningActiveDept || getShiftDepartment(s, employees) === planningActiveDept);
    const draftCount = shifts.filter(isTargetScope).length;
    const deptSuffix = planningActiveDept ? ` ${getDeptLabel(planningActiveDept, lang)}` : '';
    const updatedShifts = shifts.map(s => {
      if (isTargetScope(s)) {
        return { ...s, status: 'published' as const };
      }
      return s;
    });

    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(
        updatedShifts,
        `Alle 6 weken (W${targetWeeks[0]} t/m W${targetWeeks[targetWeeks.length - 1]}${deptSuffix}) definitief gepubliceerd (${draftCount} diensten)`
      );
    }

    onAddNotice({
      title: planningActiveDept === 'keuken'
        ? (isEn
            ? `🍳 Kitchen 6-Week Schedules Published (Week ${targetWeeks[0]} – ${targetWeeks[targetWeeks.length - 1]})!`
            : `🍳 Keuken 6 Weken Planningen Gepubliceerd (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]})!`)
        : planningActiveDept === 'zaal'
          ? (isEn
              ? `🍽️ Floor 6-Week Schedules Published (Week ${targetWeeks[0]} – ${targetWeeks[targetWeeks.length - 1]})!`
              : `🍽️ Zaal 6 Weken Planningen Gepubliceerd (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]})!`)
          : (isEn
              ? `📢 6-Week Schedules Published (Week ${targetWeeks[0]} – ${targetWeeks[targetWeeks.length - 1]})!`
              : `📢 6 Weken Planningen Gepubliceerd (Week ${targetWeeks[0]} t/m ${targetWeeks[targetWeeks.length - 1]})!`),
      content: planningActiveDept === 'keuken'
        ? (isEn
            ? 'Management has published the kitchen schedules for the upcoming 6 weeks. Check all your kitchen shifts in the portal!'
            : 'Het management heeft de keukenplanningen voor de komende 6 weken definitief gepubliceerd. Controleer al je keukendiensten in het portaal!')
        : planningActiveDept === 'zaal'
          ? (isEn
              ? 'Management has published the floor schedules for the upcoming 6 weeks. Check all your shifts in the portal!'
              : 'Het management heeft de zaalplanningen voor de komende 6 weken definitief gepubliceerd. Controleer al je diensten in het portaal!')
          : (isEn
              ? 'Management has published the schedules for the upcoming 6 weeks. Check all your shifts in the portal and sync them to your calendar!'
              : 'Het management heeft de roosters voor de komende 6 weken definitief gepubliceerd. Controleer al je diensten in het portaal en sync ze naar je Google, Apple of Outlook agenda!'),
      category: 'planning',
      department: planningActiveDept || 'all',
      author: 'Hans Stevens (Beheerder)'
    });

    setShowPublishSixWeeksConfirmModal(false);
    setSixWeeksSuccessMsg(
      t(
        `Succes! ${draftCount} concept-diensten${deptSuffix} over de komende 6 weken zijn nu gepubliceerd en direct zichtbaar voor het personeel!`,
        `Success! ${draftCount} draft shifts${deptSuffix} across the next 6 weeks are now published and visible to staff!`
      )
    );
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
    const defaultDept: Department = isKitchenMode
      ? 'keuken'
      : customTimes?.department || emp?.department || (activeSubTab === 'keuken' ? 'keuken' : 'zaal');
    const isEarlyCloseKitchen =
      defaultDept === 'keuken' && isKitchenEarlyCloseDay(selectedManagerWeek, day);
    setSelectedShift({
      isNew: true,
      employeeId,
      department: defaultDept,
      weekNumber: selectedManagerWeek,
      day,
      startTime:
        customTimes?.startTime ||
        (defaultDept === 'keuken' ? (isEarlyCloseKitchen ? 'Open (10u00)' : '16u00') : '16:00'),
      endTime:
        defaultDept === 'keuken'
          ? (customTimes?.endTime !== undefined ? customTimes.endTime : (isEarlyCloseKitchen ? '15u00' : ''))
          : (customTimes?.endTime || '23:00'),
      notes: customTimes?.notes || '',
      status: getDefaultNewShiftStatus(selectedManagerWeek),
      acknowledged: false
    });
    setShowShiftModal(true);
  };

  // 1-klik direct inplannen vanuit beschikbaarheid of continuïteit (met minderjarigen-check)
  const handleQuickPlanShift = (
    emp: Employee,
    dayIdx: number,
    dept: Department,
    rawStartTime?: string,
    rawEndTime?: string,
    notes?: string
  ) => {
    const effectiveDept: Department = isKitchenMode ? 'keuken' : dept;
    const isEarlyCloseKitchen =
      effectiveDept === 'keuken' && isKitchenEarlyCloseDay(selectedManagerWeek, dayIdx);

    const startTime =
      (rawStartTime || '').trim() ||
      (effectiveDept === 'keuken' ? (isEarlyCloseKitchen ? 'Open (10u00)' : '16u00') : '16:00');
    const endTime =
      effectiveDept === 'keuken'
        ? (isEarlyCloseKitchen ? ((rawEndTime || '').trim() || '15u00') : '')
        : ((rawEndTime || '').trim() || 'Sluit');

    const minorValidation = validateMinorShift(
      emp,
      { startTime, endTime, day: dayIdx, weekNumber: selectedManagerWeek, department: effectiveDept },
      shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek),
      undefined,
      lang
    );

    const extraValidation = validateExtraConsecutiveDays(
      emp,
      { day: dayIdx, weekNumber: selectedManagerWeek },
      shifts,
      undefined,
      lang
    );

    if (!minorValidation.valid || !extraValidation.valid) {
      setIsConfirmingDeleteShift(false);
      setSelectedShift({
        isNew: true,
        employeeId: emp.id,
        department: effectiveDept,
        weekNumber: selectedManagerWeek,
        day: dayIdx,
        startTime,
        endTime,
        notes: notes || '',
        status: getDefaultNewShiftStatus(selectedManagerWeek),
        acknowledged: false
      });
      setShiftValidationError(
        !minorValidation.valid
          ? (minorValidation.error ||
              t(
                'Deze dienst is wettelijk niet toegestaan voor minderjarige studenten.',
                'This shift is not legally permitted for minor students.'
              ))
          : (extraValidation.error ||
              t(
                'Een medewerker met statuut Extra mag geen 3e dag op rij worden ingepland.',
                'An Extra employee cannot be scheduled for a 3rd consecutive day.'
              ))
      );
      setShowShiftModal(true);
      return;
    }

    onAddShift({
      employeeId: emp.id,
      department: effectiveDept,
      weekNumber: selectedManagerWeek,
      day: dayIdx,
      startTime,
      endTime,
      notes: notes || '',
      status: getDefaultNewShiftStatus(selectedManagerWeek),
      acknowledged: false
    });

    const dayLabel = getDayName(dayIdx, lang);
    const rangeDisp = formatShiftRangeDisplay(startTime, endTime, lang, effectiveDept);
    setSixWeeksSuccessMsg(
      t(
        `⚡ ${emp.name} direct ingepland op ${dayLabel} (${rangeDisp})`,
        `⚡ Scheduled ${emp.name} on ${dayLabel} (${rangeDisp})`
      )
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 3500);
  };

  // Snelle Actie: Direct nieuw formulier openen voor actieve week
  const handleOpenCreateShiftQuickAction = () => {
    setIsConfirmingDeleteShift(false);
    const pool = planningActiveDept ? actionScopedEmployees : scopedEmployees;
    const sorted = sortEmployeesByFirstName(pool);
    const firstEmp = sorted[0] || pool[0];
    const defaultDept: Department = planningActiveDept || (firstEmp ? getEmployeeDepartment(firstEmp) : 'zaal');
    const isEarlyCloseKitchen =
      defaultDept === 'keuken' && isKitchenEarlyCloseDay(selectedManagerWeek, 0);
    setSelectedShift({
      isNew: true,
      employeeId: firstEmp?.id || '',
      department: defaultDept,
      weekNumber: selectedManagerWeek,
      day: 0,
      startTime: defaultDept === 'keuken' ? (isEarlyCloseKitchen ? 'Open (10u00)' : '16u00') : '16:00',
      endTime: defaultDept === 'keuken' ? (isEarlyCloseKitchen ? '15u00' : '') : '23:00',
      notes: '',
      status: getDefaultNewShiftStatus(selectedManagerWeek),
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
    const shiftDept: Department = targetShift.department || emp.department || 'zaal';
    const isKitchenTarget = shiftDept === 'keuken' || emp.department === 'keuken';
    const msgLang = isKitchenTarget ? 'en' : lang;
    const dayInfo = getLocalizedDayDateInfo(wNum, targetShift.day, msgLang);
    const dayName = getDayName(targetShift.day, msgLang);
    const deptLabel = getDeptLabel(shiftDept, msgLang);
    const dispRange = formatShiftRangeDisplay(targetShift.startTime, targetShift.endTime, msgLang, shiftDept);
    const firstName = (emp.name || '').split(' ')[0] || emp.name;

    // 1. Update de shift met timestamp van herinnering
    const updatedShift: Shift = {
      ...targetShift,
      lastReminderSentAt: Date.now()
    };
    onUpdateShift(updatedShift);

    if (selectedShift && selectedShift.id === targetShift.id) {
      setSelectedShift(prev => ({ ...prev, lastReminderSentAt: updatedShift.lastReminderSentAt }));
    }

    // 2. Plaats een officiële shift-herinnering notificatie / prikbordbericht
    const noticeTitle = isKitchenTarget
      ? `Confirm shift: ${dayName} ${dayInfo.shortDate} (${dispRange})`
      : isEn
        ? `🔔 Shift reminder: ${dayName} ${dayInfo.shortDate} (${dispRange})`
        : `🔔 Shift-herinnering: ${dayName} ${dayInfo.shortDate} (${dispRange})`;
    const noticeContent = isKitchenTarget
      ? `Hi ${firstName}, you work on ${dayName} ${dayInfo.shortDate} (${dispRange}). Please tap Confirm.`
      : isEn
        ? `Hi ${firstName}, you work on ${dayName} ${dayInfo.shortDate} (${dispRange}). Please confirm in the app.`
        : `Beste ${emp.name}, dit is een vriendelijke herinnering vanuit beheerder Hans voor je geplande dienst in de ${deptLabel} op ${dayName} (${dayInfo.shortDate}) — ${dispRange}. Gelieve ter voorbereiding op de werkdag je shift te controleren en je aanwezigheid te bevestigen in het medewerkersportaal. Veel succes!`;

    onAddNotice({
      title: noticeTitle,
      content: noticeContent,
      category: 'planning',
      department: shiftDept,
      author: isKitchenTarget || isEn ? 'Hans' : 'Beheerder Hans',
      targetEmployeeId: emp.id,
      shiftId: targetShift.id
    });

    // 3. Optionele directe WhatsApp koppeling bij gekend telefoonnummer
    let waUrl: string | null = null;
    if (emp.phone) {
      const raw = emp.phone.replace(/[^0-9]/g, '');
      const intlPhone = (raw.startsWith('0') && raw.length === 10) ? '32' + raw.substring(1) : raw;
      const basePortalUrl = getShareableAppUrl().replace(/\/$/, '').split('?')[0];
      const kitchenPortalUrl = `${basePortalUrl}/?app=keuken&lang=en`;
      const waText = encodeURIComponent(
        isKitchenTarget
          ? `Hi ${firstName},\nYou work on ${dayName} ${dayInfo.shortDate} (${dispRange}).\nPlease tap Confirm here:\n${kitchenPortalUrl}\nThanks, Hans`
          : isEn
            ? `Hi ${firstName}!\nYou work on ${dayName} ${dayInfo.shortDate} (${dispRange}).\nPlease confirm in the app:\n${basePortalUrl}\nThanks, Hans`
            : `Hallo ${emp.name}! 👋\n\nDit is een herinnering vanuit In De Molen voor je dienst:\n📅 ${dayName} ${dayInfo.shortDate}\n⏰ ${dispRange} (${deptLabel})\n\nGelieve je aanwezigheid tijdig te bevestigen in het portaal. Tot dan!`
      );
      waUrl = `https://wa.me/${intlPhone}?text=${waText}`;
    }

    // 4. Toon direct interactieve bevestiging/toast voor de beheerder
    setReminderToast({
      shiftId: targetShift.id,
      employeeName: emp.name,
      dayName,
      dateStr: dayInfo.shortDate,
      timeStr: dispRange,
      department: deptLabel,
      phone: emp.phone,
      whatsAppUrl: waUrl
    });

    setTimeout(() => {
      setReminderToast(prev => prev?.shiftId === targetShift.id ? null : prev);
    }, 8000);
  };

  const handleSendBatchReminders = (shiftsToRemind: Shift[]) => {
    if (shiftsToRemind.length === 0) return;
    shiftsToRemind.forEach(sh => {
      handleSendSingleShiftReminder(sh);
    });
    setSixWeeksSuccessMsg(
      t(
        `🔔 Shift-herinneringen verstuurd naar ${shiftsToRemind.length} medewerker(s)! Notificaties zijn direct klaargezet in het medewerkersportaal.`,
        `🔔 Shift reminders sent to ${shiftsToRemind.length} staff member(s)! Notifications are now live in the staff portal.`
      )
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  // Helper om beschikbaarheidsdata in te laden voor het bewerkingsvenster van de beheerder
  const loadAvailForEmployee = (emp: Employee, weekNum: number, isRecurring: boolean) => {
    const isKitchenEmp = isKitchenMode || emp.department === 'keuken';
    if (isRecurring) {
      if (emp.recurringAvailability?.days && emp.recurringAvailability.days.length === 7) {
        setManagerAvailDays(
          isKitchenEmp
            ? emp.recurringAvailability.days.map(d => ({ ...d, endTime: '' }))
            : emp.recurringAvailability.days
        );
      } else {
        // Standaard 'unavailable' zodat enkel de vaste werkdagen worden aangeduid
        setManagerAvailDays(Array.from({ length: 7 }, (_, i) => ({
          day: i,
          status: 'unavailable' as const,
          startTime: 'Open',
          endTime: isKitchenEmp ? '' : 'Sluit',
          notes: ''
        })));
      }
      setManagerAvailNotes(emp.recurringAvailability?.notes || '');
      setManagerAvailFrequency(emp.recurringAvailability?.frequency || 'every_week');
    } else {
      const eff = getEffectiveEmployeeAvailability(emp, weekNum, availabilities);
      if (eff.availability?.days && eff.availability.days.length === 7) {
        setManagerAvailDays(
          isKitchenEmp
            ? eff.availability.days.map(d => ({
                ...d,
                endTime: isKitchenEarlyCloseDay(weekNum, d.day)
                  ? (d.endTime || (d.status !== 'unavailable' ? '15u00' : ''))
                  : ''
              }))
            : eff.availability.days
        );
      } else {
        setManagerAvailDays(Array.from({ length: 7 }, (_, i) => ({
          day: i,
          status: 'unavailable' as const,
          startTime: 'Open',
          endTime: isKitchenEmp ? '' : 'Sluit',
          notes: ''
        })));
      }
      setManagerAvailNotes('');
    }
  };

  // Actie: Open modal om beschikbaarheid van een medewerker in te geven door beheerder
  const handleOpenEnterAvailabilityModal = (emp?: Employee, weekNum?: number, defaultRecurring = false) => {
    const pool = (isKitchenMode ? scopedEmployees : employees).filter(e => e.id !== 'open_shift');
    const target = emp || sortEmployeesByFirstName(pool)[0];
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
    const isKitchenTarget = isKitchenMode || target.department === 'keuken';
    const sanitizedManagerAvailDays = isKitchenTarget
      ? managerAvailDays.map(d => ({
          ...d,
          endTime:
            !managerAvailIsRecurring && isKitchenEarlyCloseDay(managerAvailTargetWeek, d.day)
              ? (d.endTime || '').trim()
              : ''
        }))
      : managerAvailDays;

    if (managerAvailIsRecurring) {
      const updatedEmp: Employee = {
        ...target,
        recurringAvailability: {
          active: true,
          frequency: managerAvailFrequency,
          days: sanitizedManagerAvailDays,
          notes: managerAvailNotes.trim() || undefined,
          updatedAt: Date.now()
        }
      };
      onUpdateEmployee(updatedEmp);

      const bulkItems: { employeeId: string; weekNumber: number; days: DayAvailability[]; notes?: string }[] = [];
      activeWeeks.forEach(w => {
        if (w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER) return;
        const isApp = isRecurringApplicableToWeek(managerAvailFrequency, w.weekNumber);

        const weekDays: DayAvailability[] = Array.from({ length: 7 }, (_, dIdx) => {
          const defOpen = getOpenOptionLabel(dIdx);
          const defSluit = isKitchenTarget ? '' : getSluitOptionLabel(dIdx);
          if (!isApp) {
            return {
              day: dIdx,
              status: 'unavailable',
              startTime: defOpen,
              endTime: defSluit,
              notes: 'Niet inzetbaar in deze week (vaste cyclus)'
            };
          }
          const rd = sanitizedManagerAvailDays.find(x => x.day === dIdx);
          const isFixed = Boolean(rd && (rd.status === 'available' || rd.status === 'preferred'));

          if (isFixed) {
            const isEarlyClose15 = isKitchenTarget && isKitchenEarlyCloseDay(w.weekNumber, dIdx);
            return {
              day: dIdx,
              status: rd!.status,
              startTime: normalizeAvailabilityTime(rd!.startTime, dIdx) || defOpen,
              endTime: isKitchenTarget
                ? (isEarlyClose15 ? '15u00' : '')
                : (normalizeAvailabilityTime(rd!.endTime, dIdx) || defSluit),
              notes: rd!.notes || ''
            };
          }

          return {
            day: dIdx,
            status: 'unavailable',
            startTime: defOpen,
            endTime: defSluit,
            notes: ''
          };
        });

        bulkItems.push({
          employeeId: target.id,
          weekNumber: w.weekNumber,
          days: weekDays,
          notes: managerAvailNotes.trim() || undefined
        });
      });

      if (bulkItems.length > 0) {
        if (onBulkUpdateAvailability) {
          onBulkUpdateAvailability(bulkItems);
        } else if (onUpdateAvailability) {
          bulkItems.forEach(item => {
            const existingForWk = availabilities.find(
              a => a.employeeId === item.employeeId && a.weekNumber === item.weekNumber
            );
            onUpdateAvailability(
              {
                id: existingForWk?.id || `av_${Date.now()}_${item.employeeId}_w${item.weekNumber}`,
                employeeId: item.employeeId,
                weekNumber: item.weekNumber,
                days: item.days
              },
              item.notes
            );
          });
        }
      }

      setSixWeeksSuccessMsg(
        t(
          `✅ Vaste wekelijkse beschikbaarheid voor ${target.name} succesvol bijgewerkt over alle actieve weken!`,
          `✅ Recurring availability for ${target.name} updated across all active weeks!`
        )
      );
    } else {
      const existing = availabilities.find(a => a.employeeId === target.id && a.weekNumber === managerAvailTargetWeek);
      const newAvail: EmployeeAvailability = {
        id: existing?.id || `av_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        employeeId: target.id,
        weekNumber: managerAvailTargetWeek,
        days: sanitizedManagerAvailDays
      };
      if (onUpdateAvailability) {
        onUpdateAvailability(newAvail, managerAvailNotes.trim() || undefined);
      }
      setSixWeeksSuccessMsg(
        t(
          `✅ Beschikbaarheid voor ${target.name} (${managerAvailTargetWeek === SPECIAL_DAYS_WEEK_NUMBER ? 'Speciale dagen' : `Week ${managerAvailTargetWeek}`}) succesvol ingegeven en opgeslagen in de cloud!`,
          `✅ Availability for ${target.name} (${managerAvailTargetWeek === SPECIAL_DAYS_WEEK_NUMBER ? 'Special days' : `Week ${managerAvailTargetWeek}`}) saved to the cloud!`
        )
      );
    }

    setShowEnterAvailabilityModal(false);
    setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
  };

  const handleSaveShift = (e: React.FormEvent) => {
    e.preventDefault();
    const isOpen = Boolean(selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift');
    const effectiveEmpId = selectedShift.employeeId || (isOpen ? 'open_shift' : '');
    const shiftDept: Department = isKitchenMode
      ? 'keuken'
      : selectedShift.department || (employees.find(emp => emp.id === effectiveEmpId)?.department) || (activeSubTab === 'keuken' ? 'keuken' : 'zaal');

    if (!effectiveEmpId || selectedShift.day === undefined || !selectedShift.startTime) return;
    if (shiftDept !== 'keuken' && !selectedShift.endTime) return;

    const finalEndTime = (selectedShift.endTime || '').trim();
    const targetWeekNumber = selectedShift.weekNumber !== undefined ? selectedShift.weekNumber : selectedManagerWeek;
    const assignedEmp = employees.find(e => e.id === effectiveEmpId);

    // Controleer strikte arbeidswetgeving voor minderjarige studenten (< 18: max 23u00 en max 8u/dag)
    // én Extra-statuut regel (maximaal 2 opeenvolgende dagen, nooit een 3e dag op rij)
    if (assignedEmp && effectiveEmpId !== 'open_shift') {
      const minorValidation = validateMinorShift(
        assignedEmp,
        { startTime: selectedShift.startTime, endTime: finalEndTime, day: selectedShift.day, weekNumber: targetWeekNumber, department: shiftDept },
        shifts.filter(s => s.weekNumber === targetWeekNumber),
        selectedShift.id,
        lang
      );

      if (!minorValidation.valid) {
        setShiftValidationError(
          minorValidation.error ||
            t(
              'Deze dienst is wettelijk niet toegestaan voor minderjarige studenten.',
              'This shift is not legally permitted for minor students.'
            )
        );
        return;
      }

      const extraValidation = validateExtraConsecutiveDays(
        assignedEmp,
        { day: selectedShift.day, weekNumber: targetWeekNumber },
        shifts,
        selectedShift.id,
        lang
      );

      if (!extraValidation.valid) {
        setShiftValidationError(
          extraValidation.error ||
            t(
              'Foutmelding: Een medewerker met statuut Extra mag geen 3e dag op rij worden ingepland.',
              'Error: An Extra employee cannot be scheduled for a 3rd consecutive day.'
            )
        );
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
        endTime: finalEndTime,
        notes: selectedShift.notes || '',
        status: (selectedShift.status as 'draft' | 'published') || 'published',
        acknowledged: false,
        isOpenShift: true
      }, selectedShift.notes || t('Openstaande dienst: wie kan er inspringen? Schrijf je direct in!', 'Open shift: who can cover? Claim it right away!'));
      setSixWeeksSuccessMsg(t('📢 Openstaande dienst direct in de planning opengezet voor intekening door medewerkers!', '📢 Open shift published so staff can apply directly!'));
      setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
    } else if (selectedShift.isNew) {
      onAddShift({
        employeeId: effectiveEmpId,
        department: shiftDept,
        weekNumber: targetWeekNumber,
        day: selectedShift.day,
        startTime: selectedShift.startTime,
        endTime: finalEndTime,
        notes: selectedShift.notes || '',
        status: (selectedShift.status as 'draft' | 'published') || (isOpen ? 'published' : 'draft'),
        acknowledged: false,
        isOpenShift: isOpen,
        modifiedDuringWeek: selectedShift.modifiedDuringWeek,
        modifiedDuringWeekAt: selectedShift.modifiedDuringWeekAt,
        modifiedDuringWeekSummary: selectedShift.modifiedDuringWeekSummary
      });
      if (isOpen) {
        setSixWeeksSuccessMsg(t('📢 Nieuwe openstaande shift aangemaakt in de planning.', '📢 New open shift created in the schedule.'));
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
        endTime: finalEndTime,
        notes: selectedShift.notes || '',
        acknowledged: selectedShift.acknowledged || false,
        status: (selectedShift.status as 'draft' | 'published') || 'draft',
        isOpenShift: isOpen,
        updatedAt: Date.now(),
        modifiedDuringWeek: selectedShift.modifiedDuringWeek,
        modifiedDuringWeekAt: selectedShift.modifiedDuringWeekAt,
        modifiedDuringWeekSummary: selectedShift.modifiedDuringWeekSummary
      });
      if (isOpen && onOpenShiftForSwap && selectedShift.id) {
        onOpenShiftForSwap(selectedShift.id, selectedShift.notes || t('Openstaande dienst', 'Open shift'));
        setSixWeeksSuccessMsg(t('📢 Dienst in de planning opengesteld voor medewerkers om zichzelf in te vullen!', '📢 Shift opened for staff sign-up!'));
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
    setSixWeeksSuccessMsg(t('Dienst succesvol verwijderd', 'Shift deleted successfully'));
    setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
  };

  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmp.name) return;

    if (newEmp.statuut === 'Student' && !newEmp.birthDate) {
      setSixWeeksSuccessMsg(
        t(
          '⚠️ Geboortedatum is verplicht voor studenten om de wetgeving voor minderjarigen (-18 jaar: max tot 23u00 & max 8u/dag) te handhaven.',
          '⚠️ Date of birth is required for students to enforce minor labor rules (<18: max 23:00 & max 8h/day).'
        )
      );
      setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
      return;
    }

    const colors = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6'];
    const chosenColor = colors[employees.length % colors.length];
    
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

    const resolvedDept = newEmp.department || (isKitchenMode ? 'keuken' : 'zaal');
    const cleanTasks = resolvedDept === 'keuken' ? sanitizeKitchenTasks(newEmp.kitchenTasks) : [];

    onAddEmployee({
      name: newEmp.name,
      department: resolvedDept,
      statuut: newEmp.statuut,
      birthDate: newEmp.birthDate ? newEmp.birthDate : undefined,
      manualLastScheduledDate: newEmp.manualLastScheduledDate ? newEmp.manualLastScheduledDate : undefined,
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
      role: newEmp.role || 'medewerker',
      ...(cleanTasks.length > 0 ? { kitchenTasks: cleanTasks } : {})
    });

    if (newEmp.role === 'beheerder') {
      setSixWeeksSuccessMsg(
        t(
          `👑 Beheerder ${newEmp.name} is succesvol toegevoegd met volledige beheerrechten en inlogtoegang!`,
          `👑 Manager ${newEmp.name} added with full manager permissions and login access!`
        )
      );
      setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
    }

    setNewEmp({ name: '', department: isKitchenMode ? 'keuken' : 'zaal', statuut: 'Student', birthDate: '', experience: 'Beginner', email: '', phone: '', facebookUrl: '', pin: '1234', role: 'medewerker', manualLastScheduledDate: '', kitchenTasks: [] });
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
        department: bulkDepartment || (isKitchenMode ? 'keuken' : 'zaal'),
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
    setEditEmpLastScheduled(emp.manualLastScheduledDate || '');
    setEditEmpExperience(emp.experience);
    setEditEmpEmail(emp.email || '');
    setEditEmpPhone(emp.phone || '');
    setEditEmpFacebook(emp.facebookUrl || '');
    setEditEmpPin(emp.pin || '1234');
    setEditEmpRole(
      emp.role === 'beheerder'
        ? 'beheerder'
        : emp.role === 'planning_kijker'
          ? 'planning_kijker'
          : 'medewerker'
    );
    setEditEmpKitchenTasks(sanitizeKitchenTasks(emp.kitchenTasks));
  };

  const handleSaveEmployeeEdit = (emp: Employee) => {
    if (!editEmpName.trim()) {
      setSixWeeksSuccessMsg(t('⚠️ Vul een naam in.', '⚠️ Please enter a name.'));
      setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
      return;
    }
    if (editEmpStatuut === 'Student' && !editEmpBirthDate) {
      setSixWeeksSuccessMsg(
        t(
          '⚠️ Geboortedatum is verplicht voor studenten om de wetgeving voor minderjarigen (-18 jaar: max tot 23u00 & max 8u/dag) te handhaven.',
          '⚠️ Date of birth is required for students to enforce minor labor rules (<18: max 23:00 & max 8h/day).'
        )
      );
      setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
      return;
    }
    const cleanPin = editEmpPin.trim() || '1234';
    const cleanTasks = editEmpDepartment === 'keuken' ? sanitizeKitchenTasks(editEmpKitchenTasks) : [];
    onUpdateEmployee({
      ...emp,
      name: editEmpName.trim(),
      department: editEmpDepartment,
      statuut: editEmpStatuut,
      birthDate: editEmpBirthDate ? editEmpBirthDate : undefined,
      manualLastScheduledDate: editEmpLastScheduled ? editEmpLastScheduled : undefined,
      experience: editEmpExperience,
      email: editEmpEmail.trim(),
      phone: editEmpPhone.trim(),
      facebookUrl: normalizeFacebookUrl(editEmpFacebook) || undefined,
      pin: cleanPin,
      role: editEmpRole,
      kitchenTasks: cleanTasks.length > 0 ? cleanTasks : undefined
    });
    setEditingEmployeeId(null);
  };

  const handleResetEmployeePin = (emp: Employee) => {
    onUpdateEmployee({
      ...emp,
      pin: '1234'
    });
    setSixWeeksSuccessMsg(
      t(
        `De pincode van ${emp.name} is succesvol gereset naar 1234!`,
        `${emp.name}'s PIN has been reset to 1234!`
      )
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
  };

  const handleCreateNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotice.title || !newNotice.content) return;

    onAddNotice({
      title: newNotice.title,
      content: newNotice.content,
      category: newNotice.category,
      department: isKitchenMode ? 'keuken' : newNotice.department,
      author: isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)'
    });

    setNewNotice({
      title: '',
      content: '',
      category: 'planning',
      department: isKitchenMode ? 'keuken' : 'all'
    });
    setShowQuickNoticeModal(false);
    setSixWeeksSuccessMsg(
      t(
        'Mededeling succesvol geplaatst! Je personeel ziet dit direct op hun portaal.',
        'Announcement posted! Staff can see it immediately on their portal.'
      )
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
  };

  const handleAutoPlanClick = () => {
    const pool = planningActiveDept ? actionScopedEmployees : scopedEmployees;
    const activeStaff = pool.filter(e => e.active !== false);
    if (!pool || pool.length === 0 || activeStaff.length === 0) {
      setShowNoTeamModal(true);
      return;
    }
    setShowAutoPlanConfirmModal(true);
  };

  const handleExecuteAutoPlan = () => {
    setShowAutoPlanConfirmModal(false);

    const pool = planningActiveDept ? actionScopedEmployees : scopedEmployees;
    const activeStaff = pool.filter(e => e.active !== false);
    if (!pool || pool.length === 0 || activeStaff.length === 0) {
      setShowNoTeamModal(true);
      return;
    }

    const otherWeekShifts = shifts.filter(s => {
      const sameWeek = (s.weekNumber || CURRENT_WEEK_NUMBER) === autoPlanWeek;
      if (!sameWeek) return true;
      return planningActiveDept ? getShiftDepartment(s, employees) !== planningActiveDept : false;
    });

    const newPlannedShifts = generateSmartAutoPlan(
      autoPlanWeek,
      pool,
      availabilities,
      false,
      planningActiveDept || undefined,
      otherWeekShifts
    );

    if (newPlannedShifts.length === 0) {
      setShowNoTeamModal(true);
      return;
    }

    const combinedShifts = [...otherWeekShifts, ...newPlannedShifts];
    const deptSuffix = planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : '';

    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(
        combinedShifts,
        `Slimme planning gegenereerd voor Week ${autoPlanWeek}${deptSuffix} (${newPlannedShifts.length} diensten)`
      );
    } else {
      shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === autoPlanWeek && (!planningActiveDept || getShiftDepartment(s, employees) === planningActiveDept)).forEach(s => {
        onDeleteShift(s.id);
      });
      newPlannedShifts.forEach(s => {
        onAddShift(s);
      });
    }

    setSelectedManagerWeek(autoPlanWeek);
    setSixWeeksSuccessMsg(
      t(
        `Slimme planning voor Week ${autoPlanWeek}${deptSuffix} succesvol gegenereerd (${newPlannedShifts.length} diensten)!`,
        `Smart schedule for Week ${autoPlanWeek}${deptSuffix} generated successfully (${newPlannedShifts.length} shifts)!`
      )
    );
    setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
  };

  const handleApplyGeminiProposal = (
    newShifts: Shift[],
    publishImmediately: boolean,
    targetWeek: number,
    aiSummary?: string
  ) => {
    const otherShifts = shifts.filter(s => {
      const sameWeek = (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek;
      if (!sameWeek) return true;
      return planningActiveDept ? getShiftDepartment(s, employees) !== planningActiveDept : false;
    });
    const preparedShifts = newShifts
      .filter(s => !planningActiveDept || getShiftDepartment(s, employees) === planningActiveDept)
      .map(s => ({
        ...s,
        status: publishImmediately ? ('published' as const) : ('draft' as const)
      }));
    const combinedShifts = [...otherShifts, ...preparedShifts];
    const deptSuffix = planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : '';

    setSelectedManagerWeek(targetWeek);
    if (onBatchUpdateShifts) {
      onBatchUpdateShifts(
        combinedShifts,
        `Gemini AI roostervoorstel toegepast voor Week ${targetWeek}${deptSuffix} (${preparedShifts.length} diensten, ${publishImmediately ? 'gepubliceerd' : 'ontwerp'})${aiSummary ? ` • ${aiSummary.slice(0, 100)}...` : ''}`
      );
    } else {
      shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek && (!planningActiveDept || getShiftDepartment(s, employees) === planningActiveDept)).forEach(s => onDeleteShift(s.id));
      preparedShifts.forEach(s => onAddShift(s));
    }
  };

  const handleLoadSampleTeam = () => {
    setShowNoTeamModal(false);
    const dept: Department = isKitchenMode ? 'keuken' : 'zaal';
    const sampleStaff: Omit<Employee, 'id'>[] = isKitchenMode
      ? [
          { name: 'Chef Marco', department: 'keuken', statuut: 'Vast', experience: 'Verantwoordelijke', contractDaysPerWeek: 5, color: '#3b82f6', textBgColor: 'bg-blue-50 border-blue-200', textColor: 'text-blue-700', email: 'marco@example.be', phone: '0471 11 22 33', active: true, firstLoginComplete: true },
          { name: 'Liam Peeters', department: 'keuken', statuut: 'Flexi', experience: 'Ervaren', color: '#10b981', textBgColor: 'bg-emerald-50 border-emerald-200', textColor: 'text-emerald-700', email: 'liam@example.be', phone: '0472 22 33 44', active: true, firstLoginComplete: true },
          { name: 'Nora Verhoeven', department: 'keuken', statuut: 'Student', experience: 'Gemiddeld', color: '#f59e0b', textBgColor: 'bg-amber-50 border-amber-200', textColor: 'text-amber-700', email: 'nora@example.be', phone: '0473 33 44 55', active: true, firstLoginComplete: true }
        ]
      : [
          { name: 'Pat', department: dept, statuut: 'Vast', experience: 'Verantwoordelijke', contractDaysPerWeek: 4, color: '#3b82f6', textBgColor: 'bg-blue-50 border-blue-200', textColor: 'text-blue-700', email: 'pat@example.be', phone: '0471 11 22 33', active: true, firstLoginComplete: true },
          { name: 'Matthias', department: dept, statuut: 'Vast', experience: 'Verantwoordelijke', contractDaysPerWeek: 4, color: '#6366f1', textBgColor: 'bg-indigo-50 border-indigo-200', textColor: 'text-indigo-700', email: 'matthias@example.be', phone: '0472 22 33 44', active: true, firstLoginComplete: true },
          { name: 'Sophie De Smet', department: dept, statuut: 'Student', experience: 'Ervaren', color: '#ec4899', textBgColor: 'bg-pink-50 border-pink-200', textColor: 'text-pink-700', email: 'sophie@example.be', phone: '0473 33 44 55', active: true, firstLoginComplete: true },
          { name: 'Thomas Janssen', department: dept, statuut: 'Student', experience: 'Gemiddeld', color: '#10b981', textBgColor: 'bg-emerald-50 border-emerald-200', textColor: 'text-emerald-700', email: 'thomas@example.be', phone: '0474 44 55 66', active: true, firstLoginComplete: true },
          { name: 'Emma Claes', department: dept, statuut: 'Student', experience: 'Ervaren', color: '#f59e0b', textBgColor: 'bg-amber-50 border-amber-200', textColor: 'text-amber-700', email: 'emma@example.be', phone: '0475 55 66 77', active: true, firstLoginComplete: true },
          { name: 'Lucas Wouters', department: dept, statuut: 'Flexi', experience: 'Gemiddeld', color: '#8b5cf6', textBgColor: 'bg-violet-50 border-violet-200', textColor: 'text-violet-700', email: 'lucas@example.be', phone: '0476 66 77 88', active: true, firstLoginComplete: true },
          { name: 'Lotte Peeters', department: dept, statuut: 'Student', experience: 'Beginner', color: '#06b6d4', textBgColor: 'bg-cyan-50 border-cyan-200', textColor: 'text-cyan-700', email: 'lotte@example.be', phone: '0477 77 88 99', active: true, firstLoginComplete: true },
          { name: 'Noah Maes', department: dept, statuut: 'Flexi', experience: 'Ervaren', color: '#ef4444', textBgColor: 'bg-rose-50 border-rose-200', textColor: 'text-rose-700', email: 'noah@example.be', phone: '0478 88 99 00', active: true, firstLoginComplete: true }
        ];

    sampleStaff.forEach(s => onAddEmployee(s));
  };

  // Helper to render statuut badge
  const renderStatuutBadge = (statuut: EmployeeStatuut, emp?: Employee) => {
    const empNameLower = (emp?.name || '').toLowerCase();
    const is4Day = emp?.contractDaysPerWeek === 4 || (emp && (emp.name === "Pat" || empNameLower.includes("matthias") || empNameLower.includes("mathias")));
    const stylings: Record<EmployeeStatuut, string> = {
      Student: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      Flexi: 'bg-amber-50 text-amber-800 border-amber-200',
      Vast: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      Extra: 'bg-rose-50 text-rose-800 border-rose-200'
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-black uppercase border ${stylings[statuut]}`}>
        {getStatuutLabel(statuut, lang)} {is4Day ? (isEn ? '(4d)' : '(4d)') : ''}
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
        {getExperienceLabel(experience, lang)}
      </span>
    );
  };

  return (
    <div className="space-y-5 font-sans">
      
      {/* HEADER MET DUIDELIJK ONDERSCHEID TUSSEN ZAAL & KEUKEN */}
      <header className={`bg-white rounded-3xl p-4 sm:p-5 shadow-sm border-2 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 ${
        planningActiveDept === 'keuken'
          ? 'border-amber-200'
          : planningActiveDept === 'zaal'
            ? 'border-orange-200'
            : 'border-slate-200'
      }`}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              {isKitchenMode
                ? t('Beheerdersdashboard • Keuken', 'Manager Dashboard • Kitchen')
                : planningActiveDept === 'keuken'
                  ? t('Beheerdersdashboard • Keukenplanning', 'Manager Dashboard • Kitchen Schedule')
                  : planningActiveDept === 'zaal'
                    ? t('Beheerdersdashboard • Zaalplanning', 'Manager Dashboard • Floor Schedule')
                    : t('Beheerdersdashboard', 'Manager Dashboard')}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                planningActiveDept === 'keuken'
                  ? 'bg-amber-100 text-amber-950 border-amber-300'
                  : planningActiveDept === 'zaal'
                    ? 'bg-orange-100 text-orange-950 border-orange-300'
                    : 'bg-slate-100 text-slate-800 border-slate-300'
              }`}
            >
              {planningActiveDept === 'keuken'
                ? `🍳 ${t('Afdeling Keuken', 'Kitchen Dept')}`
                : planningActiveDept === 'zaal'
                  ? `🍽️ ${t('Afdeling Zaal', 'Floor Dept')}`
                  : `🍽️ ${t('Zaal', 'Floor')} & 🍳 ${t('Keuken', 'Kitchen')}`}
            </span>
            {totalShiftsCount > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                  loggedDraftShiftsCount > 0 || publishedShiftsCount === 0
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                }`}
              >
                {loggedDraftShiftsCount > 0 || publishedShiftsCount === 0
                  ? `${t('Concept', 'Draft')} (${loggedDraftShiftsCount}/${totalShiftsCount})`
                  : `${t('Gepubliceerd', 'Published')} (${confirmationRate}% ${t('bevestigd', 'confirmed')})`}
              </span>
            )}
            {isCurrentWeekSelectedArchived && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-700 border border-slate-300">
                {t('Archief', 'Archive')}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 font-medium mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>
              Week <strong className="text-slate-800 font-bold">{selectedManagerWeek}</strong> ({getLocalizedWeekLabel(selectedManagerWeek, lang).dateRange})
            </span>
            {!isKitchenMode ? (
              <>
                <span>·</span>
                <span className="text-orange-800 font-bold">
                  🍽️ {t('Zaal', 'Floor')}: <strong>{headerZaalShiftsCount}</strong> {t('diensten', 'shifts')} ({zaalEmployeesCount} {t('medew.', 'staff')})
                </span>
                <span>·</span>
                <span className="text-amber-800 font-bold">
                  🍳 {t('Keuken', 'Kitchen')}: <strong>{headerKeukenShiftsCount}</strong> {t('diensten', 'shifts')} ({keukenEmployeesCount} {t('medew.', 'staff')})
                </span>
              </>
            ) : (
              <>
                <span>·</span>
                <span>
                  <strong className="text-slate-700">{totalShiftsCount}</strong> {t('diensten', 'shifts')} · <strong className="text-slate-700">{keukenEmployeesCount}</strong> {t('medewerkers', 'staff')}
                </span>
              </>
            )}
            {loggedPendingSwapsCount > 0 && (
              <>
                <span>·</span>
                <strong className="text-rose-600">{loggedPendingSwapsCount} {t('ruilverzoek(en)', 'swap request(s)')}</strong>
              </>
            )}
          </p>
        </div>

        {/* Overzichtelijke 5-Groeps Navigatie, Weekkeuze en Acties */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {/* 5 hoofdgroepen: Planning, Beschikbaarheid, Uren & Analyse, Inbox, Team */}
          <nav
            aria-label={t('Hoofdnavigatie beheerder', 'Manager main navigation')}
            className="flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200 overflow-x-auto max-w-full"
          >
            {(() => {
              const isPlanningGroup = activeSubTab === 'zaal' || activeSubTab === 'keuken' || activeSubTab === 'tijdlijn';
              const isInboxGroup = activeSubTab === 'verzoeken' || activeSubTab === 'berichten';
              const inboxBadgeCount = loggedPendingSwapsCount + unreadManagerAlerts.length;

              const navItems: Array<{
                id: string;
                label: string;
                active: boolean;
                badge?: number;
                badgeTone?: 'rose' | 'slate';
                onClick: () => void;
              }> = [
                {
                  id: 'planning',
                  label: t('Planning', 'Schedule'),
                  active: isPlanningGroup,
                  onClick: () => setActiveSubTab(isKitchenMode ? 'keuken' : activeSubTab === 'keuken' ? 'keuken' : 'zaal')
                },
                {
                  id: 'beschikbaarheid',
                  label: t('Beschikbaarheid', 'Availability'),
                  active: activeSubTab === 'beschikbaarheid',
                  onClick: () => setActiveSubTab('beschikbaarheid')
                },
                {
                  id: 'uren_analyse',
                  label: t('Uren & Analyse', 'Hours & Analytics'),
                  active: activeSubTab === 'uren_analyse',
                  onClick: () => setActiveSubTab('uren_analyse')
                },
                {
                  id: 'inbox',
                  label: t('Inbox', 'Inbox'),
                  active: isInboxGroup,
                  badge: inboxBadgeCount > 0 ? inboxBadgeCount : undefined,
                  badgeTone: 'rose',
                  onClick: () =>
                    setActiveSubTab(
                      loggedPendingSwapsCount > 0
                        ? 'verzoeken'
                        : unreadManagerAlerts.length > 0
                          ? 'berichten'
                          : isInboxGroup
                            ? activeSubTab
                            : 'verzoeken'
                    )
                },
                {
                  id: 'team',
                  label: t('Team', 'Team'),
                  active: activeSubTab === 'team',
                  badge: scopedEmployees.length,
                  badgeTone: 'slate',
                  onClick: () => setActiveSubTab('team')
                }
              ];

              return navItems.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    item.active
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`text-[10px] font-black tabular-nums px-1.5 py-0.2 rounded-md ${
                        item.badgeTone === 'rose'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              ));
            })()}
          </nav>

          <select
            aria-label={t('Selecteer Week', 'Select Week')}
            value={selectedManagerWeek}
            onChange={(e) => {
              const wk = Number(e.target.value);
              setSelectedManagerWeek(wk);
              setAutoPlanWeek(wk);
            }}
            className="min-h-[42px] sm:min-h-[38px] bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-900 font-bold text-xs rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
          >
            <optgroup label={t('Actieve Weken', 'Active Weeks')}>
              {activeWeeks.map((w) => {
                const count = actionScopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === w.weekNumber).length;
                const wRange = getLocalizedWeekLabel(w.weekNumber, lang).dateRange;
                const label = w.weekNumber === SPECIAL_DAYS_WEEK_NUMBER
                  ? `${t('Speciale dagen', 'Special days')} (${count})`
                  : `Week ${w.weekNumber} • ${wRange.split('–')[0]?.trim()} (${count})`;
                return (
                  <option key={w.weekNumber} value={w.weekNumber}>
                    {label}
                  </option>
                );
              })}
            </optgroup>
            {archivedWeeks.length > 0 && (
              <optgroup label={t('Archief (Vorige Weken)', 'Archive (Past Weeks)')}>
                {archivedWeeks.map((aw) => {
                  const count = actionScopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === aw.weekNumber).length;
                  const awRange = getLocalizedWeekLabel(aw.weekNumber, lang).dateRange;
                  return (
                    <option key={aw.weekNumber} value={aw.weekNumber}>
                      {t('Archief', 'Archive')} W{aw.weekNumber} • {awRange.split('–')[0]?.trim()} ({count})
                    </option>
                  );
                })}
              </optgroup>
            )}
          </select>

          {/* Altijd bereikbaar Weekuren Overzicht per medewerker */}
          <button
            type="button"
            onClick={() => setShowWeeklyHoursDrawer(true)}
            className="min-h-[42px] sm:min-h-[38px] px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            title={t(
              `Bekijk een volledig overzicht van de geplande weekuren per medewerker voor Week ${selectedManagerWeek}`,
              `View a full overview of planned weekly hours per staff member for Week ${selectedManagerWeek}`
            )}
          >
            <Clock size={14} className="text-orange-400 shrink-0" />
            <span>{t('Weekuren', 'Weekly Hours')}</span>
          </button>

          {/* Snelle knop: Overzicht van Open Shiften versturen (altijd zichtbaar in de bovenbalk) */}
          {(() => {
            const activeWkSet = new Set(activeWeeks.map(w => w.weekNumber));
            const allActiveOpenShifts = scopedShifts.filter(s => {
              if (!(s.isOpenShift || s.employeeId === 'open_shift')) return false;
              const wNum = s.weekNumber || CURRENT_WEEK_NUMBER;
              return activeWkSet.has(wNum) || wNum === selectedManagerWeek;
            });
            const deptOpenCount = planningActiveDept
              ? allActiveOpenShifts.filter(s => getShiftDepartment(s, employees) === planningActiveDept).length
              : allActiveOpenShifts.length;
            const totalOpenCount = allActiveOpenShifts.length;
            const badgeCount = deptOpenCount > 0 ? deptOpenCount : totalOpenCount;

            return (
              <button
                type="button"
                onClick={() => {
                  const defaultDept: Department | 'alles' = isKitchenMode
                    ? 'keuken'
                    : deptOpenCount > 0 && planningActiveDept
                      ? planningActiveDept
                      : 'alles';
                  setOpenShiftsModalDept(defaultDept);
                  setShowSendOpenShiftsModal(true);
                }}
                className={`min-h-[42px] sm:min-h-[38px] px-3 py-2 border font-black text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                  badgeCount > 0
                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border-amber-300'
                    : 'bg-white hover:bg-amber-50 text-slate-700 hover:text-amber-950 border-slate-200 hover:border-amber-300'
                }`}
                title={t(
                  'Verstuur een overzicht van alle openstaande shiften naar het personeel',
                  'Send an overview of all open shifts to staff'
                )}
              >
                <Send size={13} className={badgeCount > 0 ? 'text-amber-700 shrink-0' : 'text-amber-600 shrink-0'} />
                <span>{t('Verstuur Open Shiften', 'Send Open Shifts')}</span>
                {badgeCount > 0 && (
                  <span className="bg-amber-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black tabular-nums">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })()}

          {/* Snelle knop: Opvolging (ontbrekende beschikbaarheden + onbevestigde shiften) */}
          {(() => {
            const nextOpenWk = activeWeeks.find(
              w =>
                w.weekNumber !== SPECIAL_DAYS_WEEK_NUMBER &&
                !isWeekAvailabilityLocked(w.weekNumber, CURRENT_WEEK_NUMBER, appSettings)
            )?.weekNumber ?? null;
            const availPool = scopedEmployees.filter(e => e.id !== 'emp1' && e.id !== 'open_shift');
            const missingCount =
              nextOpenWk !== null
                ? availPool.filter(e => !getEffectiveEmployeeAvailability(e, nextOpenWk, availabilities).availability).length
                : 0;
            const unconfCount = actionScopedShifts.filter(
              s =>
                (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
                s.status === 'published' &&
                !s.acknowledged &&
                !s.isOpenShift &&
                s.employeeId !== 'open_shift'
            ).length;
            const totalFollowUp = missingCount + unconfCount;
            if (totalFollowUp === 0) return null;
            return (
              <button
                type="button"
                onClick={() => {
                  setFollowUpInitialTab(unconfCount > 0 && missingCount === 0 ? 'bevestigingen' : 'beschikbaarheid');
                  setShowFollowUpModal(true);
                }}
                className="min-h-[42px] sm:min-h-[38px] px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border border-indigo-200 font-black text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                title={t(
                  `Opvolging: ${missingCount} ontbrekende beschikbaarheden, ${unconfCount} onbevestigde diensten`,
                  `Follow-up: ${missingCount} missing availability entries, ${unconfCount} unconfirmed shifts`
                )}
              >
                <BellRing size={13} className="text-indigo-600 shrink-0" />
                <span>{t('Opvolging', 'Follow-up')}</span>
                <span className="bg-indigo-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black tabular-nums">
                  {totalFollowUp}
                </span>
              </button>
            );
          })()}

          {/* Enkel Acties Dropdown Menu */}
          <div className="relative" ref={actionsDropdownRef}>
            <button
              type="button"
              onClick={() => setShowMoreActionsMenu(prev => !prev)}
              className={`w-full lg:w-auto min-h-[42px] sm:min-h-[38px] px-3.5 py-2 text-white font-bold text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                planningActiveDept === 'keuken'
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-orange-600 hover:bg-orange-700'
              }`}
              title={t('Open het actiemenu voor het beheerdersportaal', 'Open the manager actions menu')}
            >
              <span>{t('Acties Menu', 'Actions Menu')}</span>
              {loggedDraftShiftsCount > 0 && (
                <span className="bg-amber-300 text-amber-950 text-[10px] px-1.5 rounded-full font-black">
                  {loggedDraftShiftsCount}
                </span>
              )}
              <ChevronDown size={14} className={`transition-transform duration-200 ${showMoreActionsMenu ? 'rotate-180' : ''}`} />
            </button>

            {showMoreActionsMenu && (
              <div
                className="absolute right-0 top-full mt-2 w-72 max-h-[75vh] overflow-y-auto bg-white rounded-2xl shadow-xl border border-slate-200 p-1.5 z-50 animate-in fade-in slide-in-from-top-2 text-xs"
                onClick={() => setShowMoreActionsMenu(false)}
              >
                <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {t('Planning & Week', 'Schedule & Week')} {selectedManagerWeek}
                  {planningActiveDept ? ` • ${getDeptLabel(planningActiveDept, lang)}` : ''}
                </div>

                <button
                  type="button"
                  onClick={handleOpenCreateShiftQuickAction}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-800 hover:bg-orange-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Plus size={15} className="text-orange-600" />
                  <span>
                    {t('Nieuwe Dienst Aanmaken', 'Create New Shift')}
                    {planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const targetDept: Department = planningActiveDept || 'zaal';
                    setSelectedShift({
                      isNew: true,
                      isOpenShift: true,
                      weekNumber: selectedManagerWeek,
                      department: targetDept,
                      employeeId: 'open_shift',
                      startTime: targetDept === 'keuken' ? '16u00' : '11:30',
                      endTime: targetDept === 'keuken' ? '' : '01:00',
                      day: 4,
                      status: 'published',
                      acknowledged: false,
                      notes: t('Openstaande dienst: wie kan er inspringen? Schrijf je direct in!', 'Open shift: who can cover? Sign up now!')
                    });
                    setShowShiftModal(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Megaphone size={15} className="text-amber-600" />
                  <span>
                    {t('Open Dienst Plaatsen', 'Post Open Shift')}
                    {planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setOpenShiftsModalDept(isKitchenMode ? 'keuken' : (planningActiveDept || 'alles'));
                    setShowSendOpenShiftsModal(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-amber-950 bg-amber-50/70 hover:bg-amber-100 flex items-center justify-between gap-2 font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Send size={15} className="text-amber-600" />
                    <span>{t('Verstuur Overzicht Open Shiften', 'Send Open Shifts Overview')}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFollowUpInitialTab('beschikbaarheid');
                    setShowFollowUpModal(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-indigo-950 bg-indigo-50/70 hover:bg-indigo-100 flex items-center justify-between gap-2 font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <BellRing size={15} className="text-indigo-600" />
                    <span>{t('Opvolging Beschikbaarheid & Bevestigingen', 'Follow-up Availability & Confirmations')}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPreliminaryPreviewModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2 font-bold cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Eye size={15} className="text-purple-600" />
                    <span>{t('Voorlopige Planning', 'Preliminary Schedule')}</span>
                  </span>
                  {loggedDraftShiftsCount > 0 && (
                    <span className="bg-amber-200 text-amber-950 text-[10px] px-1.5 py-0.2 rounded-full font-black">
                      {loggedDraftShiftsCount}
                    </span>
                  )}
                </button>

                {totalShiftsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPrePublishModal(true)}
                    className="w-full text-left px-3 py-2 rounded-xl text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 flex items-center gap-2 font-black cursor-pointer"
                  >
                    <ShieldCheck size={15} className="text-emerald-600" />
                    <span>
                      {loggedDraftShiftsCount > 0 || publishedShiftsCount === 0
                        ? t(`Controleer & Publiceer W${selectedManagerWeek}`, `Audit & Publish W${selectedManagerWeek}`)
                        : t(`Week ${selectedManagerWeek} controleren`, `Audit Week ${selectedManagerWeek}`)}
                      {planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : ''}
                    </span>
                  </button>
                )}

                {totalShiftsCount > 0 && loggedDraftShiftsCount === 0 && publishedShiftsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowUnpublishWeekConfirmModal(true)}
                    className="w-full text-left px-3 py-2 rounded-xl text-rose-700 hover:bg-rose-50 flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <RotateCcw size={15} className="text-rose-600" />
                    <span>
                      {t('Zet Week Terug naar Concept', 'Revert Week to Draft')}
                      {planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : ''}
                    </span>
                  </button>
                )}

                {publishedShiftsCount > confirmedShiftsCount && (
                  <button
                    type="button"
                    onClick={() => {
                      const unconfirmed = activeWeekShifts.filter(s => !s.acknowledged && s.status === 'published');
                      if (onBulkAcknowledgeWeek && !planningActiveDept) {
                        onBulkAcknowledgeWeek(selectedManagerWeek, true);
                      } else if (onBatchUpdateShifts) {
                        const updated = shifts.map(s => {
                          if (
                            (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
                            s.status === 'published' &&
                            (!planningActiveDept || getShiftDepartment(s, employees) === planningActiveDept)
                          ) {
                            return { ...s, acknowledged: true, acknowledgedBy: isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)', acknowledgedAt: Date.now() };
                          }
                          return s;
                        });
                        const deptSuffix = planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : '';
                        onBatchUpdateShifts(updated, `Alle shiften van Week ${selectedManagerWeek}${deptSuffix} bevestigd door beheerder`);
                      } else if (onBulkAcknowledgeWeek) {
                        onBulkAcknowledgeWeek(selectedManagerWeek, true);
                      }
                      setSixWeeksSuccessMsg(
                        t(
                          `✅ Alle ${unconfirmed.length} openstaande shiften van Week ${selectedManagerWeek} zijn bevestigd!`,
                          `✅ All ${unconfirmed.length} unconfirmed shifts in Week ${selectedManagerWeek} have been confirmed!`
                        )
                      );
                      setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <FileCheck size={15} className="text-emerald-600" />
                    <span>{t('Bevestig Alle Shiften', 'Confirm All Shifts')} ({publishedShiftsCount - confirmedShiftsCount})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    downloadInDeMolenPdf(
                      selectedManagerWeek,
                      planningActiveDept ? actionScopedEmployees : (isKitchenMode ? scopedEmployees : employees),
                      activeWeekShifts,
                      undefined,
                      lang
                    );
                    setPdfDownloadToast(
                      t(
                        `Weekplanning PDF (Week ${selectedManagerWeek}${planningActiveDept ? ` • ${getDeptLabel(planningActiveDept, lang)}` : ''}) gedownload.`,
                        `Weekly schedule PDF (Week ${selectedManagerWeek}${planningActiveDept ? ` • ${getDeptLabel(planningActiveDept, lang)}` : ''}) downloaded.`
                      )
                    );
                    setTimeout(() => setPdfDownloadToast(null), 6000);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Download size={15} className="text-emerald-600" />
                  <span>
                    {t('Download Week PDF', 'Download Week PDF')}
                    {planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSendTargetWeek(selectedManagerWeek);
                    setShowSendWeekScheduleModal(true);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Send size={15} className="text-blue-600" />
                  <span>{t('Verstuur Weekrooster', 'Send Weekly Schedule')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSchedulePrintModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Printer size={15} className="text-slate-500" />
                  <span>{t('Print Planning', 'Print Schedule')}</span>
                </button>

                <div className="border-t border-slate-100 my-1" />
                <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {t('Hulpmiddelen', 'Tools')}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab(isKitchenMode ? 'keuken' : activeSubTab === 'keuken' ? 'keuken' : 'zaal');
                    setShowAutoPlanPanel(prev => !prev);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-amber-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Sparkles size={15} className="text-amber-500" />
                  <span>{showAutoPlanPanel ? t('Sluit Auto-Plan Paneel', 'Close Auto-Plan Panel') : t('Auto-Plan & 6-Weken Horizon', 'Auto-Plan & 6-Week Horizon')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowGeminiModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Bot size={15} className="text-orange-500" />
                  <span>{t('Gemini AI Roostervoorstel', 'Gemini AI Schedule Proposal')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPreviousWeekRoster}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <RotateCcw size={15} className="text-slate-500" />
                  <span>
                    {t(`Kopieer Vorige Week (W${selectedManagerWeek - 1})`, `Copy Previous Week (W${selectedManagerWeek - 1})`)}
                    {planningActiveDept ? ` • ${getDeptLabel(planningActiveDept, lang)}` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTemplateModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <BookmarkCheck size={15} className="text-amber-600" />
                  <span>{t('Rooster Sjablonen', 'Schedule Templates')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAddNewWeek}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <CalendarPlus size={15} className="text-emerald-600" />
                  <span>{t('Nieuwe Week Toevoegen', 'Add New Week')}</span>
                </button>

                {!isCurrentWeekSelectedArchived && (
                  <button
                    type="button"
                    onClick={() => handleToggleWeekLock(selectedManagerWeek)}
                    className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <Lock
                      size={15}
                      className={
                        isWeekAvailabilityLocked(selectedManagerWeek, CURRENT_WEEK_NUMBER, appSettings)
                          ? 'text-emerald-600'
                          : 'text-rose-600'
                      }
                    />
                    <span>
                      {isWeekAvailabilityLocked(selectedManagerWeek, CURRENT_WEEK_NUMBER, appSettings)
                        ? t(`Week ${selectedManagerWeek} Openen voor Team`, `Open Week ${selectedManagerWeek} for Team`)
                        : t(`Week ${selectedManagerWeek} Vergrendelen`, `Lock Week ${selectedManagerWeek}`)}
                    </span>
                  </button>
                )}

                {activeWeekShifts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleClearWeekRoster(loggedDraftShiftsCount > 0 ? 'drafts_only' : 'all')}
                    className="w-full text-left px-3 py-2 rounded-xl text-rose-700 hover:bg-rose-50 flex items-center gap-2 font-bold cursor-pointer"
                  >
                    <Trash2 size={15} className="text-rose-600" />
                    <span>
                      {loggedDraftShiftsCount > 0
                        ? t(`Wis Ontwerp (${loggedDraftShiftsCount})`, `Clear Drafts (${loggedDraftShiftsCount})`)
                        : t(`Wis Week ${selectedManagerWeek}`, `Clear Week ${selectedManagerWeek}`)}
                      {planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : ''}
                    </span>
                  </button>
                )}

                <div className="border-t border-slate-100 my-1" />
                <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  {t('Team & Overig', 'Team & Other')}
                </div>

                <button
                  type="button"
                  onClick={() => setShowShiftReminderModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <BellRing size={15} className="text-amber-500" />
                  <span>{t('Shift-Herinneringen', 'Shift Reminders')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowQuickNoticeModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <FileText size={15} className="text-blue-500" />
                  <span>{t('Mededeling Plaatsen', 'Post Announcement')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowNotificationModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Share2 size={15} className="text-emerald-600" />
                  <span>{t('Notificatiehub (1-op-1)', 'Notification Hub (1-on-1)')}</span>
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
                  <span>{t('Praktische Richtlijnen', 'Practical Guidelines')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowMenuModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <UtensilsCrossed size={15} className="text-orange-600" />
                  <span>{t('Menukaart & Drankenkaart', 'Food & Drinks Menu')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowBackupModal(true)}
                  className="w-full text-left px-3 py-2 rounded-xl text-slate-700 hover:bg-slate-50 flex items-center gap-2 font-bold cursor-pointer"
                >
                  <Database size={15} className="text-slate-500" />
                  <span>{t('Cloud Backups', 'Cloud Backups')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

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
              <h4 className="text-xs font-black uppercase text-emerald-900 tracking-tight">{t('PDF Weekplanning Gedownload', 'Weekly Schedule PDF Downloaded')}</h4>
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

      {/* Sub-navigatie voor Planning (Zaal / Keuken / Tijdlijn) en Inbox (Ruilverzoeken / Berichten) */}
      {(activeSubTab === 'zaal' || activeSubTab === 'keuken' || activeSubTab === 'tijdlijn') && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl px-3.5 py-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {!isKitchenMode && (
              <button
                type="button"
                onClick={() => setActiveSubTab('zaal')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  activeSubTab === 'zaal'
                    ? 'bg-orange-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                🍽️ {t('Zaalplanning', 'Floor Schedule')} ({headerZaalShiftsCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveSubTab('keuken')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                activeSubTab === 'keuken'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              🍳 {t('Keukenplanning', 'Kitchen Schedule')} ({headerKeukenShiftsCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('tijdlijn')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                activeSubTab === 'tijdlijn'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              📊 {t('Tijdlijn', 'Timeline')}
            </button>
          </div>

          {totalShiftsCount > 0 && (
            <button
              type="button"
              onClick={() => setShowPrePublishModal(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                loggedDraftShiftsCount > 0 || publishedShiftsCount === 0
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <ShieldCheck size={14} />
              <span>
                {loggedDraftShiftsCount > 0 || publishedShiftsCount === 0
                  ? t(`Controleer & Publiceer W${selectedManagerWeek}`, `Audit & Publish W${selectedManagerWeek}`)
                  : t(`Week ${selectedManagerWeek} controleren`, `Audit Week ${selectedManagerWeek}`)}
              </span>
            </button>
          )}
        </div>
      )}

      {(activeSubTab === 'verzoeken' || activeSubTab === 'berichten') && (
        <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-2xl px-3.5 py-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('verzoeken')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeSubTab === 'verzoeken'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ArrowLeftRight size={13} />
            <span>{t('Ruilverzoeken', 'Swap Requests')}</span>
            {loggedPendingSwapsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums">
                {loggedPendingSwapsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('berichten')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeSubTab === 'berichten'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Megaphone size={13} />
            <span>{t('Berichten & Meldingen', 'Notices & Alerts')}</span>
            {unreadManagerAlerts.length > 0 ? (
              <span className="px-1.5 py-0.2 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums">
                {unreadManagerAlerts.length}
              </span>
            ) : (
              <span className="px-1.5 py-0.2 rounded-md bg-slate-200 text-slate-700 text-[10px] font-black tabular-nums">
                {scopedNotices.length}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Duidelijke beheerder-meldingen bij ingenomen open shiften en shiftwissels */}
      {unreadManagerAlerts.length > 0 && (
        <ManagerAlertsPanel
          alerts={unreadManagerAlerts}
          lang={lang}
          onInspectAlert={handleInspectManagerAlert}
          onDismissAlert={(noticeId) => onDismissManagerAlert?.(noticeId)}
          onDismissAll={(noticeIds) => onDismissAllManagerAlerts?.(noticeIds)}
        />
      )}

      {/* Actielijst voor vandaag */}
      {(() => {
        const nextOpenWeekObj = activeWeeks.find(
          w =>
            w.weekNumber !== SPECIAL_DAYS_WEEK_NUMBER &&
            !isWeekAvailabilityLocked(w.weekNumber, CURRENT_WEEK_NUMBER, appSettings)
        );
        const nextOpenAvailWeek = nextOpenWeekObj ? nextOpenWeekObj.weekNumber : null;
        const staffForAvailCheck = scopedEmployees.filter(e => e.id !== 'emp1' && e.id !== 'open_shift');
        const missingAvailCount =
          nextOpenAvailWeek !== null
            ? staffForAvailCheck.filter(
                e => !getEffectiveEmployeeAvailability(e, nextOpenAvailWeek, availabilities).availability
              ).length
            : 0;

        const weekScopedShifts = actionScopedShifts.filter(
          s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && !s.isOpenShift && s.employeeId !== 'open_shift'
        );
        const unconfirmedPublishedCount = weekScopedShifts.filter(
          s => s.status === 'published' && !s.acknowledged
        ).length;

        let overtimeAlertCount = 0;
        let minorAlertCount = 0;
        const hoursByEmp = new Map<string, number>();
        weekScopedShifts.forEach(s => {
          const emp = scopedEmployees.find(e => e.id === s.employeeId);
          if (!emp) return;
          const dept = getShiftDepartment(s, employees);
          const hrs = calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, selectedManagerWeek, dept);
          hoursByEmp.set(emp.id, (hoursByEmp.get(emp.id) || 0) + hrs);
          if (isMinorStudent(emp) && isShiftEndingAfter23(s.endTime, s.day, s.notes, selectedManagerWeek)) {
            minorAlertCount += 1;
          }
        });
        if (!isKitchenMode && activeSubTab !== 'keuken') {
          hoursByEmp.forEach((totalHrs, empId) => {
            const emp = scopedEmployees.find(e => e.id === empId);
            if (!emp || getEmployeeDepartment(emp) === 'keuken') return;
            if (totalHrs > HORECA_LEGAL_MAX_WEEKLY_HOURS || (emp.statuut === 'Vast' && totalHrs > VAST_CONTRACT_WEEKLY_HOURS)) {
              overtimeAlertCount += 1;
            }
          });
        }

        return (
          <ManagerActionStrip
            lang={lang}
            selectedWeek={selectedManagerWeek}
            nextOpenAvailWeek={nextOpenAvailWeek}
            pendingSwapsCount={loggedPendingSwapsCount}
            missingAvailCount={missingAvailCount}
            unconfirmedPublishedCount={unconfirmedPublishedCount}
            draftShiftsCount={loggedDraftShiftsCount}
            overtimeAlertCount={overtimeAlertCount}
            minorAlertCount={minorAlertCount}
            onGoToSwaps={() => setActiveSubTab('verzoeken')}
            onGoToAvailability={() => {
              setFollowUpInitialTab('beschikbaarheid');
              setShowFollowUpModal(true);
            }}
            onGoToPlanning={() => {
              if (unconfirmedPublishedCount > 0) {
                setFollowUpInitialTab('bevestigingen');
                setShowFollowUpModal(true);
              } else {
                setActiveSubTab(isKitchenMode ? 'keuken' : activeSubTab === 'keuken' ? 'keuken' : 'zaal');
              }
            }}
            onOpenWeeklyHours={() => setShowWeeklyHoursDrawer(true)}
            onOpenPrePublishCheck={() => setShowPrePublishModal(true)}
          />
        );
      })()}

      {/* Content Areas */}

      {/* 1. PLANNING TAB */}
      {(activeSubTab === 'zaal' || activeSubTab === 'keuken') && (() => {
        const isZaal = !isKitchenMode && activeSubTab !== 'keuken';
        const activeDept: Department = isZaal ? 'zaal' : 'keuken';
        const deptEmployeesPool = deduplicateEmployees(employees).filter(
          e => e.id !== 'open_shift' && getEmployeeDepartment(e) === activeDept
        );
        const deptShifts = shifts.filter(s => getShiftDepartment(s, employees) === activeDept);
        const weekShifts = deptShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
        const zaalWeekShiftsCount = shifts.filter(
          s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && getShiftDepartment(s, employees) === 'zaal'
        ).length;
        const keukenWeekShiftsCount = shifts.filter(
          s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && getShiftDepartment(s, employees) === 'keuken'
        ).length;
        const scheduledEmpIdsInWeek = new Set(
          weekShifts.filter(s => s.employeeId && s.employeeId !== 'open_shift').map(s => s.employeeId)
        );
        const allTeamStaff = deptEmployeesPool;
        const scheduledTeamStaff = allTeamStaff.filter(e => scheduledEmpIdsInWeek.has(e.id));
        const unscheduledTeamStaff = allTeamStaff.filter(e => !scheduledEmpIdsInWeek.has(e.id));

        const baseFiltered = deptEmployeesPool.filter(emp => {
          if (!emp || emp.id === 'open_shift') return false;
          const matchSearch = planningSearch.trim() === '' || (emp.name || '').toLowerCase().includes(planningSearch.toLowerCase());
          const matchStatuut = selectedStatuutFilter === 'all' || emp.statuut === selectedStatuutFilter;
          const matchExperience = selectedExperienceFilter === 'all' || emp.experience === selectedExperienceFilter;
          const matchKitchenTask = activeDept !== 'keuken' || selectedKitchenTaskFilter === 'all' || (
            emp.department === 'keuken' && sanitizeKitchenTasks(emp.kitchenTasks).includes(selectedKitchenTaskFilter)
          );
          const isScheduled = scheduledEmpIdsInWeek.has(emp.id);
          const hasOpenAvailability = (() => {
            const eff = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
            return !!(eff.availability?.days?.some(d => d.status === 'available' || d.status === 'preferred'));
          })();

          let matchScheduled = true;
          if (planningScheduledFilter === 'active') {
            matchScheduled = isScheduled || hasOpenAvailability;
          } else if (planningScheduledFilter === 'scheduled') {
            matchScheduled = isScheduled;
          } else if (planningScheduledFilter === 'unscheduled') {
            matchScheduled = !isScheduled;
          } else if (planningScheduledFilter === 'available') {
            matchScheduled = hasOpenAvailability;
          }
          return matchSearch && matchStatuut && matchExperience && matchKitchenTask && matchScheduled;
        });

        const allHoursShiftsSource = isKitchenMode ? scopedShifts : shifts;
        let deptEmployees: Employee[] = [];
        if (planningSort === 'name') {
          deptEmployees = sortEmployeesByFirstName(baseFiltered);
        } else if (planningSort === 'scheduled_first') {
          deptEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, deptShifts, true);
        } else if (planningSort === 'unscheduled_first') {
          deptEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, deptShifts, false);
        } else if (planningSort === 'hours_desc') {
          deptEmployees = [...baseFiltered].sort((a, b) => {
            const hDiff =
              calculateEmployeeWeeklyHours(b.id, selectedManagerWeek, allHoursShiftsSource, b.department) -
              calculateEmployeeWeeklyHours(a.id, selectedManagerWeek, allHoursShiftsSource, a.department);
            return hDiff !== 0 ? hDiff : (a.name || '').localeCompare(b.name || '', 'nl');
          });
        } else if (planningSort === 'hours_asc') {
          deptEmployees = [...baseFiltered].sort((a, b) => {
            const hDiff =
              calculateEmployeeWeeklyHours(a.id, selectedManagerWeek, allHoursShiftsSource, a.department) -
              calculateEmployeeWeeklyHours(b.id, selectedManagerWeek, allHoursShiftsSource, b.department);
            return hDiff !== 0 ? hDiff : (a.name || '').localeCompare(b.name || '', 'nl');
          });
        } else if (typeof planningSort === 'number') {
          deptEmployees = sortEmployeesByDayAvailability(baseFiltered, planningSort, selectedManagerWeek, availabilities);
        } else {
          deptEmployees = sortEmployeesByFirstName(baseFiltered);
        }

        return (
        <div className="space-y-4">
          {/* Duidelijke Afdeling-Switcher Banner: Zaalplanning vs Keukenplanning */}
          <div className={`rounded-3xl p-3.5 sm:p-4 border-2 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs ${
            activeDept === 'keuken'
              ? 'bg-gradient-to-r from-amber-50 via-yellow-50/70 to-amber-50 border-amber-300'
              : 'bg-gradient-to-r from-orange-50 via-rose-50/40 to-orange-50 border-orange-200'
          }`}>
            <div className="flex items-start sm:items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl shadow-xs shrink-0 ${
                activeDept === 'keuken'
                  ? 'bg-amber-600 text-white'
                  : 'bg-orange-600 text-white'
              }`}>
                {activeDept === 'keuken' ? '🍳' : '🍽️'}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-slate-900">
                    {activeDept === 'keuken'
                      ? t('Keukenplanning', 'Kitchen Schedule')
                      : t('Zaalplanning', 'Floor Schedule')}
                  </h2>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                    activeDept === 'keuken'
                      ? 'bg-amber-200 text-amber-950 border-amber-400'
                      : 'bg-orange-200 text-orange-950 border-orange-300'
                  }`}>
                    {deptEmployeesPool.length} {t('medewerkers', 'staff')} • {weekShifts.length} {t('diensten', 'shifts')}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-slate-600 mt-0.5">
                  {activeDept === 'keuken'
                    ? t(
                        'Keukenshiften: De hele dag (~13u), vanaf 12u00, 14u00, 16u00 of 18u00 · Einduur n.v.t. (gem. 23u00 voor urenberekening).',
                        'Kitchen shifts: All day (~13h), from 12:00, 14:00, 16:00 or 18:00 · End time N/A (avg. 23:00 for hour totals).'
                      )
                    : t(
                        'Zaalregels: 2 overdag · Avond Ma-Di 4, Wo-Do 5, Vr-Za-Zo 7 (incl. Sluit & Hulpsluit).',
                        'Floor rules: 2 daytime · Evening Mon-Tue 4, Wed-Thu 5, Fri-Sun 7 (incl. Close & Pre-close).'
                      )}
                </p>
              </div>
            </div>

            {!isKitchenMode && (
              <div className="flex items-center gap-1.5 bg-white/95 p-1 rounded-2xl border border-slate-200 shadow-2xs shrink-0 self-start md:self-auto">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('zaal')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1.5 transition cursor-pointer ${
                    activeDept === 'zaal'
                      ? 'bg-orange-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-orange-50 hover:text-orange-900'
                  }`}
                >
                  <span>🍽️</span>
                  <span>{t('Zaal', 'Floor')}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    activeDept === 'zaal' ? 'bg-white/25 text-white' : 'bg-orange-100 text-orange-900'
                  }`}>
                    {zaalEmployeesCount} · {zaalWeekShiftsCount}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveSubTab('keuken');
                    setSelectedKitchenTaskFilter('all');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight flex items-center gap-1.5 transition cursor-pointer ${
                    activeDept === 'keuken'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-amber-50 hover:text-amber-900'
                  }`}
                >
                  <span>🍳</span>
                  <span>{t('Keuken', 'Kitchen')}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    activeDept === 'keuken' ? 'bg-white/25 text-white' : 'bg-amber-100 text-amber-900'
                  }`}>
                    {keukenEmployeesCount} · {keukenWeekShiftsCount}
                  </span>
                </button>
              </div>
            )}
          </div>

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
                      {t(`Shift-Herinnering Verstuurd naar ${reminderToast.employeeName}!`, `Shift Reminder Sent to ${reminderToast.employeeName}!`)}
                    </p>
                    <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                      {reminderToast.department}
                    </span>
                  </div>
                  <p className="text-xs text-amber-900 mt-0.5">
                    {t('Dienst op', 'Shift on')} <strong>{reminderToast.dayName} ({reminderToast.dateStr})</strong> {t('van', 'from')} <strong>{reminderToast.timeStr}</strong>.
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
                    title={t(`Open direct in WhatsApp voor ${reminderToast.phone}`, `Open in WhatsApp for ${reminderToast.phone}`)}
                  >
                    <MessageCircle size={14} />
                    <span>{t('WhatsApp Bericht', 'WhatsApp Message')}</span>
                  </a>
                )}
                <button 
                  type="button" 
                  onClick={() => setReminderToast(null)}
                  className="p-1.5 hover:bg-amber-200/80 rounded-xl text-amber-800 text-xs font-bold cursor-pointer transition"
                  title={t('Sluiten', 'Close')}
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
                    📦 {t('Gearchiveerde Week', 'Archived Week')}: Week {selectedManagerWeek} ({getLocalizedWeekLabel(selectedManagerWeek, lang).dateRange})
                  </div>
                  <div className="text-[11px] text-amber-700 font-medium">
                    {t('Oudere weken worden bewaard ter referentie en export.', 'Older weeks are kept for reference and export.')}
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
                {t(`Naar Huidige Week (W${CURRENT_WEEK_NUMBER})`, `Go to Current Week (W${CURRENT_WEEK_NUMBER})`)}
              </button>
            </div>
          )}

          {/* Collapsible Auto-Planner & 6-Weken Horizon Drawer (opened via Acties Menu) */}
          {showAutoPlanPanel && (
            <div className="bg-gradient-to-r from-orange-50/60 via-amber-50/50 to-slate-50 p-4 rounded-2xl border border-orange-200 space-y-3 animate-in fade-in slide-in-from-top-2">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-black uppercase text-slate-900 tracking-tight">
                      {t('6-Weken Horizon & Slimme Auto-Planner', '6-Week Horizon & Smart Auto-Planner')} • {activeDept === 'keuken' ? `🍳 ${t('Keuken', 'Kitchen')}` : `🍽️ ${t('Zaal', 'Floor')}`} (W{UPCOMING_SIX_WEEKS_FROM_NEXT[0]} {t('t/m', 'to')} W{UPCOMING_SIX_WEEKS_FROM_NEXT[UPCOMING_SIX_WEEKS_FROM_NEXT.length - 1]})
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    {activeDept === 'keuken'
                      ? t(
                          'Keukenbezetting: dag- en avondshiften (De hele dag / vanaf 12u00, 14u00, 16u00 of 18u00; einduur gem. 23u00). Zaalplanning blijft onaangeroerd.',
                          'Kitchen staffing: daytime & evening shifts (All day / from 12:00, 14:00, 16:00 or 18:00; avg. end 23:00). Floor schedule stays untouched.'
                        )
                      : t(
                          'Zaalbezetting: overdag & avond (Ma-Di 4, Wo-Do 5, Vr-Za-Zo 7 pers. incl. 1 sluit & 1 hulpsluit tot 0u00). Keukenplanning blijft onaangeroerd.',
                          'Floor staffing: daytime & evening (Mon-Tue 4, Wed-Thu 5, Fri-Sun 7 staff incl. 1 close & 1 pre-close). Kitchen schedule stays untouched.'
                        )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePrepareSixWeeksHorizon(false, false)}
                    className="px-3 py-1.5 bg-white hover:bg-orange-50 text-orange-700 border border-orange-300 text-xs font-black uppercase rounded-xl transition shadow-2xs active:scale-95 flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles size={13} className="text-amber-500" />
                    <span>{t('Vul 6 Weken Aan', 'Fill 6 Weeks')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePublishAllSixWeeks}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase rounded-xl transition shadow-2xs active:scale-95 flex items-center gap-1 cursor-pointer"
                  >
                    <Megaphone size={13} />
                    <span>{t('Publiceer 6 Weken', 'Publish 6 Weeks')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAutoPlanClick}
                    className="px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-xs font-black uppercase rounded-xl transition shadow-2xs active:scale-95 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Auto-Plan W{selectedManagerWeek}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAutoPlanPanel(false)}
                    className="p-1.5 bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 rounded-xl cursor-pointer"
                    title={t('Sluiten', 'Close')}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 🌟 STREAMLINED ROSTER FILTER & SEARCH TOOLBAR */}
          {(() => {
            const currentWeekShifts = deptShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
            const scheduledStaffIds = new Set(currentWeekShifts.filter(s => s.employeeId && s.employeeId !== 'open_shift').map(s => s.employeeId));
            const teamStaff = deptEmployeesPool;
            const scheduledStaff = teamStaff.filter(e => scheduledStaffIds.has(e.id));
            const unscheduledStaff = teamStaff.filter(e => !scheduledStaffIds.has(e.id));

            // Compliance check (in de keukenplanner geen maximumuren)
            const empComplianceList = deptEmployees.map(emp => {
              const hours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, deptShifts, emp.department);
              const compliance = checkWeeklyHoursCompliance(emp, hours, lang, {
                ignoreMaxWeeklyLimit: activeDept === 'keuken' || isKitchenMode,
                department: activeDept
              });
              return { emp, ...compliance };
            });
            const overtimeList = empComplianceList.filter(c => c.isOvertime);
            const underhoursVastList = empComplianceList.filter(c => c.isVastUnderhours);

            const availableStaff = teamStaff.filter(emp => {
              const eff = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
              return !!(eff.availability?.days?.some(d => d.status === 'available' || d.status === 'preferred'));
            });
            const activeRelevantStaffCount = teamStaff.filter(emp => {
              if (scheduledEmpIdsInWeek.has(emp.id)) return true;
              const eff = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
              return !!(eff.availability?.days?.some(d => d.status === 'available' || d.status === 'preferred'));
            }).length;

            return (
              <div className="space-y-2">
                <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
                  
                  {/* Left: Search & Dropdown Filters */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Search */}
                    <div className="w-40 sm:w-48 relative">
                      <input
                        type="text"
                        placeholder={t('Zoek medewerker...', 'Search staff...')}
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

                    {/* Status filter dropdown */}
                    <select
                      aria-label={t('Filter op status', 'Filter by status')}
                      value={planningScheduledFilter}
                      onChange={(e) => setPlanningScheduledFilter(e.target.value as any)}
                      className="bg-slate-50 border border-slate-200 text-slate-700 font-bold rounded-xl px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer"
                    >
                      <option value="all">{t('Alle', 'All')} ({teamStaff.length})</option>
                      <option value="active">{t('Beschikbaar of ingepland', 'Available or scheduled')} ({activeRelevantStaffCount})</option>
                      <option value="scheduled">{t('Ingepland', 'Scheduled')} ({scheduledStaff.length})</option>
                      <option value="unscheduled">{t('Niet Ingepland', 'Unscheduled')} ({unscheduledStaff.length})</option>
                      <option value="available">{t('Open Beschikbaar', 'Available')} ({availableStaff.length})</option>
                    </select>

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
                      <option value="name">🔤 {t('Sorteer: A-Z', 'Sort: A-Z')}</option>
                      <option value="scheduled_first">✅ {t('Al ingepland eerst', 'Scheduled first')}</option>
                      <option value="unscheduled_first">⏳ {t('Niet ingepland eerst', 'Unscheduled first')}</option>
                      {localizedDaysOfWeek.map((d, dIdx) => (
                        <option key={dIdx} value={dIdx.toString()}>
                          📅 {d} ({t('Vast ➔ Sluit/Hulpsluit ➔ Flexi ➔ Student', 'Fixed ➔ Close/Pre-close ➔ Flexi ➔ Student')})
                        </option>
                      ))}
                    </select>

                    {/* Statuut */}
                    <select
                      value={selectedStatuutFilter}
                      onChange={(e) => setSelectedStatuutFilter(e.target.value as any)}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer"
                    >
                      <option value="all">{t('Alle Statuten', 'All Contracts')}</option>
                      <option value="Student">{getStatuutLabel('Student', lang)}</option>
                      <option value="Flexi">{getStatuutLabel('Flexi', lang)}</option>
                      <option value="Vast">{getStatuutLabel('Vast', lang)}</option>
                      <option value="Extra">{getStatuutLabel('Extra', lang)}</option>
                    </select>

                    {/* Ervaring */}
                    <select
                      value={selectedExperienceFilter}
                      onChange={(e) => setSelectedExperienceFilter(e.target.value as any)}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer hidden md:block"
                    >
                      <option value="all">{t('Alle Ervaring', 'All Experience')}</option>
                      <option value="Beginner">{getExperienceLabel('Beginner', lang)}</option>
                      <option value="Gemiddeld">{getExperienceLabel('Gemiddeld', lang)}</option>
                      <option value="Ervaren">{getExperienceLabel('Ervaren', lang)}</option>
                      <option value="Verantwoordelijke">{getExperienceLabel('Verantwoordelijke', lang)}</option>
                    </select>

                    {/* Keukentaak filter (zichtbaar op Keukenplanning voor beheerder) */}
                    {activeDept === 'keuken' && (
                      <select
                        aria-label={t('Filter op keukentaak (alleen beheerder)', 'Filter by kitchen task (manager only)')}
                        value={selectedKitchenTaskFilter}
                        onChange={(e) => setSelectedKitchenTaskFilter(e.target.value as 'all' | KitchenTask)}
                        className="bg-amber-50 border border-amber-300 rounded-xl px-2.5 py-1.5 text-xs font-bold text-amber-950 focus:outline-none cursor-pointer"
                        title={t('Filter keukenpersoneel op taak (verborgen voor personeel)', 'Filter kitchen staff by task (hidden from staff)')}
                      >
                        <option value="all">🔒 {t('Alle Keukentaken', 'All Kitchen Tasks')}</option>
                        {KITCHEN_TASK_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>
                            {opt.emoji} {lang === 'en' ? opt.labelEn : opt.labelNl}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Right: Warnings chip & Details toggle */}
                  <div className="flex items-center gap-2">
                    {(overtimeList.length > 0 || underhoursVastList.length > 0) && (
                      <button
                        type="button"
                        onClick={() => setShowComplianceDetails(prev => !prev)}
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                        title={t('Klik om aandachtspunten te bekijken', 'Click to view alerts')}
                      >
                        <AlertTriangle size={13} className="text-amber-600" />
                        <span>{overtimeList.length + underhoursVastList.length} {t('Aandachtspunten', 'Alerts')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={toggleCompactScheduleView}
                      className={`hidden md:inline-flex px-2.5 py-1 rounded-xl text-xs font-bold items-center gap-1.5 border transition cursor-pointer whitespace-nowrap ${
                        compactScheduleView
                          ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                      title={t(
                        'Schakel tussen rustige compacte weergave en uitgebreide detailweergave',
                        'Toggle between calm compact view and detailed view'
                      )}
                    >
                      {compactScheduleView ? <EyeOff size={13} className="text-orange-400" /> : <Eye size={13} className="text-slate-500" />}
                      <span>{compactScheduleView ? t('Rustig: Aan', 'Calm: On') : t('Rustige weergave', 'Calm view')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPlanningScheduledDrawer(prev => !prev)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                      title={t('Bekijk lijst ingepland vs niet ingepland', 'View scheduled vs unscheduled list')}
                    >
                      <Users size={13} className="text-slate-500" />
                      <span>{showPlanningScheduledDrawer ? t('Verberg', 'Hide') : t('Lijst', 'List')} ({scheduledStaff.length}/{teamStaff.length})</span>
                    </button>
                  </div>
                </div>

                {/* Collapsible Compliance Warning Banner (alleen indien open) */}
                {showComplianceDetails && (overtimeList.length > 0 || underhoursVastList.length > 0) && (
                  <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3 text-xs text-amber-950 space-y-2 animate-in fade-in">
                    <div className="flex items-center justify-between">
                      <div className="font-black uppercase tracking-tight flex items-center gap-1.5">
                        <AlertTriangle size={15} className="text-amber-600" />
                        <span>{t('Urencontrole & Aandachtspunten Week', 'Hours Check & Alerts Week')} {selectedManagerWeek}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowComplianceDetails(false)}
                        className="text-slate-400 hover:text-slate-600 text-xs font-bold"
                      >
                        ✕ {t('Sluiten', 'Close')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {overtimeList.length > 0 && (
                        <div className="bg-white p-2.5 rounded-xl border border-rose-200">
                          <div className="font-black text-rose-800 uppercase text-[11px] mb-1">
                            ⚠️ {t(`Weeklimiet overschreden (>50u vast / >45u overig)`, `Weekly limit exceeded (>50h permanent / >45h other)`)}: {overtimeList.length} {t('medewerkers', 'staff')}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {overtimeList.map(({ emp, hours, excessHours, maxWeeklyLimit }) => (
                              <span key={emp.id} className="text-[11px] bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg text-rose-900 font-bold">
                                {emp.name}: <strong>{hours}{hoursUnit}</strong> / max {maxWeeklyLimit}{hoursUnit} (+{excessHours}{hoursUnit})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {underhoursVastList.length > 0 && (
                        <div className="bg-white p-2.5 rounded-xl border border-amber-200">
                          <div className="font-black text-amber-800 uppercase text-[11px] mb-1">
                            ⚠️ {t(`Vaste krachten onder contractnorm (<${VAST_CONTRACT_WEEKLY_HOURS}u)`, `Permanent staff below contract (<${VAST_CONTRACT_WEEKLY_HOURS}h)`)}: {underhoursVastList.length}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {underhoursVastList.map(({ emp, hours, shortageHours }) => (
                              <span key={emp.id} className="text-[11px] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg text-amber-900 font-bold">
                                {emp.name}: <strong>{hours}{hoursUnit}</strong> / {VAST_CONTRACT_WEEKLY_HOURS}{hoursUnit} (-{shortageHours}{hoursUnit})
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
                        {t('Overzicht Ingepland vs Niet Ingepland', 'Scheduled vs Unscheduled Overview')} (Week {selectedManagerWeek})
                      </h4>
                      <button
                        type="button"
                        onClick={() => setShowPlanningScheduledDrawer(false)}
                        className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        ✕ {t('Sluiten', 'Close')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-white p-3 rounded-xl border border-emerald-200">
                        <div className="font-black uppercase text-emerald-800 text-[11px] mb-2 flex items-center justify-between">
                          <span>✅ {t('Ingepland', 'Scheduled')} ({scheduledStaff.length})</span>
                          <span className="text-[10px] text-emerald-700">{currentWeekShifts.length} {t('shiften', 'shifts')}</span>
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-1 divide-y divide-slate-100">
                          {scheduledStaff.map((emp) => {
                            const empHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, deptShifts, emp.department);
                            return (
                              <div key={emp.id} className="pt-1 flex items-center justify-between">
                                <span className="font-bold text-slate-800 truncate">{emp.name}</span>
                                <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded text-[10px]">
                                  {empHours}{hoursUnit}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="bg-white p-3 rounded-xl border border-amber-200">
                        <div className="font-black uppercase text-amber-800 text-[11px] mb-2">
                          ⏳ {t('Nog Niet Ingepland', 'Not Yet Scheduled')} ({unscheduledStaff.length})
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-1 divide-y divide-slate-100">
                          {unscheduledStaff.map((emp) => (
                            <div key={emp.id} className="pt-1 flex items-center justify-between">
                              <span className="font-bold text-slate-700 truncate">{emp.name} ({getStatuutLabel(emp.statuut, lang)})</span>
                              <button
                                type="button"
                                onClick={() => handleOpenAddShift(emp.id, 4)}
                                className="px-2 py-0.5 bg-orange-500 hover:bg-orange-600 text-white rounded text-[10px] font-black uppercase"
                              >
                                + {t('Plan In', 'Schedule')}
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
            const weekContinuity = getAllWeekContinuityMatches(
              selectedManagerWeek,
              deptEmployeesPool,
              deptShifts,
              availabilities
            );
            const { pendingMatches, scheduledMatches } = weekContinuity;
            const previousWk = selectedManagerWeek - 1;

            if (pendingMatches.length === 0 && scheduledMatches.length === 0) {
              return null;
            }

            const handleBatchPlanAllContinuity = () => {
              const defaultStatus = getDefaultNewShiftStatus(selectedManagerWeek);
              const newShifts: Shift[] = pendingMatches.map(m => ({
                id: `shift_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                employeeId: m.employeeId,
                day: m.day,
                startTime: m.previousShift.startTime,
                endTime: activeDept === 'keuken' ? '' : m.previousShift.endTime,
                department: activeDept,
                role: m.previousShift.role,
                weekNumber: selectedManagerWeek,
                status: defaultStatus,
                acknowledged: false,
                notes: m.previousShift.notes ? `${m.previousShift.notes} (Continuïteit W${m.previousWeekNumber})` : `Continuïteit uit Week ${m.previousWeekNumber}`
              }));

              if (onBatchUpdateShifts) {
                onBatchUpdateShifts([...shifts, ...newShifts], `${newShifts.length} continuïteits-diensten ingepland voor Week ${selectedManagerWeek}`);
              } else {
                newShifts.forEach(s => onAddShift(s));
              }

              setSixWeeksSuccessMsg(
                t(
                  `⚡ Alle ${newShifts.length} continuïteits-shiften succesvol ingepland voor Week ${selectedManagerWeek}!`,
                  `⚡ Scheduled all ${newShifts.length} continuity shifts for Week ${selectedManagerWeek}!`
                )
              );
              setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
            };

            return (
              <div className="bg-indigo-50/75 rounded-2xl border border-indigo-200 px-3.5 py-2.5 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-2xs shrink-0">
                      <Repeat size={15} />
                    </div>
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <h4 className="text-xs font-black uppercase tracking-tight text-indigo-950">
                        {t('Continuïteit', 'Continuity')} W{previousWk} ➔ W{selectedManagerWeek}
                      </h4>
                      {pendingMatches.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-600 text-white">
                          {pendingMatches.length} {pendingMatches.length > 1 ? t('kandidaten', 'candidates') : t('kandidaat', 'candidate')}
                        </span>
                      )}
                      {scheduledMatches.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                          ✓ {scheduledMatches.length} {t('ingepland', 'scheduled')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {pendingMatches.length > 0 && (
                      <button
                        type="button"
                        onClick={handleBatchPlanAllContinuity}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-black uppercase tracking-tight flex items-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                        title={t('Plan alle beschikbare continuïteits-kandidaten in één klik in met de uren van vorige week', 'Schedule all available continuity candidates with last week’s hours')}
                      >
                        <Zap size={12} className="text-amber-300 fill-amber-300" />
                        <span>{t('Plan alles in', 'Schedule all')} ({pendingMatches.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowContinuityExpanded(prev => !prev)}
                      className="px-2.5 py-1.5 bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-xl text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <span>{showContinuityExpanded ? t('Verberg', 'Hide') : t('Details', 'Details')}</span>
                      <ChevronDown size={13} className={`transition-transform ${showContinuityExpanded ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Lijst van continuïteitsmatches per dag (ingeklapt standaard voor rustige weekplanning) */}
                {showContinuityExpanded && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 pt-1">
                  {pendingMatches.map(m => {
                    const dayName = localizedDaysOfWeek[m.day];
                    const dayDateInfo = getLocalizedDayDateInfo(selectedManagerWeek, m.day, lang);

                    return (
                      <div
                        key={`${m.employeeId}_${m.day}`}
                        className="bg-white/95 rounded-2xl border border-indigo-200 p-2.5 shadow-2xs hover:border-indigo-400 transition flex flex-col justify-between gap-2"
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
                              {(m.employee.name || '').slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-black text-slate-900 truncate">
                                {m.employee.name}
                              </div>
                              <div className="text-[10px] font-bold text-slate-500 truncate">
                                {getStatuutLabel(m.employee.statuut, lang)} • {m.employee.department === 'keuken' ? `🍳 ${getDeptLabel('keuken', lang)}` : `🍽️ ${getDeptLabel('zaal', lang)}`}
                              </div>
                            </div>
                          </div>

                          <div className="bg-slate-50 rounded-xl p-1.5 border border-slate-200 text-[10px] space-y-0.5 mt-1">
                            <div className="font-bold text-slate-700 flex items-center justify-between">
                              <span>{t('Vorige week:', 'Last week:')}</span>
                              <span className="font-black text-indigo-950">{formatShiftRangeDisplay(m.previousShift.startTime, m.previousShift.endTime, lang, m.previousShift.department || activeDept)}</span>
                            </div>
                            <div className="font-bold text-emerald-800 flex items-center justify-between">
                              <span>{t('Nu beschikbaar:', 'Available now:')}</span>
                              <span className="font-black">{m.currentAvailabilityHours || t('Gehele dag', 'All day')}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const contDept: Department = isKitchenMode ? 'keuken' : (m.previousShift.department || (m.employee.department === 'keuken' ? 'keuken' : 'zaal'));
                            handleQuickPlanShift(
                              m.employee,
                              m.day,
                              contDept,
                              m.previousShift.startTime,
                              m.previousShift.endTime,
                              m.previousShift.notes ? `${m.previousShift.notes} (Continuïteit W${m.previousWeekNumber})` : `Continuïteit uit Week ${m.previousWeekNumber}`
                            );
                          }}
                          className="w-full py-1.5 bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-900 border border-indigo-300 rounded-xl text-[10.5px] font-black uppercase tracking-tight flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer shadow-2xs"
                          title={t(`Plan ${m.employee.name} direct in voor ${dayName}`, `Schedule ${m.employee.name} for ${dayName}`)}
                        >
                          <Zap size={11} className="text-amber-500 fill-amber-500" />
                          <span>{t(`Direct inplannen`, `Quick schedule`)}</span>
                        </button>
                      </div>
                    );
                  })}

                  {scheduledMatches.map(m => {
                    const dayName = localizedDaysOfWeek[m.day];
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
                              {t('Continuïteit behouden', 'Continuity kept')} ({formatShiftRangeDisplay(m.alreadyScheduledShift?.startTime, m.alreadyScheduledShift?.endTime, lang, activeDept)})
                            </div>
                          </div>
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300 shrink-0">
                          {t('Ingepland', 'Scheduled')}
                        </span>
                      </div>
                    );
                  })}
                </div>
                )}
              </div>
            );
          })()}

          {/* 📱 SMARTPHONE DAG-PER-DAG PLANNING KAARTEN (< md) */}
          <div className="md:hidden space-y-3">
            <div className="flex items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-2xl border border-orange-100 shadow-2xs">
              <div className="text-xs font-black text-slate-800">
                {localizedDaysOfWeek[mobilePlanningDayIdx]} • {getLocalizedDayDateInfo(selectedManagerWeek, mobilePlanningDayIdx, lang).shortDate}
              </div>
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                <button
                  type="button"
                  onClick={() => setMobilePlanningMode('cards')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                    mobilePlanningMode === 'cards' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {t('Dagkaarten', 'Day Cards')}
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePlanningMode('table')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                    mobilePlanningMode === 'table' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {t('Tabel', 'Table')}
                </button>
              </div>
            </div>

            {mobilePlanningMode === 'cards' && (() => {
              const dayIdx = mobilePlanningDayIdx;
              const dayInfo = getLocalizedDayDateInfo(selectedManagerWeek, dayIdx, lang);
              const dayScheduledShifts = deptShifts
                .filter(s =>
                  (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
                  s.day === dayIdx &&
                  !s.isOpenShift &&
                  s.employeeId !== 'open_shift'
                )
                .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
              const dayOpenShifts = deptShifts.filter(s =>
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
                    {localizedDaysShort.map((dShort, idx) => {
                      const count = deptShifts.filter(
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
                            {getLocalizedDayDateInfo(selectedManagerWeek, idx, lang).shortDate.split(' ')[0]}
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

                  {/* Day summary header for selected day */}
                  <div className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 border ${
                    activeDept === 'keuken' ? 'bg-amber-50/90 border-amber-200' : 'bg-orange-50/90 border-orange-200'
                  }`}>
                    <div>
                      <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                        <span>{localizedDaysOfWeek[dayIdx]} {dayInfo.shortDate}</span>
                        <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full border ${
                          activeDept === 'keuken'
                            ? 'bg-amber-200 text-amber-950 border-amber-300'
                            : 'bg-orange-200 text-orange-950 border-orange-300'
                        }`}>
                          {activeDept === 'keuken' ? `🍳 ${t('Keuken', 'Kitchen')}` : `🍽️ ${t('Zaal', 'Floor')}`}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600">
                        {dayScheduledShifts.length} {t('ingepland', 'scheduled')} • {dayOpenShifts.length} {t('open', 'open')}
                      </div>
                    </div>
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
                              {t('Open Dienst', 'Open Shift')}
                            </span>
                            <div className="text-sm font-black text-amber-950 mt-1 tabular-nums">
                              {formatShiftTimeDisplay(sh.startTime, lang)} - {formatShiftTimeDisplay(sh.endTime, lang)}
                            </div>
                          </div>
                          <span className="text-xs font-bold text-amber-800">{t('Bewerk', 'Edit')} →</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Scheduled shifts cards */}
                  <div className="space-y-2.5">
                    {dayScheduledShifts.length === 0 ? (
                      <div className="bg-white rounded-2xl border-2 border-dashed border-orange-200 p-5 text-center text-xs text-slate-500">
                        {t(
                          `Nog geen medewerkers ingepland op ${localizedDaysOfWeek[dayIdx]}. Kies hieronder iemand om direct in te plannen.`,
                          `No staff scheduled yet for ${localizedDaysOfWeek[dayIdx]}. Select someone below to schedule them.`
                        )}
                      </div>
                    ) : (
                      dayScheduledShifts.map(sh => {
                        const emp = employees.find(e => e.id === sh.employeeId);
                        if (!emp) return null;
                        const isDraft = sh.status === 'draft';
                        const empTotalWkHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, allHoursShiftsSource, emp.department);
                        const empWkComp = checkWeeklyHoursCompliance(emp, empTotalWkHours, lang, {
                          ignoreMaxWeeklyLimit: activeDept === 'keuken' || isKitchenMode,
                          department: activeDept
                        });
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
                                    (emp.name || '').split(' ').filter(Boolean).map(n => n[0]).join('')
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-black text-slate-900 truncate">{emp.name}</div>
                                  <div className="text-xs font-bold text-slate-600 tabular-nums">
                                    {formatShiftTimeDisplay(sh.startTime, lang)} - {formatShiftTimeDisplay(sh.endTime, lang)} • {getDeptLabel(sh.department, lang)}
                                  </div>
                                  <div className={`text-[11px] font-bold tabular-nums mt-0.5 ${
                                    empWkComp.isOvertime
                                      ? 'text-rose-700'
                                      : empWkComp.isVastUnderhours
                                        ? 'text-amber-700'
                                        : empWkComp.isWithinOvertimeQuota
                                          ? 'text-sky-700'
                                          : empWkComp.isVastOptimal
                                            ? 'text-emerald-700'
                                            : 'text-slate-600'
                                  }`}>
                                    {t(`Week ${selectedManagerWeek}:`, `Week ${selectedManagerWeek}:`)} <strong>{empTotalWkHours}{hoursUnit}</strong>
                                    {emp.statuut === 'Vast' ? ` / ${VAST_CONTRACT_WEEKLY_HOURS}${hoursUnit}` : ''}
                                    {empWkComp.isOvertime ? ` · >${empWkComp.maxWeeklyLimit}${hoursUnit}!` : empWkComp.isVastUnderhours ? ` · -${empWkComp.shortageHours}${hoursUnit}` : empWkComp.isWithinOvertimeQuota ? ` · +${empWkComp.overtimeQuotaHours}${hoursUnit} ov.` : ''}
                                  </div>
                                  {renderKitchenTaskBadges(emp, true)}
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
                                {isDraft ? t('Ontwerp', 'Draft') : sh.acknowledged ? t('✓ Bevestigd', '✓ Confirmed') : t('Wacht', 'Pending')}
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
                                <span>{t('Bewerk', 'Edit')}</span>
                              </button>

                              {!isDraft && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newAck = !sh.acknowledged;
                                    if (onAcknowledgeShift) {
                                      onAcknowledgeShift(sh.id, newAck, isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)');
                                    } else {
                                      onUpdateShift({
                                        ...sh,
                                        acknowledged: newAck,
                                        acknowledgedBy: newAck ? (isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)') : undefined,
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
                                  {sh.acknowledged ? t('Gezien ✓', 'Seen ✓') : t('Bevestig', 'Confirm')}
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleSendSingleShiftReminder(sh)}
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center cursor-pointer"
                                title={t('Stuur shift-herinnering', 'Send shift reminder')}
                              >
                                <Bell size={14} />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteShift(sh.id);
                                  setSixWeeksSuccessMsg(t(`Dienst verwijderd voor ${emp.name}`, `Shift deleted for ${emp.name}`));
                                  setTimeout(() => setSixWeeksSuccessMsg(null), 3000);
                                }}
                                className="min-w-[40px] min-h-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center justify-center cursor-pointer"
                                title={t('Wis dienst', 'Delete shift')}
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
                      {t('Nog in te plannen op', 'Yet to schedule on')} {localizedDaysOfWeek[dayIdx]} ({unscheduledAvailableOnDay.length})
                    </div>
                    <div className="space-y-2">
                      {unscheduledAvailableOnDay.map(emp => {
                        const effAvail = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                        const dayAvail = effAvail.availability?.days.find(d => d.day === dayIdx);
                        const isAvail = dayAvail?.status === 'available' || dayAvail?.status === 'preferred';
                        const isPref = dayAvail?.status === 'preferred';
                        const isUnavail = dayAvail?.status === 'unavailable';
                        const empWeekHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, allHoursShiftsSource, emp.department);
                        const empWkComp = checkWeeklyHoursCompliance(emp, empWeekHours, lang, {
                          ignoreMaxWeeklyLimit: activeDept === 'keuken' || isKitchenMode,
                          department: activeDept
                        });
                        const lastSchedFormatted = formatLastScheduledLabels(lastScheduledMap[emp.id], lang);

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
                              <div className="text-xs font-black text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span className="truncate">{emp.name}</span>
                                <span className={`font-bold tabular-nums text-[11px] ${
                                  empWkComp.isOvertime
                                    ? 'text-rose-700'
                                    : empWkComp.isVastUnderhours
                                      ? 'text-amber-700'
                                      : empWkComp.isWithinOvertimeQuota
                                        ? 'text-sky-700'
                                        : empWkComp.isVastOptimal
                                          ? 'text-emerald-700'
                                          : 'text-slate-600'
                                }`}>
                                  · {empWeekHours}{hoursUnit}{emp.statuut === 'Vast' ? `/${VAST_CONTRACT_WEEKLY_HOURS}${hoursUnit}` : `/${t('wk', 'wk')}`}
                                </span>
                              </div>
                              <div className="text-[11px] font-bold">
                                {isPref ? (
                                  <span className="text-amber-800">
                                    ⭐ {t('Voorkeur', 'Preferred')} ({formatShiftRangeDisplay(dayAvail?.startTime || 'Open', dayAvail?.endTime || 'Sluit', lang, isKitchenMode ? 'keuken' : (emp.department || 'zaal'))})
                                  </span>
                                ) : isAvail ? (
                                  <span className="text-emerald-700">
                                    ✓ {t('Beschikbaar', 'Available')} ({formatShiftRangeDisplay(dayAvail?.startTime || 'Open', dayAvail?.endTime || 'Sluit', lang, isKitchenMode ? 'keuken' : (emp.department || 'zaal'))})
                                  </span>
                                ) : isUnavail ? (
                                  <span className="text-rose-700">✕ {t('Niet beschikbaar', 'Unavailable')}</span>
                                ) : (
                                  <span className="text-slate-400">{t('Geen opgave', 'No entry')}</span>
                                )}
                              </div>
                              {lastSchedFormatted && (
                                <div className="text-[10px] font-semibold text-indigo-700 truncate mt-0.5"
                                  title={`${t('Laatst ingeplande dag:', 'Last scheduled day:')} ${lastSchedFormatted.fullLabel}`}
                                >
                                  {t('Laatst ingeplande dag:', 'Last scheduled day:')} {lastSchedFormatted.dayLabel}
                                </div>
                              )}
                              {renderKitchenTaskBadges(emp, true)}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isAvail && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuickPlanShift(
                                      emp,
                                      dayIdx,
                                      activeDept,
                                      dayAvail?.startTime,
                                      dayAvail?.endTime
                                    )
                                  }
                                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase flex items-center gap-1 cursor-pointer active:scale-95 transition"
                                  title={t('In 1 klik inplannen met opgegeven uren', '1-click schedule with submitted hours')}
                                >
                                  <Zap size={12} className="fill-amber-300 text-amber-300" />
                                  <span>{t('Direct', 'Quick')}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenAddShift(
                                    emp.id,
                                    dayIdx,
                                    isAvail
                                      ? { startTime: dayAvail?.startTime, endTime: dayAvail?.endTime, department: activeDept }
                                      : undefined
                                  )
                                }
                                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-black uppercase shrink-0 cursor-pointer ${
                                  isAvail
                                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                    : 'bg-orange-600 hover:bg-orange-700 text-white'
                                }`}
                              >
                                {isAvail ? '+' : `+ ${t('Plan in', 'Schedule')}`}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Grid view - Department-accented Sticky Column (Names) and Sticky Row (Days) */}
          <div className={`${mobilePlanningMode === 'table' ? 'flex' : 'hidden md:flex'} bg-white rounded-3xl shadow-md border-2 overflow-hidden flex-col ${
            activeDept === 'keuken' ? 'border-amber-200' : 'border-orange-100'
          }`}>
            <div className="overflow-auto max-h-[75vh] relative">
              <table className="min-w-full table-fixed border-separate border-spacing-0">
                <thead className={`sticky top-0 z-20 shadow-xs ${activeDept === 'keuken' ? 'bg-amber-50' : 'bg-orange-50'}`}>
                  <tr>
                    <th className={`sticky left-0 top-0 z-30 w-[185px] min-w-[185px] max-w-[185px] px-3.5 py-3.5 text-left text-xs font-black text-slate-700 uppercase tracking-wider border-b-2 border-r ${
                      activeDept === 'keuken' ? 'bg-amber-50 border-amber-200' : 'bg-orange-50 border-orange-200'
                    }`}>
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{activeDept === 'keuken' ? '🍳' : '🍽️'} {t('Medewerker', 'Staff')}</span>
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md normal-case shrink-0 ${
                          activeDept === 'keuken' ? 'text-amber-900 bg-amber-200/80' : 'text-orange-700 bg-orange-200/80'
                        }`}>
                          📌
                        </span>
                      </div>
                    </th>
                    <th
                      onClick={() => setPlanningSort(prev => prev === 'hours_desc' ? 'hours_asc' : prev === 'hours_asc' ? 'name' : 'hours_desc')}
                      className={`sticky left-[185px] top-0 z-30 w-[108px] min-w-[108px] max-w-[108px] px-2.5 py-3.5 text-right text-xs font-black uppercase tracking-wider border-b-2 border-r-2 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] cursor-pointer select-none transition-colors ${
                        planningSort === 'hours_desc' || planningSort === 'hours_asc'
                          ? 'bg-orange-100 text-orange-950 border-orange-300'
                          : activeDept === 'keuken'
                            ? 'bg-amber-50 text-amber-950 hover:bg-amber-100 border-amber-200'
                            : 'bg-orange-50 text-slate-800 hover:bg-orange-100 border-orange-200'
                      }`}
                      title={t('Klik om te sorteren op geplande weekuren (hoog/laag)', 'Click to sort by planned weekly hours (high/low)')}
                    >
                      <div className="flex flex-col items-end leading-tight">
                        <span className="flex items-center gap-1 whitespace-nowrap">
                          <span>{t('Weekuren', 'Wk Hours')}</span>
                          <span className="text-[10px]">
                            {planningSort === 'hours_desc' ? '▼' : planningSort === 'hours_asc' ? '▲' : '⇅'}
                          </span>
                        </span>
                        <span className="text-[9px] font-semibold normal-case text-slate-500 mt-0.5 tabular-nums">
                          Wk {selectedManagerWeek}
                        </span>
                      </div>
                    </th>
                    {localizedDaysOfWeek.map((day, dIdx) => {
                      const dayDateInfo = getLocalizedDayDateInfo(selectedManagerWeek, dIdx, lang);
                      const isSpecial = selectedManagerWeek === SPECIAL_DAYS_WEEK_NUMBER;
                      const specialDay = isSpecial ? SPECIAL_DAYS_LIST[dIdx] : null;
                      const dayHeaderName = specialDay ? dayDateInfo.dayNameFull : day;
                      const eveningTarget = dIdx <= 1 ? 4 : dIdx <= 3 ? 5 : 7;
                      const dayContinuityCandidates = getDayContinuityCandidates(
                        dIdx,
                        selectedManagerWeek,
                        deptEmployeesPool,
                        deptShifts,
                        availabilities
                      ).filter(c => !c.isAlreadyScheduledThisWeek);

                      const dayPlannedHours = Math.round(
                        weekShifts
                          .filter(s => s.day === dIdx && !s.isOpenShift && s.employeeId !== 'open_shift')
                          .reduce(
                            (sum, s) =>
                              sum + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, selectedManagerWeek, activeDept),
                            0
                          ) * 100
                      ) / 100;
                      const dayForecast = getDecember2026DayForecast(selectedManagerWeek, dIdx);
                      const dayTargetHours = dayForecast ? getForecastHoursForDepartment(dayForecast, activeDept) : 0;
                      const dayRefHours = dayForecast ? getComparable2025HoursForDepartment(dayForecast, activeDept) : 0;
                      const ratio = dayTargetHours > 0 ? dayPlannedHours / dayTargetHours : 0;
                      const barPct = dayTargetHours > 0 ? Math.min(100, Math.round(ratio * 100)) : 0;
                      const statusTone =
                        dayTargetHours <= 0
                          ? 'neutral'
                          : ratio < 0.88
                          ? 'under'
                          : ratio > 1.12
                          ? 'over'
                          : 'ok';

                      return (
                        <th key={day} className={`px-3 py-3 text-left text-xs font-black text-slate-700 uppercase tracking-wider border-b-2 border-r-2 min-w-[155px] ${
                          isSpecial
                            ? 'bg-amber-50/95 border-amber-300'
                            : activeDept === 'keuken'
                              ? 'bg-amber-50/90 border-amber-200'
                              : 'bg-orange-50/90 border-orange-200'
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
                              title={t(
                                `Sorteer personeel op ${day}: Vaste medewerkers bovenaan, dan tot sluit/hulpsluit, dan flexi's en studenten`,
                                `Sort staff on ${day}: Fixed staff first, then close/pre-close, then flexi and students`
                              )}
                            >
                              <span>{dayHeaderName}</span>
                              {planningSort === dIdx && (
                                <span className="text-[8.5px] bg-orange-600 text-white px-1 py-0.2 rounded font-black no-underline">
                                  {t('Sorteer ▼', 'Sort ▼')}
                                </span>
                              )}
                            </button>
                            <span className={`text-[11px] font-black px-2 py-0.5 rounded-lg shadow-2xs border ${
                              isSpecial || activeDept === 'keuken'
                                ? 'bg-amber-200 text-amber-950 border-amber-300' 
                                : 'bg-orange-200/90 text-orange-950 border-orange-300'
                            }`}>
                              {dayDateInfo.shortDate}
                            </span>
                          </div>
                          {planningSort === dIdx && (
                            <div className="text-[8px] font-black text-orange-800 uppercase tracking-tight bg-orange-100/90 border border-orange-200 px-1.5 py-0.5 rounded mb-1">
                              {t('Vast ➔ Sluit/Hulp ➔ Flexi ➔ Student', 'Fixed ➔ Close/Pre ➔ Flexi ➔ Student')}
                            </div>
                          )}
                          <div className="text-[9px] font-bold normal-case mt-0.5 flex flex-wrap items-center justify-between gap-1">
                            {activeDept === 'keuken' && isKitchenEarlyCloseDay(selectedManagerWeek, dIdx) ? (
                              <span className="text-rose-700 bg-rose-100 border border-rose-300 px-1.5 py-0.5 rounded font-black">
                                ⚠️ 🍳 {t('Keuken sluit 15u00', 'Kitchen closes 15:00')}
                              </span>
                            ) : specialDay?.closingNote ? (
                              <span className="text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded font-black">
                                ⚠️ {formatShiftTimeDisplay(specialDay.closingNote, lang)}
                              </span>
                            ) : specialDay?.formNotes ? (
                              <span className="text-amber-800 font-semibold">
                                {specialDay.formNotes}
                              </span>
                            ) : activeDept === 'keuken' ? (
                              <span className="text-amber-800 font-semibold">
                                🍳 {t('Keukendienst (gem. tot 23u)', 'Kitchen shift (avg. until 23:00)')}
                              </span>
                            ) : (
                              <span className="text-slate-500 font-semibold">
                                2 {t('overdag', 'day')} • {eveningTarget} {t('avond', 'eve')}
                              </span>
                            )}

                            {dayContinuityCandidates.length > 0 && (
                              <span 
                                className="inline-flex items-center gap-1 text-[8.5px] font-black px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-950 border border-indigo-300 shadow-2xs cursor-help"
                                title={`${t('Continuïteits-kandidaten voor', 'Continuity candidates for')} ${day}:\n${dayContinuityCandidates.map(c => `• ${employees.find(e => e.id === c.employeeId)?.name}: W${c.previousWeekNumber} (${formatShiftRangeDisplay(c.previousShift.startTime, c.previousShift.endTime, lang, c.previousShift.department || activeDept)})`).join('\n')}`}
                              >
                                <Repeat size={8} className="text-indigo-700" />
                                <span>{dayContinuityCandidates.length} {t('continuïteit', 'continuity')}</span>
                              </span>
                            )}
                          </div>

                          {/* Inline Norm-richturen vs. Ingepland stoplichtbalk */}
                          <div
                            className="mt-2 pt-1.5 border-t border-slate-200/70 normal-case space-y-1"
                            title={
                              dayForecast
                                ? `${t('Ingepland', 'Planned')}: ${dayPlannedHours}u • ${t('Norm-richturen', 'Norm target')}: ${dayTargetHours}u • ${t('Gewerkt ref.', 'Ref. worked')} (${getReferenceShortTag(dayForecast)}): ${dayRefHours}u (${dayForecast.comparable2025LabelShort})`
                                : `${t('Ingepland', 'Planned')}: ${dayPlannedHours}u`
                            }
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] tabular-nums">
                              <span className="font-black text-slate-800">
                                {dayPlannedHours}u
                                {dayTargetHours > 0 && (
                                  <span className="font-semibold text-slate-500"> / {dayTargetHours}u</span>
                                )}
                              </span>
                              {dayTargetHours > 0 ? (
                                <span
                                  className={`font-black text-[9.5px] ${
                                    statusTone === 'ok'
                                      ? 'text-emerald-700'
                                      : statusTone === 'under'
                                      ? 'text-rose-700'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  {statusTone === 'ok'
                                    ? t('Op norm', 'On target')
                                    : statusTone === 'under'
                                    ? t('Tekort', 'Under')
                                    : t('Ruim', 'Over')}
                                </span>
                              ) : (
                                <span className="text-[9.5px] font-semibold text-slate-400">
                                  {t('gepland', 'planned')}
                                </span>
                              )}
                            </div>
                            {dayTargetHours > 0 && (
                              <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    statusTone === 'ok'
                                      ? 'bg-emerald-500'
                                      : statusTone === 'under'
                                      ? 'bg-rose-500'
                                      : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${barPct}%` }}
                                />
                              </div>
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
                    {/* Sticky Column 1: Open Diensten Badge */}
                    <td className="sticky left-0 z-10 w-[185px] min-w-[185px] max-w-[185px] px-3.5 py-3.5 whitespace-nowrap bg-amber-100/95 border-r border-b-2 border-amber-300">
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black text-sm shadow-xs shrink-0 ring-2 ring-amber-300">
                          📢
                        </div>
                        <div className="truncate min-w-0">
                          <div className="text-xs font-black text-amber-950 uppercase tracking-tight truncate">{t('Open Shiften', 'Open Shifts')}</div>
                          <div className="text-[10px] font-bold text-amber-800 truncate">
                            {t('Zelf invullen', 'Self-assign')} ({getDeptLabel(activeDept, lang)})
                          </div>
                        </div>
                      </div>
                    </td>
                    {/* Sticky Column 2: Open Shifts Count */}
                    <td className="sticky left-[185px] z-10 w-[108px] min-w-[108px] max-w-[108px] px-2.5 py-3.5 text-right bg-amber-100/95 border-r-2 border-b-2 border-amber-300 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)]">
                      {(() => {
                        const openCount = deptShifts.filter(s =>
                          (s.isOpenShift || s.employeeId === 'open_shift') &&
                          (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
                          getShiftDepartment(s, employees) === activeDept
                        ).length;
                        return (
                          <div className="leading-tight space-y-1">
                            <div className="text-sm font-black text-amber-950 tabular-nums">{openCount}</div>
                            <div className="text-[10px] font-semibold text-amber-800">{t('open', 'open')}</div>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenShiftsModalDept(activeDept);
                                setShowSendOpenShiftsModal(true);
                              }}
                              className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[9.5px] font-black uppercase tracking-tight shadow-2xs transition cursor-pointer active:scale-95"
                              title={t('Verstuur overzicht van open shiften naar personeel', 'Send open shifts overview to staff')}
                            >
                              <Send size={9} />
                              <span>{t('Verstuur', 'Send')}</span>
                            </button>
                          </div>
                        );
                      })()}
                    </td>

                    {/* Day Columns */}
                    {localizedDaysOfWeek.map((day, dayIdx) => {
                      const dayOpenShifts = deptShifts.filter(s =>
                        (s.isOpenShift || s.employeeId === 'open_shift') &&
                        s.day === dayIdx &&
                        (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek &&
                        getShiftDepartment(s, employees) === activeDept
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
                                  title={t('Klik om deze openstaande shift te bewerken of toe te wijzen', 'Click to edit or assign this open shift')}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-xs font-black text-amber-950 flex items-center gap-1">
                                      <Clock size={11} className="text-amber-700 shrink-0" />
                                      {formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || activeDept)}
                                    </span>
                                    <span className="text-[9px] px-1.5 py-0.2 font-black uppercase rounded bg-amber-500 text-white shadow-2xs">
                                      Open
                                    </span>
                                  </div>

                                  <div className="flex items-center justify-between text-[10px] font-bold text-amber-900 mt-1">
                                    <span className="truncate max-w-[85px]">
                                      {assignedEmp ? `${(assignedEmp.name || '').split(' ')[0]}` : t('Open (iedereen)', 'Open (everyone)')}
                                    </span>
                                    <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-black ${
                                      candidatesCount > 0 ? 'bg-emerald-200 text-emerald-950' : 'bg-amber-200/80 text-amber-900'
                                    }`}>
                                      {candidatesCount > 0 ? `👥 ${candidatesCount}` : `⏳ ${t('Open', 'Open')}`}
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
                                const isKitch = isKitchenMode || activeDept === 'keuken';
                                setSelectedShift({
                                  isNew: true,
                                  weekNumber: selectedManagerWeek,
                                  day: dayIdx,
                                  department: activeDept,
                                  isOpenShift: true,
                                  employeeId: 'open_shift',
                                  status: 'published',
                                  startTime: isKitch ? '16u00' : '17:00',
                                  endTime: isKitch ? '' : '01:00',
                                  notes: t('Openstaande shift: wie kan er inspringen? Schrijf je direct in!', 'Open shift: who can cover? Sign up now!')
                                });
                                setShowShiftModal(true);
                              }}
                              className="w-full py-1 px-2 rounded-xl text-[10px] font-black uppercase tracking-tight text-amber-800 hover:text-amber-950 bg-amber-100/70 hover:bg-amber-200 border border-dashed border-amber-300 transition flex items-center justify-center gap-1 cursor-pointer active:scale-95 mt-auto"
                              title={t(`Nieuwe openstaande shift openzetten voor ${day}`, `Create open shift for ${day}`)}
                            >
                              <Plus size={11} className="stroke-[3]" />
                              <span>+ {t('Open Dienst', 'Open Shift')}</span>
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {deptEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-xs font-bold text-slate-500 uppercase border-b border-orange-100">
                        <div className="space-y-1.5">
                          <p>
                            {planningScheduledFilter === 'available'
                              ? t(
                                  `Geen personeelsleden gevonden met openstaande beschikbaarheid voor Week ${selectedManagerWeek} in afdeling ${getDeptLabel(activeDept, lang)}.`,
                                  `No staff found with open availability for Week ${selectedManagerWeek} in ${getDeptLabel(activeDept, lang)}.`
                                )
                              : t(
                                  `Geen medewerkers gevonden in afdeling ${getDeptLabel(activeDept, lang)} met de geselecteerde filters.`,
                                  `No staff found in ${getDeptLabel(activeDept, lang)} matching the selected filters.`
                                )}
                          </p>
                          {planningScheduledFilter !== 'all' && (
                            <button
                              type="button"
                              onClick={() => setPlanningScheduledFilter('all')}
                              className="px-3 py-1 bg-orange-100 hover:bg-orange-200 text-orange-900 rounded-lg text-xs font-black uppercase tracking-tight cursor-pointer transition"
                            >
                              {t('Toon Alle Medewerkers', 'Show All Staff')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    deptEmployees.map((emp) => {
                      const empHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, allHoursShiftsSource, emp.department);
                      const deptOnlyHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, deptShifts, emp.department);
                      const otherDeptHours = Math.max(0, Math.round((empHours - deptOnlyHours) * 10) / 10);
                      const empShiftCount = allHoursShiftsSource.filter(
                        s => s.employeeId === emp.id && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && !s.isOpenShift
                      ).length;
                      const compliance = checkWeeklyHoursCompliance(emp, empHours, lang, {
                        ignoreMaxWeeklyLimit: activeDept === 'keuken' || isKitchenMode,
                        department: activeDept
                      });
                      const { isOvertime, isVastUnderhours, isVastOptimal, isWithinOvertimeQuota, overtimeQuotaHours, maxWeeklyLimit, excessHours, shortageHours } = compliance;
                      const yearlyOvertimeInfo = emp.statuut === 'Vast' && !compliance.ignoreMaxWeeklyLimit
                        ? calculateEmployeeYearlyPlannedOvertime(emp.id, shifts, emp.department)
                        : null;
                      const lastSchedFormatted = formatLastScheduledLabels(lastScheduledMap[emp.id], lang);
                      const isVast = emp.statuut === 'Vast';
                      const barMax = isVast ? HORECA_LEGAL_MAX_WEEKLY_HOURS : maxWeeklyLimit;
                      const fillPct = Math.min(100, Math.round((empHours / barMax) * 100));
                      const vastNormMarkerPct = Math.round((VAST_CONTRACT_WEEKLY_HOURS / HORECA_LEGAL_MAX_WEEKLY_HOURS) * 100);

                      const rowStickyBg = isOvertime
                        ? 'bg-rose-50/95 group-hover:bg-rose-100/95'
                        : isVastUnderhours
                          ? 'bg-amber-50/90 group-hover:bg-amber-100/90'
                          : 'bg-white group-hover:bg-orange-50/90';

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
                        {/* Sticky Column 1: Employee Identity */}
                        <td className={`sticky left-0 z-10 w-[185px] min-w-[185px] max-w-[185px] px-3.5 py-3 border-r border-b border-orange-200 transition-colors ${rowStickyBg}`}>
                          <div className="flex items-center space-x-2.5">
                            <div 
                              className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shadow-sm text-white uppercase ring-2 ring-orange-200 border border-white shrink-0"
                              style={{ backgroundColor: emp.color }}
                            >
                              {emp.avatarUrl ? (
                                <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                              ) : (
                                (emp.name || '').split(' ').filter(Boolean).map(n => n[0]).join('')
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-black text-slate-900 truncate" title={emp.name}>{emp.name}</div>
                              <div className="text-[10px] font-semibold text-slate-600 truncate mt-0.5">
                                <span className="font-bold text-orange-700">{getStatuutLabel(emp.statuut, lang)}</span>
                                <span className="text-slate-400"> · </span>
                                <span>{getExperienceLabel(emp.experience, lang)}</span>
                              </div>
                              {renderKitchenTaskBadges(emp, true)}
                              {lastSchedFormatted && (
                                <div
                                  className="mt-0.5 text-[9.5px] font-medium text-indigo-700 truncate flex items-center gap-1"
                                  title={`${t('Laatst ingeplande dag:', 'Last scheduled day:')} ${lastSchedFormatted.fullLabel}`}
                                >
                                  <CalendarIcon size={9} className="shrink-0 text-indigo-500" />
                                  <span className="truncate">{lastSchedFormatted.dayLabel}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Sticky Column 2: Dedicated Weekly Planned Hours Column (Always Unclipped) */}
                        <td
                          className={`sticky left-[185px] z-10 w-[108px] min-w-[108px] max-w-[108px] px-2.5 py-3 text-right align-middle border-r-2 border-b border-orange-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] transition-colors ${rowStickyBg}`}
                          title={
                            isOvertime
                              ? t(
                                  `⚠️ Weeklimiet overschreden: ${emp.name} heeft ${empHours}u ingepland in week ${selectedManagerWeek} (limiet ${maxWeeklyLimit}u, +${excessHours}u).`,
                                  `⚠️ Weekly limit exceeded: ${emp.name} has ${empHours}h scheduled in week ${selectedManagerWeek} (limit ${maxWeeklyLimit}h, +${excessHours}h).`
                                )
                              : isVastUnderhours
                                ? t(
                                    `⚠️ Vast contract (${VAST_CONTRACT_WEEKLY_HOURS}u/week): ${emp.name} staat op ${empHours}u (tekort van ${shortageHours}u).`,
                                    `⚠️ Permanent contract (${VAST_CONTRACT_WEEKLY_HOURS}h/week): ${emp.name} is at ${empHours}h (short ${shortageHours}h).`
                                  )
                                : isWithinOvertimeQuota
                                  ? t(
                                      `✓ ${emp.name}: ${VAST_CONTRACT_WEEKLY_HOURS}u vast contract + ${overtimeQuotaHours}u overuren (${yearlyOvertimeInfo ? `${yearlyOvertimeInfo.usedHours}u/${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u dit jaar` : `${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u/jaar`}).`,
                                      `✓ ${emp.name}: ${VAST_CONTRACT_WEEKLY_HOURS}h contract + ${overtimeQuotaHours}h OT (${yearlyOvertimeInfo ? `${yearlyOvertimeInfo.usedHours}h/${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}h this year` : `${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}h/yr`}).`
                                    )
                                  : otherDeptHours > 0
                                    ? t(
                                        `Totaal Week ${selectedManagerWeek}: ${empHours}u (${deptOnlyHours}u ${getDeptLabel(activeDept, lang)} + ${otherDeptHours}u andere afdeling)`,
                                        `Total Week ${selectedManagerWeek}: ${empHours}h (${deptOnlyHours}h ${getDeptLabel(activeDept, lang)} + ${otherDeptHours}h other dept)`
                                      )
                                    : t(`Gepland in Week ${selectedManagerWeek}: ${empHours}u (${empShiftCount} shiften)`, `Scheduled in Week ${selectedManagerWeek}: ${empHours}h (${empShiftCount} shifts)`)
                          }
                        >
                          <div className="space-y-1">
                            <div className="flex items-baseline justify-end gap-0.5 leading-none">
                              <span className={`text-sm font-black tabular-nums ${
                                isOvertime
                                  ? 'text-rose-700'
                                  : isVastUnderhours
                                    ? 'text-amber-800'
                                    : isWithinOvertimeQuota
                                      ? 'text-sky-800'
                                      : isVastOptimal
                                        ? 'text-emerald-800'
                                        : empHours > 0
                                          ? 'text-slate-900'
                                          : 'text-slate-400'
                              }`}>
                                {empHours}{hoursUnit}
                              </span>
                              {isVast && (
                                <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                                  /{VAST_CONTRACT_WEEKLY_HOURS}
                                </span>
                              )}
                            </div>

                            {/* Sleek progress bar */}
                            <div className="relative h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isOvertime
                                    ? 'bg-rose-500'
                                    : isVastUnderhours
                                      ? 'bg-amber-500'
                                      : isWithinOvertimeQuota
                                        ? 'bg-sky-500'
                                        : isVastOptimal
                                          ? 'bg-emerald-500'
                                          : empHours > 0
                                            ? 'bg-orange-500'
                                            : 'bg-slate-300'
                                }`}
                                style={{ width: `${fillPct}%` }}
                              />
                              {isVast && (
                                <div
                                  className="absolute top-0 bottom-0 w-0.5 bg-slate-700/70"
                                  style={{ left: `${vastNormMarkerPct}%` }}
                                />
                              )}
                            </div>

                            {/* Explicit status line */}
                            <div className="text-[10px] font-bold leading-tight truncate">
                              {isOvertime ? (
                                <span className="text-rose-700 inline-flex items-center gap-0.5">
                                  <AlertTriangle size={10} className="shrink-0" />
                                  <span>+{excessHours}{hoursUnit}</span>
                                </span>
                              ) : isVastUnderhours ? (
                                <span className="text-amber-800 inline-flex items-center gap-0.5">
                                  <CircleAlert size={10} className="shrink-0" />
                                  <span>-{shortageHours}{hoursUnit}</span>
                                </span>
                              ) : isWithinOvertimeQuota ? (
                                <span className="text-sky-800">+{overtimeQuotaHours}{hoursUnit} ov.</span>
                              ) : isVastOptimal ? (
                                <span className="text-emerald-700">✓ {t('Op norm', 'On target')}</span>
                              ) : (
                                <span className="text-slate-500 tabular-nums">
                                  {empShiftCount} {empShiftCount === 1 ? 'sh.' : 'sh.'}
                                  {otherDeptHours > 0 ? ` (+${otherDeptHours}${hoursUnit})` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Days columns */}
                        {localizedDaysOfWeek.map((day, dayIdx) => {
                          const dayShifts = deptShifts.filter(s => 
                            s.employeeId === emp.id && 
                            s.day === dayIdx &&
                            (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek
                          );
                          const empAvailResult = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                          const empDayAvail = empAvailResult.availability?.days.find(d => d.day === dayIdx);
                          const continuity = getContinuityInfo(emp, dayIdx, selectedManagerWeek, deptShifts, availabilities);
                          return (
                            <td key={dayIdx} className={`${compactScheduleView ? 'px-1.5 py-1.5 min-h-[72px]' : 'px-2 py-3 min-h-[96px]'} border-r border-b border-orange-100 align-top min-w-[135px]`}>
                            <div className={`${compactScheduleView ? 'space-y-1.5 min-h-[48px]' : 'space-y-2 min-h-[64px]'} flex flex-col justify-start`}>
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
                                  className={`${compactScheduleView ? 'p-1.5 rounded-xl' : 'p-2.5 rounded-2xl'} text-left border cursor-pointer transition relative group/shift hover:shadow-md ${cardColorStyle} ${
                                    sh.isOpenShift ? 'ring-2 ring-amber-400' : ''
                                  }`}
                                >
                                  {/* Shift times and quick action buttons */}
                                  <div className="flex items-center justify-between gap-1">
                                    <span className={`text-xs font-black flex items-center gap-1 ${isCancelled ? 'text-red-600 line-through' : 'text-slate-900'}`}>
                                      <Clock size={11} className={`inline opacity-70 ${isCancelled ? 'text-red-500' : 'text-slate-600'}`} />
                                      {formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || emp.department || activeDept)}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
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
                                            ? t(
                                                `Herinnering verstuurd om ${new Date(sh.lastReminderSentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Klik om opnieuw te sturen.`,
                                                `Reminder sent at ${new Date(sh.lastReminderSentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Click to resend.`
                                              )
                                            : t(
                                                `Stuur met 1 klik een shift-herinnering naar ${emp.name}`,
                                                `Send 1-click shift reminder to ${emp.name}`
                                              )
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
                                            onOpenShiftForSwap(sh.id, sh.notes || t('Openstaande dienst: wie kan er inspringen?', 'Open shift: who can cover?'));
                                            setSixWeeksSuccessMsg(
                                              t(
                                                `📢 Dienst op ${localizedDaysOfWeek[sh.day]} opengesteld voor intekening op het Ruilbord!`,
                                                `📢 Shift on ${localizedDaysOfWeek[sh.day]} opened for sign-up on the Swap Board!`
                                              )
                                            );
                                            setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
                                          }}
                                          className="opacity-100 sm:opacity-0 sm:group-hover/shift:opacity-100 p-0.5 hover:bg-amber-200 text-amber-800 rounded transition cursor-pointer"
                                          title={t('Stel deze dienst direct open voor intekening op het Ruilbord', 'Open this shift for sign-up on the Swap Board')}
                                        >
                                          <Megaphone size={11} className="stroke-[2.5]" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onDeleteShift(sh.id);
                                          setSixWeeksSuccessMsg(t(`Dienst verwijderd voor ${emp.name}`, `Shift deleted for ${emp.name}`));
                                          setTimeout(() => setSixWeeksSuccessMsg(null), 3000);
                                        }}
                                        className="opacity-100 sm:opacity-0 sm:group-hover/shift:opacity-100 p-0.5 hover:bg-rose-200 text-rose-700 rounded transition cursor-pointer"
                                        title={t('Dienst direct wissen', 'Delete shift')}
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Visuele Status Indicator Chip */}
                                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                    {sh.isOpenShift ? (
                                      <span 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveSubTab('verzoeken');
                                        }}
                                        className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 shadow-2xs transition cursor-pointer"
                                        title={t('Openstaande dienst op het ruilbord. Klik om kandidaten te bekijken.', 'Open shift on swap board. Click to view candidates.')}
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                        <span>Open</span>
                                        {candidatesCount > 0 ? (
                                          <span className="text-[8px] bg-amber-200 text-amber-900 px-1 py-0.2 rounded font-extrabold ml-0.5">
                                            {candidatesCount} {t('kand.', 'cand.')}
                                          </span>
                                        ) : null}
                                      </span>
                                    ) : sh.status === 'draft' ? (
                                      <span 
                                        className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs"
                                        title={t('Ontwerp status: conceptversie, nog niet gepubliceerd', 'Draft status: not yet published')}
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                        <span>{t('Ontwerp', 'Draft')}</span>
                                      </span>
                                    ) : (
                                      <span 
                                        className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs"
                                        title={t('Gepubliceerd: definitief ingepland en zichtbaar voor personeel', 'Published: finalized and visible to staff')}
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                        <span>{t('Gepubliceerd', 'Published')}</span>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const newAck = !sh.acknowledged;
                                            if (onAcknowledgeShift) {
                                              onAcknowledgeShift(sh.id, newAck, isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)');
                                            } else {
                                              onUpdateShift({
                                                ...sh,
                                                acknowledged: newAck,
                                                acknowledgedBy: newAck ? (isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)') : undefined,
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
                                              ? t(`Dienst is bevestigd (${sh.acknowledgedBy || 'medewerker'}). Klik om te herroepen.`, `Shift confirmed (${sh.acknowledgedBy || 'staff'}). Click to undo.`)
                                              : t('Dienst is nog niet bevestigd. Klik om als beheerder direct te bevestigen!', 'Not yet confirmed. Click to confirm as manager!')
                                          }
                                        >
                                          {sh.acknowledged ? (
                                            <>
                                              <span className="text-emerald-800 font-black">✓</span>
                                              <span>{t('Bevestigd', 'Confirmed')}</span>
                                            </>
                                          ) : (
                                            <>
                                              <span className="w-1.5 h-1.5 bg-amber-600 rounded-full" />
                                              <span>{t('Niet bevestigd', 'Unconfirmed')}</span>
                                            </>
                                          )}
                                        </button>
                                      </span>
                                    )}

                                    {/* Role badge (Sluit, Hulpsluit, Overdag) */}
                                    {((sh.endTime || '').toLowerCase().startsWith('sluit') || (sh.notes?.toLowerCase().includes('sluit') && !sh.notes?.toLowerCase().includes('hulpsluit'))) && (() => {
                                      const timing = getShiftTimingDetails({ ...sh, weekNumber: sh.weekNumber ?? selectedManagerWeek }, lang);
                                      return (
                                        <span 
                                          className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200"
                                          title={timing.explanation}
                                        >
                                          🌙 {t('Sluit', 'Close')} ({formatShiftTimeDisplay(timing.calculatedEndTimeStr, lang)} • {timing.durationHours}{hoursUnit})
                                        </span>
                                      );
                                    })()}
                                    {(sh.endTime === 'Hulpsluit' || sh.notes?.toLowerCase().includes('hulpsluit')) && (() => {
                                      const timing = getShiftTimingDetails({ ...sh, weekNumber: sh.weekNumber ?? selectedManagerWeek }, lang);
                                      return (
                                        <span 
                                          className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200"
                                          title={timing.explanation}
                                        >
                                          🌓 {t('Hulpsluit', 'Pre-close')} ({isEn ? '00:00' : '00u00'} • {timing.durationHours}{hoursUnit})
                                        </span>
                                      );
                                    })()}
                                    {(sh.endTime === '18u00' || sh.notes?.toLowerCase().includes('overdag') || sh.notes?.toLowerCase().includes('dagdienst')) && (
                                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                                        ☀️ {t('Overdag', 'Daytime')}
                                      </span>
                                    )}

                                    {/* Shift-Herinnering Indicator Chip (verborgen in rustige weergave) */}
                                    {!compactScheduleView && sh.lastReminderSentAt && (
                                      <span 
                                        className="inline-flex items-center gap-0.5 text-[8.5px] font-black uppercase tracking-tight px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs"
                                        title={`${t('Shift-herinnering verstuurd op', 'Shift reminder sent on')} ${new Date(sh.lastReminderSentAt).toLocaleString(isEn ? 'en-GB' : 'nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
                                      >
                                        <BellRing size={8} className="text-amber-700 shrink-0" />
                                        <span>{t('Herinnerd', 'Reminded')}</span>
                                      </span>
                                    )}

                                    {/* Continuïteit Badge als de shift aansluit op vorige week (verborgen in rustige weergave) */}
                                    {!compactScheduleView && continuity && (
                                      <span 
                                        className="inline-flex items-center gap-1 text-[8.5px] font-black uppercase tracking-tight px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-950 border border-indigo-300 shadow-2xs"
                                        title={t(
                                          `🔁 Continuïteit: ${emp.name} stond vorige week (Week ${continuity.previousWeekNumber}) ook op ${day}!`,
                                          `🔁 Continuity: ${emp.name} also worked on ${day} last week (Week ${continuity.previousWeekNumber})!`
                                        )}
                                      >
                                        <Repeat size={8} className="text-indigo-700" />
                                        <span>{t('Continuïteit', 'Continuity')} W{continuity.previousWeekNumber}</span>
                                      </span>
                                    )}
                                  </div>

                                  {/* Notes summary (verborgen in rustige weergave) */}
                                  {!compactScheduleView && sh.notes && (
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

                              {/* 🔁 CONTINUÏTEIT SUGGESTIE CARD */}
                              {dayShifts.length === 0 && continuity && continuity.isAvailableNow && !continuity.isAlreadyScheduledThisWeek && (
                                <div 
                                  onClick={() => {
                                    const contDept = isKitchenMode ? 'keuken' : (continuity.previousShift.department || activeDept);
                                    setSelectedShift({
                                      isNew: true,
                                      employeeId: emp.id,
                                      day: dayIdx,
                                      startTime: continuity.previousShift.startTime,
                                      endTime: contDept === 'keuken' ? '' : continuity.previousShift.endTime,
                                      department: contDept,
                                      role: continuity.previousShift.role,
                                      weekNumber: selectedManagerWeek,
                                      status: getDefaultNewShiftStatus(selectedManagerWeek),
                                      acknowledged: false,
                                      notes: continuity.previousShift.notes ? `${continuity.previousShift.notes} (Continuïteit W${continuity.previousWeekNumber})` : `Continuïteit uit Week ${continuity.previousWeekNumber}`
                                    });
                                    setShowShiftModal(true);
                                  }}
                                  className="p-2 rounded-xl border border-indigo-300 bg-indigo-50/90 text-indigo-950 hover:bg-indigo-100/80 shadow-2xs transition cursor-pointer mb-1 text-left group/cont"
                                  title={t(
                                    `🔁 Continuïteit: ${emp.name} stond vorige week (Week ${continuity.previousWeekNumber}) op ${day} en is beschikbaar! Klik voor aanpassen of op ⚡ Plan in voor 1-klik.`,
                                    `🔁 Continuity: ${emp.name} worked on ${day} last week (Week ${continuity.previousWeekNumber}) and is available! Click to edit or ⚡ Schedule for 1-click.`
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight text-indigo-950 bg-indigo-200/80 px-1.5 py-0.5 rounded-md">
                                      <Repeat size={9} className="text-indigo-800" />
                                      <span>W{continuity.previousWeekNumber}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const contDept: Department = isKitchenMode ? 'keuken' : (continuity.previousShift.department || activeDept);
                                        handleQuickPlanShift(
                                          emp,
                                          dayIdx,
                                          contDept,
                                          continuity.previousShift.startTime,
                                          continuity.previousShift.endTime,
                                          continuity.previousShift.notes ? `${continuity.previousShift.notes} (Continuïteit W${continuity.previousWeekNumber})` : `Continuïteit uit Week ${continuity.previousWeekNumber}`
                                        );
                                      }}
                                      className="text-[8.5px] font-black text-white bg-indigo-600 hover:bg-indigo-700 px-1.5 py-0.5 rounded shadow-2xs transition active:scale-95 cursor-pointer"
                                      title={t('Direct in 1 klik inplannen met uren van vorige week', '1-click schedule with last week’s hours')}
                                    >
                                      ⚡ {t('Plan in', 'Schedule')}
                                    </button>
                                  </div>
                                  <div className="text-[10px] font-extrabold text-slate-800 truncate">
                                    {formatShiftRangeDisplay(continuity.previousShift.startTime, continuity.previousShift.endTime, lang, continuity.previousShift.department || activeDept)}
                                  </div>
                                  {!compactScheduleView && (
                                    <div className="text-[9px] font-bold text-emerald-800 truncate mt-0.5">
                                      ✓ {continuity.currentAvailabilityHours || t('Gehele dag', 'All day')}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Availability & Preference chip if no shift yet */}
                              {dayShifts.length === 0 && empDayAvail && (
                                empDayAvail.status === 'unavailable' && compactScheduleView ? (
                                  <div
                                    onClick={() => handleOpenAddShift(emp.id, dayIdx)}
                                    className="py-1 text-center text-[10px] font-bold text-slate-300 hover:text-rose-500 cursor-pointer transition"
                                    title={`${t('Niet-beschikbaar', 'Unavailable')}${empDayAvail.notes ? ` — "${empDayAvail.notes}"` : ''}. ${t('Klik om toch in te plannen.', 'Click to schedule anyway.')}`}
                                  >
                                    —
                                  </div>
                                ) : (
                                  <div 
                                    onClick={() =>
                                      handleOpenAddShift(
                                        emp.id,
                                        dayIdx,
                                        empDayAvail.status !== 'unavailable'
                                          ? { startTime: empDayAvail.startTime, endTime: empDayAvail.endTime, department: activeDept }
                                          : undefined
                                      )
                                    }
                                    className={`p-1.5 rounded-xl border text-center transition cursor-pointer hover:shadow-xs mb-1 ${
                                      empDayAvail.status === 'preferred'
                                        ? 'bg-amber-50/90 border-amber-250 text-amber-950 hover:bg-amber-100'
                                        : empDayAvail.status === 'available'
                                          ? 'bg-emerald-50/80 border-emerald-250 text-emerald-950 hover:bg-emerald-100'
                                          : 'bg-rose-50/80 border-rose-250 text-rose-800 hover:bg-rose-100'
                                    }`}
                                    title={`${t('Opgegeven beschikbaarheid:', 'Submitted availability:')} ${empDayAvail.status === 'preferred' ? t('Voorkeur', 'Preferred') : empDayAvail.status === 'available' ? t('Beschikbaar', 'Available') : t('Niet-beschikbaar', 'Unavailable')}${empDayAvail.status !== 'unavailable' ? ` (${formatShiftRangeDisplay(empDayAvail.startTime || 'Open', empDayAvail.endTime || 'Sluit', lang, isKitchenMode ? 'keuken' : (emp.department || 'zaal'))})` : ''}${empDayAvail.notes ? `\n"${empDayAvail.notes}"` : ''}. ${t('Klik om uren aan te passen of klik op ⚡ Direct voor 1-klik.', 'Click to customize hours or ⚡ Quick for 1-click.')}`}
                                  >
                                    <div className="flex items-center justify-between gap-1 font-black text-[10px] leading-tight">
                                      <span className="truncate mx-auto">
                                        {empDayAvail.status === 'preferred'
                                          ? `⭐ ${t('Voorkeur', 'Preferred')}`
                                          : empDayAvail.status === 'available'
                                          ? `✓ ${t('Beschikbaar', 'Available')}`
                                          : `✕ ${t('Niet-beschikbaar', 'Unavailable')}`}
                                      </span>
                                      {empDayAvail.status !== 'unavailable' && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleQuickPlanShift(
                                              emp,
                                              dayIdx,
                                              activeDept,
                                              empDayAvail.startTime,
                                              empDayAvail.endTime
                                            );
                                          }}
                                          className={`px-1.5 py-0.5 rounded-md text-[8.5px] font-black transition active:scale-95 cursor-pointer shrink-0 ${
                                            empDayAvail.status === 'preferred'
                                              ? 'bg-amber-500 hover:bg-amber-600 text-white'
                                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                          }`}
                                          title={t('Direct in 1 klik inplannen met deze uren', '1-click schedule with these hours')}
                                        >
                                          ⚡
                                        </button>
                                      )}
                                    </div>
                                    {empDayAvail.status !== 'unavailable' && (
                                      <div className="text-[9px] font-black text-slate-700 tracking-tight mt-0.5">
                                        {formatShiftRangeDisplay(empDayAvail.startTime || 'Open', empDayAvail.endTime || 'Sluit', lang, isKitchenMode ? 'keuken' : (emp.department || 'zaal'))}
                                      </div>
                                    )}
                                    {!compactScheduleView && empDayAvail.notes && (
                                      <div className="text-[8.5px] italic text-slate-500 truncate mt-0.5 max-w-[120px] mx-auto">
                                        "{empDayAvail.notes}"
                                      </div>
                                    )}
                                  </div>
                                )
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
            <span className="font-black text-orange-600 uppercase tracking-tight text-[11px]">{t('Status Legenda:', 'Status Legend:')}</span>
            
            {/* Open Chip */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-amber-950">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span>Open</span>
              </span>
              <span>{t('Openstaande dienst (Ruilbord)', 'Open shift (Swap board)')}</span>
            </span>

            {/* Ontwerp Chip */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-slate-700">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                <span>{t('Ontwerp', 'Draft')}</span>
              </span>
              <span>{t('Concept (Nog niet gepubliceerd)', 'Draft (Not published yet)')}</span>
            </span>

            {/* Gepubliceerd Chip */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-emerald-900">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{t('Gepubliceerd', 'Published')}</span>
              </span>
              <span>{t('Definitief & Zichtbaar', 'Final & Visible')}</span>
            </span>

            {/* Acknowledged / Read status */}
            <span className="flex items-center space-x-1 font-bold text-[11px] text-slate-600 border-l border-orange-200 pl-3">
              <span className="text-emerald-600 font-black">✓</span>
              <span>{t('Gezien door medewerker', 'Seen by staff')}</span>
            </span>
            <span className="flex items-center space-x-1 font-bold text-[11px] text-slate-500">
              <span className="inline-block w-2 h-2 bg-rose-500 rounded-full animate-ping" />
              <span>{t('Nog niet bevestigd', 'Not confirmed yet')}</span>
            </span>

            {/* Weeklimiet Legenda (> 50u Vast / > 45u Overig) — alleen buiten keukenplanner */}
            {activeDept !== 'keuken' && !isKitchenMode && (
              <span className="flex items-center space-x-1.5 font-bold text-[11px] text-rose-900 border-l border-orange-200 pl-3">
                <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-rose-100 text-rose-950 border border-rose-300 shadow-2xs">
                  <AlertTriangle size={10} className="text-rose-600" />
                  <span>&gt;{HORECA_LEGAL_MAX_WEEKLY_HOURS}{hoursUnit} / &gt;{NON_VAST_MAX_WEEKLY_HOURS}{hoursUnit}</span>
                </span>
                <span>{t(`Boven weeklimiet (Vast max ${HORECA_LEGAL_MAX_WEEKLY_HOURS}u • Overig ${NON_VAST_MAX_WEEKLY_HOURS}u)`, `Above weekly max (Perm ${HORECA_LEGAL_MAX_WEEKLY_HOURS}h • Other ${NON_VAST_MAX_WEEKLY_HOURS}h)`)}</span>
              </span>
            )}

            {/* Vaste Kracht Onder Norm Legenda (< 38u) */}
            <span className="flex items-center space-x-1.5 font-bold text-[11px] text-amber-900 border-l border-orange-200 pl-3">
              <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-tight px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs">
                <CircleAlert size={10} className="text-amber-700" />
                <span>&lt;{VAST_CONTRACT_WEEKLY_HOURS}{hoursUnit} {t('Vast', 'Fixed')}</span>
              </span>
              <span>
                {activeDept === 'keuken' || isKitchenMode
                  ? t(`Vast contract: ${VAST_CONTRACT_WEEKLY_HOURS}u/week (geen maximumuren in keukenplanner)`, `Permanent: ${VAST_CONTRACT_WEEKLY_HOURS}h/wk (no max hours in kitchen planner)`)
                  : t(`Vast contract: ${VAST_CONTRACT_WEEKLY_HOURS}u/week + contingent overuren (${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u/j)`, `Permanent: ${VAST_CONTRACT_WEEKLY_HOURS}h/wk + legal overtime (${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}h/yr)`)}
              </span>
            </span>
          </div>
        </div>
        );
      })()}

      {/* 1c. VISUELE TIJDLIJN & BEZETTING PER UUR (GANTT) TAB */}
      {activeSubTab === 'tijdlijn' && (
        <div className="space-y-4">
          {/* Dual Mode Switcher */}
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
                <span>{t('Beschikbaarheden & Inplannen', 'Availability & Scheduling')}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-black uppercase ${
                  ganttViewMode === 'beschikbaarheid' ? 'bg-amber-600 text-white' : 'bg-amber-100 text-amber-900'
                }`}>
                  {t('Planner', 'Planner')}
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
                <span>{t('Rooster Tijdlijn (Diensten)', 'Schedule Timeline (Shifts)')}</span>
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 font-bold px-3">
              <CalendarIcon size={13} className="text-orange-600" />
              <span>{t('Geselecteerd:', 'Selected:')} Week {selectedManagerWeek} ({getLocalizedWeekLabel(selectedManagerWeek, lang).dateRange})</span>
            </div>
          </div>

          {ganttViewMode === 'beschikbaarheid' ? (
            <AvailabilityGanttTimeline
              shifts={isKitchenMode ? scopedShifts : shifts}
              employees={isKitchenMode ? scopedEmployees : employees}
              selectedWeek={selectedManagerWeek}
              availabilities={availabilities}
              isKitchenMode={isKitchenMode}
              onSelectWeek={(wk) => setSelectedManagerWeek(wk)}
              onOpenShiftModal={(shiftOrNew) => {
                if (shiftOrNew && 'id' in shiftOrNew && shiftOrNew.id) {
                  handleOpenEditShift(shiftOrNew as Shift);
                } else if (shiftOrNew?.isOpenShift || shiftOrNew?.employeeId === 'open_shift') {
                  const targetDept: Department = isKitchenMode ? 'keuken' : (shiftOrNew.department || 'zaal');
                  setSelectedShift({
                    isNew: true,
                    isOpenShift: true,
                    weekNumber: shiftOrNew.weekNumber ?? selectedManagerWeek,
                    department: targetDept,
                    employeeId: 'open_shift',
                    startTime: shiftOrNew.startTime || (targetDept === 'keuken' ? '16u00' : '16:00'),
                    endTime: targetDept === 'keuken' ? '' : (shiftOrNew.endTime || '01:00'),
                    day: shiftOrNew.day ?? 4,
                    status: 'published',
                    acknowledged: false,
                    notes: shiftOrNew.notes || t('Openstaande dienst: wie kan er inspringen? Schrijf je direct in!', 'Open shift: who can cover? Sign up now!')
                  });
                  setShowShiftModal(true);
                } else if (shiftOrNew?.employeeId && shiftOrNew?.day !== undefined) {
                  handleOpenAddShift(shiftOrNew.employeeId, shiftOrNew.day, {
                    startTime: shiftOrNew.startTime,
                    endTime: shiftOrNew.endTime,
                    department: isKitchenMode ? 'keuken' : shiftOrNew.department,
                    notes: shiftOrNew.notes
                  });
                } else {
                  handleOpenCreateShiftQuickAction();
                }
              }}
              onQuickCreateShift={(shiftData) => {
                if (shiftData.employeeId && shiftData.day !== undefined) {
                  const emp = employees.find(e => e.id === shiftData.employeeId);
                  const dept: Department = isKitchenMode ? 'keuken' : (shiftData.department || emp?.department || 'zaal');
                  const targetWeek = shiftData.weekNumber || selectedManagerWeek;
                  const defaultStatus = getDefaultNewShiftStatus(targetWeek);
                  const resolvedStart = shiftData.startTime || (dept === 'keuken' ? '16u00' : '16:00');
                  const resolvedEnd = dept === 'keuken' ? '' : (shiftData.endTime || '23:00');

                  if (emp && shiftData.employeeId !== 'open_shift') {
                    const minorCheck = validateMinorShift(
                      emp,
                      { startTime: resolvedStart, endTime: resolvedEnd, day: shiftData.day, weekNumber: targetWeek, department: dept },
                      shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek),
                      undefined,
                      lang
                    );
                    const extraCheck = validateExtraConsecutiveDays(
                      emp,
                      { day: shiftData.day, weekNumber: targetWeek },
                      shifts,
                      undefined,
                      lang
                    );
                    if (!minorCheck.valid || !extraCheck.valid) {
                      setIsConfirmingDeleteShift(false);
                      setSelectedShift({
                        isNew: true,
                        employeeId: emp.id,
                        department: dept,
                        weekNumber: targetWeek,
                        day: shiftData.day,
                        startTime: resolvedStart,
                        endTime: resolvedEnd,
                        notes: shiftData.notes || '',
                        status: defaultStatus,
                        acknowledged: false
                      });
                      setShiftValidationError(
                        !minorCheck.valid
                          ? (minorCheck.error || t('Deze dienst is wettelijk niet toegestaan voor minderjarige studenten.', 'This shift is not legally permitted for minor students.'))
                          : (extraCheck.error || t('Foutmelding: Een medewerker met statuut Extra mag geen 3e dag op rij worden ingepland.', 'Error: An Extra employee cannot be scheduled for a 3rd consecutive day.'))
                      );
                      setShowShiftModal(true);
                      return;
                    }
                  }

                  const newShift: Shift = {
                    id: `shift_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                    employeeId: shiftData.employeeId,
                    department: dept,
                    weekNumber: targetWeek,
                    day: shiftData.day,
                    startTime: resolvedStart,
                    endTime: resolvedEnd,
                    notes: shiftData.notes || '',
                    status: defaultStatus,
                    acknowledged: false,
                    role: shiftData.role || (dept === 'keuken' ? 'Keuken' : 'Zaal')
                  };
                  onAddShift(newShift);
                  const newShiftRange = formatShiftRangeDisplay(newShift.startTime, newShift.endTime, lang, dept);
                  setSixWeeksSuccessMsg(
                    defaultStatus === 'published'
                      ? t(
                          `✅ Dienst (${newShiftRange}) direct gepubliceerd & ingepland voor ${emp?.name}!`,
                          `✅ Shift (${newShiftRange}) published & scheduled for ${emp?.name}!`
                        )
                      : t(
                          `✅ Concept-dienst (${newShiftRange}) ingepland voor ${emp?.name}!`,
                          `✅ Draft shift (${newShiftRange}) scheduled for ${emp?.name}!`
                        )
                  );
                  setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
                }
              }}
              onDeleteShift={(shiftId) => {
                onDeleteShift(shiftId);
                setSixWeeksSuccessMsg(t('Dienst succesvol verwijderd', 'Shift deleted successfully'));
                setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
              }}
              onSwitchToScheduleView={() => setGanttViewMode('rooster')}
            />
          ) : (
            <ScheduleGanttTimeline
              shifts={isKitchenMode ? scopedShifts : shifts}
              employees={isKitchenMode ? scopedEmployees : employees}
              selectedWeek={selectedManagerWeek}
              isKitchenMode={isKitchenMode}
              onSelectWeek={(wk) => setSelectedManagerWeek(wk)}
              onOpenShiftModal={(shiftOrNew) => {
                if (shiftOrNew && 'id' in shiftOrNew && shiftOrNew.id) {
                  handleOpenEditShift(shiftOrNew as Shift);
                } else if (shiftOrNew?.isOpenShift || shiftOrNew?.employeeId === 'open_shift') {
                  const targetDept: Department = isKitchenMode ? 'keuken' : (shiftOrNew.department || 'zaal');
                  setSelectedShift({
                    isNew: true,
                    isOpenShift: true,
                    weekNumber: shiftOrNew.weekNumber ?? selectedManagerWeek,
                    department: targetDept,
                    employeeId: 'open_shift',
                    startTime: shiftOrNew.startTime || (targetDept === 'keuken' ? '16u00' : '16:00'),
                    endTime: targetDept === 'keuken' ? '' : (shiftOrNew.endTime || '01:00'),
                    day: shiftOrNew.day ?? 4,
                    status: 'published',
                    acknowledged: false,
                    notes: shiftOrNew.notes || t('Openstaande dienst: wie kan er inspringen? Schrijf je direct in!', 'Open shift: who can cover? Sign up now!')
                  });
                  setShowShiftModal(true);
                } else if (shiftOrNew?.employeeId && shiftOrNew?.day !== undefined) {
                  handleOpenAddShift(shiftOrNew.employeeId, shiftOrNew.day, {
                    startTime: shiftOrNew.startTime,
                    endTime: shiftOrNew.endTime,
                    department: isKitchenMode ? 'keuken' : shiftOrNew.department,
                    notes: shiftOrNew.notes
                  });
                } else {
                  handleOpenCreateShiftQuickAction();
                }
              }}
              onDeleteShift={(shiftId) => {
                onDeleteShift(shiftId);
                setSixWeeksSuccessMsg(t('Dienst succesvol verwijderd uit het rooster', 'Shift removed from schedule'));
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
        const activeAvailDept: 'all' | Department = isKitchenMode ? 'keuken' : managerAvailDeptFilter;
        const fullAvailPool = isKitchenMode ? scopedEmployees : deduplicateEmployees(employees).filter(e => e.id !== 'open_shift' && !isScheduleViewerRole(e));
        const availZaalPool = fullAvailPool.filter(e => getEmployeeDepartment(e) === 'zaal');
        const availKeukenPool = fullAvailPool.filter(e => getEmployeeDepartment(e) === 'keuken');
        const availPool = activeAvailDept === 'all'
          ? fullAvailPool
          : fullAvailPool.filter(e => getEmployeeDepartment(e) === activeAvailDept);
        const availShifts = activeAvailDept === 'all'
          ? (isKitchenMode ? scopedShifts : shifts)
          : shifts.filter(s => getShiftDepartment(s, employees) === activeAvailDept);
        const weekShifts = availShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
        const scheduledEmpIdsInWeek = new Set(weekShifts.map(s => s.employeeId));
        const allTeamStaff = availPool;
        const scheduledTeamCount = allTeamStaff.filter(e => scheduledEmpIdsInWeek.has(e.id)).length;
        const unscheduledTeamCount = allTeamStaff.filter(e => !scheduledEmpIdsInWeek.has(e.id)).length;

        const baseFiltered = availPool.filter(emp => {
          if (!emp) return false;
          const matchSearch = (emp.name || '').toLowerCase().includes(managerAvailSearch.toLowerCase());
          const matchStatuut = managerAvailStatuutFilter === 'all' || emp.statuut === managerAvailStatuutFilter;
          const matchExperience = managerAvailExperienceFilter === 'all' || emp.experience === managerAvailExperienceFilter;
          const isScheduled = scheduledEmpIdsInWeek.has(emp.id);
          const matchScheduled = managerAvailScheduledFilter === 'all'
            ? true
            : managerAvailScheduledFilter === 'scheduled'
              ? isScheduled
              : !isScheduled;
          return matchSearch && matchStatuut && matchExperience && matchScheduled;
        });

        const availAllHoursShifts = isKitchenMode ? scopedShifts : shifts;
        let filteredEmployees: Employee[] = [];
        const showDeptGroupsInAvailTable = !isKitchenMode && activeAvailDept === 'all' && managerAvailSortDay === 'name';
        if (managerAvailSortDay === 'name') {
          if (showDeptGroupsInAvailTable) {
            const zaalSorted = sortEmployeesByFirstName(baseFiltered.filter(e => getEmployeeDepartment(e) === 'zaal'));
            const keukenSorted = sortEmployeesByFirstName(baseFiltered.filter(e => getEmployeeDepartment(e) === 'keuken'));
            filteredEmployees = [...zaalSorted, ...keukenSorted];
          } else {
            filteredEmployees = sortEmployeesByFirstName(baseFiltered);
          }
        } else if (managerAvailSortDay === 'scheduled_first') {
          filteredEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, availShifts, true);
        } else if (managerAvailSortDay === 'unscheduled_first') {
          filteredEmployees = sortEmployeesByPlanningStatus(baseFiltered, selectedManagerWeek, availShifts, false);
        } else if (managerAvailSortDay === 'hours_desc') {
          filteredEmployees = [...baseFiltered].sort((a, b) => {
            const hDiff =
              calculateEmployeeWeeklyHours(b.id, selectedManagerWeek, availAllHoursShifts, b.department) -
              calculateEmployeeWeeklyHours(a.id, selectedManagerWeek, availAllHoursShifts, a.department);
            return hDiff !== 0 ? hDiff : (a.name || '').localeCompare(b.name || '', 'nl');
          });
        } else if (managerAvailSortDay === 'hours_asc') {
          filteredEmployees = [...baseFiltered].sort((a, b) => {
            const hDiff =
              calculateEmployeeWeeklyHours(a.id, selectedManagerWeek, availAllHoursShifts, a.department) -
              calculateEmployeeWeeklyHours(b.id, selectedManagerWeek, availAllHoursShifts, b.department);
            return hDiff !== 0 ? hDiff : (a.name || '').localeCompare(b.name || '', 'nl');
          });
        } else if (typeof managerAvailSortDay === 'number') {
          filteredEmployees = sortEmployeesByDayAvailability(baseFiltered, managerAvailSortDay, selectedManagerWeek, availabilities);
        } else {
          filteredEmployees = sortEmployeesByFirstName(baseFiltered);
        }

        const totalSubmittedThisWeek = availPool.filter(emp => 
          availabilities.some(a => a.employeeId === emp.id && a.weekNumber === selectedManagerWeek)
        ).length;
        const zaalSubmittedThisWeek = availZaalPool.filter(emp =>
          availabilities.some(a => a.employeeId === emp.id && a.weekNumber === selectedManagerWeek)
        ).length;
        const keukenSubmittedThisWeek = availKeukenPool.filter(emp =>
          availabilities.some(a => a.employeeId === emp.id && a.weekNumber === selectedManagerWeek)
        ).length;

        return (
          <div className="space-y-6 font-sans text-left">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-black text-slate-800 tracking-tight">{t('Beschikbaarheden', 'Availability')}</h2>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                    activeAvailDept === 'keuken'
                      ? 'bg-amber-100 text-amber-950 border-amber-300'
                      : activeAvailDept === 'zaal'
                        ? 'bg-orange-100 text-orange-950 border-orange-300'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}>
                    {activeAvailDept === 'keuken' ? '🍳 Keuken' : activeAvailDept === 'zaal' ? '🍽️ Zaal' : '🍽️ Zaal & 🍳 Keuken'}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  {t(
                    'Bekijk welke medewerkers hun beschikbaarheden hebben doorgegeven, gescheiden per afdeling.',
                    'View which staff members have submitted their availability, separated by department.'
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleOpenEnterAvailabilityModal()}
                  className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                  title={t('Geef namens een medewerker beschikbaarheden in', 'Enter availability on behalf of a staff member')}
                >
                  <PenLine size={14} />
                  <span>{t('Beschikbaarheid Ingeven', 'Enter Availability')}</span>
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
                  <span>{showAvailabilityChart ? t('Grafiek Verbergen', 'Hide Chart') : t('Grafiek Tonen', 'Show Chart')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExcelAvailabilityModal(true)}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                  title={t('Excel uploaden of sjabloon downloaden', 'Upload Excel or download template')}
                >
                  <FileSpreadsheet size={14} />
                  <span>{t('Excel Upload / Download', 'Excel Upload / Download')}</span>
                </button>
              </div>
            </div>

            {/* Master Toggle */}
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
                        {appSettings?.availabilitySubmissionEnabled !== false
                          ? t('🟢 Doorgeven Geopend', '🟢 Submissions Open')
                          : t('🔒 Doorgeven Uitgeschakeld', '🔒 Submissions Locked')}
                      </span>
                      <span className="text-[11px] text-slate-500 font-bold">{t('Beheerders-controle', 'Manager control')}</span>
                    </div>
                    <h3 className="text-base font-black text-slate-900 tracking-tight mt-1">
                      {appSettings?.availabilitySubmissionEnabled !== false
                        ? t('Personeel kan momenteel beschikbaarheden invullen', 'Staff can currently submit availability')
                        : t('Doorgeven van beschikbaarheden is vergrendeld voor personeel', 'Availability submissions are locked for staff')}
                    </h3>
                    <p className="text-xs text-slate-600 font-medium">
                      {appSettings?.availabilitySubmissionEnabled !== false
                        ? t(
                            'Collega\'s (flexi, extra, student) kunnen via hun personeelsportaal beschikbaarheden voor komende weken doorgeven.',
                            'Colleagues (flexi, extra, student) can submit availability for upcoming weeks in their staff portal.'
                          )
                        : t(
                            'Medewerkers kunnen momenteel geen nieuwe beschikbaarheden indienen of aanpassen in hun portaal.',
                            'Staff currently cannot submit or modify availability in their portal.'
                          )}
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
                        <span>{t('Nu Uitschakelen (Vergrendelen)', 'Disable Now (Lock)')}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={15} />
                        <span>{t('Nu Openstellen voor Personeel', 'Open for Staff Now')}</span>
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
                      {t('Week-per-week Vergrendeling Beschikbaarheden', 'Week-by-Week Availability Lock')}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-900 border border-orange-200">
                      {t('Beheerderspaneel', 'Admin Panel')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    {t(
                      'Kies per week of medewerkers (flexi, extra, student) nog beschikbaarheden kunnen doorgeven of wijzigen.',
                      'Choose per week whether staff can submit or modify their availability.'
                    )}
                  </p>
                </div>

                {/* Batch action buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleLockAllWeeks}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title={t('Vergrendel alle actieve weken tegelijk', 'Lock all active weeks at once')}
                  >
                    <Lock size={12} />
                    <span>{t('Alles Dicht', 'Lock All')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUnlockAllWeeks}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title={t('Open alle actieve weken tegelijk voor personeel', 'Open all active weeks for staff')}
                  >
                    <span>🟢 {t('Alles Open', 'Open All')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDefaultWeeksLock}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title={t('Standaard instelling: huidige week en volgende week vergrendeld, rest open', 'Default: current and next week locked, rest open')}
                  >
                    <span>⚡ {t('Standaard', 'Default')}</span>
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
                  const locWeek = getLocalizedWeekLabel(wk, lang);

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
                            {wk === SPECIAL_DAYS_WEEK_NUMBER ? `⭐ ${t('Speciale dagen', 'Special days')}` : `Week ${wk}`}
                          </span>
                          {wk === SPECIAL_DAYS_WEEK_NUMBER && (
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 border border-amber-300">
                              {t('Feestdagen', 'Holidays')} 2026/2027
                            </span>
                          )}
                          {isCurrent && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                              {t('Huidig', 'Current')}
                            </span>
                          )}
                          {isNext && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-slate-200 text-slate-800 border border-slate-300">
                              {t('Volgende', 'Next')}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-600 font-semibold truncate mt-0.5">
                          {locWeek.dateRange}
                        </p>
                        <div className="mt-1 flex items-center gap-1">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            isLocked
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          }`}>
                            {isLocked ? <><Lock size={9} /> {t('Vergrendeld', 'Locked')}</> : <>🟢 {t('Open voor invoer', 'Open')}</>}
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
                          <span>{t('Openen', 'Open')}</span>
                        ) : (
                          <>
                            <Lock size={12} />
                            <span>{t('Vergrendelen', 'Lock')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ⏰ AUTOMATISCHE HERINNERINGSFUNCTIE */}
            {(() => {
              const reminderResult = checkUpcomingAvailabilityReminders(
                isKitchenMode ? scopedEmployees : employees,
                availabilities,
                appSettings
              );
              const {
                targetWeekNumber,
                isReminderDay,
                reminderDayName,
                missingEmployees,
                submittedEmployees
              } = reminderResult;
              const targetWeekRange = getLocalizedWeekLabel(targetWeekNumber, lang).dateRange;

              const handleSendBatchAvailabilityReminders = () => {
                if (missingEmployees.length === 0) return;

                if (onAddNotice) {
                  const groupNotice = createGroupAvailabilityReminderNotice(missingEmployees.length, targetWeekNumber);
                  onAddNotice(groupNotice);

                  missingEmployees.forEach(emp => {
                    const singleNotice = createAvailabilityReminderNotice(emp, targetWeekNumber);
                    onAddNotice(singleNotice);
                  });
                }

                const todayStr = new Date().toISOString().split('T')[0];
                if (onUpdateAppSettings) {
                  onUpdateAppSettings({
                    lastAutoReminderRunDate: todayStr,
                    lastAutoReminderSentCount: missingEmployees.length,
                    lastAutoReminderTimestamp: Date.now()
                  });
                }

                setSixWeeksSuccessMsg(
                  t(
                    `🔔 Herinneringsnotificaties succesvol verzonden naar alle ${missingEmployees.length} medewerkers voor Week ${targetWeekNumber}!`,
                    `🔔 Availability reminders sent to all ${missingEmployees.length} staff members for Week ${targetWeekNumber}!`
                  )
                );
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
                            {t('Automatische Herinnering Beschikbaarheid', 'Automatic Availability Reminder')}
                          </span>
                          <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                            {t('Planning wordt 2 weken vooraf op woensdag opgesteld', 'Schedule is drafted 2 weeks ahead on Wednesday')}
                          </span>
                          {isReminderDay && (
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white animate-pulse">
                              🎯 {t(`Vandaag is ${reminderDayName} (Opsteldag)!`, `Today is ${localizedDaysOfWeek[2]} (Draft Day)!`)}
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-black text-slate-900 mt-1">
                          {t('Doelweek voor inplanning:', 'Target scheduling week:')}{' '}
                          <span className="text-orange-600">Week {targetWeekNumber} ({targetWeekRange})</span>
                        </h4>
                        <p className="text-xs text-slate-600 font-medium mt-0.5">
                          {missingEmployees.length > 0 ? (
                            <>
                              {t(
                                `Er zijn momenteel ${missingEmployees.length} medewerkers die hun beschikbaarheid voor Week ${targetWeekNumber} nog niet hebben ingevuld.`,
                                `There are currently ${missingEmployees.length} staff members who haven't submitted availability for Week ${targetWeekNumber}.`
                              )}
                            </>
                          ) : (
                            <>
                              <strong className="text-emerald-700">
                                {t(`Alle ${submittedEmployees.length} medewerkers`, `All ${submittedEmployees.length} staff`)}
                              </strong>{' '}
                              {t(
                                `hebben hun beschikbaarheid voor Week ${targetWeekNumber} reeds ingevuld of hebben een vaste regeling!`,
                                `have submitted availability for Week ${targetWeekNumber} or have a fixed schedule!`
                              )}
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
                          title={t(`Stuur direct herinneringsnotificaties naar alle ${missingEmployees.length} medewerkers`, `Send reminder notifications to all ${missingEmployees.length} staff`)}
                        >
                          <Bell size={14} className="stroke-[2.5]" />
                          <span>{t('Verstuur Herinnering', 'Send Reminder')} ({missingEmployees.length})</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {missingEmployees.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-amber-200/80 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="text-[11px] font-black uppercase text-slate-500 mr-1">{t('Nog in te vullen:', 'Still pending:')}</span>
                      {missingEmployees.slice(0, 10).map(emp => (
                        <span key={emp.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50 text-rose-900 border border-rose-200 text-[11px] font-bold">
                          <span>{emp.name}</span>
                          <span className="text-[9px] text-rose-500 font-semibold">({getStatuutLabel(emp.statuut, lang)})</span>
                        </span>
                      ))}
                      {missingEmployees.length > 10 && (
                        <span className="text-[11px] font-extrabold text-slate-500">
                          +{missingEmployees.length - 10} {t('anderen', 'others')}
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
                  <p className="text-[10px] font-black uppercase text-slate-500 tracking-wide">{t('Status week', 'Status week')} {selectedManagerWeek}</p>
                  <p className="text-2xl font-black text-slate-800 mt-1">
                    {totalSubmittedThisWeek} <span className="text-xs font-semibold text-slate-550">/ {availPool.length} {t('ingediend', 'submitted')}</span>
                  </p>
                  {!isKitchenMode && activeAvailDept === 'all' && (
                    <div className="flex items-center gap-2 mt-1.5 text-[10px] font-black">
                      <span className="px-2 py-0.5 rounded-lg bg-orange-50 text-orange-900 border border-orange-200">
                        🍽️ Zaal: {zaalSubmittedThisWeek}/{availZaalPool.length}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-950 border border-amber-200">
                        🍳 Keuken: {keukenSubmittedThisWeek}/{availKeukenPool.length}
                      </span>
                    </div>
                  )}
                </div>
                <span className="text-2xl bg-orange-50 p-3 rounded-2xl border-2 border-orange-100">📋</span>
              </div>
              <div className="bg-white border-2 border-emerald-100 p-5 rounded-3xl flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[10px] font-black uppercase text-emerald-700 tracking-wide">{t('Deelname Percentage', 'Response Rate')}</p>
                  <p className="text-2xl font-black text-emerald-800 mt-1">
                    {Math.round((totalSubmittedThisWeek / (availPool.length || 1)) * 100)}%
                  </p>
                </div>
                <span className="text-2xl bg-emerald-50 p-3 rounded-2xl border-2 border-emerald-100">📈</span>
              </div>
              <div className="bg-white border-2 border-blue-100 p-5 rounded-3xl flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[10px] font-black uppercase text-blue-700 tracking-wide">{t('Eerste login compleet', 'First login completed')}</p>
                  <p className="text-2xl font-black text-blue-800 mt-1">
                    {availPool.filter(e => e.firstLoginComplete).length} <span className="text-xs font-semibold text-slate-550 font-sans">{t("collega's", 'colleagues')}</span>
                  </p>
                </div>
                <span className="text-2xl bg-blue-50 p-3 rounded-2xl border-2 border-blue-100 border bg-slate-50">🔒</span>
              </div>
            </div>

            {/* Visuele Grafiek Personeelsbeschikbaarheid per Dag */}
            {showAvailabilityChart && (
              <StaffAvailabilityChart
                employees={availPool}
                shifts={availShifts}
                availabilities={availabilities}
                weekNumber={selectedManagerWeek}
                onSelectEmployeeDetail={(emp, wk) => setSelectedAvailabilityDetail({ employee: emp, weekNumber: wk })}
              />
            )}

            {/* Control Filters Area */}
            <div className="bg-white p-4 rounded-3xl border-2 border-orange-100 shadow-sm space-y-3">
              {!isKitchenMode && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center bg-slate-100 p-1 rounded-2xl gap-1">
                    <button
                      type="button"
                      onClick={() => setManagerAvailDeptFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                        activeAvailDept === 'all'
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      🌐 {t('Alle', 'All')} ({fullAvailPool.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setManagerAvailDeptFilter('zaal')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                        activeAvailDept === 'zaal'
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'text-orange-900 hover:bg-orange-50'
                      }`}
                    >
                      🍽️ {t('Zaal', 'Floor')} ({availZaalPool.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setManagerAvailDeptFilter('keuken')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                        activeAvailDept === 'keuken'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'text-amber-950 hover:bg-amber-50'
                      }`}
                    >
                      🍳 {t('Keuken', 'Kitchen')} ({availKeukenPool.length})
                    </button>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">
                    {activeAvailDept === 'all'
                      ? t('Gegroepeerd op afdeling bij A-Z sortering', 'Grouped by department when sorted A-Z')
                      : activeAvailDept === 'zaal'
                        ? t('Alleen zaalpersoneel zichtbaar', 'Showing floor staff only')
                        : t('Alleen keukenpersoneel zichtbaar', 'Showing kitchen staff only')}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5 flex-1">
                {/* Search */}
                <div className="w-full sm:w-56 relative">
                  <input
                    type="text"
                    placeholder={t('Zoek medewerker...', 'Search staff...')}
                    value={managerAvailSearch}
                    onChange={(e) => setManagerAvailSearch(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3.5 py-2 text-xs font-bold tracking-normal focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                {/* Ingepland filter dropdown */}
                <select
                  aria-label={t('Filter beschikbaarheid op planningstatus', 'Filter availability by schedule status')}
                  value={managerAvailScheduledFilter}
                  onChange={(e) => setManagerAvailScheduledFilter(e.target.value as any)}
                  className="w-full sm:w-auto bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option value="all">{t('Alle', 'All')} ({allTeamStaff.length})</option>
                  <option value="scheduled">{t('Al Ingepland', 'Scheduled')} ({scheduledTeamCount})</option>
                  <option value="unscheduled">{t('Nog Niet Ingepland', 'Unscheduled')} ({unscheduledTeamCount})</option>
                </select>

                {/* Statuut select */}
                <select
                  value={managerAvailStatuutFilter}
                  onChange={(e) => setManagerAvailStatuutFilter(e.target.value as any)}
                  className="w-full sm:w-auto bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option value="all">{t('Alle Statuten', 'All Contracts')}</option>
                  <option value="Student">{getStatuutLabel('Student', lang)}</option>
                  <option value="Flexi">{getStatuutLabel('Flexi', lang)}</option>
                  <option value="Vast">{getStatuutLabel('Vast', lang)}</option>
                  <option value="Extra">{getStatuutLabel('Extra', lang)}</option>
                </select>

                {/* Experience select */}
                <select
                  value={managerAvailExperienceFilter}
                  onChange={(e) => setManagerAvailExperienceFilter(e.target.value as any)}
                  className="w-full sm:w-auto bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer"
                >
                  <option value="all">{t('Alle Ervaring', 'All Experience')}</option>
                  <option value="Beginner">{getExperienceLabel('Beginner', lang)}</option>
                  <option value="Gemiddeld">{getExperienceLabel('Gemiddeld', lang)}</option>
                  <option value="Ervaren">{getExperienceLabel('Ervaren', lang)}</option>
                  <option value="Verantwoordelijke">{getExperienceLabel('Verantwoordelijke', lang)}</option>
                </select>

                {/* Sorteren per dag */}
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
                  className="w-full sm:w-auto bg-orange-50 border border-orange-300 text-orange-950 font-bold rounded-xl px-3 py-2 text-xs focus:outline-none cursor-pointer"
                  title={t('Sorteer beschikbaarheden per dag', 'Sort availability by day')}
                >
                  <option value="name">{t('Sorteer: A-Z op naam', 'Sort: A-Z by name')}</option>
                  <option value="scheduled_first">✅ {t('Al ingepland eerst', 'Scheduled first')}</option>
                  <option value="unscheduled_first">⏳ {t('Nog niet ingepland eerst', 'Unscheduled first')}</option>
                  {localizedDaysOfWeek.map((d, dIdx) => (
                    <option key={dIdx} value={dIdx.toString()}>
                      📅 {d} ({t('Beschikbaar bovenaan, vaste eerst', 'Available top, permanent first')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="text-xs font-bold text-slate-500">
                {t('Toont', 'Showing')} <span className="font-black text-slate-800">{filteredEmployees.length}</span> {t('van', 'of')} {allTeamStaff.length} {t('teamleden', 'staff')}
              </div>
              </div>
            </div>

            {/* 📱 SMARTPHONE DAG-PER-DAG BESCHIKBAARHEDEN (< md) */}
            <div className="md:hidden space-y-3">
              <div className="flex items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-2xl border border-orange-100 shadow-2xs">
                <span className="text-xs font-black text-slate-800">
                  {localizedDaysOfWeek[mobileAvailDayIdx]} • {getLocalizedDayDateInfo(selectedManagerWeek, mobileAvailDayIdx, lang).shortDate}
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setMobileAvailMode('cards')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                      mobileAvailMode === 'cards' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {t('Dagkaarten', 'Day Cards')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileAvailMode('table')}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                      mobileAvailMode === 'table' ? 'bg-orange-500 text-white shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {t('Tabel', 'Table')}
                  </button>
                </div>
              </div>

              {mobileAvailMode === 'cards' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-7 gap-1 bg-white p-1.5 rounded-2xl border border-orange-200 shadow-xs">
                    {localizedDaysShort.map((dShort, idx) => {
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
                      const dayShifts = availShifts.filter(
                        s => s.employeeId === emp.id && s.day === mobileAvailDayIdx && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek
                      );
                      const mobEmpWeekHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, availAllHoursShifts, emp.department);
                      const mobEmpWeekShiftCount = availAllHoursShifts.filter(
                        s => s.employeeId === emp.id && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && !s.isOpenShift
                      ).length;
                      const mobEmpComp = checkWeeklyHoursCompliance(emp, mobEmpWeekHours, lang, {
                        ignoreMaxWeeklyLimit: isKitchenMode || getEmployeeDepartment(emp) === 'keuken',
                        department: getEmployeeDepartment(emp)
                      });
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
                                  (emp.name || '').split(' ').filter(Boolean).map(n => n[0]).join('')
                                )}
                              </span>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <div className="text-sm font-black text-slate-900 truncate">{emp.name}</div>
                                  <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase border ${
                                    getEmployeeDepartment(emp) === 'keuken'
                                      ? 'bg-amber-100 text-amber-950 border-amber-300'
                                      : 'bg-orange-100 text-orange-950 border-orange-200'
                                  }`}>
                                    {getEmployeeDepartment(emp) === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
                                  </span>
                                </div>
                                <div className="text-[11px] font-bold text-orange-600 uppercase">
                                  {emp.statuut} • {emp.experience}
                                </div>
                                <div className={`text-[11px] font-bold tabular-nums mt-0.5 ${
                                  mobEmpComp.isOvertime
                                    ? 'text-rose-700'
                                    : mobEmpComp.isVastUnderhours
                                      ? 'text-amber-700'
                                      : mobEmpComp.isWithinOvertimeQuota
                                        ? 'text-sky-700'
                                        : mobEmpComp.isVastOptimal
                                          ? 'text-emerald-700'
                                          : mobEmpWeekHours > 0
                                            ? 'text-slate-800'
                                            : 'text-slate-400'
                                }`}>
                                  Week {selectedManagerWeek}: <strong>{mobEmpWeekHours}{hoursUnit}</strong>
                                  {emp.statuut === 'Vast' ? ` / ${VAST_CONTRACT_WEEKLY_HOURS}${hoursUnit}` : ''}
                                  <span className="text-slate-500 font-semibold"> · {mobEmpWeekShiftCount} {mobEmpWeekShiftCount === 1 ? 'shift' : 'shiften'}</span>
                                  {mobEmpComp.isOvertime ? ` · >${mobEmpComp.maxWeeklyLimit}${hoursUnit}!` : mobEmpComp.isVastUnderhours ? ` · -${mobEmpComp.shortageHours}${hoursUnit}` : mobEmpComp.isWithinOvertimeQuota ? ` · +${mobEmpComp.overtimeQuotaHours}${hoursUnit} ov.` : ''}
                                </div>
                                {renderKitchenTaskBadges(emp, true)}
                                {(() => {
                                  const ls = formatLastScheduledLabels(lastScheduledMap[emp.id], lang);
                                  if (!ls) return null;
                                  return (
                                    <div
                                      className="text-[10px] font-semibold text-indigo-700 truncate"
                                      title={`${t('Laatst ingeplande dag:', 'Last scheduled day:')} ${ls.fullLabel}`}
                                    >
                                      {t('Laatst ingeplande dag:', 'Last scheduled day:')} {ls.dayLabel}
                                    </div>
                                  );
                                })()}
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
                              <span>Tijd: {formatShiftRangeDisplay(dAvail.startTime || 'Open', dAvail.endTime || 'Sluit', lang, isKitchenMode ? 'keuken' : (emp.department || 'zaal'))}</span>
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
                                  <span>Ingepland: {formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || emp.department || 'zaal')}</span>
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
                                  const targetDept = isKitchenMode ? 'keuken' : (emp.department || 'zaal');
                                  setSelectedShift({
                                    isNew: true,
                                    employeeId: emp.id,
                                    department: targetDept,
                                    weekNumber: selectedManagerWeek,
                                    day: mobileAvailDayIdx,
                                    startTime: dAvail?.startTime || (targetDept === 'keuken' ? '16u00' : '17:00'),
                                    endTime: targetDept === 'keuken' ? '' : (dAvail?.endTime || '01:00'),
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
                        className={`sticky left-0 top-0 z-30 w-[195px] min-w-[195px] max-w-[195px] px-4 py-4 text-left text-xs font-black uppercase tracking-wider border-b-2 border-r border-orange-200 cursor-pointer select-none transition-colors ${
                          managerAvailSortDay === 'name' ? 'bg-orange-50 text-orange-950' : 'bg-slate-100 text-slate-700 hover:bg-orange-50/50'
                        }`}
                        title="Klik om te sorteren op naam (A-Z)"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate">Medewerker</span>
                            {managerAvailSortDay === 'name' && (
                              <span className="text-[10px] text-orange-600 font-black shrink-0">A-Z</span>
                            )}
                          </div>
                          <span className="text-[9px] font-black text-orange-600 bg-orange-100/70 border border-orange-200 px-1.5 py-0.5 rounded-md normal-case shrink-0">
                            📌
                          </span>
                        </div>
                      </th>
                      <th
                        scope="col"
                        onClick={() => setManagerAvailSortDay(prev => prev === 'hours_desc' ? 'hours_asc' : prev === 'hours_asc' ? 'name' : 'hours_desc')}
                        className={`sticky left-[195px] top-0 z-30 w-[112px] min-w-[112px] max-w-[112px] px-2.5 py-4 text-right text-xs font-black uppercase tracking-wider border-b-2 border-r-2 border-orange-200 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.08)] cursor-pointer select-none transition-colors ${
                          managerAvailSortDay === 'hours_desc' || managerAvailSortDay === 'hours_asc'
                            ? 'bg-orange-100 text-orange-950'
                            : 'bg-slate-100 text-slate-800 hover:bg-orange-50'
                        }`}
                        title="Klik om te sorteren op geplande weekuren (hoog/laag)"
                      >
                        <div className="flex flex-col items-end leading-tight">
                          <span className="flex items-center gap-1 whitespace-nowrap">
                            <span>Weekuren</span>
                            <span className="text-[10px]">
                              {managerAvailSortDay === 'hours_desc' ? '▼' : managerAvailSortDay === 'hours_asc' ? '▲' : '⇅'}
                            </span>
                          </span>
                          <span className="text-[9px] font-semibold normal-case text-slate-500 mt-0.5 tabular-nums">
                            Wk {selectedManagerWeek}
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
                              {isKitchenEarlyCloseDay(selectedManagerWeek, idx) ? (
                                <span className="text-[8px] bg-rose-100 text-rose-800 border border-rose-300 font-black px-1.5 py-0.2 rounded-md uppercase tracking-tight">
                                  {isKitchenMode ? '⚠️ 🍳 Keuken sluit 15u00' : '⚠️ Zaal 17u • Keuken 15u'}
                                </span>
                              ) : specialDay?.closingNote ? (
                                <span className="text-[8px] bg-rose-100 text-rose-800 border border-rose-300 font-black px-1.5 py-0.2 rounded-md uppercase tracking-tight">
                                  ⚠️ {specialDay.closingNote}
                                </span>
                              ) : null}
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
                        <td colSpan={9} className="px-6 py-12 text-center text-xs text-slate-500 font-bold uppercase tracking-tight border-b border-slate-200">
                          Geen medewerkers gevonden voor deze zoekfilters.
                        </td>
                      </tr>
                    ) : (
                      filteredEmployees.map((emp, empIndex) => {
                        const empDept = getEmployeeDepartment(emp);
                        const prevEmpDept = empIndex > 0 ? getEmployeeDepartment(filteredEmployees[empIndex - 1]) : null;
                        const showGroupBanner = showDeptGroupsInAvailTable && (empIndex === 0 || empDept !== prevEmpDept);
                        const groupCount = showGroupBanner
                          ? filteredEmployees.filter(e => getEmployeeDepartment(e) === empDept).length
                          : 0;
                        const effectiveResult = getEffectiveEmployeeAvailability(emp, selectedManagerWeek, availabilities);
                        const employeeAvail = effectiveResult.availability;
                        const isFromRecurring = effectiveResult.source === 'recurring';
                        const empWeekShifts = availAllHoursShifts.filter(
                          s => s.employeeId === emp.id && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek && !s.isOpenShift
                        );
                        const empWeekHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, availAllHoursShifts, emp.department);
                        const isScheduledThisWeek = empWeekShifts.length > 0;
                        const availCompliance = checkWeeklyHoursCompliance(emp, empWeekHours, lang, {
                          ignoreMaxWeeklyLimit: isKitchenMode || getEmployeeDepartment(emp) === 'keuken',
                          department: getEmployeeDepartment(emp)
                        });
                        const isVastEmp = emp.statuut === 'Vast';
                        const availBarMax = isVastEmp ? HORECA_LEGAL_MAX_WEEKLY_HOURS : availCompliance.maxWeeklyLimit;
                        const availFillPct = Math.min(100, Math.round((empWeekHours / availBarMax) * 100));
                        const availNormMarkerPct = Math.round((VAST_CONTRACT_WEEKLY_HOURS / HORECA_LEGAL_MAX_WEEKLY_HOURS) * 100);
                        
                        return (
                          <React.Fragment key={emp.id}>
                          {showGroupBanner && (
                            <tr className={empDept === 'keuken' ? 'bg-amber-100/80' : 'bg-orange-100/70'}>
                              <td
                                colSpan={9}
                                className={`px-5 py-2 text-[11px] font-black uppercase tracking-wider border-b-2 ${
                                  empDept === 'keuken'
                                    ? 'text-amber-950 border-amber-300'
                                    : 'text-orange-950 border-orange-300'
                                }`}
                              >
                                {empDept === 'keuken'
                                  ? `🍳 Afdeling Keuken (${groupCount} medewerkers)`
                                  : `🍽️ Afdeling Zaal (${groupCount} medewerkers)`}
                              </td>
                            </tr>
                          )}
                          <tr className="hover:bg-orange-50/30 transition-all group">
                            
                            {/* Sticky Column 1: Employee Identity & Quick Actions */}
                            <td className="sticky left-0 z-10 w-[195px] min-w-[195px] max-w-[195px] px-3.5 py-3 bg-white group-hover:bg-orange-50/90 border-r border-b border-orange-200 transition-colors">
                              <div className="flex items-center space-x-2.5 text-left">
                                <span 
                                  className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center font-black text-[10px] text-white uppercase shadow-sm border border-white shrink-0"
                                  style={{ backgroundColor: emp.color }}
                                >
                                  {emp.avatarUrl ? (
                                    <img src={emp.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                                  ) : (
                                    (emp.name || '').split(' ').filter(Boolean).map(n => n[0]).join('')
                                  )}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1">
                                    <p className="text-xs font-black text-slate-900 leading-tight truncate" title={emp.name}>{emp.name}</p>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEnterAvailabilityModal(emp, selectedManagerWeek)}
                                        className="p-1 rounded-lg bg-orange-100 hover:bg-orange-200 text-orange-850 border border-orange-300 transition cursor-pointer shrink-0"
                                        title={`Geef/bewerk beschikbaarheid voor ${emp.name} (Week ${selectedManagerWeek} of vast)`}
                                      >
                                        <PenLine size={11} className="text-orange-700" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedAvailabilityDetail({ employee: emp, weekNumber: selectedManagerWeek })}
                                        className="p-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer shrink-0"
                                        title="Bekijk alle weekdetails en uren van deze medewerker"
                                      >
                                        <Eye size={11} />
                                      </button>
                                    </div>
                                  </div>
                                  <div className="text-[10px] text-slate-600 font-semibold truncate mt-0.5">
                                    <span className={empDept === 'keuken' ? 'text-amber-800 font-bold' : 'text-orange-700 font-bold'}>
                                      {empDept === 'keuken' ? 'Keuken' : 'Zaal'}
                                    </span>
                                    <span className="text-slate-400"> · </span>
                                    <span>{emp.statuut}</span>
                                    <span className="text-slate-400"> · </span>
                                    <span>{emp.experience}</span>
                                  </div>
                                  {renderKitchenTaskBadges(emp, true)}
                                  <div className="mt-0.5 text-[9.5px] font-medium text-slate-500 truncate">
                                    {employeeAvail ? (
                                      isFromRecurring
                                        ? '🔁 Vaste herhaling'
                                        : selectedManagerWeek === CURRENT_WEEK_NUMBER
                                          ? 'Huidige week (vast)'
                                          : selectedManagerWeek === NEXT_WEEK_NUMBER
                                            ? 'Volgende week (vast)'
                                            : selectedManagerWeek < CURRENT_WEEK_NUMBER
                                              ? 'Archief'
                                              : '✓ Specifiek ingediend'
                                    ) : (
                                      <span className="text-slate-400">Niet ingevuld</span>
                                    )}
                                  </div>
                                  {(() => {
                                    const ls = formatLastScheduledLabels(lastScheduledMap[emp.id], lang);
                                    if (!ls) return null;
                                    return (
                                      <div
                                        className="mt-0.5 text-[9.5px] font-medium text-indigo-700 truncate flex items-center gap-1"
                                        title={`${t('Laatst ingeplande dag:', 'Last scheduled day:')} ${ls.fullLabel}`}
                                      >
                                        <CalendarIcon size={9} className="shrink-0 text-indigo-500" />
                                        <span className="truncate">{ls.dayLabel}</span>
                                      </div>
                                    );
                                  })()}
                                </div>
                              </div>
                            </td>

                            {/* Sticky Column 2: Dedicated Weekly Planned Hours Column (Clear & Never Clipped) */}
                            <td
                              className={`sticky left-[195px] z-10 w-[112px] min-w-[112px] max-w-[112px] px-2.5 py-3 text-right align-middle border-r-2 border-b border-orange-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.08)] transition-colors ${
                                availCompliance.isOvertime
                                  ? 'bg-rose-50/95 group-hover:bg-rose-100/95'
                                  : availCompliance.isVastUnderhours
                                    ? 'bg-amber-50/90 group-hover:bg-amber-100/90'
                                    : 'bg-white group-hover:bg-orange-50/90'
                              }`}
                              title={
                                isScheduledThisWeek
                                  ? `Week ${selectedManagerWeek}: ${empWeekHours}${hoursUnit} ingepland (${empWeekShifts.length} ${empWeekShifts.length === 1 ? 'shift' : 'shiften'})${availCompliance.message ? ` — ${availCompliance.message}` : ''}`
                                  : `Week ${selectedManagerWeek}: nog 0${hoursUnit} ingepland`
                              }
                            >
                              <div className="space-y-1">
                                <div className="flex items-baseline justify-end gap-0.5 leading-none">
                                  <span className={`text-sm font-black tabular-nums ${
                                    availCompliance.isOvertime
                                      ? 'text-rose-700'
                                      : availCompliance.isVastUnderhours
                                        ? 'text-amber-800'
                                        : availCompliance.isWithinOvertimeQuota
                                          ? 'text-sky-800'
                                          : availCompliance.isVastOptimal
                                            ? 'text-emerald-800'
                                            : isScheduledThisWeek
                                              ? 'text-slate-900'
                                              : 'text-slate-400'
                                  }`}>
                                    {empWeekHours}{hoursUnit}
                                  </span>
                                  {isVastEmp && (
                                    <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                                      /{VAST_CONTRACT_WEEKLY_HOURS}
                                    </span>
                                  )}
                                </div>

                                <div className="relative h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      availCompliance.isOvertime
                                        ? 'bg-rose-500'
                                        : availCompliance.isVastUnderhours
                                          ? 'bg-amber-500'
                                          : availCompliance.isWithinOvertimeQuota
                                            ? 'bg-sky-500'
                                            : availCompliance.isVastOptimal
                                              ? 'bg-emerald-500'
                                              : isScheduledThisWeek
                                                ? 'bg-emerald-500'
                                                : 'bg-slate-300'
                                    }`}
                                    style={{ width: `${availFillPct}%` }}
                                  />
                                  {isVastEmp && (
                                    <div
                                      className="absolute top-0 bottom-0 w-0.5 bg-slate-700/70"
                                      style={{ left: `${availNormMarkerPct}%` }}
                                    />
                                  )}
                                </div>

                                <div className="text-[10px] font-bold leading-tight truncate">
                                  {availCompliance.isOvertime ? (
                                    <span className="text-rose-700">+{availCompliance.excessHours}{hoursUnit} over!</span>
                                  ) : availCompliance.isVastUnderhours ? (
                                    <span className="text-amber-800">-{availCompliance.shortageHours}{hoursUnit} tekort</span>
                                  ) : availCompliance.isWithinOvertimeQuota ? (
                                    <span className="text-sky-800">+{availCompliance.overtimeQuotaHours}{hoursUnit} ov.</span>
                                  ) : availCompliance.isVastOptimal ? (
                                    <span className="text-emerald-700">✓ Op norm</span>
                                  ) : isScheduledThisWeek ? (
                                    <span className="text-emerald-700 tabular-nums">
                                      {empWeekShifts.length} {empWeekShifts.length === 1 ? 'shift' : 'sh.'}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 font-semibold">Niet gepland</span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Mon — Sun availability blocks */}
                            {Array.from({ length: 7 }).map((_, dayIdx) => {
                              const dayAvail = employeeAvail?.days.find(d => d.day === dayIdx);
                              const dayEmpShifts = availShifts.filter(s => s.employeeId === emp.id && s.day === dayIdx && (s.weekNumber || CURRENT_WEEK_NUMBER) === selectedManagerWeek);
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
                                                <span>{formatShiftRangeDisplay(sh.startTime, sh.endTime, lang, sh.department || emp.department || 'zaal')}</span>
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
                                        <span>{formatShiftRangeDisplay(dayAvail.startTime || 'Open', dayAvail.endTime || 'Sluit', lang, isKitchenMode ? 'keuken' : (emp.department || 'zaal'))}</span>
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
                                          const targetDept = isKitchenMode ? 'keuken' : (emp.department || 'zaal');
                                          setSelectedShift({
                                            isNew: true,
                                            employeeId: emp.id,
                                            department: targetDept,
                                            weekNumber: selectedManagerWeek,
                                            day: dayIdx,
                                            startTime: dayAvail?.startTime || (targetDept === 'keuken' ? '16u00' : '17:00'),
                                            endTime: targetDept === 'keuken' ? '' : (dayAvail?.endTime || '01:00'),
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
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* Pagination/Filter helper message */}
              <div className="bg-slate-50 px-5 py-3 border-t border-orange-100 flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                <span>
                  {t('Weergave', 'Showing')}: {filteredEmployees.length} {t('van', 'of')} {allTeamStaff.length} {t('medewerkers', 'staff')}
                </span>
                <span>💡 {t('Tip: Gebruik de filters bovenaan om snel per statuut & ervaring te coördineren.', 'Tip: Use the filters above to coordinate by contract & experience.')}</span>
              </div>
            </div>

          </div>
        );
      })()}

      {/* 2. RUILVERZOEKEN & OPENSTAANDE SHIFTEN TAB */}
      {activeSubTab === 'verzoeken' && (() => {
        const effectiveSwapsDept: 'all' | Department = isKitchenMode ? 'keuken' : managerSwapsDeptFilter;
        const getSwapDept = (req: SwapRequest): Department => {
          const sh = shifts.find(s => s.id === req.shiftId);
          if (sh) return getShiftDepartment(sh, employees);
          const emp = employees.find(e => e.id === req.requesterId);
          return emp ? getEmployeeDepartment(emp) : 'zaal';
        };
        const zaalPendingSwapsCount = scopedSwapRequests.filter(r => r.status === 'pending' && getSwapDept(r) === 'zaal').length;
        const keukenPendingSwapsCount = scopedSwapRequests.filter(r => r.status === 'pending' && getSwapDept(r) === 'keuken').length;
        const deptFilteredSwaps = effectiveSwapsDept === 'all'
          ? scopedSwapRequests
          : scopedSwapRequests.filter(r => getSwapDept(r) === effectiveSwapsDept);

        return (
        <div className="space-y-6 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-orange-100 pb-4">
            <div>
              <h2 className="text-xl font-black text-slate-800 font-sans tracking-tight uppercase flex items-center gap-2 flex-wrap">
                <span>
                  {isKitchenMode
                    ? t('Keuken • Ruilverzoeken & Openstaande Shiften', 'Kitchen • Swaps & Open Shifts')
                    : t('Ruilverzoeken & Openstaande Shiften', 'Swaps & Open Shifts')}
                </span>
                {deptFilteredSwaps.filter(r => r.status === 'pending').length > 0 && (
                  <span className="text-xs bg-orange-500 text-white px-2.5 py-0.5 rounded-full font-black">
                    {deptFilteredSwaps.filter(r => r.status === 'pending').length} open
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500">
                {isKitchenMode
                  ? t('Beheer openstaande keukendiensten waarop keukenteamleden kunnen intekenen en keur onderlinge ruilverzoeken goed.', 'Manage open kitchen shifts and approve kitchen team swap requests.')
                  : t('Beheer openstaande shiften en onderlinge ruilverzoeken apart voor Zaal en Keuken.', 'Manage open shifts and peer swap requests separately for Floor and Kitchen.')}
              </p>
            </div>

            {!isKitchenMode && (
              <div className="flex items-center bg-slate-100 p-1 rounded-2xl gap-1 shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setManagerSwapsDeptFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveSwapsDept === 'all' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  🌐 Alle ({zaalPendingSwapsCount + keukenPendingSwapsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setManagerSwapsDeptFilter('zaal')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveSwapsDept === 'zaal' ? 'bg-orange-600 text-white shadow-xs' : 'text-orange-900 hover:bg-orange-50'
                  }`}
                >
                  🍽️ Zaal ({zaalPendingSwapsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setManagerSwapsDeptFilter('keuken')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveSwapsDept === 'keuken' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-950 hover:bg-amber-50'
                  }`}
                >
                  🍳 Keuken ({keukenPendingSwapsCount})
                </button>
              </div>
            )}
          </div>

          {/* SECTION A: OPENSTAANDE SHIFTEN MET INTEKENINGEN */}
          {(() => {
            const openShifts = deptFilteredSwaps.filter(r => r.isOpenShift || r.requesterId === 'beheerder');
            const pendingOpenShifts = openShifts.filter(r => r.status === 'pending');
            return (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                      <span>📢 {t('Openstaande Shiften voor Intekening', 'Open Shifts for Sign-up')}</span>
                      <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                        {pendingOpenShifts.length} {t('actief', 'active')}
                      </span>
                    </h3>
                    <span className="text-[11px] text-slate-500 font-medium">{t('Kandidaten kunnen hierop solliciteren via het Ruilbord in hun portaal', 'Candidates can sign up via the Swap Board in their portal')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenShiftsModalDept(isKitchenMode ? 'keuken' : 'alles');
                      setShowSendOpenShiftsModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black uppercase tracking-tight shadow-xs transition active:scale-95 cursor-pointer self-start sm:self-auto shrink-0"
                  >
                    <Send size={13} />
                    <span>{t('Verstuur overzicht naar personeel', 'Send overview to staff')}</span>
                  </button>
                </div>

                {pendingOpenShifts.length === 0 ? (
                  <div className="bg-amber-50/50 border-2 border-dashed border-amber-200 rounded-3xl p-6 text-center text-xs text-slate-600 space-y-1.5">
                    <p className="font-bold text-slate-800">{t('Geen actieve openstaande shiften', 'No active open shifts')}</p>
                    <p className="text-[11px] text-slate-500">
                      {t('Wil je een dienst openstellen zodat medewerkers kunnen intekenen? Klik op een dienst in het rooster of gebruik het actiemenu.', 'Want to open a shift for staff sign-up? Click a shift on the schedule or use the Actions Menu.')}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingOpenShifts.map((req) => {
                      const shift = scopedShifts.find(s => s.id === req.shiftId);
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
                                {formatShiftRangeDisplay(shift.startTime, shift.endTime, lang, shift.department || originalEmp?.department || (isKitchenMode ? 'keuken' : 'zaal'))} • {shift.department === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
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
                                  const candWeekNum = shift.weekNumber || selectedManagerWeek;
                                  const candWeekHours = calculateEmployeeWeeklyHours(
                                    cand.employeeId,
                                    candWeekNum,
                                    isKitchenMode ? scopedShifts : shifts,
                                    candEmp?.department
                                  );
                                  const candComp = checkWeeklyHoursCompliance(candEmp, candWeekHours, lang, {
                                    ignoreMaxWeeklyLimit: isKitchenMode || shift.department === 'keuken' || candEmp?.department === 'keuken',
                                    department: shift.department || candEmp?.department
                                  });
                                  const candExtraValidation = validateExtraConsecutiveDays(
                                    candEmp,
                                    { day: shift.day, weekNumber: candWeekNum },
                                    shifts,
                                    shift.id,
                                    lang
                                  );
                                  return (
                                    <div 
                                      key={cand.employeeId}
                                      className={`rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
                                        !candExtraValidation.valid
                                          ? 'bg-red-50/90 border-red-300'
                                          : 'bg-emerald-50/60 border-emerald-200'
                                      }`}
                                    >
                                      <div>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="font-black text-xs text-slate-850">{cand.employeeName}</span>
                                          {candEmp && renderStatuutBadge(candEmp.statuut)}
                                          {candEmp?.experience && (
                                            <span className="text-[9px] text-slate-500 font-semibold">({candEmp.experience})</span>
                                          )}
                                          <span className={`text-[10.5px] font-black tabular-nums ${
                                            candComp.isOvertime
                                              ? 'text-rose-700'
                                              : candComp.isVastUnderhours
                                                ? 'text-amber-800'
                                                : 'text-slate-700'
                                          }`}>
                                            · Wk {candWeekNum}: {candWeekHours}{hoursUnit}
                                            {candEmp?.statuut === 'Vast' ? `/${VAST_CONTRACT_WEEKLY_HOURS}${hoursUnit}` : ''}
                                          </span>
                                        </div>
                                        {cand.note && (
                                          <p className="text-[11px] text-slate-600 italic mt-0.5">"{cand.note}"</p>
                                        )}
                                        {!candExtraValidation.valid && (
                                          <p className="text-[11px] text-red-700 font-bold mt-1 flex items-start gap-1">
                                            <AlertTriangle size={13} className="shrink-0 mt-0.5 text-red-600" />
                                            <span>{candExtraValidation.error}</span>
                                          </p>
                                        )}
                                        <p className="text-[9px] text-slate-400 font-medium mt-0.5">
                                          Ingetekend op: {new Date(cand.signedUpAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </p>
                                      </div>

                                      <button
                                        type="button"
                                        disabled={!candExtraValidation.valid}
                                        title={!candExtraValidation.valid ? candExtraValidation.error : undefined}
                                        onClick={() => {
                                          if (!candExtraValidation.valid) return;
                                          onApproveSwap(req.id, cand.employeeId);
                                          setSixWeeksSuccessMsg(`🎉 Openstaande dienst succesvol toegewezen aan ${cand.employeeName}!`);
                                          setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
                                        }}
                                        className={`px-3 py-2 rounded-xl text-xs font-black uppercase tracking-tight flex items-center justify-center gap-1 shadow-xs transition shrink-0 ${
                                          !candExtraValidation.valid
                                            ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                                            : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95 cursor-pointer'
                                        }`}
                                      >
                                        <Check size={13} className="stroke-[3]" />
                                        <span>{!candExtraValidation.valid ? t('Geblokkeerd (3e dag)', 'Blocked (3rd day)') : 'Toewijzen ✓'}</span>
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
            const peerSwaps = deptFilteredSwaps.filter(r => !r.isOpenShift && r.requesterId !== 'beheerder');
            return (
              <div className="space-y-3 pt-4 border-t-2 border-slate-100">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
                  <span>🔄 {t("Onderlinge Ruilverzoeken tussen Collega's", 'Peer Shift Swap Requests')}</span>
                  <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                    {peerSwaps.length} {t('totaal', 'total')}
                  </span>
                </h3>

                {peerSwaps.length === 0 ? (
                  <div className="bg-white p-8 text-center rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                    <Check size={20} className="text-emerald-500 mx-auto" />
                    <h4 className="font-bold text-xs text-slate-700">{t('Geen openstaande onderlinge verzoeken', 'No pending peer swap requests')}</h4>
                    <p className="text-[11px] text-slate-400">{t('Alle onderlinge ruilingen zijn momenteel verwerkt.', 'All peer swap requests have been processed.')}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {peerSwaps.map((req) => {
                      const requester = employees.find(e => e.id === req.requesterId);
                      const shift = scopedShifts.find(s => s.id === req.shiftId);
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
                              {(requester.name || '').split(' ').filter(Boolean).map(n => n[0]).join('')}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="font-black text-xs text-slate-800 uppercase tracking-tight">{requester.name}</h4>
                                <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase border ${
                                  getShiftDepartment(shift, employees) === 'keuken'
                                    ? 'bg-amber-100 text-amber-950 border-amber-300'
                                    : 'bg-orange-100 text-orange-950 border-orange-200'
                                }`}>
                                  {getShiftDepartment(shift, employees) === 'keuken' ? '🍳 Keuken' : '🍽️ Zaal'}
                                </span>
                                <span className="text-[10px] font-bold text-slate-600 tabular-nums">
                                  · Wk {shift.weekNumber || selectedManagerWeek}: {calculateEmployeeWeeklyHours(requester.id, shift.weekNumber || selectedManagerWeek, isKitchenMode ? scopedShifts : shifts, requester.department)}{hoursUnit}
                                </span>
                              </div>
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
                              <span className="font-bold text-slate-700">{formatShiftRangeDisplay(shift.startTime, shift.endTime, lang, shift.department || requester?.department || (isKitchenMode ? 'keuken' : 'zaal'))}</span>
                            </div>
                            <div className="flex justify-between items-center gap-2">
                              <span className="font-bold text-slate-750">Ruilen met / Overname door:</span>
                              {targetEmp ? (
                                <span className="text-[11px] font-black text-orange-950 tabular-nums">
                                  {targetEmp.name} · {calculateEmployeeWeeklyHours(targetEmp.id, shift.weekNumber || selectedManagerWeek, isKitchenMode ? scopedShifts : shifts, targetEmp.department)}{hoursUnit}/wk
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

                          {req.status === 'pending' && (() => {
                            const targetExtraValidation = targetEmp
                              ? validateExtraConsecutiveDays(
                                  targetEmp,
                                  { day: shift.day, weekNumber: shift.weekNumber || selectedManagerWeek },
                                  shifts,
                                  shift.id,
                                  lang
                                )
                              : { valid: true, error: undefined };
                            return (
                              <div className="space-y-2 pt-2">
                                {!targetExtraValidation.valid && (
                                  <div className="bg-red-50 border border-red-300 rounded-xl p-2.5 text-[11px] font-bold text-red-800 flex items-start gap-1.5">
                                    <AlertTriangle size={14} className="text-red-600 shrink-0 mt-0.5" />
                                    <span>{targetExtraValidation.error}</span>
                                  </div>
                                )}
                                <div className="flex space-x-2">
                                  <button
                                    onClick={() => onDeclineSwap(req.id)}
                                    className="flex-1 py-2.5 border-2 border-orange-200 hover:bg-orange-50 text-orange-700 hover:text-orange-900 text-xs font-black uppercase tracking-tight rounded-xl transition"
                                  >
                                    Weigeren
                                  </button>
                                  <button
                                    disabled={!targetExtraValidation.valid}
                                    title={!targetExtraValidation.valid ? targetExtraValidation.error : undefined}
                                    onClick={() => {
                                      if (!targetExtraValidation.valid) return;
                                      onApproveSwap(req.id);
                                    }}
                                    className={`flex-1 py-2.5 text-xs font-black uppercase tracking-tight rounded-xl shadow-lg transition flex items-center justify-center space-x-1.5 ${
                                      !targetExtraValidation.valid
                                        ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                                        : 'bg-orange-500 hover:bg-orange-600 text-white cursor-pointer'
                                    }`}
                                  >
                                    <Check size={14} className="stroke-[3]" />
                                    <span>{!targetExtraValidation.valid ? t('Geblokkeerd (3e dag)', 'Blocked (3rd day)') : 'Goedkeuren +'}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
        );
      })()}

      {/* 3. BERICHETEN TAB */}
      {activeSubTab === 'berichten' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-sans">
          
          {/* Post notice form - Vibrant Palette Theme */}
          <div className="bg-white p-5 rounded-3xl shadow-sm border-2 border-orange-100 space-y-4 md:col-span-1 h-fit">
            <div>
              <h3 className="font-extrabold text-sm text-slate-850 flex items-center gap-2 uppercase tracking-tight">
                <Megaphone size={16} className="text-orange-500 shrink-0" />
                <span>
                  {isKitchenMode
                    ? t('Nieuw keukenbericht plaatsen', 'Post Kitchen Notice')
                    : t('Nieuw bericht plaatsen', 'Post New Notice')}
                </span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {isKitchenMode
                  ? t('Enkel keukenpersoneel ziet keukenberichten in hun keukenoverzicht.', 'Only kitchen staff see kitchen notices in their kitchen view.')
                  : t('Medewerkers zien dit direct opvallend op hun startscherm.', 'Staff see this prominently on their home portal.')}
              </p>
            </div>

            <form onSubmit={handleCreateNotice} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">{t('Afdeling', 'Department')}</label>
                {isKitchenMode ? (
                  <div className="w-full bg-amber-50 border-2 border-amber-200 text-amber-950 rounded-xl px-3.5 py-2.5 text-xs font-black flex items-center justify-between">
                    <span>🍳 {t('Enkel Keukenpersoneel', 'Kitchen Staff Only')}</span>
                    <span className="text-[10px] font-bold text-amber-700 uppercase">{t('Gefilterd', 'Filtered')}</span>
                  </div>
                ) : (
                  <select
                    value={newNotice.department}
                    onChange={(e) => setNewNotice({ ...newNotice, department: e.target.value as Department | 'all' })}
                    className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-black uppercase focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                  >
                    <option value="all">🌐 {t('Alle afdelingen (Zaal + Keuken)', 'All Departments (Floor + Kitchen)')}</option>
                    <option value="zaal">🍽️ {t('Enkel Zaal', 'Floor Only')}</option>
                    <option value="keuken">🍳 {t('Enkel Keuken', 'Kitchen Only')}</option>
                  </select>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">{t('Titel', 'Title')}</label>
                <input
                  type="text"
                  required
                  placeholder={isKitchenMode ? t('Bijv. Nieuwe mise-en-place afspraken', 'E.g. Updated kitchen prep schedule') : t('Bijv. Gewijzigde sluitdiensttijden', 'E.g. Updated closing hours')}
                  value={newNotice.title}
                  onChange={(e) => setNewNotice({ ...newNotice, title: e.target.value })}
                  className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 placeholder-slate-400 rounded-xl px-3.5 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">{t('Categorie', 'Category')}</label>
                <select
                  value={newNotice.category}
                  onChange={(e) => setNewNotice({ ...newNotice, category: e.target.value as any })}
                  className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-black uppercase focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="planning">{t('Planningsupdate 📅', 'Schedule Update 📅')}</option>
                  <option value="wijziging">{t('Belangrijke Wijziging 🔄', 'Important Change 🔄')}</option>
                  <option value="belangrijk">{t('Urgent / Belangrijk ⚠️', 'Urgent / Important ⚠️')}</option>
                  <option value="algemeen">{t('Algemeen 💬', 'General 💬')}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">{t('Inhoud mededeling', 'Notice Content')}</label>
                <textarea
                  required
                  rows={4}
                  placeholder={t('Type hier je mededeling voor het team...', 'Write your message for the team...')}
                  value={newNotice.content}
                  onChange={(e) => setNewNotice({ ...newNotice, content: e.target.value })}
                  className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 placeholder-slate-400 rounded-xl px-3.5 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-lg transition duration-150 active:scale-95 cursor-pointer"
              >
                {isKitchenMode
                  ? t('Keukenbericht Verzenden +', 'Post Kitchen Notice +')
                  : t('Groepsbericht Verzenden +', 'Post Group Notice +')}
              </button>
            </form>
          </div>

          {/* Active Notices list */}
          {(() => {
            const effectiveNoticesFilter = isKitchenMode ? 'keuken' : managerNoticesDeptFilter;
            const zaalNoticesCount = scopedNotices.filter(n => resolveNoticeDepartment(n, shifts, employees) === 'zaal').length;
            const keukenNoticesCount = scopedNotices.filter(n => resolveNoticeDepartment(n, shifts, employees) === 'keuken').length;
            const generalNoticesCount = scopedNotices.filter(n => resolveNoticeDepartment(n, shifts, employees) === 'all').length;
            const visibleNotices = effectiveNoticesFilter === 'all'
              ? scopedNotices
              : effectiveNoticesFilter === 'general'
                ? scopedNotices.filter(n => resolveNoticeDepartment(n, shifts, employees) === 'all')
                : scopedNotices.filter(n => resolveNoticeDepartment(n, shifts, employees) === effectiveNoticesFilter);

            return (
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-tight">
                  {isKitchenMode
                    ? t('Actieve Keukenberichten', 'Active Kitchen Notices')
                    : t('Actieve Berichten op het Personeelspaneel', 'Active Notices on Staff Portal')}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium">
                  🕒 {t('Berichten van 2 weken oud worden automatisch verwijderd.', 'Notices 2 weeks old are automatically removed.')}
                </p>
              </div>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                {visibleNotices.length} {visibleNotices.length === 1 ? t('bericht', 'notice') : t('berichten', 'notices')}
              </span>
            </div>

            {!isKitchenMode && (
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-2xl w-fit">
                <button
                  type="button"
                  onClick={() => setManagerNoticesDeptFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveNoticesFilter === 'all' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  🌐 Alle ({scopedNotices.length})
                </button>
                <button
                  type="button"
                  onClick={() => setManagerNoticesDeptFilter('zaal')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveNoticesFilter === 'zaal' ? 'bg-orange-600 text-white shadow-xs' : 'text-orange-900 hover:bg-orange-50'
                  }`}
                >
                  🍽️ Zaal ({zaalNoticesCount})
                </button>
                <button
                  type="button"
                  onClick={() => setManagerNoticesDeptFilter('keuken')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveNoticesFilter === 'keuken' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-950 hover:bg-amber-50'
                  }`}
                >
                  🍳 Keuken ({keukenNoticesCount})
                </button>
                <button
                  type="button"
                  onClick={() => setManagerNoticesDeptFilter('general')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveNoticesFilter === 'general' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  📢 Algemeen ({generalNoticesCount})
                </button>
              </div>
            )}
            
            <div className="space-y-4">
              {visibleNotices.length === 0 ? (
                <div className="bg-white p-8 text-center rounded-3xl border-2 border-dashed border-orange-200 text-slate-400 text-xs font-bold uppercase">
                  {isKitchenMode
                    ? t('Er zijn momenteel geen keukenspecifieke mededelingen.', 'There are currently no kitchen-specific notices.')
                    : t('Er zijn momenteel geen actieve mededelingen voor dit filter.', 'There are currently no active notices for this filter.')}
                </div>
              ) : (
                visibleNotices.map((not) => {
                  const replyText = managerNoticeReplyText[not.id] || '';
                  const totalComments = not.comments?.length || 0;
                  const reactions = not.reactions || {};
                  const reactionEntries = Object.entries(reactions).filter(([_, users]) => users.length > 0);
                  const resolvedDept = resolveNoticeDepartment(not, shifts, employees);

                  return (
                    <div key={not.id} className="bg-white p-5 rounded-3xl shadow-sm border-2 border-orange-100 space-y-4 relative">
                      <div className="flex items-start space-x-3.5">
                        <span className={`w-2.5 h-12 rounded-full shrink-0 ${
                          not.category === 'planning' ? 'bg-blue-400' : 
                          not.category === 'wijziging' ? 'bg-orange-400' : 
                          not.category === 'belangrijk' ? 'bg-rose-500' : 'bg-slate-400'
                        }`} />
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center justify-between flex-wrap gap-1.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border border-current ${CATEGORY_COLORS[not.category] || CATEGORY_COLORS.algemeen}`}>
                                {getNoticeCategoryLabel(not.category || 'algemeen', lang)}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                                resolvedDept === 'keuken'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : resolvedDept === 'zaal'
                                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}>
                                {resolvedDept === 'keuken'
                                  ? `🍳 ${t('Keuken', 'Kitchen')}`
                                  : resolvedDept === 'zaal'
                                    ? `🍽️ ${t('Zaal', 'Floor')}`
                                    : `🌐 ${t('Alle', 'All')}`}
                              </span>
                              {not.targetEmployeeId === 'beheerder' && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border bg-orange-100 text-orange-950 border-orange-300 inline-flex items-center gap-1">
                                  {!not.readBy?.includes('beheerder') && !not.dismissedBy?.includes('beheerder') && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                                  )}
                                  <span>🔔 {t('Melding Beheerder', 'Manager Alert')}</span>
                                </span>
                              )}
                            </div>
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
            );
          })()}
        </div>
      )}

      {/* 4. PERSOONEEL TAB */}
      {activeSubTab === 'team' && (() => {
        const effectiveTeamDept: 'all' | Department = isKitchenMode ? 'keuken' : managerTeamDeptFilter;
        const allTeamMembers = deduplicateEmployees(isKitchenMode ? scopedEmployees : employees);
        const zaalMembers = sortEmployeesByFirstName(allTeamMembers.filter(e => getEmployeeDepartment(e) === 'zaal'));
        const keukenMembers = sortEmployeesByFirstName(allTeamMembers.filter(e => getEmployeeDepartment(e) === 'keuken'));
        const displayedTeamMembers = effectiveTeamDept === 'all'
          ? [...zaalMembers, ...keukenMembers]
          : effectiveTeamDept === 'zaal'
            ? zaalMembers
            : keukenMembers;
        const showTeamDeptSections = !isKitchenMode && effectiveTeamDept === 'all';

        return (
        <div className="space-y-4 font-sans">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-slate-800 tracking-tight">
                {isKitchenMode
                  ? t('Keukenteam Overzicht', 'Kitchen Team Overview')
                  : t('Team Overzicht • Zaal & Keuken', 'Team Overview • Floor & Kitchen')}
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                {isKitchenMode
                  ? t('Beheer keukenpersoneel, contactgegevens en pincodes.', 'Manage kitchen staff, contact details, and PIN codes.')
                  : t('Beheer zaal- en keukenpersoneel overzichtelijk per afdeling.', 'Manage floor and kitchen staff clearly separated by department.')}
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowExcelSyncModal(true)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
                title={t('Personeel importeren of exporteren via Excel', 'Import or export staff via Excel')}
              >
                <FileSpreadsheet size={15} />
                <span>{t('Excel Beheer', 'Excel Sync')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewEmp({
                    name: '',
                    department: isKitchenMode ? 'keuken' : (effectiveTeamDept === 'keuken' ? 'keuken' : 'zaal'),
                    statuut: 'Student',
                    experience: 'Beginner',
                    role: 'medewerker',
                    email: '',
                    phone: '',
                    facebookUrl: '',
                    birthDate: '',
                    pin: '1234',
                    manualLastScheduledDate: '',
                    kitchenTasks: []
                  });
                  setShowEmployeeModal(true);
                }}
                className="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <UserPlus size={15} />
                <span>
                  {isKitchenMode || effectiveTeamDept === 'keuken'
                    ? t('Nieuw Keukenlid', 'New Kitchen Staff')
                    : effectiveTeamDept === 'zaal'
                      ? t('Nieuw Zaallid', 'New Floor Staff')
                      : t('Nieuw Teamlid', 'New Team Member')}
                </span>
              </button>
            </div>
          </div>

          {!isKitchenMode && (
            <div className="bg-white p-2 rounded-2xl border-2 border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setManagerTeamDeptFilter('all')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveTeamDept === 'all' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  🌐 Alle afdelingen ({allTeamMembers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setManagerTeamDeptFilter('zaal')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveTeamDept === 'zaal' ? 'bg-orange-600 text-white shadow-xs' : 'text-orange-900 hover:bg-orange-50'
                  }`}
                >
                  🍽️ Zaalpersoneel ({zaalMembers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setManagerTeamDeptFilter('keuken')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer ${
                    effectiveTeamDept === 'keuken' ? 'bg-amber-600 text-white shadow-xs' : 'text-amber-950 hover:bg-amber-50'
                  }`}
                >
                  🍳 Keukenpersoneel ({keukenMembers.length})
                </button>
              </div>
              <span className="text-[11px] font-bold text-slate-500 px-2">
                {effectiveTeamDept === 'all'
                  ? 'Zaal en Keuken apart gegroepeerd weergegeven'
                  : effectiveTeamDept === 'zaal'
                    ? 'Enkel medewerkers van de Zaal'
                    : 'Enkel medewerkers van de Keuken'}
              </span>
            </div>
          )}

          {/* Actieve Beheerders Overzicht Banner */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200/80 rounded-2xl p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-black shadow-sm">
                  <Crown size={16} className="stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-xs font-black uppercase tracking-tight text-amber-950">
                    {t('Actieve Beheerders met Dashboard-Toegang', 'Active Managers with Dashboard Access')}
                  </h3>
                  <p className="text-[11px] text-amber-900 font-medium">
                    {t('Deze personen kunnen inloggen op het Beheerdersdashboard met hun naam/e-mail en persoonlijke PIN.', 'These managers can log into the Manager Dashboard with their name/email and personal PIN.')}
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
            {displayedTeamMembers.map((emp, idx) => {
              const empDept = getEmployeeDepartment(emp);
              const prevDept = idx > 0 ? getEmployeeDepartment(displayedTeamMembers[idx - 1]) : null;
              const showSectionHeader = showTeamDeptSections && (idx === 0 || empDept !== prevDept);
              const empShifts = scopedShifts.filter(s => s.employeeId === emp.id);
              const publishedShifts = empShifts.filter(s => s.status === 'published');
              const publishedCount = publishedShifts.length;
              const unconfirmedCount = publishedShifts.filter(s => !s.acknowledged).length;

              // Acceptance status for current week
              const hasAcceptedWeekly = publishedCount > 0 && unconfirmedCount === 0;
              const hasUnconfirmedWeekly = publishedCount > 0 && unconfirmedCount > 0;

              const isEditing = editingEmployeeId === emp.id;

              return (
                <React.Fragment key={emp.id}>
                {showSectionHeader && (
                  <div className={`col-span-full flex items-center justify-between px-4 py-2.5 rounded-2xl border-2 ${
                    empDept === 'keuken'
                      ? 'bg-gradient-to-r from-amber-100/90 to-yellow-50 border-amber-300 text-amber-950 mt-2'
                      : 'bg-gradient-to-r from-orange-100/80 to-orange-50 border-orange-300 text-orange-950'
                  }`}>
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{empDept === 'keuken' ? '🍳' : '🍽️'}</span>
                      <span className="text-xs sm:text-sm font-black uppercase tracking-tight">
                        {empDept === 'keuken' ? 'Afdeling Keuken' : 'Afdeling Zaal'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        empDept === 'keuken' ? 'bg-amber-200 border-amber-400 text-amber-950' : 'bg-orange-200 border-orange-400 text-orange-950'
                      }`}>
                        {empDept === 'keuken' ? keukenMembers.length : zaalMembers.length} medewerkers
                      </span>
                    </div>
                    <span className="text-[10px] font-bold opacity-80 hidden sm:inline">
                      {empDept === 'keuken' ? 'Keukenplanning & keukentaken' : 'Zaalplanning, bar & bediening'}
                    </span>
                  </div>
                )}
                <div className={`bg-white p-5 rounded-3xl shadow-sm border-2 flex flex-col justify-between space-y-4 hover:shadow-md transition duration-150 text-left ${
                  empDept === 'keuken' ? 'border-amber-200' : 'border-orange-100'
                }`}>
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

                      {/* Keukentaken (multi-select checkboxes, verborgen voor personeel) */}
                      {editEmpDepartment === 'keuken' && (
                        <div className="space-y-1.5 bg-amber-50/80 border border-amber-200 rounded-xl p-2.5">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-black text-amber-950 uppercase tracking-tight flex items-center gap-1">
                              <UtensilsCrossed size={11} className="text-amber-700" />
                              <span>{t('Keukentaken (meerdere mogelijk)', 'Kitchen Tasks (multi-select)')}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 text-[9px] font-black px-1.5 py-0.5 rounded-md bg-slate-800 text-white" title={t('Niet zichtbaar voor het personeel', 'Hidden from staff')}>
                              <EyeOff size={9} />
                              <span>{t('Alleen beheerder', 'Manager only')}</span>
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {KITCHEN_TASK_OPTIONS.map(opt => {
                              const checked = editEmpKitchenTasks.includes(opt.value);
                              return (
                                <label
                                  key={opt.value}
                                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition select-none ${
                                    checked
                                      ? opt.selectedClass
                                      : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => setEditEmpKitchenTasks(prev => toggleKitchenTaskInList(prev, opt.value))}
                                    className="w-3.5 h-3.5 accent-amber-600 rounded cursor-pointer"
                                  />
                                  <span>{opt.emoji}</span>
                                  <span className="truncate">{lang === 'en' ? opt.labelEn : opt.labelNl}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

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

                      {/* Laatst ingepland (optioneel zelf invullen) */}
                      <div className="space-y-1 bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-2.5">
                        <label className="text-[10px] font-bold text-indigo-900 uppercase flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            <CalendarIcon size={11} className="text-indigo-600" />
                            <span>Laatst ingeplande dag</span>
                          </span>
                          {editEmpLastScheduled && (
                            <button
                              type="button"
                              onClick={() => setEditEmpLastScheduled('')}
                              className="text-[9px] font-bold text-rose-600 hover:underline cursor-pointer"
                            >
                              Wissen
                            </button>
                          )}
                        </label>
                        <input
                          type="date"
                          value={editEmpLastScheduled}
                          onChange={(e) => setEditEmpLastScheduled(e.target.value)}
                          className="w-full bg-white border border-indigo-200 text-slate-850 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400 font-bold"
                        />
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
                          onChange={(e) => setEditEmpRole(e.target.value as 'medewerker' | 'beheerder' | 'planning_kijker')}
                          className="w-full bg-white border border-slate-300 text-slate-850 rounded-xl px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold cursor-pointer"
                        >
                          <option value="medewerker">Medewerker (Personeelsportaal)</option>
                          <option value="planning_kijker">Alleen planning (Zaal &amp; Keuken bekijken)</option>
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
                                (emp.name || '').split(' ').filter(Boolean).map(n => n[0]).join('')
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
                              {emp.role === 'planning_kijker' && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-teal-100 text-teal-900 border border-teal-300 shadow-2xs">
                                  Alleen planning (Zaal &amp; Keuken)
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
                                const empHours = calculateEmployeeWeeklyHours(emp.id, selectedManagerWeek, scopedShifts, emp.department);
                                const compliance = checkWeeklyHoursCompliance(emp, empHours, lang, {
                                  ignoreMaxWeeklyLimit: isKitchenMode || getEmployeeDepartment(emp) === 'keuken',
                                  department: getEmployeeDepartment(emp)
                                });
                                const yearlyOt = emp.statuut === 'Vast' && !compliance.ignoreMaxWeeklyLimit
                                  ? calculateEmployeeYearlyPlannedOvertime(emp.id, shifts, emp.department)
                                  : null;
                                if (compliance.isOvertime) {
                                  return (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-rose-100 text-rose-950 border border-rose-300" title={`Week ${selectedManagerWeek}: ${empHours}u (>${compliance.maxWeeklyLimit}u limiet)`}>
                                      <AlertTriangle size={10} className="text-rose-600" />
                                      <span>Wk {selectedManagerWeek}: {empHours}u (&gt;{compliance.maxWeeklyLimit}u)</span>
                                    </span>
                                  );
                                }
                                if (compliance.isVastUnderhours) {
                                  return (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight bg-amber-100 text-amber-950 border border-amber-300" title={`Week ${selectedManagerWeek}: ${empHours}u / ${VAST_CONTRACT_WEEKLY_HOURS}u vast contract`}>
                                      <CircleAlert size={10} className="text-amber-700" />
                                      <span>Wk {selectedManagerWeek}: {empHours}u (&lt;{VAST_CONTRACT_WEEKLY_HOURS}u)</span>
                                    </span>
                                  );
                                }
                                if (compliance.isWithinOvertimeQuota) {
                                  return (
                                    <span
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tight bg-sky-50 text-sky-900 border border-sky-300"
                                      title={`Vast contract ${VAST_CONTRACT_WEEKLY_HOURS}u + ${compliance.overtimeQuotaHours}u overuren • Jaarcontingent: ${yearlyOt?.usedHours ?? 0}u / ${HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u`}
                                    >
                                      <span>✓ Wk {selectedManagerWeek}: {empHours}u (+{compliance.overtimeQuotaHours}u ov.)</span>
                                    </span>
                                  );
                                }
                                if (compliance.isVastOptimal) {
                                  return (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tight bg-emerald-50 text-emerald-900 border border-emerald-300" title={`Vast contract op norm (${VAST_CONTRACT_WEEKLY_HOURS}u/week)`}>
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

                      {/* Keukentaken (alleen zichtbaar en bewerkbaar voor beheerder — verborgen voor personeel) */}
                      {emp.department === 'keuken' && (
                        <div className="bg-amber-50/75 border border-amber-200/90 rounded-2xl p-2.5 space-y-2 text-left">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-black uppercase tracking-tight text-amber-950 flex items-center gap-1">
                              <UtensilsCrossed size={11} className="text-amber-700 shrink-0" />
                              <span>{t('Keukentaken', 'Kitchen Tasks')}</span>
                            </span>
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-800 text-white text-[8.5px] font-black uppercase tracking-tight"
                              title={t('Deze taken zijn strikt verborgen voor het personeel', 'These tasks are strictly hidden from staff')}
                            >
                              <EyeOff size={9} />
                              <span>{t('Alleen beheerder', 'Manager only')}</span>
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {KITCHEN_TASK_OPTIONS.map(opt => {
                              const empTasks = sanitizeKitchenTasks(emp.kitchenTasks);
                              const isChecked = empTasks.includes(opt.value);
                              return (
                                <label
                                  key={opt.value}
                                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border text-[11px] font-black cursor-pointer transition select-none ${
                                    isChecked
                                      ? opt.selectedClass
                                      : 'bg-white/90 text-slate-600 border-amber-200/70 hover:bg-white'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => {
                                      const nextTasks = toggleKitchenTaskInList(empTasks, opt.value);
                                      onUpdateEmployee({
                                        ...emp,
                                        kitchenTasks: nextTasks.length > 0 ? nextTasks : undefined
                                      });
                                    }}
                                    className="w-3.5 h-3.5 accent-amber-600 rounded cursor-pointer shrink-0"
                                  />
                                  <span>{opt.emoji}</span>
                                  <span className="truncate">{lang === 'en' ? opt.labelEn : opt.labelNl}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}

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

                      {/* Laatst ingeplande dag (automatisch uit oude planningen of zelf in te vullen) */}
                      <div className="flex items-center justify-between gap-2 text-[10px] bg-indigo-50/70 px-2.5 py-1.5 rounded-xl border border-indigo-200/70 text-indigo-900">
                        <div className="min-w-0">
                          <span className="font-bold flex items-center gap-1.5">
                            <CalendarIcon size={11} className="text-indigo-600 shrink-0" />
                            <span>Laatst ingeplande dag:</span>
                          </span>
                          {(() => {
                            const ls = formatLastScheduledLabels(lastScheduledMap[emp.id], lang);
                            if (!ls) return null;
                            return (
                              <div
                                className="text-[10px] font-black text-indigo-800 truncate pl-4 mt-0.5"
                                title={`${t('Laatst ingeplande dag:', 'Last scheduled day:')} ${ls.fullLabel}`}
                              >
                                {ls.dayLabel}
                              </div>
                            );
                          })()}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <input
                            type="date"
                            aria-label={`Laatst ingepland voor ${emp.name}`}
                            value={emp.manualLastScheduledDate || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              onUpdateEmployee({
                                ...emp,
                                manualLastScheduledDate: val ? val : undefined
                              });
                            }}
                            className="bg-white border border-indigo-200 text-indigo-950 rounded-lg px-1.5 py-1 text-[10px] font-bold focus:outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
                            title="Vul zelf de datum in waarop deze medewerker laatst stond ingepland"
                          />
                          {emp.manualLastScheduledDate && (
                            <button
                              type="button"
                              onClick={() => onUpdateEmployee({ ...emp, manualLastScheduledDate: undefined })}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                              title="Zelf ingevulde datum wissen"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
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
                </React.Fragment>
              );
            })}

            {displayedTeamMembers.length === 0 && (
              <div className="col-span-full bg-white rounded-3xl p-10 text-center border-2 border-dashed border-orange-200 shadow-sm space-y-3">
                <div className="w-14 h-14 bg-orange-50 text-orange-600 rounded-2xl mx-auto flex items-center justify-center border border-orange-200">
                  <Users size={28} />
                </div>
                <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                  {isKitchenMode || effectiveTeamDept === 'keuken'
                    ? t('Geen keukenpersoneel geregistreerd', 'No kitchen staff registered')
                    : effectiveTeamDept === 'zaal'
                      ? t('Geen zaalpersoneel geregistreerd', 'No floor staff registered')
                      : t('Geen personeelsleden geregistreerd', 'No staff members registered')}
                </h3>
                <p className="text-xs text-slate-500 font-semibold max-w-md mx-auto">
                  {isKitchenMode || effectiveTeamDept === 'keuken'
                    ? t('Er staan nog geen keukenmedewerkers in het systeem. Klik hieronder om een keukenmedewerker toe te voegen.', 'There are no kitchen staff members yet. Click below to add kitchen staff.')
                    : t('Er zijn momenteel geen medewerkers in het systeem. Klik hieronder op "Teamlid Toevoegen" of importeer via Excel.', 'There are currently no staff members in the system. Click below to add staff or import via Excel.')}
                </p>
                <div className="pt-2 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setNewEmp(prev => ({
                        ...prev,
                        department: isKitchenMode ? 'keuken' : (effectiveTeamDept === 'keuken' ? 'keuken' : 'zaal')
                      }));
                      setShowEmployeeModal(true);
                    }}
                    className="px-4 py-2.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-md transition cursor-pointer"
                  >
                    + {isKitchenMode || effectiveTeamDept === 'keuken' ? t('Keukenlid Toevoegen', 'Add Kitchen Staff') : t('Teamlid Toevoegen', 'Add Team Member')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowExcelSyncModal(true)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase tracking-tight rounded-xl transition border border-slate-200 cursor-pointer"
                  >
                    📊 {t('Excel Importeren', 'Import Excel')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        );
      })()}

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
              onClick={() => setUrenSubView('omzetprognose')}
              className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight transition cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                urenSubView === 'omzetprognose'
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <TrendingUp size={13} />
              <span>Omzetvoorspelling</span>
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
              employees={isKitchenMode ? scopedEmployees : employees}
              shifts={scopedShifts}
              workedHours={isKitchenMode ? workedHours.filter(w => w.department === 'keuken') : workedHours}
              initialWeekNumber={selectedManagerWeek}
              onSaveWorkedHours={onSaveWorkedHours}
              onDeleteWorkedHours={onDeleteWorkedHours}
            />
          ) : urenSubView === 'omzetprognose' ? (
            <ManagerRevenueForecastView
              shifts={scopedShifts}
              employees={isKitchenMode ? scopedEmployees : employees}
              initialWeekNumber={selectedManagerWeek}
              isKitchenMode={isKitchenMode}
            />
          ) : urenSubView === 'vier_weken' ? (
            <StaffWorkedHoursPast4WeeksChart
              employees={isKitchenMode ? scopedEmployees : employees}
              shifts={scopedShifts}
              workedHours={isKitchenMode ? workedHours.filter(w => w.department === 'keuken') : workedHours}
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
        const targetDept: Department = isKitchenMode || targetEmp?.department === 'keuken' ? 'keuken' : 'zaal';

        const setAllDaysStatus = (status: DayAvailability['status'], startTime?: string, endTime?: string) => {
          const isSpecial = targetWk === SPECIAL_DAYS_WEEK_NUMBER && !managerAvailIsRecurring;
          setManagerAvailDays(Array.from({ length: 7 }, (_, i) => ({
            day: i,
            status,
            startTime: status !== 'unavailable' ? (startTime || getOpenOptionLabel(i, isSpecial)) : undefined,
            endTime: status !== 'unavailable' ? (targetDept === 'keuken' ? '' : (endTime || getSluitOptionLabel(i, isSpecial))) : undefined,
            notes: ''
          })));
        };

        const setWeekendAvailable = () => {
          const isSpecial = targetWk === SPECIAL_DAYS_WEEK_NUMBER && !managerAvailIsRecurring;
          setManagerAvailDays(prev => prev.map(d => {
            // 4 = Vrijdag, 5 = Zaterdag, 6 = Zondag
            if (d.day >= 4) {
              return {
                ...d,
                status: 'available',
                startTime: targetDept === 'keuken' ? '16u00' : '16:00',
                endTime: targetDept === 'keuken' ? '' : getSluitOptionLabel(d.day, isSpecial)
              };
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
                      {sortEmployeesByFirstName(deduplicateEmployees((isKitchenMode ? scopedEmployees : employees).filter(e => e.id !== 'open_shift'))).map(emp => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.statuut} • {emp.department === 'keuken' ? t('Keuken', 'Kitchen') : t('Zaal', 'Floor')})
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
                  <div className="space-y-2">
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
                    {targetEmp?.recurringAvailability?.active && (
                      <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl px-3 py-2 text-[11px] text-indigo-950 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          🔁 <strong>{targetEmp.name}</strong> heeft <strong>Vaste Herhaling</strong> actief. Aanpassingen die je hier opslaat overschrijven direct het vaste patroon voor deze specifieke week.
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setManagerAvailIsRecurring(true);
                            loadAvailForEmployee(targetEmp, managerAvailTargetWeek, true);
                          }}
                          className="text-[10px] font-black uppercase px-2 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer shrink-0"
                        >
                          Vaste herhaling bewerken / uitzetten
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-indigo-50/70 p-3 rounded-2xl border border-indigo-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base">🔁</span>
                      <div>
                        <p className="font-extrabold text-indigo-950">Vaste wekelijkse beschikbaarheid (terugkerend patroon)</p>
                        <p className="text-[11px] text-indigo-800">Wordt automatisch toegepast op alle actieve weken. Je kan per week steeds uitzonderingen aanpassen.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <select
                        value={managerAvailFrequency}
                        onChange={(e) => setManagerAvailFrequency(e.target.value as any)}
                        className="bg-white border border-indigo-300 text-indigo-950 font-bold rounded-xl px-2.5 py-1 text-xs"
                      >
                        <option value="every_week">Elke week herhalen</option>
                        <option value="even_weeks">Om de 2 weken (Even)</option>
                        <option value="odd_weeks">Om de 2 weken (Oneven)</option>
                      </select>
                      {targetEmp?.recurringAvailability?.active && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateEmployee({
                              ...targetEmp,
                              recurringAvailability: {
                                ...targetEmp.recurringAvailability!,
                                active: false,
                                updatedAt: Date.now()
                              }
                            });
                            setManagerAvailIsRecurring(false);
                            setSixWeeksSuccessMsg(
                              t(
                                `✓ Vaste herhaling voor ${targetEmp.name} is uitgeschakeld. Je kan nu per week vrij aanpassen.`,
                                `✓ Recurring availability disabled for ${targetEmp.name}. You can now edit each week freely.`
                              )
                            );
                            setTimeout(() => setSixWeeksSuccessMsg(null), 5000);
                          }}
                          className="px-2.5 py-1 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 font-black text-[10.5px] uppercase transition cursor-pointer"
                        >
                          Uitschakelen
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Quick Preset Buttons */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase text-slate-500">Snel-knoppen:</span>
                    <button
                    type="button"
                    onClick={() => {
                      const isSpecial = targetWk === SPECIAL_DAYS_WEEK_NUMBER && !managerAvailIsRecurring;
                      setManagerAvailDays(prev => prev.map(d => {
                        const isFriSat = d.day === 4 || d.day === 5;
                        return {
                          ...d,
                          status: isFriSat ? 'available' : 'unavailable',
                          startTime: isFriSat ? (targetDept === 'keuken' ? '18u00' : '18:00') : undefined,
                          endTime: isFriSat ? (targetDept === 'keuken' ? '' : getSluitOptionLabel(d.day, isSpecial)) : undefined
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
                    onClick={() => setAllDaysStatus('available')}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10.5px] font-black uppercase transition cursor-pointer"
                  >
                    {targetDept === 'keuken' ? '✓ Alles Beschikbaar (De hele dag)' : '✓ Alles Beschikbaar (Open-Sluit)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllDaysStatus('available', targetDept === 'keuken' ? '16u00' : '16:00', targetDept === 'keuken' ? '' : '23:00')}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-300 text-[10.5px] font-black uppercase transition cursor-pointer"
                  >
                    {targetDept === 'keuken' ? '🕒 Vanaf 16u00 (Alle dagen)' : '🕒 Avonddienst (16u - 23u)'}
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
                    const isKitchenEarly15 =
                      targetDept === 'keuken' &&
                      !managerAvailIsRecurring &&
                      isKitchenEarlyCloseDay(managerAvailTargetWeek, dIdx);
                    const dayData = managerAvailDays.find(d => d.day === dIdx) || {
                      day: dIdx,
                      status: 'available' as const,
                      startTime: isKitchenEarly15 ? 'Open (10u00)' : getOpenOptionLabel(dIdx, isSpecial),
                      endTime: targetDept === 'keuken' ? (isKitchenEarly15 ? '15u00' : '') : getSluitOptionLabel(dIdx, isSpecial),
                      notes: ''
                    };
                    const dayBeginOpts = isSpecial ? getSpecialDayBeginTimes(dIdx, targetDept) : getBeginTimes(dIdx, targetDept);
                    const dayEndOpts = isSpecial ? getSpecialDayEndTimes(dIdx, dayData.startTime, false, targetDept) : getEndTimes(dIdx, dayData.startTime);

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
                              <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                                <span className="text-[11px] font-bold text-orange-700">{dInfo.shortDate}</span>
                                {isKitchenEarly15 ? (
                                  <span className="text-[8px] font-black text-rose-700 bg-rose-100 border border-rose-200 px-1 py-0.2 rounded">
                                    ⚠️ 🍳 Keuken 15u00
                                  </span>
                                ) : specialDay?.closingNote ? (
                                  <span className="text-[8px] font-black text-rose-700 bg-rose-100 px-1 py-0.2 rounded">
                                    ⚠️ {specialDay.closingNote}
                                  </span>
                                ) : null}
                              </div>
                            )}
                          </div>

                          {/* Status Options */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => updateDayField(dIdx, { 
                                status: 'available', 
                                startTime: dayData.startTime || (isKitchenEarly15 ? 'Open (10u00)' : getOpenOptionLabel(dIdx, isSpecial)), 
                                endTime: targetDept === 'keuken' ? (isKitchenEarly15 ? (dayData.endTime || '15u00') : '') : (dayData.endTime || getSluitOptionLabel(dIdx, isSpecial))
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
                                startTime: dayData.startTime || (isKitchenEarly15 ? 'Open (10u00)' : getOpenOptionLabel(dIdx, isSpecial)), 
                                endTime: targetDept === 'keuken' ? (isKitchenEarly15 ? (dayData.endTime || '15u00') : '') : (dayData.endTime || getSluitOptionLabel(dIdx, isSpecial))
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
                            <div className="space-y-1.5">
                              {targetDept === 'keuken' ? (
                                <>
                                  <div className="flex items-center gap-1 flex-wrap justify-end">
                                    {getKitchenAvailabilityFormChoices(dIdx, isSpecial, isKitchenEarly15).map(choice => {
                                      const active = normalizeAvailabilityTime(dayData.startTime, dIdx, isSpecial) === choice.value;
                                      return (
                                        <button
                                          key={choice.value}
                                          type="button"
                                          onClick={() =>
                                            updateDayField(dIdx, {
                                              startTime: choice.value,
                                              endTime: isKitchenEarly15 ? (dayData.endTime || '15u00') : ''
                                            })
                                          }
                                          className={`px-2 py-0.5 rounded-md text-[10px] font-black border transition cursor-pointer ${
                                            active
                                              ? 'bg-amber-500 text-white border-amber-600'
                                              : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                                          }`}
                                        >
                                          {isEn ? choice.enLabel : choice.nlLabel}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <div className="flex items-center justify-end gap-1.5">
                                    <input
                                      type="text"
                                      list={`mgr_avail_start_${dIdx}`}
                                      value={dayData.startTime || ''}
                                      onChange={(e) =>
                                        updateDayField(dIdx, {
                                          startTime: e.target.value,
                                          endTime: isKitchenEarly15 ? (dayData.endTime || '15u00') : ''
                                        })
                                      }
                                      placeholder={`Start (${isKitchenEarly15 ? 'Open (10u00)' : getOpenOptionLabel(dIdx, isSpecial)})`}
                                      className="w-32 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 text-center"
                                    />
                                    <datalist id={`mgr_avail_start_${dIdx}`}>
                                      {dayBeginOpts.map(opt => (
                                        <option key={opt} value={opt} />
                                      ))}
                                    </datalist>
                                    {isKitchenEarly15 && (
                                      <>
                                        <span className="text-slate-400 font-bold">-</span>
                                        <input
                                          type="text"
                                          value={dayData.endTime || ''}
                                          onChange={(e) => updateDayField(dIdx, { endTime: e.target.value })}
                                          placeholder="Tot 15u00"
                                          className="w-24 bg-rose-50 border border-rose-300 rounded-lg px-2 py-1 text-xs font-black text-rose-900 text-center"
                                        />
                                      </>
                                    )}
                                  </div>
                                </>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    list={`mgr_avail_start_${dIdx}`}
                                    value={dayData.startTime || ''}
                                    onChange={(e) => updateDayField(dIdx, { startTime: e.target.value })}
                                    placeholder={`Van (${getOpenOptionLabel(dIdx, isSpecial)})`}
                                    className="w-28 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 text-center"
                                  />
                                  <datalist id={`mgr_avail_start_${dIdx}`}>
                                    {dayBeginOpts.map(opt => (
                                      <option key={opt} value={opt} />
                                    ))}
                                  </datalist>
                                  <span className="text-slate-400 font-bold">-</span>
                                  <input
                                    type="text"
                                    list={`mgr_avail_end_${dIdx}`}
                                    value={dayData.endTime || ''}
                                    onChange={(e) => updateDayField(dIdx, { endTime: e.target.value })}
                                    placeholder={`Tot (${getSluitOptionLabel(dIdx, isSpecial)})`}
                                    className="w-28 bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 text-center"
                                  />
                                  <datalist id={`mgr_avail_end_${dIdx}`}>
                                    {dayEndOpts.map(opt => (
                                      <option key={opt} value={opt} />
                                    ))}
                                  </datalist>
                                </div>
                              )}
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
                      (targetEmp.name || '').split(' ').filter(Boolean).map(n => n[0]).join('')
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
                                {targetEmp.department === 'keuken' ? (
                                  <span>Beschikbaar: <strong>{formatShiftRangeDisplay(dAvail?.startTime || 'Open', '', lang, 'keuken')}</strong></span>
                                ) : (
                                  <span>Van: <strong>{dAvail?.startTime || 'Open'}</strong> tot <strong>{dAvail?.endTime || 'Sluit'}</strong></span>
                                )}
                              </div>
                            )}

                            {dShifts.length > 0 ? (
                              <span className="text-[11px] font-black px-2.5 py-1 rounded-xl bg-purple-100 text-purple-900 border border-purple-200">
                                📅 Shift ingepland: {dShifts.map(s => formatShiftRangeDisplay(s.startTime, s.endTime, lang, s.department || targetEmp.department || 'zaal')).join(', ')}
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

        const isKitchenShiftModal = isKitchenMode || selectedShift.department === 'keuken' || currentAssignedEmp?.department === 'keuken';

        const effectiveModalDept: Department = isKitchenShiftModal ? 'keuken' : (selectedShift.department || currentAssignedEmp?.department || 'zaal');

        const currentShiftValidation = selectedShift.employeeId && selectedShift.startTime && (isKitchenShiftModal || selectedShift.endTime) && selectedShift.day !== undefined
          ? validateMinorShift(
              currentAssignedEmp,
              { startTime: selectedShift.startTime, endTime: isKitchenShiftModal ? '' : (selectedShift.endTime || ''), day: selectedShift.day, weekNumber: modalWeekNumber, department: effectiveModalDept },
              scopedShifts.filter(s => s.weekNumber === modalWeekNumber),
              selectedShift.id,
              lang
            )
          : { valid: true, isMinor: false, age: null, shiftHours: 0, error: undefined };

        const extraConsecutiveValidation =
          currentAssignedEmp &&
          selectedShift.employeeId !== 'open_shift' &&
          selectedShift.day !== undefined
            ? validateExtraConsecutiveDays(
                currentAssignedEmp,
                { day: selectedShift.day, weekNumber: modalWeekNumber },
                shifts,
                selectedShift.id,
                lang
              )
            : { valid: true, isExtra: false, consecutiveDaysCount: 0, streakDates: [], error: undefined };

        const isShiftValid = currentShiftValidation.valid && extraConsecutiveValidation.valid;
        const hasValidationError = !isShiftValid || Boolean(shiftValidationError);
        const activeErrorMessage = !currentShiftValidation.valid
          ? currentShiftValidation.error
          : !extraConsecutiveValidation.valid
            ? extraConsecutiveValidation.error
            : shiftValidationError;
        const isExtraValidationError =
          currentShiftValidation.valid &&
          (!extraConsecutiveValidation.valid ||
            Boolean(shiftValidationError && /extra|opeenvolgende|consecutive/i.test(shiftValidationError)));

        // Urenberekening voor deze dienst & week om weeklimiet (>50u vast / >45u overig) en contractnorm (<38u vast) live te bewaken
        const otherShiftsInWeek = scopedShifts.filter(s =>
          s.employeeId === currentAssignedEmp?.id &&
          (s.weekNumber || CURRENT_WEEK_NUMBER) === modalWeekNumber &&
          s.id !== selectedShift.id
        );
        const existingWeekHours = Math.round(
          otherShiftsInWeek.reduce((sum, s) => sum + calculateShiftDurationHours(s.startTime, s.endTime, s.day, s.notes, s.weekNumber ?? modalWeekNumber, s.department || currentAssignedEmp?.department), 0) * 10
        ) / 10;
        const effectiveModalEnd = isKitchenShiftModal ? '' : (selectedShift.endTime || '01:00');
        const currentShiftDuration = calculateShiftDurationHours(
          selectedShift.startTime || (isKitchenShiftModal ? '16u00' : '17:00'),
          effectiveModalEnd,
          selectedShift.day !== undefined ? selectedShift.day : 0,
          selectedShift.notes,
          modalWeekNumber,
          effectiveModalDept
        );
        const shiftTiming = getShiftTimingDetails({
          startTime: selectedShift.startTime || (isKitchenShiftModal ? '16u00' : '17:00'),
          endTime: effectiveModalEnd,
          day: selectedShift.day !== undefined ? selectedShift.day : 0,
          notes: selectedShift.notes,
          weekNumber: modalWeekNumber,
          department: effectiveModalDept
        });
        const projectedWeekHours = Math.round((existingWeekHours + currentShiftDuration) * 10) / 10;
        const projectedCompliance = checkWeeklyHoursCompliance(currentAssignedEmp, projectedWeekHours, lang, {
          ignoreMaxWeeklyLimit: isKitchenShiftModal,
          department: effectiveModalDept
        });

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
              {isSelectedEmpMissingDob && !isKitchenShiftModal && (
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

              {isSelectedEmpMinor && !isKitchenShiftModal && (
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
                    <p className="font-black text-red-700 uppercase tracking-tight">
                      {isExtraValidationError
                        ? t('Foutmelding: Extra-statuut (Max. 2 Dagen op Rij)', 'Error: Extra Status (Max 2 Consecutive Days)')
                        : t('Wettelijke Arbeidsbeperking (-18 Jaar)', 'Legal Labor Restriction (-18 Years)')}
                    </p>
                    <p className="text-[11px] font-bold text-red-800 mt-0.5">{activeErrorMessage}</p>
                  </div>
                </div>
              )}

              {currentAssignedEmp && isExtraEmployee(currentAssignedEmp) && extraConsecutiveValidation.valid && extraConsecutiveValidation.consecutiveDaysCount === 2 && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-2.5 text-[11px] text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="font-semibold">
                    {t(
                      `Let op (Extra): Met deze shift staat ${currentAssignedEmp.name} op 2 opeenvolgende dagen (${extraConsecutiveValidation.streakDates.join(', ')}). Een 3e dag op rij is niet toegestaan.`,
                      `Note (Extra): With this shift ${currentAssignedEmp.name} is at 2 consecutive days (${extraConsecutiveValidation.streakDates.join(', ')}). A 3rd consecutive day is not allowed.`
                    )}
                  </p>
                </div>
              )}

              {/* Visuele Waarschuwing Weeklimiet overschreden in Dienstvenster */}
              {currentAssignedEmp && projectedCompliance.isOvertime && (
                <div className="bg-rose-50 border-2 border-rose-400 rounded-2xl p-3 text-xs text-rose-950 flex items-start gap-2.5 shadow-xs animate-in fade-in">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-rose-700 uppercase tracking-tight flex items-center gap-1.5">
                      <span>⚠️ Weeklimiet Waarschuwing: &gt; {projectedCompliance.maxWeeklyLimit} uur in Week {modalWeekNumber}</span>
                    </p>
                    <p className="text-[11px] font-bold text-rose-900 mt-0.5">
                      Met deze dienst ({currentShiftDuration}u) heeft <strong>{currentAssignedEmp.name}</strong> in totaal <strong>{projectedWeekHours} uur</strong> ingepland in Week {modalWeekNumber} (reeds {existingWeekHours}u ingepland). Dit overschrijdt de maximale weekgrens van {projectedCompliance.maxWeeklyLimit}u (+{projectedCompliance.excessHours}u te veel)!
                    </p>
                  </div>
                </div>
              )}

              {/* Visuele Waarschuwing Vaste Kracht Onder Contractnorm (< 38 uur) in Dienstvenster */}
              {currentAssignedEmp && projectedCompliance.isVastUnderhours && (
                <div className="bg-amber-50 border-2 border-amber-400 rounded-2xl p-3 text-xs text-amber-950 flex items-start gap-2.5 shadow-xs animate-in fade-in">
                  <CircleAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-amber-850 uppercase tracking-tight flex items-center gap-1.5">
                      <span>⚠️ Vaste Medewerker: Onder {VAST_CONTRACT_WEEKLY_HOURS} uur Contractnorm</span>
                    </p>
                    <p className="text-[11px] font-bold text-amber-900 mt-0.5">
                      <strong>{currentAssignedEmp.name}</strong> heeft een vast contract ({VAST_CONTRACT_WEEKLY_HOURS}u/week + wettelijk contingent overuren). Na deze dienst ({currentShiftDuration}u) staat het weektotaal op <strong>{projectedWeekHours} uur</strong> in Week {modalWeekNumber} (tekort van {projectedCompliance.shortageHours}u t.o.v. {VAST_CONTRACT_WEEKLY_HOURS}u).
                    </p>
                  </div>
                </div>
              )}

              {/* Vaste Kracht Op Contractnorm (38u) of binnen Wettelijk Contingent Overuren (tot 50u/week, 360u/jaar) */}
              {currentAssignedEmp && projectedCompliance.isVastOptimal && (
                <div className={`rounded-2xl p-2.5 text-xs flex items-center gap-2 border ${
                  projectedCompliance.isWithinOvertimeQuota
                    ? 'bg-sky-50 border-sky-300 text-sky-950'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                }`}>
                  <Check className={`w-4 h-4 shrink-0 stroke-[3] ${projectedCompliance.isWithinOvertimeQuota ? 'text-sky-600' : 'text-emerald-600'}`} />
                  <span className="font-bold text-[11px]">
                    {projectedCompliance.isWithinOvertimeQuota ? (
                      isKitchenShiftModal ? (
                        <>
                          ✓ <strong>{currentAssignedEmp.name}</strong> zit op <strong>{projectedWeekHours} uur</strong> ({VAST_CONTRACT_WEEKLY_HOURS}u vast contract + <strong>{projectedCompliance.overtimeQuotaHours}u</strong> extra — geen maximumuren in de keukenplanner).
                        </>
                      ) : (
                        <>
                          ✓ <strong>{currentAssignedEmp.name}</strong> zit op <strong>{projectedWeekHours} uur</strong> ({VAST_CONTRACT_WEEKLY_HOURS}u vast contract + <strong>{projectedCompliance.overtimeQuotaHours}u</strong> uit het wettelijk contingent overuren van {HORECA_LEGAL_OVERTIME_YEARLY_QUOTA}u/jaar, max {HORECA_LEGAL_MAX_WEEKLY_HOURS}u/week).
                        </>
                      )
                    ) : (
                      <>
                        ✓ <strong>{currentAssignedEmp.name}</strong> zit met deze dienst precies op het vast contract van <strong>{VAST_CONTRACT_WEEKLY_HOURS} uur/week</strong>.
                      </>
                    )}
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
                      const isOpen = Boolean(selectedShift.isOpenShift || selectedShift.employeeId === 'open_shift');
                      const nextEarlyCloseKitchen =
                        isKitchenShiftModal && isKitchenEarlyCloseDay(newWeek, currentDayIndex);
                      setSelectedShift({
                        ...selectedShift,
                        weekNumber: newWeek,
                        ...(nextEarlyCloseKitchen && !selectedShift.endTime ? { endTime: '15u00' } : {}),
                        ...(selectedShift.isNew && !isOpen ? { status: getDefaultNewShiftStatus(newWeek) } : {})
                      });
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
                    isKitchenMode ? scopedEmployees : employees,
                    scopedShifts,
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
                          const cWeekHours = calculateEmployeeWeeklyHours(
                            cEmp.id,
                            modalWeekNumber,
                            isKitchenMode ? scopedShifts : shifts,
                            cEmp.department
                          );
                          return (
                            <button
                              key={c.employeeId}
                              type="button"
                              onClick={() => {
                                const nextDept = c.previousShift.department || (cEmp.department === 'keuken' ? 'keuken' : 'zaal');
                                const nextEarlyCloseKitchen =
                                  nextDept === 'keuken' && isKitchenEarlyCloseDay(modalWeekNumber, currentDayIndex);
                                setSelectedShift({
                                  ...selectedShift,
                                  employeeId: c.employeeId,
                                  department: nextDept,
                                  startTime: c.previousShift.startTime,
                                  endTime:
                                    nextDept === 'keuken'
                                      ? (nextEarlyCloseKitchen ? '15u00' : (c.previousShift.endTime || ''))
                                      : c.previousShift.endTime,
                                  role: c.previousShift.role || selectedShift.role,
                                  notes: c.previousShift.notes ? `${c.previousShift.notes} (Continuïteit W${c.previousWeekNumber})` : `Continuïteit uit Week ${c.previousWeekNumber}`
                                });
                              }}
                              className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-black transition cursor-pointer flex items-center gap-1.5 border shadow-2xs ${
                                isSelected 
                                  ? 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-300' 
                                  : 'bg-white hover:bg-indigo-100 text-indigo-950 border-indigo-200'
                              }`}
                              title={`Vorige week (W${c.previousWeekNumber}): ${formatShiftRangeDisplay(c.previousShift.startTime, c.previousShift.endTime, lang, c.previousShift.department || cEmp.department || (isKitchenMode ? 'keuken' : 'zaal'))} • Al ingepland in W${modalWeekNumber}: ${cWeekHours}${hoursUnit}. Klik om direct ${cEmp.name} te selecteren!`}
                            >
                              <Repeat size={11} className={isSelected ? 'text-white' : 'text-indigo-600'} />
                              <span>{cEmp.name}</span>
                              <span className="text-[9.5px] font-bold opacity-85 tabular-nums">({cWeekHours}{hoursUnit}/wk · {formatShiftRangeDisplay(c.previousShift.startTime, c.previousShift.endTime, lang, c.previousShift.department || cEmp.department || (isKitchenMode ? 'keuken' : 'zaal'))})</span>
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
                          const nextDept = isKitchenMode ? 'keuken' : (emp?.department || selectedShift.department || 'zaal');
                          const nextEarlyCloseKitchen =
                            nextDept === 'keuken' && isKitchenEarlyCloseDay(modalWeekNumber, currentDayIndex);
                          setSelectedShift({ 
                            ...selectedShift, 
                            employeeId: empId,
                            isOpenShift: false,
                            notes: stripOpenShiftPromoNote(selectedShift.notes),
                            department: nextDept,
                            endTime:
                              nextDept === 'keuken'
                                ? (nextEarlyCloseKitchen ? (selectedShift.endTime || '15u00') : (selectedShift.endTime || ''))
                                : (selectedShift.endTime || '23:00')
                          });
                        }
                      }}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="" disabled>Kies medewerker...</option>
                      <option value="open_shift" className="font-black text-amber-900 bg-amber-100">
                        📢 OPEN DIENST (Zelf inplannen door medewerkers)
                      </option>
                      {isKitchenMode ? (
                        sortEmployeesByFirstName(scopedEmployees).map(e => {
                          const isContinuityCandidate = getDayContinuityCandidates(
                            currentDayIndex,
                            modalWeekNumber,
                            [e],
                            scopedShifts,
                            availabilities
                          ).length > 0;
                          const eWkHours = calculateEmployeeWeeklyHours(e.id, modalWeekNumber, scopedShifts, e.department);
                          const hoursLabel = e.statuut === 'Vast' ? `${eWkHours}/${VAST_CONTRACT_WEEKLY_HOURS}${hoursUnit}` : `${eWkHours}${hoursUnit}/wk`;
                          return (
                            <option key={e.id} value={e.id}>
                              {isContinuityCandidate ? '🔁 ' : ''}{e.name} — {hoursLabel} ({e.statuut}{isContinuityCandidate ? ' • CONTINUÏTEIT' : ''}{e.birthDate && calculateAge(e.birthDate) ? ` - ${calculateAge(e.birthDate)}j` : ''})
                            </option>
                          );
                        })
                      ) : (
                        <>
                          <optgroup label={`🍽️ ${t('Afdeling Zaal', 'Floor Department')}`}>
                            {sortEmployeesByFirstName(deduplicateEmployees(employees).filter(e => e.id !== 'open_shift' && getEmployeeDepartment(e) === 'zaal')).map(e => {
                              const isContinuityCandidate = getDayContinuityCandidates(
                                currentDayIndex,
                                modalWeekNumber,
                                [e],
                                scopedShifts,
                                availabilities
                              ).length > 0;
                              const eWkHours = calculateEmployeeWeeklyHours(e.id, modalWeekNumber, shifts, e.department);
                              const hoursLabel = e.statuut === 'Vast' ? `${eWkHours}/${VAST_CONTRACT_WEEKLY_HOURS}${hoursUnit}` : `${eWkHours}${hoursUnit}/wk`;
                              return (
                                <option key={e.id} value={e.id}>
                                  {isContinuityCandidate ? '🔁 ' : ''}{e.name} — {hoursLabel} ({e.statuut}{isContinuityCandidate ? ' • CONTINUÏTEIT' : ''}{e.birthDate && calculateAge(e.birthDate) ? ` - ${calculateAge(e.birthDate)}j` : ''})
                                </option>
                              );
                            })}
                          </optgroup>
                          <optgroup label={`🍳 ${t('Afdeling Keuken', 'Kitchen Department')}`}>
                            {sortEmployeesByFirstName(deduplicateEmployees(employees).filter(e => e.id !== 'open_shift' && getEmployeeDepartment(e) === 'keuken')).map(e => {
                              const isContinuityCandidate = getDayContinuityCandidates(
                                currentDayIndex,
                                modalWeekNumber,
                                [e],
                                scopedShifts,
                                availabilities
                              ).length > 0;
                              const eWkHours = calculateEmployeeWeeklyHours(e.id, modalWeekNumber, shifts, e.department);
                              const hoursLabel = e.statuut === 'Vast' ? `${eWkHours}/${VAST_CONTRACT_WEEKLY_HOURS}${hoursUnit}` : `${eWkHours}${hoursUnit}/wk`;
                              return (
                                <option key={e.id} value={e.id}>
                                  {isContinuityCandidate ? '🔁 ' : ''}{e.name} — {hoursLabel} ({e.statuut}{isContinuityCandidate ? ' • CONTINUÏTEIT' : ''}{e.birthDate && calculateAge(e.birthDate) ? ` - ${calculateAge(e.birthDate)}j` : ''})
                                </option>
                              );
                            })}
                          </optgroup>
                        </>
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">{t('Afdeling', 'Department')}</label>
                    {isKitchenMode ? (
                      <div className="w-full bg-amber-50 border border-amber-200 text-amber-950 rounded-xl px-3 py-2 text-xs font-black">
                        🍳 {t('Keuken (IDM Keuken)', 'Kitchen (IDM Kitchen)')}
                      </div>
                    ) : (
                      <select
                        required
                        value={selectedShift.department || 'zaal'}
                        onChange={(e) => {
                          const nextDept = e.target.value as Department;
                          const nextEarlyCloseKitchen =
                            nextDept === 'keuken' && isKitchenEarlyCloseDay(modalWeekNumber, currentDayIndex);
                          setSelectedShift({
                            ...selectedShift,
                            department: nextDept,
                            endTime:
                              nextDept === 'keuken'
                                ? (nextEarlyCloseKitchen ? '15u00' : '')
                                : (selectedShift.endTime || '23:00')
                          });
                        }}
                        className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                      >
                        <option value="zaal">🍽️ Zaal (IDM Zaal)</option>
                        <option value="keuken">🍳 Keuken (IDM Keuken)</option>
                      </select>
                    )}
                  </div>
                </div>

                {(() => {
                  const chosenEmp = selectedShift.employeeId && selectedShift.employeeId !== 'open_shift'
                    ? employees.find(x => x.id === selectedShift.employeeId)
                    : null;
                  if (!chosenEmp || chosenEmp.department !== 'keuken') return null;
                  const tasks = sanitizeKitchenTasks(chosenEmp.kitchenTasks);
                  if (tasks.length === 0) return null;
                  return (
                    <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase text-amber-950 flex items-center gap-1">
                        <EyeOff size={11} className="text-slate-600" />
                        <span>{t('Keukentaken (alleen beheerder):', 'Kitchen tasks (manager only):')}</span>
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {tasks.map(task => {
                          const opt = getKitchenTaskOption(task);
                          return (
                            <span
                              key={task}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-black border ${opt?.badgeClass || 'bg-amber-100 text-amber-900 border-amber-300'}`}
                            >
                              <span>{opt?.emoji}</span>
                              <span>{getKitchenTaskLabel(task, lang)}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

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
                        notes: nextOpen ? selectedShift.notes : stripOpenShiftPromoNote(selectedShift.notes),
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
                    startTime: selectedShift.startTime || (isKitchenShiftModal ? '16u00' : '12:00'),
                    endTime: isKitchenShiftModal ? '' : (selectedShift.endTime || '20:00'),
                    department: isKitchenMode ? 'keuken' : (selectedShift.department || 'zaal'),
                    acknowledged: false,
                    status: 'published'
                  };
                  const eligibleStaff = findAvailableUnscheduledStaffForShift(
                    candidateShift,
                    isKitchenMode ? scopedEmployees : employees,
                    scopedShifts,
                    availabilities
                  );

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
                        const nextDay = parseInt(e.target.value);
                        setShiftValidationError(null);
                        const nextEarlyCloseKitchen =
                          isKitchenShiftModal && isKitchenEarlyCloseDay(modalWeekNumber, nextDay);
                        setSelectedShift({
                          ...selectedShift,
                          day: nextDay,
                          ...(nextEarlyCloseKitchen && !selectedShift.endTime ? { endTime: '15u00' } : {})
                        });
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
                    <label className="text-xs font-bold text-slate-600">{t('Dienststatus', 'Shift Status')}</label>
                    <select
                      required
                      value={selectedShift.status || 'draft'}
                      onChange={(e) => setSelectedShift({ ...selectedShift, status: e.target.value as any })}
                      className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="draft">{t('Ontwerp (Geheim)', 'Draft (Hidden)')}</option>
                      <option value="published">{t('Gepubliceerd (Zichtbaar)', 'Published (Visible)')}</option>
                    </select>
                    {isWeekAlreadyPublished(modalWeekNumber) && (
                      selectedShift.status === 'published' ? (
                        <p className="text-[10px] font-bold text-emerald-700 leading-tight pt-0.5">
                          ✓ {t(`Week ${modalWeekNumber} is al gepubliceerd — direct zichtbaar`, `Week ${modalWeekNumber} is already published — visible immediately`)}
                        </p>
                      ) : (
                        <p className="text-[10px] font-bold text-amber-700 leading-tight pt-0.5">
                          ⚠️ {t('Let op: als Ontwerp blijft deze dienst verborgen voor de medewerker', 'Note: as Draft this shift stays hidden from staff')}
                        </p>
                      )
                    )}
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
                              const isEarlyCloseKitchen =
                                isKitchenShiftModal && isKitchenEarlyCloseDay(modalWeekNumber, currentDayIndex);
                              setSelectedShift({
                                ...selectedShift,
                                startTime: dayAvailInfo.startTime || (isEarlyCloseKitchen ? 'Open (10u00)' : 'Open'),
                                endTime: isKitchenShiftModal
                                  ? (dayAvailInfo.endTime || (isEarlyCloseKitchen ? '15u00' : ''))
                                  : (dayAvailInfo.endTime || 'Sluit')
                              });
                            }}
                            className="text-[10px] font-black uppercase bg-white hover:bg-orange-50 text-orange-700 border border-orange-300 px-2 py-1 rounded-lg shadow-2xs transition cursor-pointer flex items-center gap-1 active:scale-95"
                            title="Klik om de opgegeven uren direct in te vullen"
                          >
                            <Zap size={11} className="fill-orange-500 text-orange-500" />
                            <span>Neem uren over ({formatShiftRangeDisplay(dayAvailInfo.startTime || 'Open', dayAvailInfo.endTime || 'Sluit', lang, isKitchenShiftModal ? 'keuken' : 'zaal')})</span>
                          </button>
                        )}
                      </div>

                      {(isPreferred || isAvail) && (
                        <div className="flex items-center gap-2 text-[11px] font-bold text-slate-800">
                          <Clock size={12} className="text-orange-600 shrink-0" />
                          <span>Opgegeven uren: <strong className="text-orange-950 bg-white/90 px-1.5 py-0.5 rounded border border-orange-200">{formatShiftRangeDisplay(dayAvailInfo.startTime || 'Open', dayAvailInfo.endTime || 'Sluit', lang, isKitchenShiftModal ? 'keuken' : 'zaal')}</strong></span>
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

                {isKitchenShiftModal && isKitchenEarlyCloseDay(modalWeekNumber, currentDayIndex) && (
                  <div className="p-3 rounded-2xl bg-rose-50 border-2 border-rose-300 text-rose-950 flex items-center justify-between gap-3 text-xs shadow-2xs">
                    <div className="flex items-center gap-2">
                      <span className="text-base">🍳</span>
                      <div>
                        <p className="font-black text-rose-900">
                          {t(
                            '⚠️ 24/12 & 31/12: Keuken sluit stipt om 15u00',
                            '⚠️ 24/12 & 31/12: Kitchen closes promptly at 15:00'
                          )}
                        </p>
                        <p className="text-[11px] text-rose-800 font-medium">
                          {t(
                            'Duid hieronder 15u00 (of een ander einduur) aan als eindtijd voor deze keukendienst.',
                            'Select 15:00 (or another end time) below for this kitchen shift.'
                          )}
                        </p>
                      </div>
                    </div>
                    {selectedShift.endTime !== '15u00' && (
                      <button
                        type="button"
                        onClick={() => setSelectedShift({ ...selectedShift, endTime: '15u00' })}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-[10.5px] uppercase shrink-0 cursor-pointer transition"
                      >
                        {t('Zet op 15u00', 'Set to 15:00')}
                      </button>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(() => {
                    const isSpecialModalWeek = modalWeekNumber === SPECIAL_DAYS_WEEK_NUMBER;
                    const isEarlyCloseKitchenDay =
                      isKitchenShiftModal && isKitchenEarlyCloseDay(modalWeekNumber, currentDayIndex);
                    const isHolidayOrSundayModal = currentDayIndex === 6 || (isSpecialModalWeek && currentDayIndex !== 6);
                    const modalSluitLabel = getSluitOptionLabel(currentDayIndex, isSpecialModalWeek);
                    const kitchenStartChoices = isKitchenShiftModal
                      ? getKitchenAvailabilityFormChoices(currentDayIndex, isSpecialModalWeek, isEarlyCloseKitchenDay)
                      : [];
                    const normalizedModalStart = normalizeAvailabilityTime(selectedShift.startTime, currentDayIndex, isSpecialModalWeek);
                    const quickStartTimes = isHolidayOrSundayModal
                      ? ['Open (10u00)', '9u30', '10u00', '15u30', '16u00', '16u30', '17u00']
                      : ['Open (11u30)', '11u00', '11u30', '15u30', '16u00', '16u30', '17u00'];
                    const kitchenQuickEndTimes = isEarlyCloseKitchenDay
                      ? getKitchenEarlyCloseEndTimes()
                      : ['15u00', '18u00', '22u00'];
                    const quickEndTimes = isSelectedEmpMinor
                      ? ['18u00', '20u00', '21u00', '22u00', '23u00']
                      : (isSpecialModalWeek && (currentDayIndex === 2 || currentDayIndex === 4))
                      ? ['17u00', '16u00', '15u00']
                      : ['18u00', '23u00', '23u30', modalSluitLabel, 'Hulpsluit'];

                    return (
                      <>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-slate-600">
                            {isKitchenShiftModal ? 'Keukenshift (Begintijd)' : 'Begintijd'}
                          </label>
                          <input
                            type="text"
                            required
                            placeholder={
                              isKitchenShiftModal
                                ? (isEarlyCloseKitchenDay ? 'Bijv. Open (10u00), 10u00, 11u00, 12u00' : 'Bijv. Open (11u30), 12u00, 14u00, 16u00, 18u00')
                                : `Bijv. ${quickStartTimes[0]}, ${quickStartTimes[1]}, 16u00`
                            }
                            value={selectedShift.startTime || ''}
                            onChange={(e) => {
                              setShiftValidationError(null);
                              setSelectedShift({
                                ...selectedShift,
                                startTime: e.target.value
                              });
                            }}
                            className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                          />
                          <div className="flex flex-wrap gap-1 pt-1">
                            {isKitchenShiftModal ? (
                              kitchenStartChoices.map((choice) => {
                                const isActiveChoice =
                                  selectedShift.startTime === choice.value ||
                                  normalizedModalStart === choice.value ||
                                  (choice.isWholeDay && (selectedShift.startTime || '').toLowerCase().startsWith('open'));
                                return (
                                  <button
                                    type="button"
                                    key={choice.value}
                                    onClick={() => {
                                      setShiftValidationError(null);
                                      setSelectedShift({
                                        ...selectedShift,
                                        startTime: choice.value,
                                        ...(isEarlyCloseKitchenDay && !selectedShift.endTime ? { endTime: '15u00' } : {})
                                      });
                                    }}
                                    className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold transition cursor-pointer ${
                                      isActiveChoice
                                        ? 'bg-orange-500 text-white border-orange-600'
                                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                    }`}
                                  >
                                    {isEn ? choice.enLabel : choice.nlLabel}
                                  </button>
                                );
                              })
                            ) : (
                              quickStartTimes.map((time) => (
                                <button
                                  type="button"
                                  key={time}
                                  onClick={() => {
                                    setShiftValidationError(null);
                                    setSelectedShift({ ...selectedShift, startTime: time });
                                  }}
                                  className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold transition cursor-pointer ${
                                    selectedShift.startTime === time ||
                                    (time.startsWith('Open') && selectedShift.startTime === 'Open')
                                      ? 'bg-orange-500 text-white border-orange-600'
                                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                  }`}
                                >
                                  {time}
                                </button>
                              ))
                            )}
                          </div>
                        </div>

                        {isKitchenShiftModal ? (
                          <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-600 flex items-center justify-between gap-1">
                              <span>{t('Eindtijd keuken (optioneel)', 'Kitchen end time (optional)')}</span>
                              {isEarlyCloseKitchenDay && (
                                <span className="text-[9.5px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-200">
                                  Sluit 15u00
                                </span>
                              )}
                            </label>
                            <input
                              type="text"
                              placeholder={
                                isEarlyCloseKitchenDay
                                  ? '15u00 (Keuken sluit om 15u00)'
                                  : t('Laat leeg (normaal geen einduur) of bijv. 15u00', 'Leave empty or e.g. 15:00')
                              }
                              value={selectedShift.endTime || ''}
                              onChange={(e) => {
                                setShiftValidationError(null);
                                setSelectedShift({ ...selectedShift, endTime: e.target.value });
                              }}
                              className={`w-full rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium border ${
                                isEarlyCloseKitchenDay
                                  ? 'bg-rose-50/70 border-rose-300 text-rose-950 font-bold'
                                  : 'bg-slate-50 border-slate-200 text-slate-800'
                              }`}
                            />
                            <div className="flex flex-wrap gap-1 pt-1">
                              {kitchenQuickEndTimes.map((time) => (
                                <button
                                  type="button"
                                  key={time}
                                  onClick={() => {
                                    setShiftValidationError(null);
                                    setSelectedShift({ ...selectedShift, endTime: time });
                                  }}
                                  className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold transition cursor-pointer ${
                                    selectedShift.endTime === time
                                      ? isEarlyCloseKitchenDay && time === '15u00'
                                        ? 'bg-rose-600 text-white border-rose-700'
                                        : 'bg-indigo-600 text-white border-indigo-700'
                                      : isEarlyCloseKitchenDay && time === '15u00'
                                        ? 'bg-rose-100 text-rose-900 border-rose-300 hover:bg-rose-200 font-black'
                                        : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                  }`}
                                >
                                  {time === '15u00' && isEarlyCloseKitchenDay ? '15u00 (Sluit keuken)' : time}
                                </button>
                              ))}
                              {selectedShift.endTime && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShiftValidationError(null);
                                    setSelectedShift({ ...selectedShift, endTime: '' });
                                  }}
                                  className="text-[10px] px-1.5 py-0.5 rounded border font-semibold transition cursor-pointer bg-white text-slate-500 border-slate-200 hover:bg-slate-100"
                                >
                                  ✕ {t('Geen einduur', 'No end time')}
                                </button>
                              )}
                            </div>
                          </div>
                        ) : (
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
                              placeholder={isSelectedEmpMinor ? "Bijv. 18u00, 22u00, 23u00" : `Bijv. 18u00, ${modalSluitLabel}, Hulpsluit`}
                              value={selectedShift.endTime || ''}
                              onChange={(e) => {
                                setShiftValidationError(null);
                                setSelectedShift({ ...selectedShift, endTime: e.target.value });
                              }}
                              className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                            />
                            <div className="flex flex-wrap gap-1 pt-1">
                              {quickEndTimes.map((time) => (
                                <button
                                  type="button"
                                  key={time}
                                  onClick={() => {
                                    setShiftValidationError(null);
                                    setSelectedShift({ ...selectedShift, endTime: time });
                                  }}
                                  className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold transition cursor-pointer ${
                                    selectedShift.endTime === time ||
                                    (time.startsWith('Sluit') && selectedShift.endTime === 'Sluit')
                                      ? 'bg-indigo-600 text-white border-indigo-700'
                                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                                  }`}
                                >
                                  {time}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

                {/* Urenberekening en Sluit/Hulpsluit toelichting */}
                {isKitchenShiftModal ? (
                  <div className="p-3 rounded-2xl border bg-amber-50/80 border-amber-200 text-amber-950 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5 font-bold flex-wrap">
                        <span>🍳</span>
                        <span>Keukenshift:</span>
                        <span className="font-black text-orange-700 text-sm">
                          {formatShiftRangeDisplay(
                            selectedShift.startTime || '16u00',
                            selectedShift.endTime || '',
                            lang,
                            'keuken'
                          )}
                        </span>
                        {currentShiftDuration > 0 && (
                          <span className="font-black text-amber-900 font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded-md border border-amber-200">
                            {selectedShift.endTime ? `${currentShiftDuration} uur` : `~${currentShiftDuration} uur`}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] opacity-85 font-medium">
                        {selectedShift.endTime
                          ? t(
                              `Einduur vastgelegd op ${selectedShift.endTime} (${currentShiftDuration} uur).`,
                              `End time set to ${selectedShift.endTime} (${currentShiftDuration} hours).`
                            )
                          : isKitchenEarlyCloseDay(modalWeekNumber, currentDayIndex)
                            ? t(
                                'Op 24/12 en 31/12 sluit de keuken om 15u00 (geplande uren worden berekend tot 15u00).',
                                'On 24/12 and 31/12 the kitchen closes at 15:00 (planned hours are calculated until 15:00).'
                              )
                            : isFullDayStartTime(selectedShift.startTime)
                              ? t(
                                  "Voor 'De hele dag' in de keuken wordt ongeveer 13 uur gerekend (einduur is optioneel).",
                                  "A full day in the kitchen counts as approximately 13 hours (end time is optional)."
                                )
                              : t(
                                  'Einduur is optioneel; zonder einduur wordt gemiddeld 23u00 gerekend.',
                                  'End time is optional; without an end time an average 23:00 end is used.'
                                )}
                      </p>
                    </div>
                  </div>
                ) : (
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
                )}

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

                {/* Wijziging tijdens de week Toggle (Paarse markering op tijdlijn & PDF) */}
                <div className={`rounded-2xl p-3 border-2 space-y-1 transition-all ${
                  selectedShift.modifiedDuringWeek
                    ? 'bg-violet-50 border-violet-300'
                    : 'bg-slate-50 border-slate-200'
                }`}>
                  <label className="flex items-center justify-between cursor-pointer select-none">
                    <span className={`text-xs font-black uppercase tracking-tight flex items-center gap-1.5 ${
                      selectedShift.modifiedDuringWeek ? 'text-violet-950' : 'text-slate-700'
                    }`}>
                      <span>🔄</span>
                      <span>{t('Wijziging tijdens de week (paars op tijdlijn & PDF)', 'Mid-week change (purple on timeline & PDF)')}</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedShift.modifiedDuringWeek)}
                      onChange={(e) => setSelectedShift({
                        ...selectedShift,
                        modifiedDuringWeek: e.target.checked,
                        modifiedDuringWeekAt: e.target.checked ? (selectedShift.modifiedDuringWeekAt || Date.now()) : undefined,
                        modifiedDuringWeekSummary: e.target.checked ? (selectedShift.modifiedDuringWeekSummary || 'Gewijzigd tijdens week') : undefined
                      })}
                      className="w-4 h-4 text-violet-600 rounded focus:ring-violet-500 cursor-pointer"
                    />
                  </label>
                  <p className="text-[10.5px] text-slate-600 font-medium leading-snug">
                    {selectedShift.modifiedDuringWeek
                      ? (selectedShift.modifiedDuringWeekSummary
                          ? `${t('Gemarkeerd als weekwijziging:', 'Marked as mid-week change:')} ${selectedShift.modifiedDuringWeekSummary}`
                          : t('Deze shift kleurt paars in de tijdlijn en op het PDF-printoverzicht.', 'This shift is highlighted in purple on the timeline and PDF print.'))
                      : t('Wordt automatisch aangevinkt bij aanpassingen tijdens een lopende week. Je kan dit ook handmatig aan- of uitzetten.', 'Automatically enabled for edits during a running week. You can also toggle it manually.')}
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
                            const modalDept: Department = (selectedShift.department || currentAssignedEmp.department) === 'keuken' ? 'keuken' : 'zaal';
                            const deptLabel = modalDept === 'keuken' ? 'Keuken' : 'Zaal';
                            const raw = currentAssignedEmp.phone.replace(/[^0-9]/g, '');
                            const intlP = (raw.startsWith('0') && raw.length === 10) ? '32' + raw.substring(1) : raw;
                            const waRange = formatShiftRangeDisplay(selectedShift.startTime || '', selectedShift.endTime || '', lang, modalDept);
                            const waMsg = encodeURIComponent(
                              `Hallo ${currentAssignedEmp.name}! 👋\n\nHerinnering voor je shift:\n📅 ${dayName} ${dayInfo.shortDate}\n⏰ ${waRange} (${deptLabel})\n\nGelieve je aanwezigheid tijdig te bevestigen in het personeelsportaal. Tot dan!\n\nGroeten,\nHans`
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
                    disabled={!isShiftValid}
                    className={`flex-1 py-2.5 text-white text-xs font-semibold rounded-xl shadow-sm transition ${
                      !isShiftValid
                        ? 'bg-slate-400 cursor-not-allowed opacity-60'
                        : 'bg-indigo-600 hover:bg-indigo-700 cursor-pointer'
                    }`}
                    title={!isShiftValid ? (activeErrorMessage || t('Dienst kan niet worden opgeslagen', 'Shift cannot be saved')) : 'Dienst opslaan'}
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
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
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
                    onChange={(e) => {
                      const nextDept = e.target.value as Department;
                      setNewEmp({
                        ...newEmp,
                        department: nextDept,
                        kitchenTasks: nextDept === 'keuken' ? newEmp.kitchenTasks : []
                      });
                    }}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold cursor-pointer"
                  >
                    <option value="zaal">🍽️ Zaal (IDM Zaal)</option>
                    <option value="keuken">🍳 Keuken (IDM Keuken)</option>
                  </select>
                </div>

                {(newEmp.department || (isKitchenMode ? 'keuken' : 'zaal')) === 'keuken' && (
                  <div className="space-y-2 bg-amber-50/80 border border-amber-200 rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-amber-950 uppercase tracking-tight flex items-center gap-1.5">
                        <UtensilsCrossed size={13} className="text-amber-700" />
                        <span>{t('Keukentaken (meerdere mogelijk)', 'Kitchen Tasks (multi-select)')}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-md bg-slate-800 text-white">
                        <EyeOff size={10} />
                        <span>{t('Verborgen voor personeel', 'Hidden from staff')}</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {KITCHEN_TASK_OPTIONS.map(opt => {
                        const checked = newEmp.kitchenTasks.includes(opt.value);
                        return (
                          <label
                            key={opt.value}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-black cursor-pointer transition select-none ${
                              checked
                                ? opt.selectedClass
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setNewEmp(prev => ({
                                  ...prev,
                                  kitchenTasks: toggleKitchenTaskInList(prev.kitchenTasks, opt.value)
                                }))
                              }
                              className="w-3.5 h-3.5 accent-amber-600 rounded cursor-pointer"
                            />
                            <span>{opt.emoji}</span>
                            <span>{lang === 'en' ? opt.labelEn : opt.labelNl}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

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

                {/* Laatst ingeplande dag (optioneel zelf invullen) */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                    <CalendarIcon size={13} className="text-indigo-600" />
                    <span>Laatst ingeplande dag (optioneel)</span>
                  </label>
                  <input
                    type="date"
                    value={newEmp.manualLastScheduledDate || ''}
                    onChange={(e) => setNewEmp({ ...newEmp, manualLastScheduledDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  />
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
                    onChange={(e) => setNewEmp({ ...newEmp, role: e.target.value as 'medewerker' | 'beheerder' | 'planning_kijker' })}
                    className="w-full bg-white border border-slate-300 text-slate-850 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                  >
                    <option value="medewerker">Medewerker (Toegang tot Personeelsportaal)</option>
                    <option value="planning_kijker">Alleen planning (Zaal &amp; Keuken bekijken)</option>
                    <option value="beheerder">👑 Beheerder (Volledige toegang tot Beheerdersdashboard)</option>
                  </select>
                  <p className="text-[10px] text-slate-600 leading-tight">
                    {newEmp.role === 'beheerder' 
                      ? '👑 Deze beheerder kan inloggen in het Beheerdersdashboard met zijn/haar naam of e-mail en pincode.'
                      : newEmp.role === 'planning_kijker'
                        ? 'Alleen-lezen account: ziet uitsluitend een eenvoudige planning per dag voor Zaal en/of Keuken.'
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
        employees={isKitchenMode ? scopedEmployees : employees}
        shifts={scopedShifts}
        weekNumber={selectedManagerWeek}
        availableWeeks={activeWeeks.map(w => w.weekNumber)}
        availabilities={availabilities}
        appSettings={appSettings}
        initialDepartment={isKitchenMode ? 'keuken' : 'all'}
        onMarkNotified={(ids, type) => {
          if (onMarkNotified) {
            onMarkNotified(ids, type);
          }
        }}
        onPostNotice={(notice) => {
          if (onAddNotice) {
            onAddNotice({
              ...notice,
              department: isKitchenMode ? 'keuken' : notice.department
            });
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
        shifts={scopedShifts}
        employees={isKitchenMode ? scopedEmployees : employees}
        isKitchenMode={isKitchenMode || planningActiveDept === 'keuken'}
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
              department: isKitchenMode ? 'keuken' : 'all',
              author: isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)'
            });
          }
        }}
        onOpenPrintModal={() => setShowSchedulePrintModal(true)}
        onOpenSendOpenShifts={(week) => {
          setSendTargetWeek(week);
          setOpenShiftsModalDept(isKitchenMode ? 'keuken' : (planningActiveDept || 'alles'));
          setShowSendWeekScheduleModal(false);
          setShowSendOpenShiftsModal(true);
        }}
      />

      {/* Modal: Overzicht van Open Shiften verzenden naar personeel */}
      <SendOpenShiftsModal
        isOpen={showSendOpenShiftsModal}
        onClose={() => setShowSendOpenShiftsModal(false)}
        shifts={scopedShifts}
        employees={isKitchenMode ? scopedEmployees : employees}
        activeWeeks={activeWeeks}
        initialWeek={selectedManagerWeek}
        initialDepartment={openShiftsModalDept}
        isKitchenMode={isKitchenMode}
        lang={lang}
        onPostNotice={(title, content, category, department) => {
          if (onAddNotice) {
            onAddNotice({
              title,
              content,
              category,
              department: isKitchenMode ? 'keuken' : department,
              author: isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)'
            });
          }
        }}
        onPublishDraftOpenShifts={(weekNumbers, department) => {
          weekNumbers.forEach(wk => {
            onPublishAllDrafts(wk, department);
          });
        }}
      />

      {/* Modal: Opvolging Beschikbaarheden & Shift-bevestigingen */}
      <ManagerFollowUpModal
        isOpen={showFollowUpModal}
        onClose={() => setShowFollowUpModal(false)}
        initialTab={followUpInitialTab}
        selectedWeek={selectedManagerWeek}
        nextOpenAvailWeek={
          activeWeeks.find(
            w =>
              w.weekNumber !== SPECIAL_DAYS_WEEK_NUMBER &&
              !isWeekAvailabilityLocked(w.weekNumber, CURRENT_WEEK_NUMBER, appSettings)
          )?.weekNumber ?? null
        }
        activeWeeks={activeWeeks}
        employees={isKitchenMode ? scopedEmployees : employees}
        shifts={scopedShifts}
        availabilities={availabilities}
        appSettings={appSettings}
        initialDepartment={isKitchenMode ? 'keuken' : (planningActiveDept || 'alles')}
        isKitchenMode={isKitchenMode}
        lang={lang}
        onOpenEnterAvailability={(emp, wk) => {
          setShowFollowUpModal(false);
          handleOpenEnterAvailabilityModal(emp, wk, false);
        }}
        onConfirmShifts={(shiftIds) => {
          const managerLabel = isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)';
          shiftIds.forEach(id => {
            if (onAcknowledgeShift) {
              onAcknowledgeShift(id, true, managerLabel);
            } else {
              const target = shifts.find(s => s.id === id);
              if (target) {
                onUpdateShift({
                  ...target,
                  acknowledged: true,
                  acknowledgedBy: managerLabel,
                  acknowledgedAt: Date.now()
                });
              }
            }
          });
          setSixWeeksSuccessMsg(
            t(
              `✓ ${shiftIds.length} dienst(en) gemarkeerd als bevestigd.`,
              `✓ Marked ${shiftIds.length} shift(s) as confirmed.`
            )
          );
          setTimeout(() => setSixWeeksSuccessMsg(null), 4000);
        }}
        onRemindShifts={handleSendBatchReminders}
        onPostNotice={(title, content, category, department) => {
          if (onAddNotice) {
            onAddNotice({
              title,
              content,
              category,
              department: isKitchenMode ? 'keuken' : department,
              author: isEn ? 'Hans Stevens (Manager)' : 'Hans Stevens (Beheerder)'
            });
          }
        }}
      />

      {/* Cloud Backup & Archief Modal */}
      <BackupManagerModal
        isOpen={showBackupModal}
        onClose={() => setShowBackupModal(false)}
        currentWeek={selectedManagerWeek}
        shifts={scopedShifts}
        employees={isKitchenMode ? scopedEmployees : employees}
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
                    {isKitchenMode ? (
                      <span><strong>Vast personeel (Keuken):</strong> 38u/week basiscontract zonder maximumuren-limiet in de keukenplanner</span>
                    ) : (
                      <span><strong>Vast personeel:</strong> 38u/week basiscontract + wettelijk contingent overuren (360u/jaar PC 302, max 50u/week voor Zaal; geen max in Keuken)</span>
                    )}
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500 font-black">✓</span>
                    {isKitchenMode ? (
                      <span><strong>Overig personeel (Keuken):</strong> Flexi, Student &amp; Extra op basis van beschikbaarheid zonder maximumuren</span>
                    ) : (
                      <span><strong>Overig personeel:</strong> Flexi, Student &amp; Extra op basis van beschikbaarheid (max 45u/week voor Zaal; geen max in Keuken)</span>
                    )}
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
                      const weekShifts = scopedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === wk);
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
                            {isKitchenMode ? (
                              <span className="text-amber-700">{keukenCount} {t('Keuken', 'Kitchen')}</span>
                            ) : (
                              <>
                                <span className="text-orange-600">{zaalCount} Zaal</span>
                                <span className="mx-1">•</span>
                                <span className="text-amber-700">{keukenCount} Keuken</span>
                              </>
                            )}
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
                    Slimme Planning Genereren {planningActiveDept === 'keuken' ? '(🍳 Keuken)' : planningActiveDept === 'zaal' ? '(🍽️ Zaal)' : ''}
                  </h3>
                  <p className="text-xs text-orange-600 font-bold uppercase tracking-wider">
                    Week {autoPlanWeek} • {planningActiveDept === 'keuken' ? 'Alleen Afdeling Keuken' : planningActiveDept === 'zaal' ? 'Alleen Afdeling Zaal' : 'Zaal & Keuken'}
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
                {planningActiveDept === 'keuken' ? (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                      <span><strong>Keuken:</strong> De hele dag (≈13u), vanaf 12u00, 14u00, 16u00 of 18u00 (gem. tot 23u00)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                      <span><strong>Zaalplanning blijft onaangeroerd:</strong> enkel keuken-shiften worden vernieuwd.</span>
                    </div>
                  </>
                ) : (
                  <>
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
                  </>
                )}
              </div>

              <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-2xl p-3 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Bestaande {planningActiveDept === 'keuken' ? 'keuken-' : planningActiveDept === 'zaal' ? 'zaal-' : ''}diensten voor <strong>Week {autoPlanWeek}</strong> worden overschreven door deze nieuwe ontwerp-planning.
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
        employees={isKitchenMode ? scopedEmployees : employees}
        shifts={scopedShifts}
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
        employees={isKitchenMode ? scopedEmployees : employees}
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
        employees={isKitchenMode ? scopedEmployees : employees}
        availabilities={availabilities}
        availableWeeks={AVAILABLE_WEEKS}
        defaultWeekNumber={selectedManagerWeek || autoPlanWeek}
        defaultDepartment={planningActiveDept || 'all'}
        onApplyProposal={handleApplyGeminiProposal}
      />

      {/* Canteen Schedule PDF / Print Export Modal */}
      <SchedulePrintModal
        isOpen={showSchedulePrintModal}
        onClose={() => setShowSchedulePrintModal(false)}
        employees={isKitchenMode ? scopedEmployees : employees}
        shifts={scopedShifts}
        initialWeek={selectedManagerWeek}
        initialDepartment={isKitchenMode ? 'keuken' : activeSubTab === 'keuken' ? 'keuken' : activeSubTab === 'zaal' ? 'zaal' : 'all'}
      />

      {/* Voorlopige Planning Preview Modal (Concept bekijken vóór publicatie) */}
      <PreliminarySchedulePreviewModal
        isOpen={showPreliminaryPreviewModal}
        onClose={() => setShowPreliminaryPreviewModal(false)}
        weekNumber={selectedManagerWeek}
        shifts={scopedShifts}
        employees={isKitchenMode ? scopedEmployees : employees}
        initialDepartment={planningActiveDept || 'all'}
        onPublishWeek={(week) => {
          onPublishAllDrafts(week, planningActiveDept || undefined);
          const deptLabel = planningActiveDept === 'keuken' ? ' (🍳 Keuken)' : planningActiveDept === 'zaal' ? ' (🍽️ Zaal)' : '';
          setSixWeeksSuccessMsg(
            t(
              `✅ Planning Week ${week}${deptLabel} is definitief gepubliceerd! Medewerkers kunnen hun rooster nu direct inzien.`,
              `✅ Schedule Week ${week}${deptLabel} is published! Staff can now see their schedule.`
            )
          );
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
                    Week {selectedManagerWeek} ({getWeekMeta(selectedManagerWeek).dateRange}){planningActiveDept === 'keuken' ? ' • 🍳 Keuken' : planningActiveDept === 'zaal' ? ' • 🍽️ Zaal' : ''}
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
                    Planning Terugzetten naar Concept {planningActiveDept === 'keuken' ? '(🍳 Keuken)' : planningActiveDept === 'zaal' ? '(🍽️ Zaal)' : ''}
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
                Weet je zeker dat je de {planningActiveDept === 'keuken' ? 'keukenplanning' : planningActiveDept === 'zaal' ? 'zaalplanning' : 'planning'} voor <strong>Week {selectedManagerWeek}</strong> wilt terugzetten naar concept?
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
                    onUnpublishWeek(selectedManagerWeek, planningActiveDept || undefined);
                  }
                  const deptLabel = planningActiveDept === 'keuken' ? ' (🍳 Keuken)' : planningActiveDept === 'zaal' ? ' (🍽️ Zaal)' : '';
                  setShowUnpublishWeekConfirmModal(false);
                  setSixWeeksSuccessMsg(`🔒 Planning Week ${selectedManagerWeek}${deptLabel} is teruggezet naar concept en nu onzichtbaar voor medewerkers.`);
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
              {/* Department */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight">
                  {t('Afdeling', 'Department')}
                </label>
                {isKitchenMode ? (
                  <div className="w-full bg-amber-50 border-2 border-amber-200 text-amber-950 rounded-xl px-3.5 py-2 text-xs font-black">
                    🍳 {t('Enkel Keukenpersoneel', 'Kitchen Staff Only')}
                  </div>
                ) : (
                  <select
                    value={newNotice.department}
                    onChange={(e) => setNewNotice({ ...newNotice, department: e.target.value as Department | 'all' })}
                    className="w-full bg-slate-50 border-2 border-slate-200 text-slate-800 rounded-xl px-3.5 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                  >
                    <option value="all">🌐 {t('Alle afdelingen (Zaal + Keuken)', 'All Departments')}</option>
                    <option value="zaal">🍽️ {t('Enkel Zaal', 'Floor Only')}</option>
                    <option value="keuken">🍳 {t('Enkel Keuken', 'Kitchen Only')}</option>
                  </select>
                )}
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-black uppercase text-slate-600 tracking-tight flex items-center justify-between">
                  <span>{t('Categorie', 'Category')}</span>
                  <span className="text-[10px] text-slate-400 font-normal">{t('Kies type bericht', 'Choose message type')}</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { val: 'planning', label: t('Planningsupdate 📅', 'Schedule Update 📅'), color: 'border-blue-300 bg-blue-50 text-blue-800' },
                    { val: 'wijziging', label: t('Belangrijke Wijziging 🔄', 'Important Change 🔄'), color: 'border-amber-300 bg-amber-50 text-amber-800' },
                    { val: 'belangrijk', label: t('Urgent / Belangrijk ⚠️', 'Urgent / Important ⚠️'), color: 'border-red-300 bg-red-50 text-red-800' },
                    { val: 'algemeen', label: t('Algemeen 💬', 'General 💬'), color: 'border-slate-300 bg-slate-50 text-slate-800' },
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
        shifts={scopedShifts}
        employees={isKitchenMode ? scopedEmployees : employees}
        weekNumber={selectedManagerWeek}
        onSendSingleReminder={handleSendSingleShiftReminder}
        onSendBatchReminders={handleSendBatchReminders}
      />

      {/* Rooster Sjablonen & Presets Modal */}
      <ScheduleTemplateModal
        isOpen={showTemplateModal}
        onClose={() => setShowTemplateModal(false)}
        currentWeek={selectedManagerWeek}
        currentShifts={scopedShifts}
        employees={isKitchenMode ? scopedEmployees : employees}
        availabilities={availabilities}
        onApplyTemplate={handleApplyScheduleTemplate}
      />

      {/* Praktische Richtlijnen, Werkafspraken & Sluitingsprocedure Handboek Modal */}
      <StaffHandbookModal
        isOpen={showHandbookModal}
        onClose={() => setShowHandbookModal(false)}
        initialSection={handbookInitialSection}
      />

      {/* Volledige Menukaart & Drankenkaart Modal */}
      <MenuCardModal
        isOpen={showMenuModal}
        onClose={() => setShowMenuModal(false)}
      />

      {/* Globaal Overzicht Geplande Weekuren per Medewerker (vanuit elk tabblad bereikbaar) */}
      <WeeklyHoursDrawer
        isOpen={showWeeklyHoursDrawer}
        onClose={() => setShowWeeklyHoursDrawer(false)}
        employees={isKitchenMode ? scopedEmployees : employees}
        shifts={isKitchenMode ? scopedShifts : shifts}
        selectedWeek={selectedManagerWeek}
        isKitchenMode={isKitchenMode}
        initialDepartment={isKitchenMode ? 'keuken' : activeSubTab === 'keuken' ? 'keuken' : activeSubTab === 'zaal' ? 'zaal' : 'all'}
        onQuickAddShift={(empId, dayIdx) => handleOpenAddShift(empId, dayIdx)}
        onEditShift={(shift) => handleOpenEditShift(shift)}
      />

      {/* 1-Klik Weekcontrole vóór publiceren */}
      {showPrePublishModal && (
        <PrePublishCheckModal
          weekNumber={selectedManagerWeek}
          departmentFilter={planningActiveDept}
          employees={isKitchenMode ? scopedEmployees : employees}
          shifts={isKitchenMode ? scopedShifts : shifts}
          availabilities={availabilities}
          lang={lang}
          hasDraftsToPublish={loggedDraftShiftsCount > 0 || publishedShiftsCount === 0}
          onClose={() => setShowPrePublishModal(false)}
          onConfirmPublish={() => {
            const deptSuffix = planningActiveDept ? ` (${getDeptLabel(planningActiveDept, lang)})` : '';
            onPublishAllDrafts(selectedManagerWeek, planningActiveDept || undefined);
            setShowPrePublishModal(false);
            setSixWeeksSuccessMsg(
              t(
                `Planning Week ${selectedManagerWeek}${deptSuffix} is gecontroleerd en gepubliceerd.`,
                `Schedule Week ${selectedManagerWeek}${deptSuffix} has been audited and published.`
              )
            );
            setTimeout(() => setSixWeeksSuccessMsg(null), 6000);
          }}
        />
      )}

    </div>
  );
}
