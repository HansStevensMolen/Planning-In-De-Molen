import React, { useState, useEffect, useRef } from 'react';
import { 
  INITIAL_EMPLOYEES, 
  INITIAL_SHIFTS, 
  INITIAL_NOTICES, 
  INITIAL_SWAP_REQUESTS, 
  INITIAL_LOGS,
  INITIAL_AVAILABILITIES
} from './data/mockData';
import { Employee, Shift, Notice, SwapRequest, SwapCandidate, ChangeLog, EmployeeAvailability, DayAvailability, WorkedHoursEntry, ManagerWorkLogEntry, Department } from './types';
import ManagerDashboard from './components/ManagerDashboard';
import StaffPortal from './components/StaffPortal';
import ScheduleViewerPortal from './components/ScheduleViewerPortal';
import InDeMolenLogo from './components/InDeMolenLogo';
import { formatDurationCompact, getISOWeekFromDate, getLocalDateStr } from './components/ManagerAppTimeTracker';
import { 
  Sparkles, 
  History, 
  X,
  Mail,
  Phone,
  AlertTriangle,
  Share2,
  CheckCircle2,
  Database,
  Clock
} from 'lucide-react';
import { 
  saveAvailabilityToCloudAndBackup, 
  createScheduleBackupInCloud,
  saveShiftsToCloud,
  fetchShiftsFromCloud,
  fetchShiftsFromCloudWithStatus,
  subscribeToCloudShifts,
  saveEmployeesToCloud,
  fetchEmployeesFromCloud,
  fetchEmployeesFromCloudWithStatus,
  subscribeToCloudEmployees,
  saveNoticesToCloud,
  fetchNoticesFromCloud,
  subscribeToCloudNotices,
  saveSwapRequestsToCloud,
  fetchSwapRequestsFromCloud,
  subscribeToCloudSwapRequests,
  saveAllAvailabilitiesToCloud,
  fetchAllAvailabilitiesFromCloud,
  fetchAllAvailabilitiesFromCloudWithStatus,
  subscribeToCloudAllAvailabilities,
  saveLogsToCloud,
  fetchLogsFromCloud,
  formatDutchDateTime,
  saveAppSettingsToCloud,
  fetchAppSettingsFromCloud,
  subscribeToAppSettings,
  getLocalAppSettings,
  restoreFullTeamAndAvailabilitiesFromCloudArchive,
  subscribeToWriteQuotaStatus,
  resetWriteQuotaGuard,
  getLastEmployeesFetchError,
  getActiveFirebaseConfigInfo,
  saveAllWorkedHoursToCloud,
  saveWorkedHoursEntryToCloud,
  deleteWorkedHoursEntryFromCloud,
  fetchAllWorkedHoursFromCloudWithStatus,
  subscribeToCloudWorkedHours,
  saveAllManagerWorkLogsToCloud,
  saveManagerWorkLogToCloud,
  deleteManagerWorkLogFromCloud,
  fetchAllManagerWorkLogsFromCloudWithStatus,
  subscribeToManagerWorkLogs,
  getDeletedEmployeeTombstones,
  addDeletedEmployeeTombstones,
  removeDeletedEmployeeTombstones,
  mergeDeletedEmployeeTombstones,
  deleteEmployeeFromCloudStorage
} from './services/firebase';
import { AppSettings } from './types';
import { CURRENT_WEEK_NUMBER, getWeekMeta, getDayDateInfo, isSpecialDaysWeek } from './utils/weekUtils';
import { 
  sortEmployeesByFirstName, 
  deduplicateEmployees, 
  deduplicateEmployeesWithRemap,
  enrichExistingEmployeesFromDefaults,
  ensureScheduleViewerAccounts,
  filterOutDeletedEmployees,
  normalizeEmployeeName,
  remapShiftsEmployeeIds, 
  remapAvailabilitiesEmployeeIds 
} from './utils/employeeSortUtils';
import ShareTeamModal from './components/ShareTeamModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import AutoWhatsAppModal, { AutoWhatsAppModalData } from './components/AutoWhatsAppModal';
import InAppNotificationBanner from './components/InAppNotificationBanner';
import { 
  generateScheduleUpdateWhatsAppText, 
  generateNoticeWhatsAppText,
  generateShiftModificationWhatsAppText,
  isAutoWhatsAppPromptEnabled 
} from './utils/whatsappNotificationUtils';
import { 
  checkUpcomingAvailabilityReminders, 
  createAvailabilityReminderNotice, 
  createGroupAvailabilityReminderNotice 
} from './utils/availabilityReminderUtils';
import { 
  findAvailableUnscheduledStaffForShift, 
  generateFreedShiftNotices 
} from './utils/freedShiftNotificationUtils';
import { useLanguage } from './contexts/LanguageContext';
import { formatShiftRangeDisplay, getDayName, getDeptLabel, getLocalizedDayDateInfo } from './utils/i18n';
import { validateExtraConsecutiveDays } from './utils/employeeAgeUtils';
import { isKitchenRelatedNotice, resolveNoticeDepartment, pruneExpiredNotices } from './utils/noticeUtils';
import {
  canViewKitchenPlanning,
  canViewZaalSection,
  getEmployeeDepartment,
  getEnforcedAppModeForStaff,
  getShiftDepartment,
  isManagerRole,
  isPermanentZaalEmployee,
  isScheduleViewerRole
} from './utils/accessControl';
import { stripOpenShiftPromoNote, sanitizeClaimedOpenShiftNotes } from './utils/openShiftNoteUtils';
import { isTimestampDuringWeek, buildMidWeekChangeSummary } from './utils/midWeekChangeUtils';

const DAYS_OF_WEEK = [
  'Maandag',
  'Dinsdag',
  'Woensdag',
  'Donderdag',
  'Vrijdag',
  'Zaterdag',
  'Zondag'
];

const SHARED_APP_URL = typeof window !== 'undefined'
  ? (window.location.hostname.includes('ais-dev')
      ? 'https://ais-pre-ul5667s6js6jujr5uipqso-353178887524.europe-west2.run.app'
      : window.location.origin)
  : 'https://ais-pre-ul5667s6js6jujr5uipqso-353178887524.europe-west2.run.app';

export default function App() {
  const { lang, setLang, t, appMode, setAppMode } = useLanguage();

  // Load state from localStorage or fallback to defaults (never resurrect deleted staff)
  const [employees, setEmployees] = useState<Employee[]>(() => {
    const tombstones = getDeletedEmployeeTombstones();
    const saved = localStorage.getItem('cafe_employees');
    if (saved) {
      try {
        const parsed: Employee[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const withoutDeleted = filterOutDeletedEmployees(parsed, tombstones.ids, tombstones.names);
          const enriched = enrichExistingEmployeesFromDefaults(withoutDeleted, INITIAL_EMPLOYEES);
          const { employees: withViewers } = ensureScheduleViewerAccounts(
            enriched,
            INITIAL_EMPLOYEES,
            tombstones.ids,
            tombstones.names
          );
          return sortEmployeesByFirstName(deduplicateEmployees(withViewers));
        }
      } catch (e) {
        // ignore
      }
    }
    const initialFiltered = filterOutDeletedEmployees(INITIAL_EMPLOYEES, tombstones.ids, tombstones.names);
    return sortEmployeesByFirstName(deduplicateEmployees(initialFiltered));
  });

  const [shifts, setShifts] = useState<Shift[]>(() => {
    const saved = localStorage.getItem('cafe_shifts');
    const migratedDraft = localStorage.getItem('cafe_planning_draft_migrated_v3');
    if (saved && migratedDraft) {
      try {
        const parsed: Shift[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        // ignore
      }
    }
    localStorage.setItem('cafe_planning_draft_migrated_v3', 'true');
    return INITIAL_SHIFTS;
  });

  const [notices, setNotices] = useState<Notice[]>(() => {
    const saved = localStorage.getItem('cafe_notices');
    if (saved) {
      try {
        const parsed: Notice[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return pruneExpiredNotices(parsed).activeNotices;
        }
      } catch (e) {
        // ignore
      }
    }
    return pruneExpiredNotices(INITIAL_NOTICES).activeNotices;
  });

  const [swapRequests, setSwapRequests] = useState<SwapRequest[]>(() => {
    const saved = localStorage.getItem('cafe_swap_requests');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        // ignore
      }
    }
    return INITIAL_SWAP_REQUESTS;
  });

  const [logs, setLogs] = useState<ChangeLog[]>(() => {
    const saved = localStorage.getItem('cafe_logs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {
        // ignore
      }
    }
    return INITIAL_LOGS;
  });

  const [availabilities, setAvailabilities] = useState<EmployeeAvailability[]>(() => {
    const saved = localStorage.getItem('cafe_availabilities');
    if (saved) {
      try {
        const parsed: EmployeeAvailability[] = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        // ignore
      }
    }
    return INITIAL_AVAILABILITIES;
  });

  const [workedHours, setWorkedHours] = useState<WorkedHoursEntry[]>(() => {
    const saved = localStorage.getItem('cafe_worked_hours');
    if (saved) {
      try {
        const parsed: WorkedHoursEntry[] = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        // ignore
      }
    }
    return [];
  });

  const [managerWorkLogs, setManagerWorkLogs] = useState<ManagerWorkLogEntry[]>(() => {
    const saved = localStorage.getItem('cafe_manager_work_logs');
    if (saved) {
      try {
        const parsed: ManagerWorkLogEntry[] = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // ignore
      }
    }
    return [];
  });
  const [isManagerTimerPaused, setIsManagerTimerPaused] = useState<boolean>(false);
  const [isManagerActivelyTracking, setIsManagerActivelyTracking] = useState<boolean>(false);
  const [externalManagerNav, setExternalManagerNav] = useState<{
    tab: 'zaal' | 'keuken' | 'verzoeken' | 'berichten' | 'uren_analyse';
    urenView?: 'dagoverzicht' | 'vier_weken' | 'app_tijd';
    weekNumber?: number;
    nonce: number;
  } | null>(null);
  const lastManagerInteractionRef = React.useRef<number>(Date.now());
  const sessionStartedGapRef = React.useRef<boolean>(true);
  const latestManagerLogsRef = React.useRef<ManagerWorkLogEntry[]>(managerWorkLogs);
  latestManagerLogsRef.current = managerWorkLogs;
  const seenManagerAlertIdsRef = React.useRef<Set<string> | null>(null);

  // Current main tab active: 'beheerder' (Manager) or 'personeel' (Staff) - defaults to 'personeel'
  const [activeTab, setActiveTab] = useState<'beheerder' | 'personeel'>('personeel');
  const [showLogsPanel, setShowLogsPanel] = useState(false);

  // Custom confirmation modals states
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);

  // Beheerder login states (mits login)
  const [managerLoggedIn, setManagerLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('manager_logged_in') === 'true';
  });
  const [managerEmailInput, setManagerEmailInput] = useState<string>('');
  const [managerPasswordInput, setManagerPasswordInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleManagerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const input = managerEmailInput.trim().toLowerCase();
    const password = managerPasswordInput.trim();

    if (!password) {
      setLoginError(t('Voer a.u.b. je pincode of wachtwoord in.', 'Please enter your PIN or password.'));
      return;
    }

    // Find if any registered manager matches the email or name (safely handling optional email/name)
    const isHansEmail = input === 'hans.stevens2@gmail.com' || input === 'hans.stevens@gemeenteschoolbierbeek.be';
    const matchedManager = employees.find(emp => {
      if (!emp) return false;
      const isManagerRole = emp.role === 'beheerder' || (isHansEmail && emp.id === 'emp1');
      if (!isManagerRole) return false;
      const empEmail = (emp.email || '').trim().toLowerCase();
      const empName = (emp.name || '').trim().toLowerCase();
      return (
        (empEmail !== '' && empEmail === input) ||
        (empName !== '' && empName === input) ||
        (input.length >= 3 && empName !== '' && empName.includes(input)) ||
        (isHansEmail && emp.id === 'emp1')
      );
    });

    const isMasterPassword = password === '1234';
    const isPersonalPinValid = matchedManager && matchedManager.pin && matchedManager.pin === password;

    if (!isMasterPassword && !isPersonalPinValid) {
      setLoginError(t('Ongeldige pincode/wachtwoord. Gebruik je persoonlijke pincode of de beheerders-PIN "1234".', 'Invalid PIN/password. Use your personal PIN or the manager PIN "1234".'));
      return;
    }

    if (matchedManager) {
      if (isHansEmail && (matchedManager.email !== input || matchedManager.role !== 'beheerder')) {
        const updatedHans = { ...matchedManager, name: matchedManager.name || 'Hans Stevens', email: input, role: 'beheerder' as const };
        setEmployees(prev => prev.map(emp => emp.id === matchedManager.id ? updatedHans : emp));
      }
      setManagerLoggedIn(true);
      localStorage.setItem('manager_logged_in', 'true');
      setLoginError(null);
      
      // Log successful login
      const mgrName = matchedManager.name || 'Beheerder';
      const newLog: ChangeLog = {
        id: `log_${Date.now()}`,
        timestamp: Date.now(),
        user: `${mgrName} (Beheerder)`,
        action: 'Beheerder Ingelogd',
        details: `${mgrName} is ingelogd op het beheerpaneel`
      };
      setLogs(prev => [newLog, ...prev]);
    } else if (isMasterPassword && (input === '' || isHansEmail || input.includes('admin') || input.includes('hans') || input.includes('beheer') || input.includes('molen') || input.includes('stevens'))) {
      // Master fallback for administrator
      setManagerLoggedIn(true);
      localStorage.setItem('manager_logged_in', 'true');
      setLoginError(null);
      
      const newLog: ChangeLog = {
        id: `log_${Date.now()}`,
        timestamp: Date.now(),
        user: 'Hoofdbeheerder',
        action: 'Beheerder Ingelogd',
        details: 'Hoofdbeheerder ingelogd via master pincode'
      };
      setLogs(prev => [newLog, ...prev]);
    } else {
      const activeManagers = employees
        .filter(e => e && e.role === 'beheerder')
        .map(e => `${e.name || 'Beheerder'}${e.email ? ` (${e.email})` : ''}`)
        .join(', ');
      setLoginError(t(
        `E-mail of naam niet herkend als beheerder. Actieve beheerders: ${activeManagers || 'Hans Stevens'}.`,
        `Email or name not recognized as manager. Active managers: ${activeManagers || 'Hans Stevens'}.`
      ));
    }
  };

  // Cloud Sharing & Firestore Synchronization States
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'syncing' | 'error' | 'idle'>('idle');
  const [lastCloudSyncTime, setLastCloudSyncTime] = useState<string | null>(null);

  // Automatic WhatsApp Share Notification Modal State
  const [autoWhatsAppModalData, setAutoWhatsAppModalData] = useState<AutoWhatsAppModalData | null>(null);

  // Track currently logged-in staff member so root-level pop-ups/banners always show the right name
  const [activeStaffEmployeeId, setActiveStaffEmployeeId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('staff_logged_in_id') || sessionStorage.getItem('staff_logged_in_id') || null;
    } catch {
      return null;
    }
  });

  const currentLoggedInStaff = activeTab === 'personeel' && activeStaffEmployeeId
    ? employees.find(e => e.id === activeStaffEmployeeId) || null
    : null;
  const canSwitchToZaalMode = !currentLoggedInStaff || canViewZaalSection(currentLoggedInStaff);
  const canSwitchToKeukenMode = !currentLoggedInStaff || canViewKitchenPlanning(currentLoggedInStaff);

  // Enforce Zaal <-> Keuken separation in Staff Portal (permanent zaal staff may consult kitchen read-only)
  useEffect(() => {
    if (activeTab !== 'personeel' || !currentLoggedInStaff || isManagerRole(currentLoggedInStaff)) return;
    const enforcedMode = getEnforcedAppModeForStaff(currentLoggedInStaff, appMode);
    if (enforcedMode !== appMode) {
      setAppMode(enforcedMode);
    }
  }, [activeTab, currentLoggedInStaff, appMode, setAppMode]);

  const isScheduleViewerActive =
    activeTab === 'personeel' && isScheduleViewerRole(currentLoggedInStaff);

  // Default the kitchen staff portal to English automatically on entry or kitchen staff login
  // (do not force Dutch permanent zaal staff or schedule viewers into English)
  const lastKitchenLangAutoKeyRef = useRef<string>('');
  useEffect(() => {
    const isPermanentZaalViewer = isPermanentZaalEmployee(currentLoggedInStaff);
    const isScheduleViewer = isScheduleViewerRole(currentLoggedInStaff);
    const isKitchenStaffPortal =
      activeTab === 'personeel' &&
      !isPermanentZaalViewer &&
      !isScheduleViewer &&
      (appMode === 'keuken' ||
        (currentLoggedInStaff && !isManagerRole(currentLoggedInStaff) && getEmployeeDepartment(currentLoggedInStaff) === 'keuken'));
    if (!isKitchenStaffPortal) {
      lastKitchenLangAutoKeyRef.current = '';
      return;
    }
    const autoKey = `${appMode}:${currentLoggedInStaff?.id || 'anon'}`;
    if (lastKitchenLangAutoKeyRef.current !== autoKey) {
      lastKitchenLangAutoKeyRef.current = autoKey;
      setLang('en');
    }
  }, [activeTab, appMode, currentLoggedInStaff, setLang]);

  // Cloud Archive Full Restore States
  const [isRestoringArchive, setIsRestoringArchive] = useState<boolean>(false);
  const [restoreNoticeMessage, setRestoreNoticeMessage] = useState<string | null>(null);

  // Database Connection Test States
  const [dbTestResult, setDbTestResult] = useState<{
    status: 'idle' | 'testing' | 'success' | 'error';
    message: string;
    details?: string;
  }>({ status: 'idle', message: '' });

  const handleTestDatabaseConnection = async () => {
    const configInfo = getActiveFirebaseConfigInfo();
    setDbTestResult({
      status: 'testing',
      message: t(
        `Verbinding testen met Firebase-project "${configInfo.projectId}"...`,
        `Testing connection to Firebase project "${configInfo.projectId}"...`
      )
    });
    const startedAt = Date.now();
    try {
      const fetchedEmployees = await fetchEmployeesFromCloud();
      const elapsedMs = Date.now() - startedAt;
      const fetchError = getLastEmployeesFetchError();

      if (fetchError) {
        setDbTestResult({
          status: 'error',
          message: t(
            `Verbinding met Firebase mislukt (${elapsedMs} ms): ${fetchError}`,
            `Firebase connection failed (${elapsedMs} ms): ${fetchError}`
          ),
          details: `Project: ${configInfo.projectId} • Database: ${configInfo.firestoreDatabaseId}`
        });
        addLog('Database Test Mislukt', `Fout bij testen van Firestore (${configInfo.projectId}): ${fetchError}`);
        return;
      }

      if (Array.isArray(fetchedEmployees) && fetchedEmployees.length > 0) {
        setDbTestResult({
          status: 'success',
          message: t(
            `Firebase-verbinding actief! ${fetchedEmployees.length} personeelsleden succesvol opgehaald uit de database (${elapsedMs} ms).`,
            `Firebase connected! ${fetchedEmployees.length} staff members loaded successfully (${elapsedMs} ms).`
          ),
          details: `Project: ${configInfo.projectId} • Database: ${configInfo.firestoreDatabaseId}`
        });
        addLog('Database Connectie Getest', `Succesvol verbonden met ${configInfo.projectId} (${fetchedEmployees.length} medewerkers gelezen in ${elapsedMs} ms)`);
      } else {
        setDbTestResult({
          status: 'success',
          message: t(
            `Firebase-verbinding geslaagd (${elapsedMs} ms), maar er staan nog geen personeelsleden in deze database. Gebruik "Cloud Live → Synchroniseren naar Cloud" om de huidige gegevens op te slaan.`,
            `Firebase connected (${elapsedMs} ms), but no staff records exist in the database yet.`
          ),
          details: `Project: ${configInfo.projectId} • Database: ${configInfo.firestoreDatabaseId}`
        });
        addLog('Database Connectie Getest', `Succesvol verbonden met ${configInfo.projectId} (database is nog leeg, ${elapsedMs} ms)`);
      }
    } catch (err: any) {
      const elapsedMs = Date.now() - startedAt;
      const errMsg = err?.message || String(err);
      setDbTestResult({
        status: 'error',
        message: t(
          `Fout bij verbinden met Firebase (${elapsedMs} ms): ${errMsg}`,
          `Error connecting to Firebase (${elapsedMs} ms): ${errMsg}`
        ),
        details: `Project: ${configInfo.projectId} • Database: ${configInfo.firestoreDatabaseId}`
      });
      addLog('Database Test Mislukt', `Onverwachte fout bij testen van Firestore (${configInfo.projectId}): ${errMsg}`);
    }
  };

  const handleRestoreFullCloudArchive = async () => {
    setIsRestoringArchive(true);
    setRestoreNoticeMessage(t(
      '⏳ Bezig met herstellen van personeel en beschikbaarheden uit Google Cloud...',
      '⏳ Restoring staff and availabilities from Google Cloud...'
    ));
    try {
      const res = await restoreFullTeamAndAvailabilitiesFromCloudArchive();
      const { cleanEmployees, idRemap } = deduplicateEmployeesWithRemap(res.employees);
      const sorted = sortEmployeesByFirstName(cleanEmployees);
      const cleanAvails = remapAvailabilitiesEmployeeIds(res.availabilities, idRemap);
      setEmployees(sorted);
      setAvailabilities(cleanAvails);
      setRestoreNoticeMessage(t(
        `✅ Succesvol hersteld: alle ${sorted.length} personeelsleden en ${cleanAvails.length} beschikbaarheden staan weer live!`,
        `✅ Successfully restored: all ${sorted.length} staff members and ${cleanAvails.length} availabilities are live again!`
      ));
      addLog('Cloud Archief Hersteld', `${res.employeeCount} medewerkers en ${res.availabilityCount} ingevulde beschikbaarheden hersteld uit het archief`);
      setTimeout(() => setRestoreNoticeMessage(null), 8000);
    } catch (err) {
      console.error('Error during full archive restore:', err);
      setRestoreNoticeMessage(t(
        '⚠️ Fout bij het herstellen van het archief. Probeer het opnieuw.',
        '⚠️ Error restoring archive. Please try again.'
      ));
      setTimeout(() => setRestoreNoticeMessage(null), 6000);
    } finally {
      setIsRestoringArchive(false);
    }
  };

  // Global App Settings (e.g. Availability Submissions enabled/locked by manager)
  const [appSettings, setAppSettings] = useState<AppSettings>(() => getLocalAppSettings());
  const [appSettingsLoadedFromCloud, setAppSettingsLoadedFromCloud] = useState<boolean>(false);
  const [writeQuotaExceeded, setWriteQuotaExceeded] = useState<boolean>(false);

  useEffect(() => {
    const unsubQuota = subscribeToWriteQuotaStatus((exceeded) => {
      setWriteQuotaExceeded(exceeded);
    });
    return () => unsubQuota();
  }, []);

  // Subscribe to live App Settings from Firestore
  useEffect(() => {
    fetchAppSettingsFromCloud()
      .then(settings => {
        if (settings) setAppSettings(settings);
      })
      .finally(() => {
        setAppSettingsLoadedFromCloud(true);
      });
    const unsubscribe = subscribeToAppSettings((newSettings) => {
      setAppSettings(newSettings);
      setAppSettingsLoadedFromCloud(true);
    });
    return () => unsubscribe();
  }, []);

  const handleUpdateAppSettings = (newSettings: Partial<AppSettings>) => {
    const updated: AppSettings = { ...appSettings, ...newSettings };
    setAppSettings(updated);
    saveAppSettingsToCloud(updated);
    if (newSettings.availabilitySubmissionEnabled !== undefined) {
      addLog(
        'Instellingen Gewijzigd',
        `Beschikbaarheden doorgeven is nu ${newSettings.availabilitySubmissionEnabled ? 'OPENGESCHAKELD 🟢' : 'VERGRENDELD / GESLOTEN 🔒'} voor medewerkers`
      );
    }
    if (newSettings.lockedWeeks !== undefined) {
      addLog(
        'Week-Vergrendeling Gewijzigd',
        `Vergrendelde weken voor beschikbaarheden bijgewerkt: ${newSettings.lockedWeeks.length > 0 ? newSettings.lockedWeeks.map(w => `Week ${w}`).join(', ') : 'Alle weken geopend 🟢'}`
      );
    }
  };

  // 🛡️ Automatische Personeelsontdubbeling & Zelfherstel:
  // Detecteert en verwijdert eventuele dubbele personeelsrecords (op ID of naam) en koppelt shiften/beschikbaarheden direct opnieuw aan.
  useEffect(() => {
    const { cleanEmployees, idRemap } = deduplicateEmployeesWithRemap(employees);
    if (idRemap.size > 0 || cleanEmployees.length !== employees.length) {
      console.log(`[Auto-Heal Team] ${employees.length - cleanEmployees.length} dubbele personeelslid/leden succesvol samengevoegd.`);
      const sorted = sortEmployeesByFirstName(cleanEmployees);
      setEmployees(sorted);
      saveEmployeesToCloud(sorted);
      localStorage.setItem('cafe_employees', JSON.stringify(sorted));

      setShifts(prevShifts => {
        const updated = remapShiftsEmployeeIds(prevShifts, idRemap);
        saveShiftsToCloud(updated);
        return updated;
      });

      setAvailabilities(prevAvails => {
        const updated = remapAvailabilitiesEmployeeIds(prevAvails, idRemap);
        saveAllAvailabilitiesToCloud(updated);
        return updated;
      });

      addLog('Personeelslijst Opgeschoond', `${idRemap.size} dubbele medewerker(s) automatisch hersteld en samengevoegd`);
    }
  }, []);

  // ⏰ Automatische Herinneringsfunctie voor medewerkers die beschikbaarheid nog niet hebben ingevuld:
  // Wordt automatisch uitgevoerd op de dag dat de planning wordt opgesteld (woensdag, 2 weken vooraf).
  useEffect(() => {
    // Wait until cloud appSettings are loaded so lastAutoReminderRunDate is known
    if (!appSettingsLoadedFromCloud) return;
    // Controleren of automatische herinneringen ingeschakeld zijn (standaard true)
    if (appSettings.autoAvailabilityRemindersEnabled === false) return;
    if (employees.length <= 1 || availabilities.length === 0) return;

    const todayStr = new Date().toISOString().split('T')[0];
    if (localStorage.getItem('cafe_last_auto_reminder_date') === todayStr) return;

    const checkResult = checkUpcomingAvailabilityReminders(employees, availabilities, appSettings);
    const { isReminderDay, alreadyRunToday, missingEmployees, targetWeekNumber } = checkResult;

    // Alleen uitvoeren als het vandaag de opsteldag is (woensdag) en nog niet eerder vandaag is gedraaid
    if (isReminderDay && !alreadyRunToday && missingEmployees.length > 0) {
      console.log(`[AutoReminder] Woensdag planningsdag gedetecteerd voor Week ${targetWeekNumber}. Versturen van herinneringen naar ${missingEmployees.length} medewerkers...`);
      localStorage.setItem('cafe_last_auto_reminder_date', todayStr);

      const now = Date.now();

      // 1. Groepsoproep op het prikbord
      const groupNotice: Notice = {
        ...createGroupAvailabilityReminderNotice(missingEmployees.length, targetWeekNumber, 'Hans Stevens'),
        id: `notice_auto_avail_group_${targetWeekNumber}_${now}`,
        date: todayStr
      };

      // 2. Persoonlijke notificaties voor elke medewerker
      const individualNotices: Notice[] = missingEmployees.map((emp, idx) => ({
        ...createAvailabilityReminderNotice(emp, targetWeekNumber, 'Hans Stevens'),
        id: `notice_auto_avail_${emp.id}_${targetWeekNumber}_${now + idx + 1}`,
        date: todayStr
      }));

      const newNotices = [groupNotice, ...individualNotices, ...notices];
      setNotices(newNotices);
      saveNoticesToCloud(newNotices);

      // 3. Update settings timestamp zodat het maar 1x per woensdag draait
      const updatedSettings: AppSettings = {
        ...appSettings,
        lastAutoReminderRunDate: todayStr,
        lastAutoReminderSentCount: missingEmployees.length,
        lastAutoReminderTimestamp: now
      };
      setAppSettings(updatedSettings);
      saveAppSettingsToCloud(updatedSettings);

      addLog(
        'Automatische Beschikbaarheids-Herinnering Verzonden',
        `Woensdag-planningsdag: herinneringsnotificaties automatisch klaargezet voor ${missingEmployees.length} medewerkers voor Week ${targetWeekNumber}`
      );
    }
  }, [appSettingsLoadedFromCloud, appSettings.autoAvailabilityRemindersEnabled, appSettings.lastAutoReminderRunDate, employees.length, availabilities.length]);

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('cafe_employees', JSON.stringify(employees));
  }, [employees]);

  useEffect(() => {
    localStorage.setItem('cafe_shifts', JSON.stringify(shifts));
  }, [shifts]);

  useEffect(() => {
    localStorage.setItem('cafe_notices', JSON.stringify(notices));
  }, [notices]);

  // 🧹 Automatisch berichten van 2 weken (14 dagen) of ouder opschonen terwijl de app openstaat
  useEffect(() => {
    const runNoticeCleanup = () => {
      setNotices(prev => {
        const { activeNotices, removedCount } = pruneExpiredNotices(prev);
        if (removedCount > 0) {
          saveNoticesToCloud(activeNotices);
          return activeNotices;
        }
        return prev;
      });
    };
    const intervalId = window.setInterval(runNoticeCleanup, 60 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  useEffect(() => {
    localStorage.setItem('cafe_swap_requests', JSON.stringify(swapRequests));
  }, [swapRequests]);

  useEffect(() => {
    localStorage.setItem('cafe_logs', JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem('cafe_availabilities', JSON.stringify(availabilities));
  }, [availabilities]);

  useEffect(() => {
    localStorage.setItem('cafe_worked_hours', JSON.stringify(workedHours));
  }, [workedHours]);

  useEffect(() => {
    localStorage.setItem('cafe_manager_work_logs', JSON.stringify(managerWorkLogs));
  }, [managerWorkLogs]);

  // Active manager work-time tracking while manager is logged in & actively working in Beheerder tab
  useEffect(() => {
    if (activeTab !== 'beheerder' || !managerLoggedIn || isManagerTimerPaused) {
      setIsManagerActivelyTracking(false);
      return;
    }

    lastManagerInteractionRef.current = Date.now();
    sessionStartedGapRef.current = true;

    const markInteraction = () => {
      const now = Date.now();
      if (now - lastManagerInteractionRef.current > 5 * 60 * 1000) {
        sessionStartedGapRef.current = true;
      }
      lastManagerInteractionRef.current = now;
    };

    window.addEventListener('pointerdown', markInteraction, { passive: true });
    window.addEventListener('keydown', markInteraction, { passive: true });
    window.addEventListener('touchstart', markInteraction, { passive: true });
    window.addEventListener('scroll', markInteraction, { passive: true });

    let activeTicks = 0;

    const flushManagerTimeToCloud = () => {
      const currentList = latestManagerLogsRef.current;
      const todayKey = getLocalDateStr();
      const todayRecord = currentList.find(l => l.date === todayKey);
      if (todayRecord) {
        saveManagerWorkLogToCloud(todayRecord);
        saveAllManagerWorkLogsToCloud(currentList);
      }
    };

    const handleVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        setIsManagerActivelyTracking(false);
        flushManagerTimeToCloud();
      } else {
        markInteraction();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', flushManagerTimeToCloud);

    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const isVisible = document.visibilityState === 'visible';
      const isRecentInteraction = now - lastManagerInteractionRef.current < 5 * 60 * 1000;

      if (!isVisible || !isRecentInteraction) {
        setIsManagerActivelyTracking(false);
        return;
      }

      setIsManagerActivelyTracking(true);
      const dateStr = getLocalDateStr(new Date(now));
      const weekNumber = getISOWeekFromDate(dateStr);
      const isNewSession = sessionStartedGapRef.current;
      sessionStartedGapRef.current = false;

      setManagerWorkLogs(prev => {
        const idx = prev.findIndex(item => item.date === dateStr);
        if (idx >= 0) {
          const existing = prev[idx];
          const updated: ManagerWorkLogEntry = {
            ...existing,
            totalSeconds: (existing.totalSeconds || 0) + 1,
            sessionsCount: (existing.sessionsCount || 1) + (isNewSession ? 1 : 0),
            lastActiveAt: now,
            updatedAt: now
          };
          const next = [...prev];
          next[idx] = updated;
          return next;
        }
        const created: ManagerWorkLogEntry = {
          id: `mwl_${dateStr}`,
          date: dateStr,
          weekNumber,
          managerName: 'Hans Stevens',
          totalSeconds: 1,
          sessionsCount: 1,
          firstActiveAt: now,
          lastActiveAt: now,
          updatedAt: now
        };
        return [created, ...prev];
      });

      activeTicks += 1;
      if (activeTicks % 60 === 0) {
        flushManagerTimeToCloud();
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('pointerdown', markInteraction);
      window.removeEventListener('keydown', markInteraction);
      window.removeEventListener('touchstart', markInteraction);
      window.removeEventListener('scroll', markInteraction);
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
      window.removeEventListener('pagehide', flushManagerTimeToCloud);
      flushManagerTimeToCloud();
    };
  }, [activeTab, managerLoggedIn, isManagerTimerPaused]);

  // Two-way Google Cloud Firestore Persistence & Real-time Live Listeners
  useEffect(() => {
    let isMounted = true;
    setCloudSyncStatus('syncing');

    async function loadCloudDataOnBoot() {
      try {
        const [
          employeesRes,
          shiftsRes,
          availsRes,
          cloudNotices,
          cloudSwaps,
          cloudLogs,
          workedHoursRes,
          managerWorkLogsRes
        ] = await Promise.all([
          fetchEmployeesFromCloudWithStatus(),
          fetchShiftsFromCloudWithStatus(),
          fetchAllAvailabilitiesFromCloudWithStatus(),
          fetchNoticesFromCloud(),
          fetchSwapRequestsFromCloud(),
          fetchLogsFromCloud(),
          fetchAllWorkedHoursFromCloudWithStatus(),
          fetchAllManagerWorkLogsFromCloudWithStatus()
        ]);

        if (!isMounted) return;

        const cloudEmployees = employeesRes.data;
        const cloudShifts = shiftsRes.data;
        const cloudAvailabilities = availsRes.data;

        let hasDataInCloud = false;

        let currentShifts = cloudShifts || shifts;
        let currentAvails = cloudAvailabilities || availabilities;

        const tombstones = mergeDeletedEmployeeTombstones(employeesRes.deletedIds, employeesRes.deletedNames);

        if (employeesRes.initialized || (cloudEmployees && cloudEmployees.length > 0)) {
          const rawCloud = cloudEmployees || [];
          const withoutDeleted = filterOutDeletedEmployees(rawCloud, tombstones.ids, tombstones.names);
          const enriched = enrichExistingEmployeesFromDefaults(withoutDeleted, INITIAL_EMPLOYEES);
          const { employees: withViewers, added: viewerAccountsAdded } = ensureScheduleViewerAccounts(
            enriched,
            INITIAL_EMPLOYEES,
            tombstones.ids,
            tombstones.names
          );
          const { cleanEmployees, idRemap } = deduplicateEmployeesWithRemap(withViewers);
          const sorted = sortEmployeesByFirstName(cleanEmployees);
          const roleChangedOnBoot = rawCloud.some((orig) => {
            const matched = sorted.find((e) => e.id === orig.id);
            return matched && matched.role !== orig.role;
          });
          const needsTeamCloudUpdate =
            viewerAccountsAdded ||
            roleChangedOnBoot ||
            idRemap.size > 0 ||
            withoutDeleted.length !== rawCloud.length ||
            sorted.length !== rawCloud.length;

          if (idRemap.size > 0) {
            console.log(`[Firestore Boot] Succesvol ${idRemap.size} dubbele personeelsrecords opgeschoond en samengevoegd.`);
            if (currentShifts && currentShifts.length > 0) {
              currentShifts = remapShiftsEmployeeIds(currentShifts, idRemap);
              saveShiftsToCloud(currentShifts);
            }
            if (currentAvails && currentAvails.length > 0) {
              currentAvails = remapAvailabilitiesEmployeeIds(currentAvails, idRemap);
              saveAllAvailabilitiesToCloud(currentAvails);
            }
          }

          setEmployees(sorted);
          localStorage.setItem('cafe_employees', JSON.stringify(sorted));
          // Only write back to Firestore if dedup or deleted-tombstone cleanup modified the cloud list
          if (needsTeamCloudUpdate) {
            saveEmployeesToCloud(sorted, tombstones);
          }
          hasDataInCloud = true;
        }

        if (currentShifts && currentShifts.length > 0) {
          const { shifts: sanitizedBootShifts, changedCount } = sanitizeClaimedOpenShiftNotes(currentShifts);
          setShifts(sanitizedBootShifts);
          if (changedCount > 0 && cloudShifts) {
            saveShiftsToCloud(sanitizedBootShifts);
          }
          if (cloudShifts) hasDataInCloud = true;
        }

        if (cloudAvailabilities && cloudAvailabilities.length > 0) {
          setAvailabilities(cloudAvailabilities);
          hasDataInCloud = true;
        } else if (availsRes.ok && INITIAL_AVAILABILITIES.length > 0 && (!currentAvails || currentAvails.length === 0)) {
          setAvailabilities(INITIAL_AVAILABILITIES);
        }

        if (Array.isArray(cloudNotices)) {
          const { activeNotices, removedCount } = pruneExpiredNotices(cloudNotices);
          setNotices(activeNotices);
          if (removedCount > 0) {
            console.log(`[Notices Cleanup] ${removedCount} bericht(en) van >= 2 weken oud automatisch verwijderd.`);
            saveNoticesToCloud(activeNotices);
            setLogs(prev => [
              {
                id: `log_notice_prune_${Date.now()}`,
                timestamp: Date.now(),
                user: 'Systeem',
                action: 'Oude berichten opgeschoond',
                details: `${removedCount} bericht(en) van 2 weken of ouder automatisch verwijderd`
              },
              ...prev
            ]);
          }
        }
        if (cloudSwaps && cloudSwaps.length > 0) {
          setSwapRequests(cloudSwaps);
        }
        if (cloudLogs && cloudLogs.length > 0) {
          setLogs(cloudLogs);
        }
        if (workedHoursRes?.data && Array.isArray(workedHoursRes.data)) {
          setWorkedHours(workedHoursRes.data);
          if (workedHoursRes.data.length > 0) hasDataInCloud = true;
        }
        if (managerWorkLogsRes?.data && Array.isArray(managerWorkLogsRes.data)) {
          setManagerWorkLogs(prev => {
            const byDate = new Map<string, ManagerWorkLogEntry>();
            managerWorkLogsRes.data!.forEach(item => byDate.set(item.date, item));
            prev.forEach(localItem => {
              const cloudItem = byDate.get(localItem.date);
              if (!cloudItem || localItem.totalSeconds > cloudItem.totalSeconds) {
                byDate.set(localItem.date, localItem);
              }
            });
            return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
          });
          if (managerWorkLogsRes.data.length > 0) hasDataInCloud = true;
        }

        // Only seed initial/local state if reads succeeded and Cloud Firestore is genuinely empty (never initialized yet)
        if (!hasDataInCloud && !employeesRes.initialized && employeesRes.ok && shiftsRes.ok && availsRes.ok) {
          console.log('[Firestore] Seeding initial data to Cloud...');
          const seedEmployees = employees.length > 0
            ? employees
            : sortEmployeesByFirstName(
                deduplicateEmployees(
                  filterOutDeletedEmployees(INITIAL_EMPLOYEES, tombstones.ids, tombstones.names)
                )
              );
          const seedShifts = currentShifts && currentShifts.length > 0 ? currentShifts : INITIAL_SHIFTS;
          const seedAvails = currentAvails && currentAvails.length > 0 ? currentAvails : INITIAL_AVAILABILITIES;
          await Promise.all([
            saveEmployeesToCloud(seedEmployees, tombstones),
            saveShiftsToCloud(seedShifts),
            saveAllAvailabilitiesToCloud(seedAvails),
            saveNoticesToCloud(notices),
            saveSwapRequestsToCloud(swapRequests),
            saveLogsToCloud(logs)
          ]);
        }

        setCloudSyncStatus('synced');
        setLastCloudSyncTime(formatDutchDateTime());
      } catch (err) {
        console.warn('[Firestore] Initial cloud sync notice:', err);
        setCloudSyncStatus('synced');
      }
    }

    loadCloudDataOnBoot();

    // Subscribe to live cloud changes across all connected devices (phones, tablets, PC)
    const unsubShifts = subscribeToCloudShifts((updatedShifts) => {
      if (isMounted && updatedShifts && updatedShifts.length > 0) {
        const { shifts: sanitizedLiveShifts } = sanitizeClaimedOpenShiftNotes(updatedShifts);
        setShifts(sanitizedLiveShifts);
        setLastCloudSyncTime(formatDutchDateTime());
      }
    });

    const unsubEmployees = subscribeToCloudEmployees((updatedEmployees) => {
      if (isMounted && Array.isArray(updatedEmployees) && updatedEmployees.length > 0) {
        const tombstones = getDeletedEmployeeTombstones();
        const withoutDeleted = filterOutDeletedEmployees(updatedEmployees, tombstones.ids, tombstones.names);
        const enriched = enrichExistingEmployeesFromDefaults(withoutDeleted, INITIAL_EMPLOYEES);
        const { employees: withViewers } = ensureScheduleViewerAccounts(
          enriched,
          INITIAL_EMPLOYEES,
          tombstones.ids,
          tombstones.names
        );
        const { cleanEmployees, idRemap } = deduplicateEmployeesWithRemap(withViewers);
        const sorted = sortEmployeesByFirstName(cleanEmployees);
        setEmployees(sorted);
        localStorage.setItem('cafe_employees', JSON.stringify(sorted));
        if (idRemap.size > 0) {
          console.log(`[Firestore Live] Succesvol ${idRemap.size} dubbele personeelsrecord(s) samengevoegd en gekoppeld.`);
          setShifts(prevShifts => {
            const hasAffected = prevShifts.some(s => s.employeeId && idRemap.has(s.employeeId));
            if (!hasAffected) return prevShifts;
            const remapped = remapShiftsEmployeeIds(prevShifts, idRemap);
            saveShiftsToCloud(remapped);
            return remapped;
          });
          setAvailabilities(prevAvails => {
            const hasAffected = prevAvails.some(a => a.employeeId && idRemap.has(a.employeeId));
            if (!hasAffected) return prevAvails;
            const remapped = remapAvailabilitiesEmployeeIds(prevAvails, idRemap);
            saveAllAvailabilitiesToCloud(remapped);
            return remapped;
          });
        }
        setLastCloudSyncTime(formatDutchDateTime());
      }
    });

    const unsubAvailabilities = subscribeToCloudAllAvailabilities((updatedAvails) => {
      if (isMounted && updatedAvails && updatedAvails.length > 0) {
        setAvailabilities(updatedAvails);
        setLastCloudSyncTime(formatDutchDateTime());
      }
    });

    const unsubNotices = subscribeToCloudNotices((updatedNotices) => {
      if (isMounted && updatedNotices) {
        setNotices(pruneExpiredNotices(updatedNotices).activeNotices);
      }
    });

    const unsubSwaps = subscribeToCloudSwapRequests((updatedSwaps) => {
      if (isMounted && updatedSwaps) {
        setSwapRequests(updatedSwaps);
      }
    });

    const unsubWorkedHours = subscribeToCloudWorkedHours((updatedWorkedHours) => {
      if (isMounted && Array.isArray(updatedWorkedHours)) {
        setWorkedHours(updatedWorkedHours);
        setLastCloudSyncTime(formatDutchDateTime());
      }
    });

    const unsubManagerWorkLogs = subscribeToManagerWorkLogs((updatedManagerLogs) => {
      if (isMounted && Array.isArray(updatedManagerLogs)) {
        setManagerWorkLogs(prev => {
          const merged = new Map<string, ManagerWorkLogEntry>();
          updatedManagerLogs.forEach(item => merged.set(item.date, item));
          prev.forEach(localItem => {
            const cloudItem = merged.get(localItem.date);
            if (cloudItem && localItem.totalSeconds > cloudItem.totalSeconds && localItem.updatedAt >= (cloudItem.updatedAt || 0)) {
              merged.set(localItem.date, localItem);
            }
          });
          return Array.from(merged.values()).sort((a, b) => b.date.localeCompare(a.date));
        });
      }
    });

    return () => {
      isMounted = false;
      unsubShifts();
      unsubEmployees();
      unsubAvailabilities();
      unsubNotices();
      unsubSwaps();
      unsubWorkedHours();
      unsubManagerWorkLogs();
    };
  }, []);

  const handleForceCloudSync = async () => {
    resetWriteQuotaGuard();
    setCloudSyncStatus('syncing');
    try {
      await Promise.all([
        saveEmployeesToCloud(employees),
        saveShiftsToCloud(shifts),
        saveAllAvailabilitiesToCloud(availabilities),
        saveNoticesToCloud(notices),
        saveSwapRequestsToCloud(swapRequests),
        saveLogsToCloud(logs),
        saveAllWorkedHoursToCloud(workedHours),
        saveAllManagerWorkLogsToCloud(managerWorkLogs)
      ]);
      const now = formatDutchDateTime();
      setLastCloudSyncTime(now);
      setCloudSyncStatus('synced');
      addLog('Cloud Synchronisatie Voltooid', `Alle ${employees.length} medewerkers en ${shifts.length} diensten opgeslagen in Google Cloud Firestore`);
    } catch (err) {
      console.error('Manual force sync error:', err);
      setCloudSyncStatus('error');
    }
  };

  // Helper log addition
  const addLog = (action: string, details: string) => {
    const newLog: ChangeLog = {
      id: `log_${Date.now()}`,
      timestamp: Date.now(),
      user: activeTab === 'beheerder' ? 'Hans Stevens (Manager)' : 'Personeel',
      action,
      details
    };
    setLogs(prev => [newLog, ...prev]);
  };

  // Action: Add general Shift
  const handleAddShift = (shiftData: Omit<Shift, 'id' | 'updatedAt'>) => {
    const now = Date.now();
    const targetWeekNum = shiftData.weekNumber || CURRENT_WEEK_NUMBER;
    const isInWeekChange = isTimestampDuringWeek(targetWeekNum, now);
    const id = `shift_${now}_${Math.random().toString(36).substring(2, 6)}`;
    const newShift: Shift = {
      ...shiftData,
      weekNumber: targetWeekNum,
      id,
      updatedAt: now,
      ...(shiftData.modifiedDuringWeek !== undefined
        ? {
            modifiedDuringWeek: shiftData.modifiedDuringWeek,
            modifiedDuringWeekAt: shiftData.modifiedDuringWeek ? (shiftData.modifiedDuringWeekAt || now) : undefined,
            modifiedDuringWeekSummary: shiftData.modifiedDuringWeek ? (shiftData.modifiedDuringWeekSummary || buildMidWeekChangeSummary({ isNew: true })) : undefined
          }
        : isInWeekChange
          ? {
              modifiedDuringWeek: true,
              modifiedDuringWeekAt: now,
              modifiedDuringWeekSummary: buildMidWeekChangeSummary({ isNew: true })
            }
          : {})
    };
    const nextShifts = [...shifts, newShift];
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);
    
    const empObj = employees.find(e => e.id === shiftData.employeeId);
    const empName = empObj?.name || 'Onbekend';
    const shiftDept = shiftData.department || empObj?.department || 'zaal';
    const shiftRange = formatShiftRangeDisplay(shiftData.startTime, shiftData.endTime, 'nl', shiftDept);
    addLog(
      shToLogTitle(shiftData.status),
      `${empName} ingepland op ${DAYS_OF_WEEK[shiftData.day]} (${shiftRange}) [Week ${newShift.weekNumber}]`
    );
  };

  const shToLogTitle = (status: 'draft' | 'published' | 'archived') => {
    if (status === 'draft') return 'Ontwerp-dienst gemaakt';
    if (status === 'archived') return 'Gearchiveerde dienst';
    return 'Dienst direct gepubliceerd';
  };

  // Action: Update Shift details
  const handleUpdateShift = (updatedShift: Shift) => {
    const prevShift = shifts.find(s => s.id === updatedShift.id);
    const prevWeekNum = prevShift?.weekNumber || CURRENT_WEEK_NUMBER;
    const nextWeekNum = updatedShift.weekNumber || CURRENT_WEEK_NUMBER;

    const dayChanged = Boolean(prevShift && Number(prevShift.day) !== Number(updatedShift.day));
    const weekChanged = Boolean(prevShift && prevWeekNum !== nextWeekNum);
    const timeChanged = Boolean(prevShift && (prevShift.startTime !== updatedShift.startTime || prevShift.endTime !== updatedShift.endTime));
    const deptChanged = Boolean(prevShift && (prevShift.department || 'zaal') !== (updatedShift.department || 'zaal'));
    const notesChanged = Boolean(prevShift && (prevShift.notes || '').trim() !== (updatedShift.notes || '').trim());
    const empChanged = Boolean(prevShift && prevShift.employeeId !== updatedShift.employeeId);
    const hasShiftChange = Boolean(dayChanged || weekChanged || timeChanged || deptChanged || notesChanged || empChanged);
    const wasConfirmed = Boolean(prevShift?.acknowledged);
    const unpublishedConfirmed = Boolean(wasConfirmed && prevShift?.status === 'published' && updatedShift.status === 'draft');

    // Als de beheerder een shift wijzigt (tijd, dag, afdeling, opmerking of toewijzing), resetten we de bevestiging
    // zodat de medewerker direct een gele indicatie ("niet bevestigd") ziet en de nieuwe uren opnieuw moet bevestigen!
    const now = Date.now();
    let finalShift: Shift = { ...updatedShift };
    if (!finalShift.isOpenShift && finalShift.employeeId && finalShift.employeeId !== 'open_shift') {
      finalShift.notes = stripOpenShiftPromoNote(finalShift.notes);
    }
    if (hasShiftChange) {
      finalShift.acknowledged = false;
      finalShift.acknowledgedAt = undefined;
      finalShift.acknowledgedBy = undefined;
      if (isTimestampDuringWeek(nextWeekNum, now) && updatedShift.modifiedDuringWeek !== false) {
        finalShift.modifiedDuringWeek = true;
        finalShift.modifiedDuringWeekAt = now;
        finalShift.modifiedDuringWeekSummary = buildMidWeekChangeSummary({
          empChanged,
          dayChanged,
          timeChanged,
          deptChanged,
          notesChanged
        });
      }
    } else if (updatedShift.modifiedDuringWeek === true && !updatedShift.modifiedDuringWeekAt) {
      finalShift.modifiedDuringWeekAt = now;
      finalShift.modifiedDuringWeekSummary = updatedShift.modifiedDuringWeekSummary || 'Gewijzigd tijdens week';
    } else if (updatedShift.modifiedDuringWeek === false) {
      finalShift.modifiedDuringWeek = false;
      finalShift.modifiedDuringWeekAt = undefined;
      finalShift.modifiedDuringWeekSummary = undefined;
    }

    const nextShifts = shifts.map(s => s.id === finalShift.id ? finalShift : s);
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);

    const empObj = employees.find(e => e.id === finalShift.employeeId);
    const empName = empObj?.name || 'Onbekend';
    const weekNum = finalShift.weekNumber || CURRENT_WEEK_NUMBER;
    const weekLabel = isSpecialDaysWeek(weekNum) ? 'Speciale dagen' : `Week ${weekNum}`;
    const newDayInfo = getDayDateInfo(weekNum, finalShift.day);
    const newDayName = isSpecialDaysWeek(weekNum) ? newDayInfo.formattedWithDay : DAYS_OF_WEEK[finalShift.day];

    const finalDept = finalShift.department || empObj?.department || 'zaal';
    const finalRange = formatShiftRangeDisplay(finalShift.startTime, finalShift.endTime, 'nl', finalDept);

    addLog(
      'Dienst bijgewerkt',
      `Planning aangepast voor ${empName} op ${newDayName} (${finalRange}) [${weekLabel}]`
    );

    // Stuur personeel een direct bericht/notificatie als hun shift gewijzigd werd
    // BELANGRIJK: Alleen als de shift reeds GEPUBLICEERD was (concept/draft shiften waren immers nooit definitief voor personeel)
    if (finalShift.status === 'published' && hasShiftChange) {
      const deptLabel = finalDept === 'keuken' ? 'Keuken 🍳' : 'Zaal 🍽️';
      const dateStrPart = isSpecialDaysWeek(weekNum) ? '' : ` (${newDayInfo.shortDate})`;

      let newNoticesList = [...notices];

      if (finalShift.employeeId && finalShift.employeeId !== 'open_shift') {
        const changeNotice: Notice = {
          id: `notice_shift_change_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: `🔄 Shift Gewijzigd door Beheerder: ${newDayName}${dateStrPart} (${weekLabel})`,
          content: `Beste ${empName}, je dienst in ${weekLabel} is gewijzigd door beheerder Hans Stevens naar ${newDayName}${dateStrPart} (${finalRange}, ${deptLabel}). Gelieve dit te controleren in je personeelsrooster en opnieuw te bevestigen als 'Gezien'.`,
          date: new Date().toISOString().split('T')[0],
          category: 'wijziging',
          department: finalDept,
          author: 'Hans Stevens (Beheerder)',
          targetEmployeeId: finalShift.employeeId,
          shiftId: finalShift.id,
          readBy: [],
          dismissedBy: []
        };
        newNoticesList = [changeNotice, ...newNoticesList];
      }

      // Indien shift herverdeeld werd naar iemand anders: breng ook de vorige medewerker op de hoogte indien zijn eerdere dienst gepubliceerd was
      if (empChanged && prevShift?.status === 'published' && prevShift?.employeeId && prevShift.employeeId !== 'open_shift') {
        const prevEmpObj = employees.find(e => e.id === prevShift.employeeId);
        const prevEmpName = prevEmpObj?.name || 'Collega';
        const prevDayInfo = getDayDateInfo(prevWeekNum, prevShift.day);
        const prevWeekLabel = isSpecialDaysWeek(prevWeekNum) ? 'Speciale dagen' : `Week ${prevWeekNum}`;
        const prevDayName = isSpecialDaysWeek(prevWeekNum) ? prevDayInfo.formattedWithDay : `${DAYS_OF_WEEK[prevShift.day]} (${prevDayInfo.shortDate})`;
        const prevDept = prevShift.department || prevEmpObj?.department || 'zaal';
        const prevRange = formatShiftRangeDisplay(prevShift.startTime, prevShift.endTime, 'nl', prevDept);
        const reassignedNotice: Notice = {
          id: `notice_shift_reassigned_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: `ℹ️ Shift Overgedragen: ${prevDayName} (${prevWeekLabel})`,
          content: `Beste ${prevEmpName}, je eerdere dienst op ${prevDayName} (${prevRange}) in ${prevWeekLabel} is door de beheerder ${finalShift.employeeId === 'open_shift' ? 'opengesteld als open dienst' : `overgedragen aan ${empName}`}. Je bent hiervoor niet meer ingeroosterd.`,
          date: new Date().toISOString().split('T')[0],
          category: 'wijziging',
          department: prevDept,
          author: 'Hans Stevens (Beheerder)',
          targetEmployeeId: prevShift.employeeId,
          readBy: [],
          dismissedBy: []
        };
        newNoticesList = [reassignedNotice, ...newNoticesList];

        // Breng ook planning-kijkers (zoals Patrick Verdrengh) op de hoogte van een directe wissel tussen medewerkers
        if (finalShift.employeeId && finalShift.employeeId !== 'open_shift') {
          const viewerAccounts = employees.filter((e) => e.active !== false && isScheduleViewerRole(e));
          const nowSwapTs = Date.now();
          viewerAccounts.forEach((viewerEmp) => {
            const viewerSwapNotice: Notice = {
              id: `notice_viewer_swap_${nowSwapTs}_${Math.random().toString(36).slice(2, 6)}`,
              title: `🔄 Shiftwissel: ${prevEmpName} → ${empName}`,
              content: `De ${finalDept === 'keuken' ? 'Keuken' : 'Zaal'}-dienst op ${newDayName}${dateStrPart} (${finalRange}, ${weekLabel}) is gewisseld van ${prevEmpName} naar ${empName}.`,
              date: new Date().toISOString().split('T')[0],
              category: 'wijziging',
              department: finalDept,
              author: 'Hans Stevens (Beheerder)',
              targetEmployeeId: viewerEmp.id,
              shiftId: finalShift.id,
              weekNumber: weekNum,
              createdAt: nowSwapTs,
              readBy: [],
              dismissedBy: []
            };
            newNoticesList = [viewerSwapNotice, ...newNoticesList];
          });
        }
      }

      setNotices(newNoticesList);
      saveNoticesToCloud(newNoticesList);
    }

    // Automatisch WhatsApp-bericht voorbereiden/sturen wanneer een BEVESTIGDE shift gewijzigd (of overgedragen/ingetrokken) wordt
    if (wasConfirmed && (hasShiftChange || unpublishedConfirmed)) {
      if (empChanged && prevShift?.employeeId && prevShift.employeeId !== 'open_shift') {
        const prevEmp = employees.find(e => e.id === prevShift.employeeId);
        if (prevEmp) {
          const prevDayInfo = getDayDateInfo(prevWeekNum, prevShift.day);
          const prevDayName = isSpecialDaysWeek(prevWeekNum) ? prevDayInfo.formattedWithDay : DAYS_OF_WEEK[prevShift.day];
          const prevDeptLabel = (prevShift.department || prevEmp.department || 'zaal') === 'keuken' ? 'Keuken 🍳' : 'Zaal 🍽️';
          const reasonNote = finalShift.employeeId === 'open_shift'
            ? 'opengesteld voor het team'
            : `overgedragen aan ${empName}`;

          setAutoWhatsAppModalData({
            isOpen: true,
            type: 'shift_change',
            shiftId: finalShift.id,
            targetName: prevEmp.name,
            targetPhone: prevEmp.phone,
            title: t(`WhatsApp naar ${prevEmp.name}: Bevestigde shift gewijzigd`, `WhatsApp to ${prevEmp.name}: Confirmed shift changed`),
            subtitle: t(
              `De bevestigde dienst van ${prevEmp.name} is ${reasonNote}. Stuur dit persoonlijke WhatsApp-bericht direct naar ${prevEmp.name}:`,
              `${prevEmp.name}'s confirmed shift was updated. Send this personal WhatsApp message directly to ${prevEmp.name}:`
            ),
            defaultMessage: generateShiftModificationWhatsAppText({
              employeeName: prevEmp.name,
              dayName: prevDayName,
              dateStr: prevDayInfo.shortDate,
              startTime: prevShift.startTime,
              endTime: prevShift.endTime,
              department: getDeptLabel(prevShift.department || prevEmp.department || 'zaal', lang, true),
              weekNumber: prevWeekNum,
              changeType: 'verwijderd',
              reasonNote,
              lang
            })
          });
          addLog(
            'WhatsApp Melding Klaargezet',
            `Persoonlijk WhatsApp-bericht voor ${prevEmp.name} klaargezet na wijziging van bevestigde dienst`
          );
        }
      } else if (finalShift.employeeId && finalShift.employeeId !== 'open_shift' && empObj) {
        const prevDayInfo = prevShift ? getLocalizedDayDateInfo(prevWeekNum, prevShift.day, lang) : getLocalizedDayDateInfo(weekNum, finalShift.day, lang);
        const prevDayName = prevShift
          ? (isSpecialDaysWeek(prevWeekNum) ? prevDayInfo.formattedWithDay : getDayName(prevShift.day, lang))
          : getDayName(finalShift.day, lang);
        const prevRangeLoc = prevShift
          ? formatShiftRangeDisplay(prevShift.startTime, prevShift.endTime, lang, prevShift.department || empObj.department || 'zaal')
          : '';
        const previousSummary = prevShift
          ? `${prevDayName}${isSpecialDaysWeek(prevWeekNum) ? '' : ` ${prevDayInfo.shortDate}`} (${prevRangeLoc})`
          : undefined;
        const newDeptLabel = getDeptLabel(finalShift.department || empObj.department || 'zaal', lang, true);
        const locNewDayInfo = getLocalizedDayDateInfo(weekNum, finalShift.day, lang);
        const locNewDayName = isSpecialDaysWeek(weekNum) ? locNewDayInfo.formattedWithDay : getDayName(finalShift.day, lang);

        if (unpublishedConfirmed) {
          setAutoWhatsAppModalData({
            isOpen: true,
            type: 'shift_change',
            shiftId: finalShift.id,
            targetName: empObj.name,
            targetPhone: empObj.phone,
            title: t(`WhatsApp naar ${empObj.name}: Bevestigde shift ingetrokken`, `WhatsApp to ${empObj.name}: Confirmed shift withdrawn`),
            subtitle: t(
              `De bevestigde dienst van ${empObj.name} is teruggezet naar ontwerp/ingetrokken. Stuur dit persoonlijke WhatsApp-bericht direct naar ${empObj.name}:`,
              `${empObj.name}'s confirmed shift was moved back to draft/withdrawn. Send this WhatsApp message directly to ${empObj.name}:`
            ),
            defaultMessage: generateShiftModificationWhatsAppText({
              employeeName: empObj.name,
              dayName: locNewDayName,
              dateStr: locNewDayInfo.shortDate,
              startTime: finalShift.startTime,
              endTime: finalShift.endTime,
              department: newDeptLabel,
              weekNumber: weekNum,
              changeType: 'verwijderd',
              reasonNote: t('tijdelijk ingetrokken / aangepast naar ontwerp', 'temporarily withdrawn / moved to draft'),
              lang
            })
          });
        } else {
          setAutoWhatsAppModalData({
            isOpen: true,
            type: 'shift_change',
            shiftId: finalShift.id,
            targetName: empObj.name,
            targetPhone: empObj.phone,
            title: t(`WhatsApp naar ${empObj.name}: Bevestigde shift gewijzigd`, `WhatsApp to ${empObj.name}: Confirmed shift updated`),
            subtitle: t(
              `De bevestigde dienst van ${empObj.name} is aangepast. Stuur dit persoonlijke WhatsApp-bericht direct naar ${empObj.name}:`,
              `${empObj.name}'s confirmed shift has been updated. Send this personal WhatsApp message directly to ${empObj.name}:`
            ),
            defaultMessage: generateShiftModificationWhatsAppText({
              employeeName: empObj.name,
              dayName: locNewDayName,
              dateStr: locNewDayInfo.shortDate,
              startTime: finalShift.startTime,
              endTime: finalShift.endTime,
              department: newDeptLabel,
              weekNumber: weekNum,
              changeType: 'aangepast',
              previousSummary,
              lang
            })
          });
        }
        addLog(
          'WhatsApp Melding Klaargezet',
          `Persoonlijk WhatsApp-bericht voor ${empObj.name} klaargezet na wijziging van bevestigde dienst`
        );
      }
    }

    // Als de shift zojuist is opengesteld (isOpenShift of 'open_shift'), stuur direct een bericht naar beschikbare personeelsleden die nog niet zijn ingepland
    const isNowOpen = finalShift.isOpenShift || finalShift.employeeId === 'open_shift';
    const wasAlreadyOpen = prevShift?.isOpenShift || prevShift?.employeeId === 'open_shift';
    if (finalShift.status === 'published' && isNowOpen && !wasAlreadyOpen) {
      const availableStaff = findAvailableUnscheduledStaffForShift(finalShift, employees, nextShifts, availabilities);
      if (availableStaff.length > 0) {
        const freedNotices = generateFreedShiftNotices(finalShift, availableStaff);
        setNotices(prev => {
          const combined = [...freedNotices, ...prev];
          saveNoticesToCloud(combined);
          return combined;
        });
      }
    }
  };

  // Action: Delete Shift
  const handleDeleteShift = (id: string) => {
    const target = shifts.find(s => s.id === id);
    if (!target) return;
    const nextShifts = shifts.filter(s => s.id !== id);
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);
    
    // Also clear associated swap requests
    const nextSwaps = swapRequests.filter(r => r.shiftId !== id);
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);

    const targetEmp = employees.find(e => e.id === target.employeeId);
    const empName = targetEmp?.name || 'Onbekend';
    const weekNum = target.weekNumber || CURRENT_WEEK_NUMBER;
    const weekLabel = isSpecialDaysWeek(weekNum) ? 'Speciale dagen' : `Week ${weekNum}`;
    const dayInfo = getDayDateInfo(weekNum, target.day);
    const dayName = isSpecialDaysWeek(weekNum) ? dayInfo.formattedWithDay : DAYS_OF_WEEK[target.day];
    const dateStrPart = isSpecialDaysWeek(weekNum) ? '' : ` (${dayInfo.shortDate})`;
    const deptLabel = (target.department || targetEmp?.department || 'zaal') === 'keuken' ? 'Keuken 🍳' : 'Zaal 🍽️';

    const targetDept = target.department || targetEmp?.department || 'zaal';
    const targetRangeNl = formatShiftRangeDisplay(target.startTime, target.endTime, 'nl', targetDept);
    const targetRangeLoc = formatShiftRangeDisplay(target.startTime, target.endTime, lang, targetDept);

    addLog('Dienst verwijderd', `Dienst van ${empName} op ${dayName}${dateStrPart} gecancelled [${weekLabel}]`);

    // Stuur personeel een direct bericht/notificatie als hun shift geannuleerd werd
    if (target.status === 'published' && target.employeeId && target.employeeId !== 'open_shift') {
      const cancelNotice: Notice = {
        id: `notice_shift_cancel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: `❌ Shift Geannuleerd: ${dayName}${dateStrPart} (${weekLabel})`,
        content: `Beste ${empName}, je ingeplande dienst op ${dayName}${dateStrPart} (${targetRangeNl}, ${deptLabel}) voor ${weekLabel} is geannuleerd/verwijderd uit het rooster door de beheerder.`,
        date: new Date().toISOString().split('T')[0],
        category: 'wijziging',
        department: targetDept,
        author: 'Hans Stevens (Beheerder)',
        targetEmployeeId: target.employeeId,
        readBy: [],
        dismissedBy: []
      };
      const nextNotices = [cancelNotice, ...notices];
      setNotices(nextNotices);
      saveNoticesToCloud(nextNotices);
    }

    // Automatisch WhatsApp-bericht voorbereiden/sturen wanneer een BEVESTIGDE shift verwijderd wordt
    if (target.acknowledged && targetEmp && target.employeeId !== 'open_shift') {
      const locDayInfo = getLocalizedDayDateInfo(weekNum, target.day, lang);
      const locDayName = isSpecialDaysWeek(weekNum) ? locDayInfo.formattedWithDay : getDayName(target.day, lang);
      const locDeptLabel = getDeptLabel(targetDept, lang, true);
      setAutoWhatsAppModalData({
        isOpen: true,
        type: 'shift_change',
        shiftId: target.id,
        targetName: targetEmp.name,
        targetPhone: targetEmp.phone,
        title: t(`WhatsApp naar ${targetEmp.name}: Bevestigde shift verwijderd`, `WhatsApp to ${targetEmp.name}: Confirmed shift removed`),
        subtitle: t(
          `De bevestigde dienst van ${targetEmp.name} op ${dayName}${dateStrPart} (${targetRangeNl}) is verwijderd. Stuur dit persoonlijke WhatsApp-bericht direct naar ${targetEmp.name}:`,
          `${targetEmp.name}'s confirmed shift on ${locDayName} (${targetRangeLoc}) was removed. Send this personal WhatsApp message directly to ${targetEmp.name}:`
        ),
        defaultMessage: generateShiftModificationWhatsAppText({
          employeeName: targetEmp.name,
          dayName: locDayName,
          dateStr: locDayInfo.shortDate,
          startTime: target.startTime,
          endTime: target.endTime,
          department: locDeptLabel,
          weekNumber: weekNum,
          changeType: 'verwijderd',
          lang
        })
      });
      addLog(
        'WhatsApp Melding Klaargezet',
        `Persoonlijk WhatsApp-bericht voor ${targetEmp.name} klaargezet na verwijderen van bevestigde dienst`
      );
    }
  };

  // Action: Publish schedule for a specific week (or all) & alert team
  const handlePublishAllDrafts = (targetWeek?: number, targetDepartment?: Department) => {
    const targetW = targetWeek !== undefined ? targetWeek : CURRENT_WEEK_NUMBER;
    const scopedDept: Department | undefined = appMode === 'keuken' ? 'keuken' : targetDepartment;
    const isKitchenScope = scopedDept === 'keuken';
    const isZaalScope = scopedDept === 'zaal';
    const matchesScope = (s: Shift) => {
      if (!scopedDept) return true;
      return getShiftDepartment(s, employees) === scopedDept;
    };

    const weekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === targetW && matchesScope(s));
    
    if (weekShifts.length === 0 && targetWeek !== undefined) {
      return;
    }

    const publishedShifts = shifts.map(s => {
      if ((targetWeek === undefined || (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek) && matchesScope(s)) {
        return { ...s, status: 'published' as const };
      }
      return s;
    });
    setShifts(publishedShifts);
    saveShiftsToCloud(publishedShifts);
    
    const weekLabel = targetWeek ? `Week ${targetWeek}` : t('Alle Weken', 'All Weeks');
    const deptBadge = isKitchenScope
      ? t(' (Keuken)', ' (Kitchen)')
      : isZaalScope
        ? t(' (Zaal)', ' (Floor)')
        : '';
    const publishedCount = targetWeek !== undefined ? weekShifts.length : shifts.filter(matchesScope).length;

    // Add nice system log
    addLog('Rooster Gepubliceerd', `Planning voor ${weekLabel}${deptBadge} (${publishedCount} diensten) officieel geactiveerd en zichtbaar gemaakt voor het personeel`);

    // Insert automatic notice to the group notice board
    const wMeta = targetWeek ? getWeekMeta(targetWeek) : null;
    const dateRangeStr = wMeta?.dateRange ? ` (${wMeta.dateRange})` : '';
    const newNotice: Notice = {
      id: `notice_${Date.now()}`,
      title: isKitchenScope
        ? `🍳 Kitchen Schedule ${weekLabel} published! / Keukenplanning ${weekLabel} gepubliceerd!`
        : isZaalScope
          ? `🍽️ Zaalplanning ${weekLabel} is gepubliceerd!`
          : `📢 Planning ${weekLabel} is gepubliceerd!`,
      content: isKitchenScope
        ? `De keukenplanning voor ${weekLabel}${dateRangeStr} staat live! / The kitchen schedule for ${weekLabel}${dateRangeStr} is now live in the staff portal!`
        : isZaalScope
          ? `De officiële zaalplanning voor ${weekLabel}${dateRangeStr} staat nu live in het personeelsportaal! Bekijk direct jouw ingeplande diensten en bevestig deze als "Gezien".`
          : `De officiële planning voor ${weekLabel}${dateRangeStr} staat nu live in het personeelsportaal! Bekijk direct jouw ingeplande diensten en bevestig deze als "Gezien".`,
      date: new Date().toISOString().split('T')[0],
      category: 'planning',
      department: scopedDept || 'all',
      author: 'Hans Stevens (Beheerder)'
    };
    const nextNotices = [newNotice, ...notices];
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);

    // Auto WhatsApp prompt for schedule publication
    if (isAutoWhatsAppPromptEnabled()) {
      setAutoWhatsAppModalData({
        isOpen: true,
        type: 'schedule_publish',
        title: t(`Planning ${weekLabel}${deptBadge} Gepubliceerd!`, `Schedule ${weekLabel}${deptBadge} Published!`),
        subtitle: t(
          `Het rooster staat direct live in het personeelsportaal en op het mededelingenbord. Deel dit direct in de WhatsApp teamgroep:`,
          `The schedule is live in the staff portal. Share it directly in the team WhatsApp group:`
        ),
        defaultMessage: generateScheduleUpdateWhatsAppText({
          weekNumber: targetWeek || CURRENT_WEEK_NUMBER,
          shiftsCount: publishedCount,
          shifts: publishedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === (targetWeek || CURRENT_WEEK_NUMBER) && matchesScope(s)),
          employees,
          department: scopedDept,
          notes: t(
            `De definitieve planning voor ${weekLabel}${deptBadge} staat online in het personeelsportaal. Gelieve je diensten te bekijken en te bevestigen!`,
            `The final schedule for ${weekLabel}${deptBadge} is online in the staff portal. Please check and confirm your shifts!`
          ),
          lang
        })
      });
    }

    // Automatic Cloud Backup Snapshot of the finalized schedule
    const weekForBackup = targetWeek || CURRENT_WEEK_NUMBER;
    const finalizedWeekShifts = publishedShifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === weekForBackup);
    createScheduleBackupInCloud(
      weekForBackup,
      finalizedWeekShifts,
      'Hans Stevens (Beheerder)',
      `Definitieve Planning Week ${weekForBackup}${deptBadge} (${publishedCount} diensten)`,
      `Automatische cloud snapshot bij publiceren van ${publishedCount} diensten${deptBadge}`,
      true
    ).then(() => {
      addLog('Cloud Backup Aangemaakt', `Definitieve planning voor Week ${weekForBackup}${deptBadge} veilig gearchiveerd in Google Cloud Firestore`);
    }).catch(err => {
      console.warn('Cloud schedule backup error:', err);
    });
  };

  // Action: Unpublish / Hide schedule for a specific week (set back to draft / invisible for staff)
  const handleUnpublishWeek = (targetWeek: number, targetDepartment?: Department) => {
    const scopedDept: Department | undefined = appMode === 'keuken' ? 'keuken' : targetDepartment;
    const matchesScope = (s: Shift) => {
      if (!scopedDept) return true;
      return getShiftDepartment(s, employees) === scopedDept;
    };
    const targetShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek && matchesScope(s));
    if (targetShifts.length === 0) return;

    const unpublishedShifts = shifts.map(s => {
      if ((s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek && matchesScope(s)) {
        return { ...s, status: 'draft' as const, acknowledged: false };
      }
      return s;
    });

    setShifts(unpublishedShifts);
    saveShiftsToCloud(unpublishedShifts);

    const deptBadge = scopedDept === 'keuken'
      ? ' (Keuken)'
      : scopedDept === 'zaal'
        ? ' (Zaal)'
        : '';
    addLog('Rooster Ingetrokken', `Planning voor Week ${targetWeek}${deptBadge} (${targetShifts.length} diensten) teruggezet naar concept / tijdelijk onzichtbaar gemaakt voor medewerkers`);
  };

  // Action: Register new Employee member
  const handleAddEmployee = (empData: Omit<Employee, 'id'>): Employee => {
    const id = `emp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newEmp: Employee = {
      ...empData,
      id
    };
    const updatedTombstones = removeDeletedEmployeeTombstones([{ id, name: empData.name }]);
    const nextEmployees = sortEmployeesByFirstName(deduplicateEmployees([...employees, newEmp]));
    setEmployees(nextEmployees);
    localStorage.setItem('cafe_employees', JSON.stringify(nextEmployees));
    saveEmployeesToCloud(nextEmployees, updatedTombstones);
    addLog('Medewerker Geregistreerd', `${empData.name} toegevoegd aan de database`);
    return newEmp;
  };

  // Action: Edit Employee details
  const handleUpdateEmployee = (updatedEmp: Employee) => {
    const nextEmployees = sortEmployeesByFirstName(deduplicateEmployees(employees.map(e => e.id === updatedEmp.id ? updatedEmp : e)));
    setEmployees(nextEmployees);
    saveEmployeesToCloud(nextEmployees);
    addLog('Medewerkerinfo aangepast', `${updatedEmp.name} dossier bijgewerkt`);
  };

  // Action: Delete Employee
  const handleDeleteEmployee = (id: string) => {
    if (id === 'emp1') return;
    const target = employees.find(e => e.id === id);
    if (target) {
      setEmployeeToDelete(target);
    }
  };

  const confirmDeleteEmployee = (id: string) => {
    if (id === 'emp1') {
      setEmployeeToDelete(null);
      return;
    }
    const target = employees.find(e => e.id === id);
    if (!target) {
      setEmployeeToDelete(null);
      return;
    }

    const normTargetName = normalizeEmployeeName(target.name);
    const matchingIds = new Set(
      employees
        .filter(e => e.id === id || (normTargetName && normalizeEmployeeName(e.name) === normTargetName))
        .map(e => e.id)
    );
    matchingIds.add(id);

    const updatedTombstones = addDeletedEmployeeTombstones(
      Array.from(matchingIds).map(mid => ({ id: mid, name: target.name }))
    );

    const nextEmployees = employees.filter(e => !matchingIds.has(e.id));
    setEmployees(nextEmployees);
    localStorage.setItem('cafe_employees', JSON.stringify(nextEmployees));
    saveEmployeesToCloud(nextEmployees, updatedTombstones);

    // Delete associated shifts
    const nextShifts = shifts.filter(s => !matchingIds.has(s.employeeId));
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);

    // Clear associated swap requests
    const nextSwaps = swapRequests.filter(
      r => !matchingIds.has(r.requesterId) && !matchingIds.has(r.targetEmployeeId || '')
    );
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);

    // Clear associated availabilities in state & Firestore
    const deletedAvails = availabilities.filter(a => matchingIds.has(a.employeeId));
    const nextAvails = availabilities.filter(a => !matchingIds.has(a.employeeId));
    setAvailabilities(nextAvails);
    saveAllAvailabilitiesToCloud(nextAvails);

    matchingIds.forEach(mid => {
      deleteEmployeeFromCloudStorage(
        mid,
        target.name,
        deletedAvails.filter(a => a.employeeId === mid)
      );
    });

    addLog('Medewerker Definitief Verwijderd', `${target.name} is permanent verwijderd uit het systeem en de cloud`);
    setEmployeeToDelete(null);
  };

  // Action: Bulk Synchronize Employees from Excel/CSV (add, update, delete)
  const handleBulkSyncEmployees = (newEmployeeList: Employee[], removedIds: string[]) => {
    // Hans Stevens (emp1) must never be accidentally removed
    const safeRemovedIds = removedIds.filter(id => id !== 'emp1');
    const removedEntries = safeRemovedIds.map(rid => ({
      id: rid,
      name: employees.find(e => e.id === rid)?.name
    }));
    if (removedEntries.length > 0) {
      addDeletedEmployeeTombstones(removedEntries);
    }
    const updatedTombstones = removeDeletedEmployeeTombstones(
      newEmployeeList.map(e => ({ id: e.id, name: e.name }))
    );

    const safeList = deduplicateEmployees(newEmployeeList);
    const sortedList = sortEmployeesByFirstName(safeList);
    setEmployees(sortedList);
    localStorage.setItem('cafe_employees', JSON.stringify(sortedList));
    saveEmployeesToCloud(sortedList, updatedTombstones);

    if (safeRemovedIds.length > 0) {
      const nextShifts = shifts.filter(s => !safeRemovedIds.includes(s.employeeId));
      setShifts(nextShifts);
      saveShiftsToCloud(nextShifts);

      const nextSwaps = swapRequests.filter(r => !safeRemovedIds.includes(r.requesterId) && !safeRemovedIds.includes(r.targetEmployeeId || ''));
      setSwapRequests(nextSwaps);
      saveSwapRequestsToCloud(nextSwaps);

      const deletedAvails = availabilities.filter(a => safeRemovedIds.includes(a.employeeId));
      const nextAvails = availabilities.filter(a => !safeRemovedIds.includes(a.employeeId));
      setAvailabilities(nextAvails);
      saveAllAvailabilitiesToCloud(nextAvails);

      safeRemovedIds.forEach(rid => {
        const name = employees.find(e => e.id === rid)?.name;
        deleteEmployeeFromCloudStorage(
          rid,
          name,
          deletedAvails.filter(a => a.employeeId === rid)
        );
      });
    }
    addLog(
      'Personeel Gesynchroniseerd (Excel/CSV)',
      `Personeelsbestand bijgewerkt: ${safeList.length} medewerkers in totaal (${safeRemovedIds.length} definitief verwijderd)`
    );
  };

  // Action: Post group notice
  const handleAddNotice = (noticeData: Omit<Notice, 'id' | 'date'>) => {
    const id = `notice_${Date.now()}`;
    const newNotice: Notice = {
      ...noticeData,
      department: noticeData.department || (appMode === 'keuken' ? 'keuken' : 'all'),
      id,
      date: new Date().toISOString().split('T')[0]
    };
    const nextNotices = [newNotice, ...notices];
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
    addLog('Mededeling geplaatst', `Groepsbericht geplaatst: "${noticeData.title}"`);

    // Auto WhatsApp prompt for notice publication
    if (isAutoWhatsAppPromptEnabled()) {
      setAutoWhatsAppModalData({
        isOpen: true,
        type: 'notice_posted',
        title: t(`Bericht geplaatst: "${newNotice.title}"`, `Notice posted: "${newNotice.title}"`),
        subtitle: t(
          `Het bericht staat direct live in het personeelsportaal en op het mededelingenbord. Deel dit direct via WhatsApp:`,
          `The notice is live in the staff portal. Share it directly via WhatsApp:`
        ),
        defaultMessage: generateNoticeWhatsAppText(newNotice, undefined, lang)
      });
    }
  };

  // Action: Manual trigger to share any schedule week via WhatsApp
  const handleShareWhatsAppSchedule = (targetWeek: number) => {
    const isKitchenScope = appMode === 'keuken';
    const weekShifts = shifts.filter(s => (s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek && s.status === 'published');
    const scopedShifts = isKitchenScope
      ? weekShifts.filter(s => {
          const emp = employees.find(e => e.id === s.employeeId);
          return (s.department || emp?.department || 'zaal') === 'keuken';
        })
      : weekShifts;
    setAutoWhatsAppModalData({
      isOpen: true,
      type: 'schedule_update',
      title: t(
        `Deel ${isKitchenScope ? 'Keukenrooster' : 'Rooster'} Week ${targetWeek}`,
        `Share ${isKitchenScope ? 'Kitchen Schedule' : 'Schedule'} Week ${targetWeek}`
      ),
      subtitle: t(
        `Stuur de actuele weekplanning van Week ${targetWeek} direct via WhatsApp naar de teamgroep:`,
        `Send the current Week ${targetWeek} schedule directly via WhatsApp to the team group:`
      ),
      defaultMessage: generateScheduleUpdateWhatsAppText({
        weekNumber: targetWeek,
        shiftsCount: scopedShifts.length,
        shifts: scopedShifts,
        employees: employees,
        department: isKitchenScope ? 'keuken' : undefined,
        lang
      })
    });
  };

  // Action: Manual trigger to share a notice via WhatsApp
  const handleShareWhatsAppNotice = (notice: Notice) => {
    setAutoWhatsAppModalData({
      isOpen: true,
      type: 'notice_posted',
      title: t(`Deel Bericht: "${notice.title}"`, `Share Notice: "${notice.title}"`),
      subtitle: t(
        `Stuur dit mededelingenbord-bericht direct via WhatsApp naar het team:`,
        `Send this notice directly via WhatsApp to the team:`
      ),
      defaultMessage: generateNoticeWhatsAppText(notice, undefined, lang)
    });
  };

  // Action: Delete group notice (Manager)
  const handleDeleteNotice = (noticeId: string) => {
    const target = notices.find(n => n.id === noticeId);
    const nextNotices = notices.filter(n => n.id !== noticeId);
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
    if (target) {
      addLog('Mededeling Verwijderd', `Bericht "${target.title}" verwijderd door de beheerder`);
    }
  };

  // Action: Add comment to a notice (Staff or Manager)
  const handleAddNoticeComment = (
    noticeId: string,
    authorId: string,
    authorName: string,
    authorRole: 'beheerder' | 'medewerker',
    content: string
  ) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const newComment = {
      id: `comment_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      authorId,
      authorName,
      authorRole,
      content: trimmed,
      createdAt: Date.now()
    };
    const nextNotices = notices.map(n => {
      if (n.id !== noticeId) return n;
      return {
        ...n,
        comments: [...(n.comments || []), newComment]
      };
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
    addLog('Reactie op Mededeling', `${authorName} heeft gereageerd op een mededeling`);
  };

  // Action: Toggle emoji reaction on notice
  const handleToggleNoticeReaction = (noticeId: string, emoji: string, employeeId: string) => {
    const nextNotices = notices.map(n => {
      if (n.id !== noticeId) return n;
      const reactions = { ...(n.reactions || {}) };
      const currentList = reactions[emoji] || [];
      const hasReacted = currentList.includes(employeeId);
      if (hasReacted) {
        const filtered = currentList.filter(id => id !== employeeId);
        if (filtered.length === 0) {
          delete reactions[emoji];
        } else {
          reactions[emoji] = filtered;
        }
      } else {
        reactions[emoji] = [...currentList, employeeId];
      }
      return { ...n, reactions };
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Action: Delete comment on notice
  const handleDeleteNoticeComment = (noticeId: string, commentId: string) => {
    const nextNotices = notices.map(n => {
      if (n.id !== noticeId) return n;
      return {
        ...n,
        comments: (n.comments || []).filter(c => c.id !== commentId)
      };
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Action: Mark notice as read / viewed by employee (disappears once viewed)
  const handleMarkNoticeRead = (noticeId: string, employeeId: string) => {
    const nextNotices = notices.map(n => {
      if (n.id !== noticeId) return n;
      const readBy = Array.from(new Set([...(n.readBy || []), employeeId]));
      return { ...n, readBy };
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Action: Dismiss notice (so it permanently disappears for this employee once viewed)
  const handleDismissNotice = (noticeId: string, employeeId: string) => {
    const nextNotices = notices.map(n => {
      if (n.id !== noticeId) return n;
      const readBy = Array.from(new Set([...(n.readBy || []), employeeId]));
      const dismissedBy = Array.from(new Set([...(n.dismissedBy || []), employeeId]));
      return { ...n, readBy, dismissedBy };
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  const handleDismissMultipleNoticesForEmployee = (noticeIds: string[], employeeId: string) => {
    if (noticeIds.length === 0) return;
    const idSet = new Set(noticeIds);
    const nextNotices = notices.map(n => {
      if (!idSet.has(n.id)) return n;
      const readBy = Array.from(new Set([...(n.readBy || []), employeeId]));
      const dismissedBy = Array.from(new Set([...(n.dismissedBy || []), employeeId]));
      return { ...n, readBy, dismissedBy };
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Action: Mark all notices as read for an employee
  const handleMarkAllNoticesRead = (employeeId: string) => {
    const nextNotices = notices.map(n => {
      if (!n.targetEmployeeId || n.targetEmployeeId === employeeId) {
        const readBy = Array.from(new Set([...(n.readBy || []), employeeId]));
        const dismissedBy = Array.from(new Set([...(n.dismissedBy || []), employeeId]));
        return { ...n, readBy, dismissedBy };
      }
      return n;
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Action: Dismiss multiple manager alerts at once
  const handleDismissAllManagerAlerts = (noticeIds: string[]) => {
    if (noticeIds.length === 0) return;
    const idSet = new Set(noticeIds);
    const nextNotices = notices.map(n => {
      if (!idSet.has(n.id)) return n;
      const readBy = Array.from(new Set([...(n.readBy || []), 'beheerder']));
      const dismissedBy = Array.from(new Set([...(n.dismissedBy || []), 'beheerder']));
      return { ...n, readBy, dismissedBy };
    });
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Real-time browser notification when a new manager alert arrives via cloud sync
  useEffect(() => {
    const unreadAlerts = notices.filter(
      n =>
        n.targetEmployeeId === 'beheerder' &&
        !n.readBy?.includes('beheerder') &&
        !n.dismissedBy?.includes('beheerder') &&
        (appMode !== 'keuken' || isKitchenRelatedNotice(n, shifts, employees))
    );

    if (seenManagerAlertIdsRef.current === null) {
      seenManagerAlertIdsRef.current = new Set(unreadAlerts.map(a => a.id));
      return;
    }

    const newlyArrived = unreadAlerts.filter(a => !seenManagerAlertIdsRef.current!.has(a.id));
    unreadAlerts.forEach(a => seenManagerAlertIdsRef.current!.add(a.id));

    if (
      managerLoggedIn &&
      newlyArrived.length > 0 &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      const latest = newlyArrived[0];
      try {
        new window.Notification(latest.title, {
          body: latest.content,
          tag: latest.id
        });
      } catch {
        // Ignore browser notification restrictions in sandboxed contexts
      }
    }
  }, [notices, managerLoggedIn, appMode, shifts, employees]);

  // Action: Employee or Manager marks shift as acknowledged/unacknowledged
  const handleAcknowledgeShift = (shiftId: string, confirmed: boolean = true, by?: string) => {
    const nextShifts = shifts.map(s => {
      if (s.id !== shiftId) return s;
      return {
        ...s,
        acknowledged: confirmed,
        acknowledgedBy: confirmed ? (by || 'Hans Stevens (Beheerder)') : undefined,
        acknowledgedAt: confirmed ? Date.now() : undefined,
        updatedAt: Date.now()
      };
    });
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);

    const targetShift = shifts.find(s => s.id === shiftId);
    if (targetShift) {
      const emp = employees.find(e => e.id === targetShift.employeeId);
      addLog(
        confirmed ? 'Dienst Bevestigd' : 'Bevestiging Herroepen',
        `${emp ? emp.name : 'Medewerker'} dienst op ${DAYS_OF_WEEK[targetShift.day]} is ${confirmed ? 'bevestigd (akkoord)' : 'teruggezet naar onbevestigd'}${by ? ` door ${by}` : ''}`
      );
    }
  };

  // Action: Manager bulk-acknowledges all published shifts of a week
  const handleBulkAcknowledgeWeek = (targetWeek: number, confirmed: boolean = true) => {
    const isKitchenScope = appMode === 'keuken';
    const nextShifts = shifts.map(s => {
      const emp = employees.find(e => e.id === s.employeeId);
      const matchesDept = !isKitchenScope || (s.department || emp?.department || 'zaal') === 'keuken';
      if ((s.weekNumber || CURRENT_WEEK_NUMBER) === targetWeek && s.status === 'published' && matchesDept) {
        return {
          ...s,
          acknowledged: confirmed,
          acknowledgedBy: confirmed ? 'Hans Stevens (Beheerder)' : undefined,
          acknowledgedAt: confirmed ? Date.now() : undefined,
          updatedAt: Date.now()
        };
      }
      return s;
    });
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);
    addLog(
      'Weekrooster Bevestigd',
      `Alle gepubliceerde diensten van Week ${targetWeek} zijn ${confirmed ? 'in 1x bevestigd door beheerder' : 'teruggezet naar onbevestigd'}`
    );
  };

  const handleUpdateAvailability = (employeeId: string, weekNumber: number, days: DayAvailability[]) => {
    const newEntry: EmployeeAvailability = {
      id: `av_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`,
      employeeId,
      weekNumber,
      days
    };

    setAvailabilities(prev => {
      const existingIdx = prev.findIndex(a => a.employeeId === employeeId && a.weekNumber === weekNumber);
      let nextAvails: EmployeeAvailability[];
      if (existingIdx > -1) {
        nextAvails = [...prev];
        nextAvails[existingIdx] = {
          ...nextAvails[existingIdx],
          days
        };
      } else {
        nextAvails = [...prev, newEntry];
      }
      saveAllAvailabilitiesToCloud(nextAvails);
      return nextAvails;
    });

    const emp = employees.find(e => e.id === employeeId);
    addLog(
      'Beschikbaarheid Doorgegeven',
      `${emp?.name || 'Medewerker'} heeft beschikbaarheden voor Week ${weekNumber} ingevuld of bijgewerkt`
    );

    // Save & Backup to Firebase Cloud Firestore
    if (emp) {
      saveAvailabilityToCloudAndBackup(
        newEntry,
        emp.name,
        emp.department || 'zaal',
        'Ingezonden via personeelsportaal',
        'staff_portal'
      ).then(() => {
        addLog(
          'Cloud Backup Beschikbaarheid',
          `Beschikbaarheid van ${emp.name} (Week ${weekNumber}) automatisch opgeslagen in Google Cloud Backup`
        );
      }).catch(err => {
        console.warn('Cloud backup availability error:', err);
      });
    }
  };

  const handleBulkUpdateAvailability = (
    updatedAvailabilities: { employeeId: string; weekNumber: number; days: DayAvailability[]; notes?: string }[]
  ) => {
    if (!updatedAvailabilities || updatedAvailabilities.length === 0) return;

    setAvailabilities(prev => {
      const nextList = [...prev];
      for (const item of updatedAvailabilities) {
        const idx = nextList.findIndex(a => a.employeeId === item.employeeId && a.weekNumber === item.weekNumber);
        const entry: EmployeeAvailability = {
          id: idx > -1 ? nextList[idx].id : `av_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          employeeId: item.employeeId,
          weekNumber: item.weekNumber,
          days: item.days
        };
        if (idx > -1) {
          nextList[idx] = entry;
        } else {
          nextList.push(entry);
        }
      }
      saveAllAvailabilitiesToCloud(nextList);
      return nextList;
    });

    const uniqueEmpIds = new Set(updatedAvailabilities.map(i => i.employeeId));
    if (uniqueEmpIds.size === 1) {
      const emp = employees.find(e => e.id === updatedAvailabilities[0].employeeId);
      addLog(
        'Vaste Beschikbaarheid Bijgewerkt',
        `Beschikbaarheid van ${emp?.name || 'Medewerker'} bijgewerkt over ${updatedAvailabilities.length} weken`
      );
    } else {
      const targetWeek = updatedAvailabilities[0]?.weekNumber || CURRENT_WEEK_NUMBER;
      addLog(
        'Excel Beschikbaarheid Geüpload',
        `${updatedAvailabilities.length} personeelsleden bijgewerkt via Excel bulk import voor Week ${targetWeek}`
      );
    }

    // Save each to Firebase Cloud Firestore with source 'excel'
    updatedAvailabilities.forEach(item => {
      const emp = employees.find(e => e.id === item.employeeId);
      if (emp) {
        const entry: EmployeeAvailability = {
          id: `av_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          employeeId: item.employeeId,
          weekNumber: item.weekNumber,
          days: item.days
        };
        saveAvailabilityToCloudAndBackup(
          entry,
          emp.name,
          emp.department || 'zaal',
          item.notes || 'In bulk geüpload via Excel spreadsheet',
          'excel'
        ).catch(err => {
          console.warn('Cloud backup excel availability error:', err);
        });
      }
    });
  };

  // Action: Save or update actual worked hours entry (staff or manager)
  const handleSaveWorkedHours = (entry: WorkedHoursEntry) => {
    const emp = employees.find(e => e.id === entry.employeeId);
    const enrichedEntry: WorkedHoursEntry = {
      ...entry,
      employeeName: entry.employeeName || emp?.name || 'Onbekend',
      updatedAt: Date.now(),
      formattedDate: formatDutchDateTime(Date.now())
    };

    setWorkedHours(prev => {
      const idx = prev.findIndex(
        item =>
          item.id === enrichedEntry.id ||
          (item.employeeId === enrichedEntry.employeeId &&
            item.weekNumber === enrichedEntry.weekNumber &&
            item.day === enrichedEntry.day)
      );
      const nextList = idx > -1
        ? prev.map((item, i) => (i === idx ? enrichedEntry : item))
        : [...prev, enrichedEntry];

      saveAllWorkedHoursToCloud(nextList);
      saveWorkedHoursEntryToCloud(enrichedEntry);
      return nextList;
    });

    addLog(
      'Effectief Gewerkte Uren Opgegeven',
      `${enrichedEntry.employeeName} registreerde ${enrichedEntry.hours}u voor ${DAYS_OF_WEEK[enrichedEntry.day]} (Week ${enrichedEntry.weekNumber})`
    );
  };

  // Action: Delete actual worked hours entry (resets day back to scheduled fallback)
  const handleDeleteWorkedHours = (entryId: string) => {
    const existing = workedHours.find(item => item.id === entryId);
    setWorkedHours(prev => {
      const nextList = prev.filter(item => item.id !== entryId);
      saveAllWorkedHoursToCloud(nextList);
      deleteWorkedHoursEntryFromCloud(entryId);
      return nextList;
    });
    if (existing) {
      addLog(
        'Gewerkte Uren Verwijderd',
        `Opgave van ${existing.employeeName || 'medewerker'} voor ${DAYS_OF_WEEK[existing.day]} (Week ${existing.weekNumber}) teruggezet naar planning`
      );
    }
  };

  // Action: Save / update manager app work log entry
  const handleSaveManagerWorkLog = (entry: ManagerWorkLogEntry) => {
    const normalized: ManagerWorkLogEntry = {
      ...entry,
      updatedAt: Date.now(),
      formattedDate: formatDutchDateTime()
    };
    setManagerWorkLogs(prev => {
      const idx = prev.findIndex(item => item.id === normalized.id || item.date === normalized.date);
      const next = idx >= 0
        ? prev.map((item, i) => (i === idx ? normalized : item))
        : [normalized, ...prev];
      const sorted = next.sort((a, b) => b.date.localeCompare(a.date));
      saveAllManagerWorkLogsToCloud(sorted);
      saveManagerWorkLogToCloud(normalized);
      return sorted;
    });
  };

  // Action: Delete manager app work log entry
  const handleDeleteManagerWorkLog = (logId: string) => {
    setManagerWorkLogs(prev => {
      const next = prev.filter(item => item.id !== logId);
      saveAllManagerWorkLogsToCloud(next);
      deleteManagerWorkLogFromCloud(logId);
      return next;
    });
  };

  // Action: Restore Schedule from Cloud Backup
  const handleRestoreSchedule = (restoredShifts: Shift[], weekNumber: number) => {
    setShifts(restoredShifts);
    saveShiftsToCloud(restoredShifts);
    addLog(
      'Planning Hersteld uit Backup',
      `Definitieve planning voor Week ${weekNumber} (${restoredShifts.length} diensten) hersteld via Cloud Archief`
    );
  };

  const handleBatchUpdateShifts = (newShifts: Shift[], logDetails?: string) => {
    setShifts(newShifts);
    saveShiftsToCloud(newShifts);
    if (logDetails) {
      addLog('Planning Bijgewerkt (Cloud)', logDetails);
    }
  };

  // Action: Employee submits shift swap
  const handleAddSwapRequest = (swapData: Omit<SwapRequest, 'id' | 'status' | 'date'>) => {
    const id = `swap_${Date.now()}`;
    const req: SwapRequest = {
      ...swapData,
      id,
      status: 'pending',
      date: new Date().toISOString().split('T')[0]
    };
    const nextSwaps = [req, ...swapRequests];
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);
    
    const requesterEmp = employees.find(e => e.id === swapData.requesterId);
    const requester = requesterEmp?.name || 'Onbekend';
    const targetEmp = swapData.targetEmployeeId ? employees.find(e => e.id === swapData.targetEmployeeId) : null;
    const shift = shifts.find(s => s.id === swapData.shiftId);
    addLog(
      'Ruilverzoek Ingediend',
      `${requester} vraagt om zijn dienst op ${shift ? DAYS_OF_WEEK[shift.day] : '?' } te ruilen`
    );

    const newNoticesToAdd: Notice[] = [];

    // Duidelijke melding voor de beheerder over het nieuwe ruilverzoek
    if (shift) {
      const shiftDept = shift.department || requesterEmp?.department || 'zaal';
      const weekNum = shift.weekNumber || CURRENT_WEEK_NUMBER;
      const dayInfo = getDayDateInfo(weekNum, shift.day);
      const dayLabel = isSpecialDaysWeek(weekNum) ? dayInfo.formattedWithDay : `${DAYS_OF_WEEK[shift.day]} (${dayInfo.shortDate})`;
      const rangeStr = formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shiftDept);
      const weekLabel = isSpecialDaysWeek(weekNum) ? 'Speciale dagen' : `Week ${weekNum}`;
      const targetPart = targetEmp ? ` met ${targetEmp.name}` : ' (aangeboden aan collega’s)';
      const reasonPart = swapData.reason?.trim() ? ` — Reden: "${swapData.reason.trim()}"` : '';

      const managerSwapAlert: Notice = {
        id: `notice_mgr_swapreq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: `🔄 Ruilverzoek: ${requester}${targetEmp ? ` → ${targetEmp.name}` : ''}`,
        content: `${requester} wil de ${shiftDept === 'keuken' ? 'Keuken' : 'Zaal'}-shift op ${dayLabel} (${rangeStr}, ${weekLabel}) ruilen${targetPart}${reasonPart}.`,
        date: new Date().toISOString().split('T')[0],
        category: 'belangrijk',
        department: shiftDept,
        targetEmployeeId: 'beheerder',
        managerAlertType: 'swap_requested',
        shiftId: shift.id,
        weekNumber: weekNum,
        createdAt: Date.now(),
        author: 'Systeem'
      };
      newNoticesToAdd.push(managerSwapAlert);

      // Stuur direct een bericht/notificatie naar beschikbare personen met niet-ingeplande beschikbaarheden
      const availableStaff = findAvailableUnscheduledStaffForShift(shift, employees, shifts, availabilities);
      if (availableStaff.length > 0) {
        const freedNotices = generateFreedShiftNotices(shift, availableStaff);
        newNoticesToAdd.push(...freedNotices);
      }
    }

    if (newNoticesToAdd.length > 0) {
      const nextNotices = [...newNoticesToAdd, ...notices];
      setNotices(nextNotices);
      saveNoticesToCloud(nextNotices);
    }
  };

  // Action: Manager approves a shift trade request or assigns an open shift to a candidate
  const handleApproveSwap = (requestId: string, assignedCandidateId?: string) => {
    const req = swapRequests.find(r => r.id === requestId);
    if (!req) return;

    // Update shift owner in current state
    const targetShift = shifts.find(s => s.id === req.shiftId);
    if (targetShift) {
      const oldOwner = employees.find(e => e.id === targetShift.employeeId);
      
      // Select final recipient (either explicitly assigned candidate or target)
      let finalReceiverId = assignedCandidateId || req.targetEmployeeId;
      if (!finalReceiverId) {
        if (req.candidates && req.candidates.length > 0) {
          finalReceiverId = req.candidates[0].employeeId;
        } else {
          // Automatic assignment to another active colleague (excluding Extra staff who would hit 3 consecutive days)
          const candidates = employees.filter(e =>
            e.id !== req.requesterId &&
            e.role === oldOwner?.role &&
            e.active &&
            validateExtraConsecutiveDays(e, { day: targetShift.day, weekNumber: targetShift.weekNumber || CURRENT_WEEK_NUMBER }, shifts, targetShift.id).valid
          );
          finalReceiverId = candidates.length > 0 ? candidates[0].id : undefined;
        }
      }

      const newOwner = finalReceiverId ? employees.find(e => e.id === finalReceiverId) : undefined;
      if (newOwner) {
        const extraCheck = validateExtraConsecutiveDays(
          newOwner,
          { day: targetShift.day, weekNumber: targetShift.weekNumber || CURRENT_WEEK_NUMBER },
          shifts,
          targetShift.id
        );
        if (!extraCheck.valid) {
          return;
        }
      }
      if (!finalReceiverId) return;

      // Set request status to approved
      const nextSwaps = swapRequests.map(r => r.id === requestId ? { ...r, status: 'approved' as const } : r);
      setSwapRequests(nextSwaps);
      saveSwapRequestsToCloud(nextSwaps);

      // Mutate shift assignment and remove open shift flag & default open-shift note
      const swapNow = Date.now();
      const isInWeekSwap = isTimestampDuringWeek(targetShift.weekNumber || CURRENT_WEEK_NUMBER, swapNow);
      const nextShifts = shifts.map(s => s.id === targetShift.id ? { 
        ...s, 
        employeeId: finalReceiverId!,
        isOpenShift: false,
        notes: stripOpenShiftPromoNote(s.notes),
        acknowledged: false, // new colleague needs to view and re-confirm!
        updatedAt: swapNow,
        ...(isInWeekSwap
          ? {
              modifiedDuringWeek: true,
              modifiedDuringWeekAt: swapNow,
              modifiedDuringWeekSummary: req.isOpenShift
                ? 'Open shift ingevuld'
                : `Overgenomen van ${oldOwner?.name || 'collega'}`
            }
          : {})
      } : s);
      setShifts(nextShifts);
      saveShiftsToCloud(nextShifts);

      const swapDept = targetShift.department || newOwner?.department || oldOwner?.department || 'zaal';
      const swapRange = formatShiftRangeDisplay(targetShift.startTime, targetShift.endTime, 'nl', swapDept);
      const actionTitle = req.isOpenShift ? 'Openstaande Dienst Toegewezen' : 'Ruilverzoek Goedgekeurd';
      const logDetail = req.isOpenShift
        ? `Openstaande dienst op ${DAYS_OF_WEEK[targetShift.day]} (${swapRange}) toegewezen aan ${newOwner?.name}`
        : `Dienst op ${DAYS_OF_WEEK[targetShift.day]} verplaatst van ${oldOwner?.name} naar ${newOwner?.name}`;

      addLog(actionTitle, logDetail);

      // Automated Notice Board post to keep everybody informed!
      const updateNotice: Notice = {
        id: `notice_swap_${Date.now()}`,
        title: req.isOpenShift ? `🎉 Openstaande dienst ingevuld!` : `🔄 Roosterupdate: Goedgekeurde dienstruil!`,
        content: req.isOpenShift
          ? `De openstaande dienst op ${DAYS_OF_WEEK[targetShift.day]} (${swapRange}) is succesvol toegewezen aan ${newOwner?.name}. Bedankt voor het inspringen!`
          : `De beheerder heeft ingestemd met de ruil. De dienst op ${DAYS_OF_WEEK[targetShift.day]} (${swapRange}) is overgedragen van ${oldOwner?.name} naar ${newOwner?.name}.`,
        date: new Date().toISOString().split('T')[0],
        category: 'wijziging',
        department: targetShift.department || newOwner?.department || oldOwner?.department || 'zaal',
        shiftId: targetShift.id,
        weekNumber: targetShift.weekNumber || CURRENT_WEEK_NUMBER,
        createdAt: Date.now(),
        author: 'Systeem'
      };
      const nextNotices = [updateNotice, ...notices];
      setNotices(nextNotices);
      saveNoticesToCloud(nextNotices);
    }
  };

  // Action: Manager opens a shift for team candidates to sign up
  const handleOpenShiftForSwap = (shiftId: string, customReason?: string) => {
    const targetShift = shifts.find(s => s.id === shiftId);
    if (!targetShift) return;

    // 1. Mark shift as open in shifts list
    const nextShifts = shifts.map(s => s.id === shiftId ? { ...s, isOpenShift: true } : s);
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);

    // 2. Create or reuse SwapRequest for this open shift
    const existingReq = swapRequests.find(r => r.shiftId === shiftId && r.status === 'pending');
    if (!existingReq) {
      const newSwap: SwapRequest = {
        id: `swap_open_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        shiftId: targetShift.id,
        requesterId: 'beheerder',
        reason: customReason || 'Openstaande dienst: wie kan er inspringen? Schrijf je direct in!',
        status: 'pending',
        date: new Date().toISOString().split('T')[0],
        isOpenShift: true,
        candidates: []
      };
      const nextSwaps = [newSwap, ...swapRequests];
      setSwapRequests(nextSwaps);
      saveSwapRequestsToCloud(nextSwaps);
    }

    // 3. Post notice on board
    const dayName = DAYS_OF_WEEK[targetShift.day];
    const deptName = targetShift.department === 'keuken' ? 'Keuken' : 'Zaal';
    const openRange = formatShiftRangeDisplay(targetShift.startTime, targetShift.endTime, 'nl', targetShift.department || 'zaal');
    const notice: Notice = {
      id: `notice_open_${Date.now()}`,
      title: `📢 Openstaande dienst beschikbaar: ${dayName} (${openRange})`,
      content: `Er is een openstaande ${deptName}-dienst aangemeld op ${dayName} (${openRange}). Geïnteresseerde medewerkers kunnen zich nu intekenen via het Ruilbord in hun portaal!`,
      date: new Date().toISOString().split('T')[0],
      category: 'planning',
      department: targetShift.department || 'zaal',
      shiftId: targetShift.id,
      author: 'Beheerder'
    };

    // 4. Stuur direct een persoonlijk bericht naar medewerkers met niet-ingeplande beschikbaarheden
    const availableStaff = findAvailableUnscheduledStaffForShift(targetShift, employees, nextShifts, availabilities);
    const personalNotices = generateFreedShiftNotices(targetShift, availableStaff);

    const nextNotices = [...personalNotices, notice, ...notices];
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);

    addLog('Dienst Opengesteld', `Dienst op ${dayName} (${openRange}) opengesteld voor intekening (${availableStaff.length} beschikbare medewerkers genotificeerd)`);
  };

  // Action: Manager creates an open shift directly on the schedule and publishes to swap board
  const handleCreateOpenShift = (shiftData: Omit<Shift, 'id' | 'updatedAt'>, customReason?: string) => {
    const now = Date.now();
    const targetWeekNum = shiftData.weekNumber || CURRENT_WEEK_NUMBER;
    const isInWeekOpen = isTimestampDuringWeek(targetWeekNum, now);
    const id = `shift_${now}_${Math.random().toString(36).substring(2, 6)}`;
    const newShift: Shift = {
      ...shiftData,
      weekNumber: targetWeekNum,
      id,
      isOpenShift: true,
      updatedAt: now,
      ...(isInWeekOpen
        ? {
            modifiedDuringWeek: true,
            modifiedDuringWeekAt: now,
            modifiedDuringWeekSummary: 'Open shift tijdens week'
          }
        : {})
    };
    const nextShifts = [...shifts, newShift];
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);

    const newSwap: SwapRequest = {
      id: `swap_open_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      shiftId: id,
      requesterId: 'beheerder',
      reason: customReason || 'Openstaande dienst: wie kan er inspringen? Schrijf je direct in!',
      status: 'pending',
      date: new Date().toISOString().split('T')[0],
      isOpenShift: true,
      candidates: []
    };
    const nextSwaps = [newSwap, ...swapRequests];
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);

    const dayName = DAYS_OF_WEEK[newShift.day];
    const deptName = newShift.department === 'keuken' ? 'Keuken' : 'Zaal';
    const newOpenRange = formatShiftRangeDisplay(newShift.startTime, newShift.endTime, 'nl', newShift.department || 'zaal');
    const notice: Notice = {
      id: `notice_open_${Date.now()}`,
      title: `📢 Openstaande dienst beschikbaar: ${dayName} (${newOpenRange})`,
      content: `Er is een openstaande ${deptName}-dienst aangemaakt voor ${dayName} (${newOpenRange}) [Week ${newShift.weekNumber}]. Geïnteresseerde medewerkers kunnen zich nu direct intekenen via het Ruilbord in hun portaal!`,
      date: new Date().toISOString().split('T')[0],
      category: 'planning',
      department: newShift.department || 'zaal',
      shiftId: newShift.id,
      author: 'Beheerder'
    };

    // Stuur direct een persoonlijk bericht naar medewerkers met niet-ingeplande beschikbaarheden
    const availableStaff = findAvailableUnscheduledStaffForShift(newShift, employees, nextShifts, availabilities);
    const personalNotices = generateFreedShiftNotices(newShift, availableStaff);

    const nextNotices = [...personalNotices, notice, ...notices];
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);

    addLog('Openstaande dienst aangemaakt', `Openstaande dienst op ${dayName} (${newOpenRange}) opengesteld voor intekening [Week ${newShift.weekNumber}] (${availableStaff.length} beschikbare medewerkers genotificeerd)`);
  };

  // Action: Employee signs up as candidate for an open shift
  const handleSignUpForOpenShift = (swapId: string, employeeId: string, employeeName: string, note?: string) => {
    const candidate: SwapCandidate = {
      employeeId,
      employeeName,
      signedUpAt: Date.now(),
      note
    };
    const targetSwap = swapRequests.find(r => r.id === swapId);
    const alreadySignedUp = Boolean(targetSwap?.candidates?.some(c => c.employeeId === employeeId));
    const nextSwaps = swapRequests.map(r => {
      if (r.id !== swapId) return r;
      const existing = r.candidates || [];
      if (existing.some(c => c.employeeId === employeeId)) return r;
      return {
        ...r,
        candidates: [...existing, candidate]
      };
    });
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);
    addLog('Intekening op Open Dienst', `${employeeName} heeft zich ingetekend als kandidaat voor een openstaande shift`);

    if (!alreadySignedUp && targetSwap) {
      const shift = shifts.find(s => s.id === targetSwap.shiftId);
      const emp = employees.find(e => e.id === employeeId);
      const shiftDept = shift?.department || emp?.department || 'zaal';
      const weekNum = shift?.weekNumber || CURRENT_WEEK_NUMBER;
      const dayInfo = shift ? getDayDateInfo(weekNum, shift.day) : null;
      const dayLabel = shift && dayInfo
        ? (isSpecialDaysWeek(weekNum) ? dayInfo.formattedWithDay : `${DAYS_OF_WEEK[shift.day]} (${dayInfo.shortDate})`)
        : 'open shift';
      const rangeStr = shift ? formatShiftRangeDisplay(shift.startTime, shift.endTime, 'nl', shiftDept) : '';
      const weekLabel = isSpecialDaysWeek(weekNum) ? 'Speciale dagen' : `Week ${weekNum}`;

      const signupManagerAlert: Notice = {
        id: `notice_mgr_signup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: `🙋 Kandidaat voor open shift: ${employeeName}`,
        content: `${employeeName} heeft zich aangemeld voor de openstaande ${shiftDept === 'keuken' ? 'Keuken' : 'Zaal'}-shift op ${dayLabel}${rangeStr ? ` (${rangeStr}, ${weekLabel})` : ''}.`,
        date: new Date().toISOString().split('T')[0],
        category: 'belangrijk',
        department: shiftDept,
        targetEmployeeId: 'beheerder',
        managerAlertType: 'open_shift_signup',
        shiftId: shift?.id,
        weekNumber: weekNum,
        createdAt: Date.now(),
        author: 'Systeem'
      };
      const nextNotices = [signupManagerAlert, ...notices];
      setNotices(nextNotices);
      saveNoticesToCloud(nextNotices);
    }
  };

  // Action: Employee cancels their signup for an open shift
  const handleCancelSignUpOpenShift = (swapId: string, employeeId: string) => {
    const nextSwaps = swapRequests.map(r => {
      if (r.id !== swapId) return r;
      return {
        ...r,
        candidates: (r.candidates || []).filter(c => c.employeeId !== employeeId)
      };
    });
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);
  };

  // Action: Employee directly claims / fills themselves into an open shift ("zichzelf invullen")
  const handleSelfAssignOpenShift = (shiftId: string, employeeId: string) => {
    const targetShift = shifts.find(s => s.id === shiftId);
    const emp = employees.find(e => e.id === employeeId);
    if (!targetShift || !emp) return;

    const extraCheck = validateExtraConsecutiveDays(
      emp,
      { day: targetShift.day, weekNumber: targetShift.weekNumber || CURRENT_WEEK_NUMBER },
      shifts,
      targetShift.id
    );
    if (!extraCheck.valid) return;

    // Mutate shift assignment: claim open shift and strip open-shift call-to-action note
    const claimNow = Date.now();
    const isInWeekClaim = isTimestampDuringWeek(targetShift.weekNumber || CURRENT_WEEK_NUMBER, claimNow);
    const nextShifts = shifts.map(s => s.id === shiftId ? {
      ...s,
      employeeId,
      isOpenShift: false,
      notes: stripOpenShiftPromoNote(s.notes),
      status: 'published' as const,
      acknowledged: true, // Auto-acknowledged since employee claimed it themselves
      updatedAt: claimNow,
      ...(isInWeekClaim
        ? {
            modifiedDuringWeek: true,
            modifiedDuringWeekAt: claimNow,
            modifiedDuringWeekSummary: 'Open shift ingevuld'
          }
        : {})
    } : s);
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);

    // Resolve any matching pending SwapRequest
    const nextSwaps = swapRequests.map(r => {
      if (r.shiftId === shiftId && r.status === 'pending') {
        return { 
          ...r, 
          status: 'approved' as const, 
          targetEmployeeId: employeeId 
        };
      }
      return r;
    });
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);

    const dayName = DAYS_OF_WEEK[targetShift.day];
    const shiftDept = targetShift.department || emp.department || 'zaal';
    const deptName = shiftDept === 'keuken' ? 'Keuken' : 'Zaal';
    const claimRange = formatShiftRangeDisplay(targetShift.startTime, targetShift.endTime, 'nl', shiftDept);
    const weekNum = targetShift.weekNumber || CURRENT_WEEK_NUMBER;
    const dayInfo = getDayDateInfo(weekNum, targetShift.day);
    const dayLabel = isSpecialDaysWeek(weekNum) ? dayInfo.formattedWithDay : `${dayName} (${dayInfo.shortDate})`;
    const weekLabel = isSpecialDaysWeek(weekNum) ? 'Speciale dagen' : `Week ${weekNum}`;
    const nowTs = Date.now();

    addLog(
      'Zelf Ingevuld op Open Dienst',
      `${emp.name} heeft zichzelf ingeroosterd op ${dayLabel} (${claimRange}) [${deptName}, ${weekLabel}]`
    );

    // Duidelijke melding specifiek voor de beheerder
    const managerClaimAlert: Notice = {
      id: `notice_mgr_claimed_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
      title: `✅ Open shift ingenomen door ${emp.name}`,
      content: `${emp.name} heeft zojuist de openstaande ${deptName}-shift op ${dayLabel} (${claimRange}, ${weekLabel}) overgenomen en staat nu direct in het rooster.`,
      date: new Date().toISOString().split('T')[0],
      category: 'belangrijk',
      department: shiftDept,
      targetEmployeeId: 'beheerder',
      managerAlertType: 'open_shift_claimed',
      shiftId: targetShift.id,
      weekNumber: weekNum,
      createdAt: nowTs,
      author: 'Systeem'
    };

    // Automatic Notice Board announcement to celebrate and keep everyone in sync
    const claimNotice: Notice = {
      id: `notice_claimed_${nowTs}`,
      title: `🎉 Open dienst ingevuld door ${emp.name}!`,
      content: `${emp.name} heeft zich zojuist ingeschreven op de openstaande ${deptName}-dienst voor ${dayLabel} (${claimRange}). Bedankt voor het inspringen!`,
      date: new Date().toISOString().split('T')[0],
      category: 'planning',
      department: shiftDept,
      shiftId: targetShift.id,
      weekNumber: weekNum,
      createdAt: nowTs,
      readBy: ['beheerder'],
      dismissedBy: ['beheerder'],
      author: 'Systeem'
    };
    const nextNotices = [managerClaimAlert, claimNotice, ...notices];
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Action: A colleague directly accepts/takes over another colleague's swap request (peer-to-peer shift swap)
  const handleColleagueAcceptSwap = (requestId: string, acceptingEmployeeId: string) => {
    const req = swapRequests.find(r => r.id === requestId);
    if (!req || req.status !== 'pending') return;

    const targetShift = shifts.find(s => s.id === req.shiftId);
    const newOwner = employees.find(e => e.id === acceptingEmployeeId);
    if (!targetShift || !newOwner) return;

    const extraCheck = validateExtraConsecutiveDays(
      newOwner,
      { day: targetShift.day, weekNumber: targetShift.weekNumber || CURRENT_WEEK_NUMBER },
      shifts,
      targetShift.id
    );
    if (!extraCheck.valid) return;

    const oldOwner = employees.find(e => e.id === (req.requesterId || targetShift.employeeId));
    const oldOwnerName = oldOwner?.name || 'Collega';

    // Transfer shift ownership immediately and strip any leftover open-shift note
    const colleagueSwapNow = Date.now();
    const isInWeekColleagueSwap = isTimestampDuringWeek(targetShift.weekNumber || CURRENT_WEEK_NUMBER, colleagueSwapNow);
    const nextShifts = shifts.map(s => s.id === targetShift.id ? {
      ...s,
      employeeId: acceptingEmployeeId,
      isOpenShift: false,
      notes: stripOpenShiftPromoNote(s.notes),
      status: 'published' as const,
      acknowledged: true,
      acknowledgedBy: newOwner.name,
      acknowledgedAt: colleagueSwapNow,
      updatedAt: colleagueSwapNow,
      ...(isInWeekColleagueSwap
        ? {
            modifiedDuringWeek: true,
            modifiedDuringWeekAt: colleagueSwapNow,
            modifiedDuringWeekSummary: `Overgenomen van ${oldOwnerName}`
          }
        : {})
    } : s);
    setShifts(nextShifts);
    saveShiftsToCloud(nextShifts);

    // Mark swap request as approved with accepting colleague as target
    const nextSwaps = swapRequests.map(r => r.id === requestId ? {
      ...r,
      status: 'approved' as const,
      targetEmployeeId: acceptingEmployeeId
    } : r);
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);

    const shiftDept = targetShift.department || newOwner.department || oldOwner?.department || 'zaal';
    const deptName = shiftDept === 'keuken' ? 'Keuken' : 'Zaal';
    const weekNum = targetShift.weekNumber || CURRENT_WEEK_NUMBER;
    const dayInfo = getDayDateInfo(weekNum, targetShift.day);
    const dayLabel = isSpecialDaysWeek(weekNum) ? dayInfo.formattedWithDay : `${DAYS_OF_WEEK[targetShift.day]} (${dayInfo.shortDate})`;
    const weekLabel = isSpecialDaysWeek(weekNum) ? 'Speciale dagen' : `Week ${weekNum}`;
    const swapRange = formatShiftRangeDisplay(targetShift.startTime, targetShift.endTime, 'nl', shiftDept);
    const nowTs = Date.now();

    addLog(
      'Onderlinge Shiftwissel',
      `${newOwner.name} heeft de ${deptName}-shift van ${oldOwnerName} op ${dayLabel} (${swapRange}, ${weekLabel}) overgenomen`
    );

    // 1. Duidelijke melding voor de beheerder over de onderlinge shiftwissel
    const managerSwapAlert: Notice = {
      id: `notice_mgr_swapped_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
      title: `🔄 Shiftwissel: ${oldOwnerName} → ${newOwner.name}`,
      content: `${newOwner.name} heeft de ${deptName}-shift van ${oldOwnerName} op ${dayLabel} (${swapRange}, ${weekLabel}) overgenomen. Het rooster is automatisch bijgewerkt.`,
      date: new Date().toISOString().split('T')[0],
      category: 'belangrijk',
      department: shiftDept,
      targetEmployeeId: 'beheerder',
      managerAlertType: 'shift_swapped',
      shiftId: targetShift.id,
      weekNumber: weekNum,
      createdAt: nowTs,
      author: 'Systeem'
    };

    const nextNoticesToAdd: Notice[] = [managerSwapAlert];

    // 2. Bevestiging voor de collega die zijn/haar shift aanbood
    if (oldOwner && oldOwner.id !== 'beheerder' && oldOwner.id !== newOwner.id) {
      const oldOwnerConfirmation: Notice = {
        id: `notice_swap_done_${nowTs}_${Math.random().toString(36).slice(2, 6)}`,
        title: `✅ Jouw shift is overgenomen door ${newOwner.name}`,
        content: `${newOwner.name} heeft jouw ${deptName}-shift op ${dayLabel} (${swapRange}, ${weekLabel}) overgenomen. De beheerder is automatisch op de hoogte gebracht.`,
        date: new Date().toISOString().split('T')[0],
        category: 'wijziging',
        department: shiftDept,
        targetEmployeeId: oldOwner.id,
        shiftId: targetShift.id,
        weekNumber: weekNum,
        createdAt: nowTs,
        author: 'Systeem'
      };
      nextNoticesToAdd.push(oldOwnerConfirmation);
    }

    const nextNotices = [...nextNoticesToAdd, ...notices];
    setNotices(nextNotices);
    saveNoticesToCloud(nextNotices);
  };

  // Action: Manager declines trade request
  const handleDeclineSwap = (requestId: string) => {
    const nextSwaps = swapRequests.map(r => r.id === requestId ? { ...r, status: 'geweigerd' as const } : r);
    setSwapRequests(nextSwaps);
    saveSwapRequestsToCloud(nextSwaps);

    const req = swapRequests.find(r => r.id === requestId);
    if (req) {
      const requester = employees.find(e => e.id === req.requesterId);
      addLog(
        'Ruilverzoek Geweigerd',
        `Ruilverzoek van ${requester?.name || 'Onbekend'} is afgewezen door de beheerder`
      );
    }
  };

  if (isScheduleViewerActive && currentLoggedInStaff) {
    return (
      <>
        <ScheduleViewerPortal
          viewer={currentLoggedInStaff}
          employees={employees}
          shifts={shifts}
          notices={notices}
          onDismissNotice={handleDismissNotice}
          onDismissMultipleNotices={handleDismissMultipleNoticesForEmployee}
          onLogout={() => {
            try {
              localStorage.removeItem('staff_logged_in_id');
              sessionStorage.removeItem('staff_logged_in_id');
            } catch {
              // ignore
            }
            setActiveStaffEmployeeId(null);
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-orange-50 text-slate-800 flex flex-col antialiased font-sans">
      
      {/* Dynamic Header with cozy cafe vibe - Smartphone & Desktop optimized */}
      <header className={`bg-white border-b-2 shrink-0 shadow-xs ${appMode === 'keuken' ? 'border-amber-300' : 'border-orange-200'}`}>
        <div className="max-w-7xl mx-auto px-3 sm:px-8 py-2.5 sm:py-3.5 flex flex-col lg:flex-row items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center justify-between w-full lg:w-auto gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="shrink-0 bg-white p-1 rounded-2xl border border-orange-200 shadow-2xs flex items-center justify-center">
                <InDeMolenLogo className="w-16 h-9 sm:w-24 sm:h-12" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h1 className="text-base sm:text-2xl font-black text-slate-800 uppercase tracking-tight leading-none mb-0.5 truncate">In De Molen</h1>
                  {appMode === 'keuken' && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 text-[10px] sm:text-xs font-black uppercase tracking-tight">
                      🍳 {t('Keuken', 'Kitchen')}
                    </span>
                  )}
                </div>
                <p className="text-orange-600 font-bold text-[10px] sm:text-xs tracking-wide uppercase truncate">
                  {appMode === 'keuken'
                    ? t('Keukenpersoneel • NL / EN', 'Kitchen Staff • NL / EN')
                    : t('Personeelsplanning', 'Staff Scheduling')}
                </p>
              </div>
            </div>

            {/* Compact Language + PWA on mobile */}
            <div className="flex items-center gap-1.5 lg:hidden shrink-0">
              <div className="bg-slate-100 p-0.5 rounded-xl border border-slate-200 flex items-center">
                <button
                  type="button"
                  onClick={() => setLang('nl')}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                    lang === 'nl' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                  title="Nederlands"
                >
                  🇳🇱 NL
                </button>
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-black uppercase transition cursor-pointer ${
                    lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                  title="English"
                >
                  🇬🇧 EN
                </button>
              </div>
              <PWAInstallButton
                variant="header"
                sharedUrl={appMode === 'keuken' ? `${SHARED_APP_URL}/?app=keuken&lang=${lang}` : `${SHARED_APP_URL}/?lang=${lang}`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between sm:justify-center w-full lg:w-auto gap-2">
            {/* Zaal vs Keuken Portal Switcher */}
            <div className="bg-amber-50 p-1 rounded-2xl border border-amber-200 flex items-center">
              <button
                type="button"
                id="btn-mode-zaal"
                disabled={!canSwitchToZaalMode}
                onClick={() => {
                  if (canSwitchToZaalMode) setAppMode('zaal');
                }}
                title={
                  !canSwitchToZaalMode
                    ? t('Enkel toegankelijk voor zaalpersoneel', 'Only accessible for floor staff')
                    : t('Ga naar Zaal gedeelte', 'Switch to Floor section')
                }
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-black uppercase transition-all tracking-tight whitespace-nowrap ${
                  !canSwitchToZaalMode
                    ? 'opacity-45 cursor-not-allowed text-slate-400'
                    : appMode === 'zaal'
                      ? 'bg-white text-orange-700 shadow-xs border border-orange-200 cursor-pointer'
                      : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                }`}
              >
                🍽️ {t('Zaal', 'Floor')} {!canSwitchToZaalMode ? '🔒' : ''}
              </button>
              <button
                type="button"
                id="btn-mode-keuken"
                disabled={!canSwitchToKeukenMode}
                onClick={() => {
                  if (canSwitchToKeukenMode) setAppMode('keuken');
                }}
                title={
                  !canSwitchToKeukenMode
                    ? t(
                        'Enkel toegankelijk voor keukenpersoneel en vast zaalpersoneel',
                        'Only accessible for kitchen staff and permanent floor staff'
                      )
                    : t('Ga naar Keuken planning', 'Switch to Kitchen schedule')
                }
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] font-black uppercase transition-all tracking-tight whitespace-nowrap ${
                  !canSwitchToKeukenMode
                    ? 'opacity-45 cursor-not-allowed text-slate-400'
                    : appMode === 'keuken'
                      ? 'bg-amber-600 text-white shadow-xs cursor-pointer'
                      : 'text-slate-600 hover:text-slate-900 cursor-pointer'
                }`}
              >
                🍳 {t('Keuken', 'Kitchen')} {!canSwitchToKeukenMode ? '🔒' : ''}
              </button>
            </div>

            {/* View Switching tabs */}
            <div className="bg-slate-100 p-1 rounded-2xl border border-slate-200 flex flex-1 sm:flex-initial">
              <button
                onClick={() => setActiveTab('personeel')}
                id="btn-personeel-tab"
                className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 min-h-[38px] sm:min-h-0 rounded-xl text-xs font-black uppercase transition-all tracking-tight active:scale-95 whitespace-nowrap cursor-pointer ${
                  activeTab === 'personeel' 
                    ? 'bg-orange-500 text-white shadow-sm' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-orange-50/50'
                }`}
              >
                {t('Personeel', 'Staff')}
              </button>
              <button
                onClick={() => setActiveTab('beheerder')}
                id="btn-beheer-tab"
                className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 min-h-[38px] sm:min-h-0 rounded-xl text-xs font-black uppercase transition-all tracking-tight active:scale-95 whitespace-nowrap cursor-pointer ${
                  activeTab === 'beheerder' 
                    ? 'bg-orange-500 text-white shadow-sm' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-orange-50/50'
                }`}
              >
                {t('Beheerder', 'Manager')}
              </button>
            </div>

            {/* Desktop NL / EN Language Toggle */}
            <div className="hidden lg:flex bg-slate-100 p-1 rounded-2xl border border-slate-200 items-center">
              <button
                type="button"
                id="btn-lang-nl"
                onClick={() => setLang('nl')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase transition cursor-pointer ${
                  lang === 'nl' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="Nederlands"
              >
                🇳🇱 NL
              </button>
              <button
                type="button"
                id="btn-lang-en"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase transition cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="English"
              >
                🇬🇧 EN
              </button>
            </div>

            {/* PWA Smartphone Install Button (Desktop / Tablet) */}
            <div className="hidden lg:block">
              <PWAInstallButton
                variant="header"
                sharedUrl={appMode === 'keuken' ? `${SHARED_APP_URL}/?app=keuken&lang=${lang}` : `${SHARED_APP_URL}/?lang=${lang}`}
              />
            </div>

            {/* Manager-only quick actions in global header */}
            {managerLoggedIn && activeTab === 'beheerder' && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setShowShareModal(true)}
                  id="btn-header-share-team"
                  className="px-3 sm:px-3.5 py-2 min-h-[38px] sm:min-h-0 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-black uppercase transition-all tracking-tight active:scale-95 flex items-center gap-1.5 shadow-sm whitespace-nowrap cursor-pointer"
                  title={t('Deel de personeelsplanning met het team', 'Share schedule with the team')}
                >
                  <Share2 size={14} />
                  <span className="hidden sm:inline">{t('Delen', 'Share')}</span>
                </button>

                <button
                  onClick={() => setShowLogsPanel(!showLogsPanel)}
                  className="p-2 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 flex items-center justify-center bg-white hover:bg-orange-50 border border-orange-200 rounded-xl text-slate-600 hover:text-orange-600 transition shadow-2xs cursor-pointer"
                  title={t('Activiteiten Logboek', 'Activity Log')}
                >
                  <History size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Workspace Grid */}
      <main className={`flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 ${activeTab === 'beheerder' && managerLoggedIn ? 'pb-8' : 'pb-24 md:pb-8'} font-sans`}>
        
        {/* Restore Notification Toast / Banner */}
        {restoreNoticeMessage && (
          <div className="mb-6 p-4 bg-emerald-50 border-2 border-emerald-300 rounded-2xl shadow-sm flex items-center justify-between text-emerald-900 text-xs font-black uppercase tracking-tight animate-[fadeIn_0.2s_ease-out]">
            <div className="flex items-center space-x-3">
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
              <span>{restoreNoticeMessage}</span>
            </div>
            <button 
              onClick={() => setRestoreNoticeMessage(null)}
              className="text-emerald-700 hover:text-emerald-950 p-1"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Live System Logging Panel Drawer if toggled */}
        {showLogsPanel && (
          <div className="bg-white p-5 rounded-3xl shadow-md border-2 border-orange-100 border-b-4 border-b-orange-200 mb-6 space-y-4">
            <div className="flex justify-between items-center border-b pb-3 border-orange-50">
              <div className="flex items-center space-x-2">
                <History size={18} className="text-orange-500" />
                <h4 className="font-extrabold text-sm text-slate-800 uppercase tracking-tight">
                  {t('Systeemactiviteiten & Audit Logboek (Live)', 'System Activity & Audit Log (Live)')}
                </h4>
              </div>
              <button 
                onClick={() => setShowLogsPanel(false)}
                className="text-orange-400 hover:text-orange-600 font-bold text-xs uppercase"
              >
                {t('Sluiten', 'Close')}
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2.5">
              {logs.map((log) => (
                <div key={log.id} className="text-xs flex justify-between items-start hover:bg-slate-50 p-1 rounded transition">
                  <div className="space-y-0.5">
                    <p className="font-bold text-slate-700">
                      <span className="text-[10px] px-1.5 py-0.2 bg-slate-100 text-slate-600 font-bold border border-slate-200 rounded mr-1.5">{log.action}</span>
                      {log.details}
                    </p>
                    <p className="text-[9px] text-slate-400">{log.user}</p>
                  </div>
                  <span className="text-[9px] text-slate-400 font-mono">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Render active workspace panel */}
        {activeTab === 'beheerder' ? (
          !managerLoggedIn ? (
            <div className="bg-white p-8 rounded-3xl shadow-lg border-2 border-orange-200 space-y-6 max-w-xl mx-auto text-left relative overflow-hidden my-6">
              <div className="absolute right-0 bottom-0 opacity-10 translate-y-1/4 translate-x-1/4 shrink-0 text-orange-500 pointer-events-none">
                <Sparkles size={180} />
              </div>

              <div className="space-y-2">
                <div className="inline-flex px-3 py-1 rounded-full text-[10px] font-black uppercase bg-orange-100 text-orange-850 border border-orange-200 tracking-wider">
                  🔒 {t('Beveiligd Beheerder-Portaal', 'Secure Manager Portal')} {appMode === 'keuken' ? `• 🍳 ${t('Keuken', 'Kitchen')}` : ''}
                </div>
                <h2 className="text-xl font-black text-slate-800 uppercase tracking-tight">
                  {t('Manager Inloggen ☕', 'Manager Sign In ☕')}
                </h2>
                <p className="text-xs text-slate-500 font-bold leading-relaxed">
                  {t(
                    'Log in met je beheerderaccount om de personeelsplanning, mededelingen, en ruilverzoeken te beheren en medewerkers te kunnen verwijderen.',
                    'Sign in with your manager account to manage schedules, announcements, shift swaps, and staff profiles.'
                  )}
                </p>
              </div>

              {loginError && (
                <div className="bg-rose-50 text-rose-850 text-xs font-black rounded-xl p-4 border-2 border-rose-200 uppercase tracking-tight">
                  ⚠️ {loginError}
                </div>
              )}

              <form onSubmit={handleManagerLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-black uppercase text-slate-600 tracking-tight flex items-center gap-1.5">
                    <Mail size={13} className="text-orange-500 stroke-[2.5]" />
                    <span>{t('Beheerder E-mail of Naam', 'Manager Email or Name')}</span>
                  </label>
                  <input
                    required
                    type="text"
                    value={managerEmailInput}
                    onChange={(e) => {
                      setManagerEmailInput(e.target.value);
                      setLoginError(null);
                    }}
                    placeholder={t('Bijv: hans.stevens2@gmail.com of naam beheerder', 'E.g. hans.stevens2@gmail.com or manager name')}
                    className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 rounded-xl px-4 py-3 text-xs font-bold tracking-normal focus:outline-none focus:ring-2 focus:ring-orange-500 font-sans"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-black uppercase text-slate-600 tracking-tight flex items-center gap-1.5">
                    <Phone size={13} className="text-orange-400 stroke-[2.5]" />
                    <span>{t('Wachtwoord PIN', 'Password / PIN')}</span>
                  </label>
                  <input
                    required
                    type="password"
                    value={managerPasswordInput}
                    onChange={(e) => {
                      setManagerPasswordInput(e.target.value);
                      setLoginError(null);
                    }}
                    placeholder={t('Persoonlijke PIN of beheer-PIN 1234', 'Personal PIN or manager PIN 1234')}
                    className="w-full bg-orange-50/20 border-2 border-orange-100 text-slate-800 rounded-xl px-4 py-3 text-xs font-bold tracking-normal focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>

                <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black uppercase text-slate-600">
                      {t('Geregistreerde beheerders met toegang:', 'Registered managers with access:')}
                    </p>
                    <span className="text-[9px] font-black text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">
                      👑 {employees.filter(e => e && e.role === 'beheerder').length} {t('beheerder(s)', 'manager(s)')}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {employees.filter(e => e && e.role === 'beheerder').map(mgr => (
                      <div key={mgr.id} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
                        <span className="flex items-center gap-1.5">
                          <span className="text-amber-500">👑</span>
                          <span>{mgr.name || 'Beheerder'}</span>
                          {mgr.email && <span className="text-slate-400 font-normal text-[11px]">({mgr.email})</span>}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-250">
                          PIN: {mgr.pin || '1234'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 pt-0.5 leading-tight">
                    {t(
                      'Inloggen kan met het e-mailadres of de naam van een beheerder + persoonlijke pincode of de algemene beheer-PIN',
                      'Sign in using a manager email/name + personal PIN or general manager PIN'
                    )} <code className="bg-slate-200 px-1 py-0.5 rounded font-mono text-[10px]">1234</code>.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 bg-orange-500 hover:bg-orange-600 text-white font-black text-xs uppercase tracking-tight rounded-xl shadow-lg transition duration-150 active:scale-95 cursor-pointer mt-2 text-center"
                >
                  {t('Beheerder Inloggen →', 'Sign In as Manager →')}
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-transparent border-0 rounded-none shadow-none space-y-6">
              <div className="bg-orange-100 border-2 border-orange-200 text-orange-950 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5 font-sans">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-xs font-bold tracking-tight">
                      🔑 {t('Ingelogd als', 'Signed in as')} <strong className="text-orange-700">{employees.find(e => e.role === 'beheerder')?.name || 'Hans Stevens'}</strong>
                      {appMode === 'keuken' && (
                        <span className="ml-2 px-2 py-0.5 bg-amber-600 text-white rounded-lg text-[10px] font-black uppercase">
                          🍳 {t('Keukenbeheer', 'Kitchen Manager')}
                        </span>
                      )}
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-orange-300 text-[11px] font-black text-orange-900 shadow-2xs whitespace-nowrap"
                      title={t('Actieve beheerderstijd vandaag', 'Active manager time today')}
                    >
                      <Clock size={12} className="text-orange-600 shrink-0" />
                      <span className="tabular-nums">
                        {t('App-tijd vandaag:', 'App time today:')}{' '}
                        {formatDurationCompact(
                          managerWorkLogs.find(l => l.date === getLocalDateStr())?.totalSeconds || 0
                        )}
                      </span>
                      <span className={`text-[9px] uppercase px-1.5 py-0.5 rounded-md ${
                        isManagerTimerPaused
                          ? 'bg-slate-200 text-slate-700'
                          : isManagerActivelyTracking
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {isManagerTimerPaused
                          ? t('Pauze', 'Paused')
                          : isManagerActivelyTracking
                          ? t('Actief', 'Active')
                          : t('Stand-by', 'Standby')}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      id="btn-test-db-connection"
                      onClick={handleTestDatabaseConnection}
                      disabled={dbTestResult.status === 'testing'}
                      className="flex-1 sm:flex-none px-3 sm:px-4 py-2 min-h-[40px] sm:min-h-0 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl text-xs uppercase tracking-tight shadow-sm transition cursor-pointer disabled:opacity-60 flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Database size={14} className={dbTestResult.status === 'testing' ? 'animate-pulse' : ''} />
                      <span className="hidden sm:inline">{dbTestResult.status === 'testing' ? t('Verbinding testen...', 'Testing connection...') : t('Test Database Connectie', 'Test Database Connection')}</span>
                      <span className="sm:hidden">{dbTestResult.status === 'testing' ? t('Testen...', 'Testing...') : t('DB Test', 'DB Test')}</span>
                    </button>
                    <button 
                      onClick={() => {
                        setManagerLoggedIn(false);
                        localStorage.removeItem('manager_logged_in');
                      }}
                      className="px-3 sm:px-4 py-2 min-h-[40px] sm:min-h-0 bg-slate-700 hover:bg-slate-800 text-white font-black rounded-xl text-xs uppercase tracking-tight shadow-sm transition shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      {t('Uitloggen', 'Log out')}
                    </button>
                  </div>
                </div>

                {dbTestResult.status !== 'idle' && (
                  <div
                    className={`rounded-xl p-3 border-2 flex items-start justify-between gap-3 text-xs ${
                      dbTestResult.status === 'success'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                        : dbTestResult.status === 'error'
                        ? 'bg-rose-50 border-rose-300 text-rose-950'
                        : 'bg-white border-orange-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {dbTestResult.status === 'success' ? (
                        <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      ) : dbTestResult.status === 'error' ? (
                        <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                      ) : (
                        <Database size={16} className="text-orange-600 shrink-0 mt-0.5 animate-pulse" />
                      )}
                      <div className="space-y-0.5">
                        <p className="font-bold leading-snug">{dbTestResult.message}</p>
                        {dbTestResult.details && (
                          <p className="text-[11px] font-mono opacity-80">{dbTestResult.details}</p>
                        )}
                      </div>
                    </div>
                    {dbTestResult.status !== 'testing' && (
                      <button
                        type="button"
                        onClick={() => setDbTestResult({ status: 'idle', message: '' })}
                        className="p-1 rounded-lg hover:bg-black/5 shrink-0 cursor-pointer"
                        aria-label={t('Sluit melding', 'Close message')}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <ManagerDashboard
                appMode={appMode}
                employees={employees}
                shifts={shifts}
                notices={notices}
                swapRequests={swapRequests}
                logs={logs}
                availabilities={availabilities}
                onAddShift={handleAddShift}
                onUpdateShift={handleUpdateShift}
                onDeleteShift={handleDeleteShift}
                onPublishAllDrafts={handlePublishAllDrafts}
                onUnpublishWeek={handleUnpublishWeek}
                onAddEmployee={handleAddEmployee}
                onUpdateEmployee={handleUpdateEmployee}
                onDeleteEmployee={handleDeleteEmployee}
                onBulkSyncEmployees={handleBulkSyncEmployees}
                onAddNotice={handleAddNotice}
                onDeleteNotice={handleDeleteNotice}
                onAddNoticeComment={handleAddNoticeComment}
                onToggleNoticeReaction={handleToggleNoticeReaction}
                onDeleteNoticeComment={handleDeleteNoticeComment}
                onApproveSwap={handleApproveSwap}
                onDeclineSwap={handleDeclineSwap}
                onUpdateAvailability={(avail) => {
                  handleUpdateAvailability(avail.employeeId, avail.weekNumber, avail.days);
                }}
                onBulkUpdateAvailability={handleBulkUpdateAvailability}
                onRestoreSchedule={handleRestoreSchedule}
                onBatchUpdateShifts={handleBatchUpdateShifts}
                onOpenShareModal={() => setShowShareModal(true)}
                onOpenShiftForSwap={handleOpenShiftForSwap}
                onCreateOpenShift={handleCreateOpenShift}
                onSelfAssignOpenShift={handleSelfAssignOpenShift}
                onShareWhatsAppSchedule={handleShareWhatsAppSchedule}
                onShareWhatsAppNotice={handleShareWhatsAppNotice}
                appSettings={appSettings}
                onUpdateAppSettings={handleUpdateAppSettings}
                onAcknowledgeShift={handleAcknowledgeShift}
                onBulkAcknowledgeWeek={handleBulkAcknowledgeWeek}
                onRestoreFullCloudArchive={handleRestoreFullCloudArchive}
                workedHours={workedHours}
                onSaveWorkedHours={handleSaveWorkedHours}
                onDeleteWorkedHours={handleDeleteWorkedHours}
                managerWorkLogs={managerWorkLogs}
                isManagerTimerPaused={isManagerTimerPaused}
                isManagerActivelyTracking={isManagerActivelyTracking}
                onToggleManagerTimerPause={() => setIsManagerTimerPaused(prev => !prev)}
                onSaveManagerWorkLog={handleSaveManagerWorkLog}
                onDeleteManagerWorkLog={handleDeleteManagerWorkLog}
                onDismissManagerAlert={(noticeId) => handleDismissNotice(noticeId, 'beheerder')}
                onDismissAllManagerAlerts={handleDismissAllManagerAlerts}
                externalNavigate={externalManagerNav}
              />
            </div>
          )
        ) : (
          <div className="bg-transparent border-0 rounded-none shadow-none space-y-6">
            <StaffPortal
              appMode={appMode}
              employees={employees}
              shifts={shifts}
              notices={notices}
              swapRequests={swapRequests}
              availabilities={availabilities}
              workedHours={workedHours}
              onSaveWorkedHours={handleSaveWorkedHours}
              onDeleteWorkedHours={handleDeleteWorkedHours}
              appSettings={appSettings}
              onAcknowledgeShift={handleAcknowledgeShift}
              onAddSwapRequest={handleAddSwapRequest}
              onColleagueAcceptSwap={handleColleagueAcceptSwap}
              onUpdateEmployee={handleUpdateEmployee}
              onAddEmployee={handleAddEmployee}
              onUpdateAvailability={handleUpdateAvailability}
              onSignUpForOpenShift={handleSignUpForOpenShift}
              onCancelSignUpOpenShift={handleCancelSignUpOpenShift}
              onSelfAssignOpenShift={handleSelfAssignOpenShift}
              onAddNoticeComment={handleAddNoticeComment}
              onToggleNoticeReaction={handleToggleNoticeReaction}
              onMarkNoticeRead={handleMarkNoticeRead}
              onDismissNotice={handleDismissNotice}
              onMarkAllNoticesRead={handleMarkAllNoticesRead}
              onAuthChange={(empId) => setActiveStaffEmployeeId(empId)}
            />
          </div>
        )}

      </main>

      {/* Clean Footer */}
      <footer className="bg-slate-800 text-slate-300 px-4 sm:px-8 py-4 pb-24 md:pb-4 flex flex-col sm:flex-row justify-between items-center gap-2 border-t-4 border-slate-900 shrink-0 mt-12 w-full text-xs">
        <span className="font-bold text-slate-200">Eet-staminée In De Molen • Bierbeek</span>
        <span className="text-slate-400 font-medium">
          {appMode === 'keuken'
            ? t('Keukenpersoneel Planning & Portaal (NL / EN)', 'Kitchen Staff Scheduling & Portal (NL / EN)')
            : t('Personeelsplanning & Teamportaal', 'Staff Scheduling & Team Portal')}
        </span>
      </footer>

      {/* Custom Confirmation Modals for Sandboxed iFrame compatibility */}
      {employeeToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border-2 border-rose-100 relative overflow-hidden animate-[fadeIn_0.2s_ease-out]">
            <div className="absolute right-0 bottom-0 opacity-5 translate-y-1/4 translate-x-1/4 shrink-0 text-rose-500 pointer-events-none">
              <AlertTriangle size={200} />
            </div>

            <div className="flex items-center space-x-3 text-rose-600 mb-4">
              <div className="w-10 h-10 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-center text-rose-600 shrink-0">
                <AlertTriangle size={20} className="stroke-[2.5]" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-rose-500">
                  {t('Definitief Verwijderen', 'Permanent Deletion')}
                </span>
                <h3 className="text-base font-black text-slate-800 uppercase tracking-tight">
                  {t('Verwijder Medewerker', 'Delete Staff Member')}
                </h3>
              </div>
            </div>

            <p className="text-xs text-slate-650 leading-relaxed font-semibold mb-6">
              {lang === 'en' ? (
                <>
                  Are you sure you want to permanently delete <strong className="text-slate-800 font-extrabold">&quot;{employeeToDelete.name}&quot;</strong>? This permanently removes their profile, scheduled shifts, availabilities, and swap requests from the cloud across all devices.
                </>
              ) : (
                <>
                  Weet je zeker dat je medewerker <strong className="text-slate-800 font-extrabold">&quot;{employeeToDelete.name}&quot;</strong> definitief wilt verwijderen? Dit wist permanent het profiel in de cloud op alle toestellen, inclusief geplande shifts, beschikbaarheden en ruilverzoeken.
                </>
              )}
            </p>

            <div className="flex space-x-3 pb-safe">
              <button
                onClick={() => setEmployeeToDelete(null)}
                className="flex-1 min-h-[44px] py-3 border-2 border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-black uppercase tracking-tight rounded-xl transition cursor-pointer"
              >
                {t('Annuleren', 'Cancel')}
              </button>
              <button
                onClick={() => confirmDeleteEmployee(employeeToDelete.id)}
                className="flex-1 min-h-[44px] py-3 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-tight rounded-xl shadow-lg shadow-rose-100 transition cursor-pointer text-center"
              >
                {t('Definitief Verwijderen', 'Delete Permanently')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Share with Team & Cloud Sync Modal */}
      {showShareModal && (
        <ShareTeamModal
          isOpen={showShareModal}
          onClose={() => setShowShareModal(false)}
          sharedUrl={SHARED_APP_URL}
          appMode={appMode}
          employeesCount={appMode === 'keuken' ? employees.filter(e => e.department === 'keuken' && e.id !== 'open_shift').length : employees.filter(e => e.id !== 'open_shift').length}
          shiftsCount={appMode === 'keuken' ? shifts.filter(s => s.department === 'keuken').length : shifts.length}
          cloudSyncStatus={cloudSyncStatus}
          lastSyncTime={lastCloudSyncTime}
          onForceCloudSync={handleForceCloudSync}
        />
      )}

      {/* Floating In-App Real-time Notification Banner for updates & notices */}
      {(() => {
        const activeStaffEmployee = activeTab === 'personeel' && activeStaffEmployeeId
          ? employees.find(e => e.id === activeStaffEmployeeId) || null
          : null;

        const scopedBannerPool = appMode === 'keuken'
          ? notices.filter(n => isKitchenRelatedNotice(n, shifts, employees))
          : notices;

        let bannerNotice: Notice | null = null;
        let isManagerBanner = false;
        if (activeTab === 'personeel') {
          if (activeStaffEmployee && !isScheduleViewerRole(activeStaffEmployee)) {
            const visibleForStaff = scopedBannerPool.filter(n => {
              if (n.targetEmployeeId && n.targetEmployeeId !== activeStaffEmployee.id) return false;
              if (n.readBy?.includes(activeStaffEmployee.id) || n.dismissedBy?.includes(activeStaffEmployee.id)) return false;
              if (!isManagerRole(activeStaffEmployee)) {
                if (getEmployeeDepartment(activeStaffEmployee) === 'keuken') {
                  return isKitchenRelatedNotice(n, shifts, employees);
                }
                if (resolveNoticeDepartment(n, shifts, employees) === 'keuken') {
                  return false;
                }
              }
              return true;
            });
            const personalFirst = visibleForStaff.find(n => n.targetEmployeeId === activeStaffEmployee.id);
            bannerNotice = personalFirst || visibleForStaff[0] || null;
          }
        } else if (managerLoggedIn) {
          const unreadManagerAlerts = scopedBannerPool
            .filter(
              n =>
                n.targetEmployeeId === 'beheerder' &&
                !n.readBy?.includes('beheerder') &&
                !n.dismissedBy?.includes('beheerder')
            )
            .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

          if (unreadManagerAlerts.length > 0) {
            bannerNotice = unreadManagerAlerts[0];
            isManagerBanner = true;
          }
        }

        return (
          <InAppNotificationBanner
            latestNotice={bannerNotice}
            employeeId={isManagerBanner ? 'beheerder' : activeStaffEmployee?.id}
            employeeName={isManagerBanner ? t('Beheerder', 'Manager') : activeStaffEmployee?.name}
            isManagerAlert={isManagerBanner}
            onDismissNotice={(notice) => {
              if (isManagerBanner) {
                handleDismissNotice(notice.id, 'beheerder');
              } else if (activeStaffEmployee) {
                handleDismissNotice(notice.id, activeStaffEmployee.id);
              }
            }}
            onViewSchedule={() => {
              if (!isManagerBanner) {
                setActiveTab('personeel');
              }
            }}
            onViewNotice={(notice) => {
              if (isManagerBanner) {
                handleDismissNotice(notice.id, 'beheerder');
                const isSwapReview =
                  notice.managerAlertType === 'swap_requested' ||
                  notice.managerAlertType === 'open_shift_signup';
                const targetTab: 'zaal' | 'keuken' | 'verzoeken' = isSwapReview
                  ? 'verzoeken'
                  : (notice.department === 'keuken' || appMode === 'keuken')
                    ? 'keuken'
                    : 'zaal';
                setExternalManagerNav({
                  tab: targetTab,
                  weekNumber: notice.weekNumber,
                  nonce: Date.now()
                });
              } else {
                setActiveTab('personeel');
              }
            }}
          />
        );
      })()}

      {/* Automatic WhatsApp Sharing Modal */}
      {autoWhatsAppModalData && (
        <AutoWhatsAppModal
          key={`${autoWhatsAppModalData.type}_${autoWhatsAppModalData.shiftId || ''}_${autoWhatsAppModalData.targetName || ''}_${autoWhatsAppModalData.title}`}
          data={autoWhatsAppModalData}
          onClose={() => setAutoWhatsAppModalData(null)}
          onSentWhatsApp={(sentData) => {
            if (sentData.shiftId) {
              setShifts(prev => {
                const exists = prev.some(s => s.id === sentData.shiftId);
                if (!exists) return prev;
                const updated = prev.map(s =>
                  s.id === sentData.shiftId ? { ...s, notifiedViaWhatsApp: true } : s
                );
                saveShiftsToCloud(updated);
                return updated;
              });
            }
            if (sentData.type === 'shift_change' && sentData.targetName) {
              addLog(
                'WhatsApp Verstuurd',
                `WhatsApp-bericht voor gewijzigde/verwijderde shift geopend voor ${sentData.targetName}`
              );
            }
          }}
        />
      )}

      {/* Offline Status Indicator */}
      <OfflineIndicator />

    </div>
  );
}
