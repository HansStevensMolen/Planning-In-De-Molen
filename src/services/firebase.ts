import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { 
  getFirestore, 
  Firestore, 
  collection, 
  doc, 
  setDoc, 
  addDoc,
  getDoc,
  getDocFromServer,
  getDocs, 
  onSnapshot,
  query, 
  where, 
  orderBy, 
  limit,
  Timestamp,
  serverTimestamp,
  writeBatch,
  deleteDoc
} from 'firebase/firestore';
import { 
  getAuth, 
  Auth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { 
  EmployeeAvailability, 
  AvailabilitySubmissionBackup, 
  ScheduleBackup, 
  Shift, 
  Department,
  Employee,
  Notice,
  SwapRequest,
  ChangeLog,
  AppSettings,
  EmployeeNotificationPreferences,
  getDefaultNotificationPreferences,
  WorkedHoursEntry,
  ManagerWorkLogEntry
} from '../types';
import { CURRENT_WEEK_NUMBER, NEXT_WEEK_NUMBER } from '../utils/weekUtils';
import { safeStorage } from '../utils/safeStorage';
import { 
  deduplicateEmployees, 
  deduplicateEmployeesWithRemap, 
  remapAvailabilitiesEmployeeIds,
  normalizeEmployeeName,
  filterOutDeletedEmployees
} from '../utils/employeeSortUtils';
import { pruneExpiredNotices } from '../utils/noticeUtils';

// 1. Initialize Firebase App
let app: FirebaseApp;
if (!getApps().length) {
  app = initializeApp(firebaseConfig);
} else {
  app = getApp();
}

// 2. Initialize Firestore
// Use configured firestoreDatabaseId if available, fallback to default
let db: Firestore;
try {
  if (firebaseConfig.firestoreDatabaseId) {
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  } else {
    db = getFirestore(app);
  }
} catch (err) {
  console.warn('Fallback to default firestore database:', err);
  db = getFirestore(app);
}

// 3. Initialize Auth
const auth: Auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account'
});

export { app, db, auth, googleProvider };

const QUOTA_STORAGE_KEY = `cafe_firestore_write_quota_day_${firebaseConfig.firestoreDatabaseId || firebaseConfig.projectId}`;
let writeQuotaExceededInMemory = false;
const quotaListeners = new Set<(exceeded: boolean) => void>();

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isQuotaError(error: unknown): boolean {
  if (!error) return false;
  const code = typeof error === 'object' && error !== null ? (error as any).code : '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'resource-exhausted' ||
    /quota.*exceeded|resource-exhausted/i.test(msg)
  );
}

export function isWriteQuotaPaused(): boolean {
  if (writeQuotaExceededInMemory) return true;
  try {
    const storedDay = safeStorage.getItem(QUOTA_STORAGE_KEY);
    if (storedDay && storedDay === getUtcDayKey()) {
      writeQuotaExceededInMemory = true;
      return true;
    }
    if (storedDay && storedDay !== getUtcDayKey()) {
      safeStorage.removeItem(QUOTA_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

export function markWriteQuotaExceeded(): void {
  const alreadyMarked = writeQuotaExceededInMemory;
  writeQuotaExceededInMemory = true;
  try {
    safeStorage.setItem(QUOTA_STORAGE_KEY, getUtcDayKey());
  } catch {
    // ignore
  }
  if (!alreadyMarked) {
    console.warn('[Firebase] Dagelijkse Firestore schrijflimiet bereikt. Wijzigingen worden lokaal opgeslagen tot reset.');
    quotaListeners.forEach(cb => {
      try { cb(true); } catch {}
    });
  }
}

export function resetWriteQuotaGuard(): void {
  writeQuotaExceededInMemory = false;
  try {
    safeStorage.removeItem(QUOTA_STORAGE_KEY);
  } catch {
    // ignore
  }
  quotaListeners.forEach(cb => {
    try { cb(false); } catch {}
  });
}

export function subscribeToWriteQuotaStatus(callback: (exceeded: boolean) => void): () => void {
  quotaListeners.add(callback);
  callback(isWriteQuotaPaused());
  return () => {
    quotaListeners.delete(callback);
  };
}

/**
 * Validate connection to Firestore on boot as per Firestore skill instructions
 */
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    console.log('[Firebase] Cloud Firestore connection verified.');
    return true;
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
      return false;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('[Firebase] Client is offline or Firestore is initializing.');
      return false;
    }
    // Expected on initial boot if doc does not exist yet, connection is still active
    return true;
  }
}
testConnection();

// Helper to format date in Dutch readable format: "07/09/2026 15:30"
export function formatDutchDateTime(timestamp: number | Date = new Date()): string {
  const d = typeof timestamp === 'number' ? new Date(timestamp) : timestamp;
  return d.toLocaleString('nl-BE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Recursively strips undefined values from an object or array so that Firebase
 * Firestore setDoc / updateDoc never throws "Unsupported field value: undefined".
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return null as any;
  }
  if (Array.isArray(data)) {
    return data
      .map(item => sanitizeForFirestore(item))
      .filter(item => item !== undefined) as any;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        cleaned[key] = sanitizeForFirestore(value);
      }
    }
    return cleaned as T;
  }
  return data;
}

// ---------------------------------------------------------------------------
// A. AVAILABILITY PERSISTENCE & IMMUTABLE BACKUP ARCHIVE
// ---------------------------------------------------------------------------

/**
 * Saves availability to the active collection AND writes an immutable entry
 * into the 'availability_backups' collection so no submission is ever lost.
 */
export async function saveAvailabilityToCloudAndBackup(
  availability: EmployeeAvailability,
  employeeName: string = 'Medewerker',
  department: Department = 'zaal',
  notes: string = '',
  source: 'google_forms' | 'staff_portal' | 'manual' | 'excel' = 'staff_portal'
): Promise<AvailabilitySubmissionBackup> {
  const now = Date.now();
  const formattedDate = formatDutchDateTime(now);
  const backupId = `avail_backup_${availability.weekNumber}_${availability.employeeId}_${now}`;

  const cleanDays = (availability.days || []).map(day => {
    const d: any = {
      day: day.day,
      status: day.status
    };
    if (day.startTime) d.startTime = day.startTime;
    if (day.endTime) d.endTime = day.endTime;
    if (day.notes) d.notes = day.notes;
    return d;
  });

  const backupRecord: AvailabilitySubmissionBackup = {
    id: backupId,
    employeeId: availability.employeeId,
    employeeName,
    department,
    weekNumber: availability.weekNumber,
    submittedAt: now,
    formattedDate,
    days: cleanDays,
    notes: notes ? notes.trim() : undefined,
    source
  };

  if (!isWriteQuotaPaused()) {
    try {
      // 1. Save to active availabilities doc: key by week_employee
      const activeDocRef = doc(db, 'availabilities', `w${availability.weekNumber}_${availability.employeeId}`);
      const activePayload = sanitizeForFirestore({
        id: availability.id || `av_${now}`,
        employeeId: availability.employeeId,
        weekNumber: availability.weekNumber,
        days: cleanDays,
        employeeName,
        department,
        lastUpdated: now,
        formattedDate
      });
      await setDoc(activeDocRef, activePayload, { merge: true });

      // 2. Write an immutable historical backup record in 'availability_backups'
      const backupDocRef = doc(db, 'availability_backups', backupId);
      const backupPayload = sanitizeForFirestore(backupRecord);
      await setDoc(backupDocRef, backupPayload);

      console.log(`[Firebase] Availability and backup saved successfully for ${employeeName} (W${availability.weekNumber})`);
    } catch (error) {
      if (isQuotaError(error)) {
        markWriteQuotaExceeded();
      } else {
        console.error('[Firebase] Error saving availability backup to Firestore:', error);
      }
    }
  }

  // Also maintain in safeStorage as immediate fallback
  try {
    const existingBackupsJson = safeStorage.getItem('cafe_availability_backups');
    const existingBackups: AvailabilitySubmissionBackup[] = existingBackupsJson ? JSON.parse(existingBackupsJson) : [];
    const updatedBackups = [backupRecord, ...existingBackups];
    safeStorage.setItem('cafe_availability_backups', JSON.stringify(updatedBackups.slice(0, 200)));
  } catch (e) {
    // silent storage quota fallback
  }

  return backupRecord;
}

/**
 * Fetches all immutable historical availability backups from Firestore.
 */
export async function fetchAvailabilityBackupsFromCloud(): Promise<AvailabilitySubmissionBackup[]> {
  try {
    const colRef = collection(db, 'availability_backups');
    const q = query(colRef, orderBy('submittedAt', 'desc'), limit(100));
    const snapshot = await getDocs(q);

    const backups: AvailabilitySubmissionBackup[] = [];
    snapshot.forEach(docSnap => {
      backups.push(docSnap.data() as AvailabilitySubmissionBackup);
    });

    if (backups.length > 0) {
      safeStorage.setItem('cafe_availability_backups', JSON.stringify(backups));
      return backups;
    }
  } catch (error) {
    console.warn('[Firebase] Could not fetch availability backups from Firestore, using local fallback:', error);
  }

  // Fallback to local storage
  const saved = safeStorage.getItem('cafe_availability_backups');
  return saved ? JSON.parse(saved) : [];
}

/**
 * Fetches active employee availabilities from Firestore.
 */
export async function fetchActiveAvailabilitiesFromCloud(): Promise<EmployeeAvailability[]> {
  try {
    const colRef = collection(db, 'availabilities');
    const snapshot = await getDocs(colRef);

    const list: EmployeeAvailability[] = [];
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      list.push({
        id: data.id || docSnap.id,
        employeeId: data.employeeId,
        weekNumber: data.weekNumber,
        days: data.days || []
      });
    });

    return list;
  } catch (error) {
    console.warn('[Firebase] Fetching active availabilities failed, falling back to local:', error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// B. SCHEDULE PERSISTENCE & DEFINITIVE SCHEDULE BACKUP ARCHIVE
// ---------------------------------------------------------------------------

/**
 * Creates an immutable backup snapshot of a finalized/published schedule for a week.
 */
export async function createScheduleBackupInCloud(
  weekNumber: number,
  shifts: Shift[],
  createdBy: string = 'Hans Stevens',
  versionTitle?: string,
  notes?: string,
  autoGenerated: boolean = false
): Promise<ScheduleBackup> {
  const now = Date.now();
  const formattedDate = formatDutchDateTime(now);
  const backupId = `schedule_backup_w${weekNumber}_${now}`;

  // Filter shifts specifically for this week if shifts include other weeks or all shifts
  // Note: shifts might have weekNumber or be the current week's active shifts
  const targetShifts = shifts;
  const publishedCount = targetShifts.filter(s => s.status === 'published').length;
  const draftCount = targetShifts.filter(s => s.status === 'draft').length;

  const defaultTitle = versionTitle || `Definitieve Planning Week ${weekNumber} (${publishedCount} diensten)`;

  const backup: ScheduleBackup = {
    id: backupId,
    weekNumber,
    createdAt: now,
    formattedDate,
    createdBy,
    versionTitle: defaultTitle,
    shiftsCount: targetShifts.length,
    publishedCount,
    draftCount,
    shifts: targetShifts,
    notes,
    autoGenerated
  };

  if (!isWriteQuotaPaused()) {
    try {
      const backupDocRef = doc(db, 'schedule_backups', backupId);
      const sanitizedBackup = sanitizeForFirestore(backup);
      await setDoc(backupDocRef, sanitizedBackup);
      console.log(`[Firebase] Schedule backup created: ${backupId} (${targetShifts.length} shifts)`);
    } catch (error) {
      if (isQuotaError(error)) {
        markWriteQuotaExceeded();
      } else {
        console.error('[Firebase] Error creating schedule backup in Firestore:', error);
      }
    }
  }

  // Also save to safeStorage archive
  try {
    const existing = safeStorage.getItem('cafe_schedule_backups');
    const list: ScheduleBackup[] = existing ? JSON.parse(existing) : [];
    const updated = [backup, ...list];
    safeStorage.setItem('cafe_schedule_backups', JSON.stringify(updated.slice(0, 50)));
  } catch (e) {
    // ignore quota
  }

  return backup;
}

/**
 * Fetches all schedule backup snapshots from Firestore.
 */
export async function fetchScheduleBackupsFromCloud(): Promise<ScheduleBackup[]> {
  try {
    const colRef = collection(db, 'schedule_backups');
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(100));
    const snapshot = await getDocs(q);

    const list: ScheduleBackup[] = [];
    snapshot.forEach(docSnap => {
      list.push(docSnap.data() as ScheduleBackup);
    });

    if (list.length > 0) {
      safeStorage.setItem('cafe_schedule_backups', JSON.stringify(list));
      return list;
    }
  } catch (error) {
    console.warn('[Firebase] Could not load schedule backups from cloud, using local cache:', error);
  }

  const localSaved = safeStorage.getItem('cafe_schedule_backups');
  return localSaved ? JSON.parse(localSaved) : [];
}

/**
 * Saves the active shifts list to Firestore.
 */
export async function saveShiftsToCloud(shifts: Shift[]): Promise<void> {
  if (isWriteQuotaPaused()) return;
  try {
    const activeScheduleRef = doc(db, 'current_schedule', 'active_shifts');
    const sanitizedPayload = sanitizeForFirestore({
      shifts,
      updatedAt: Date.now(),
      updatedAtFormatted: formatDutchDateTime()
    });
    await setDoc(activeScheduleRef, sanitizedPayload);
    console.log(`[Firebase] Saved ${shifts.length} shifts to Firestore.`);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      console.warn('[Firebase] Could not save active shifts to Firestore:', error);
    }
  }
}

export interface CloudFetchResult<T> {
  ok: boolean;
  data: T | null;
  error?: string;
  initialized?: boolean;
  deletedIds?: string[];
  deletedNames?: string[];
}

let lastEmployeesFetchError: string | null = null;

export function getLastEmployeesFetchError(): string | null {
  return lastEmployeesFetchError;
}

export function getActiveFirebaseConfigInfo(): { projectId: string; firestoreDatabaseId: string } {
  return {
    projectId: firebaseConfig.projectId,
    firestoreDatabaseId: firebaseConfig.firestoreDatabaseId || '(default)'
  };
}

/**
 * Fetches active shifts from Firestore with fetch-status awareness.
 */
export async function fetchShiftsFromCloudWithStatus(): Promise<CloudFetchResult<Shift[]>> {
  try {
    const docRef = doc(db, 'current_schedule', 'active_shifts');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (Array.isArray(data?.shifts)) {
        return { ok: true, data: data.shifts as Shift[] };
      }
    }
    return { ok: true, data: null };
  } catch (error) {
    if (isQuotaError(error)) markWriteQuotaExceeded();
    console.warn('[Firebase] Could not fetch active shifts from Firestore:', error);
    return { ok: false, data: null };
  }
}

/**
 * Fetches active shifts from Firestore.
 */
export async function fetchShiftsFromCloud(): Promise<Shift[] | null> {
  const res = await fetchShiftsFromCloudWithStatus();
  return res.data;
}

/**
 * Subscribes to real-time updates for active shifts from Firestore.
 */
export function subscribeToCloudShifts(callback: (shifts: Shift[]) => void): () => void {
  try {
    const docRef = doc(db, 'current_schedule', 'active_shifts');
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (Array.isArray(data?.shifts)) {
          callback(data.shifts as Shift[]);
        }
      }
    }, (error) => {
      if (isQuotaError(error)) markWriteQuotaExceeded();
      console.warn('[Firebase] subscribeToCloudShifts listener error:', error);
    });
  } catch (error) {
    console.warn('[Firebase] Could not subscribe to cloud shifts:', error);
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// D. EMPLOYEES CLOUD PERSISTENCE & PERMANENT DELETION TOMBSTONES
// ---------------------------------------------------------------------------

const DELETED_EMPLOYEES_STORAGE_KEY = 'cafe_deleted_employees';

export interface DeletedEmployeeTombstones {
  ids: string[];
  names: string[];
}

export function getDeletedEmployeeTombstones(): DeletedEmployeeTombstones {
  try {
    const raw = safeStorage.getItem(DELETED_EMPLOYEES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ids: Array.isArray(parsed?.ids) ? parsed.ids.filter(Boolean) : [],
        names: Array.isArray(parsed?.names) ? parsed.names.filter(Boolean) : []
      };
    }
  } catch {
    // ignore storage errors
  }
  return { ids: [], names: [] };
}

function saveDeletedEmployeeTombstonesLocal(tombstones: DeletedEmployeeTombstones): DeletedEmployeeTombstones {
  const uniqueIds = Array.from(new Set(tombstones.ids.filter(id => id && id !== 'emp1'))).slice(-500);
  const uniqueNames = Array.from(
    new Set(
      tombstones.names
        .map(n => normalizeEmployeeName(n))
        .filter(n => n && n !== 'hans stevens')
    )
  ).slice(-500);

  const normalized = { ids: uniqueIds, names: uniqueNames };
  try {
    safeStorage.setItem(DELETED_EMPLOYEES_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore
  }
  return normalized;
}

export function mergeDeletedEmployeeTombstones(
  remoteIds: string[] = [],
  remoteNames: string[] = []
): DeletedEmployeeTombstones {
  const local = getDeletedEmployeeTombstones();
  return saveDeletedEmployeeTombstonesLocal({
    ids: [...local.ids, ...(Array.isArray(remoteIds) ? remoteIds : [])],
    names: [...local.names, ...(Array.isArray(remoteNames) ? remoteNames : [])]
  });
}

export function addDeletedEmployeeTombstones(
  entries: Array<{ id?: string; name?: string }>
): DeletedEmployeeTombstones {
  const local = getDeletedEmployeeTombstones();
  const nextIds = [...local.ids];
  const nextNames = [...local.names];
  entries.forEach(entry => {
    if (entry.id && entry.id !== 'emp1') nextIds.push(entry.id);
    if (entry.name) {
      const norm = normalizeEmployeeName(entry.name);
      if (norm && norm !== 'hans stevens') nextNames.push(norm);
    }
  });
  return saveDeletedEmployeeTombstonesLocal({ ids: nextIds, names: nextNames });
}

export function removeDeletedEmployeeTombstones(
  entries: Array<{ id?: string; name?: string }>
): DeletedEmployeeTombstones {
  const local = getDeletedEmployeeTombstones();
  const removeIds = new Set(entries.map(e => e.id).filter(Boolean) as string[]);
  const removeNames = new Set(entries.map(e => normalizeEmployeeName(e.name)).filter(Boolean));
  return saveDeletedEmployeeTombstonesLocal({
    ids: local.ids.filter(id => !removeIds.has(id)),
    names: local.names.filter(name => !removeNames.has(normalizeEmployeeName(name)))
  });
}

export async function saveEmployeesToCloud(
  employees: Employee[],
  tombstonesOverride?: DeletedEmployeeTombstones
): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = 'team/employees_list';
  try {
    const tombstones = tombstonesOverride || getDeletedEmployeeTombstones();
    const withoutDeleted = filterOutDeletedEmployees(employees, tombstones.ids, tombstones.names);
    const cleanEmployees = deduplicateEmployees(withoutDeleted);
    const docRef = doc(db, 'team', 'employees_list');
    const sanitizedPayload = sanitizeForFirestore({
      employees: cleanEmployees,
      deletedIds: tombstones.ids,
      deletedNames: tombstones.names,
      initialized: true,
      updatedAt: Date.now(),
      updatedAtFormatted: formatDutchDateTime()
    });
    await setDoc(docRef, sanitizedPayload);
    console.log(`[Firebase] Saved ${cleanEmployees.length} employees to team/employees_list.`);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deleteEmployeeFromCloudStorage(
  employeeId: string,
  employeeName?: string,
  availabilitiesToDelete: EmployeeAvailability[] = []
): Promise<void> {
  addDeletedEmployeeTombstones([{ id: employeeId, name: employeeName }]);
  if (isWriteQuotaPaused()) return;

  try {
    await deleteDoc(doc(db, 'employees', employeeId));
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, `employees/${employeeId}`);
  }

  for (const av of availabilitiesToDelete) {
    if (!av || av.employeeId !== employeeId) continue;
    const docId = `w${av.weekNumber}_${employeeId}`;
    try {
      await deleteDoc(doc(db, 'availabilities', docId));
    } catch (error) {
      if (isQuotaError(error)) {
        markWriteQuotaExceeded();
        break;
      }
      handleFirestoreError(error, OperationType.DELETE, `availabilities/${docId}`);
    }
  }
}

export async function fetchEmployeesFromCloudWithStatus(): Promise<CloudFetchResult<Employee[]>> {
  lastEmployeesFetchError = null;
  const path = 'team/employees_list';
  try {
    const docRef = doc(db, 'team', 'employees_list');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      const mergedTombstones = mergeDeletedEmployeeTombstones(data?.deletedIds, data?.deletedNames);
      if (Array.isArray(data?.employees)) {
        const filtered = filterOutDeletedEmployees(
          data.employees as Employee[],
          mergedTombstones.ids,
          mergedTombstones.names
        );
        return {
          ok: true,
          data: filtered,
          initialized: true,
          deletedIds: mergedTombstones.ids,
          deletedNames: mergedTombstones.names
        };
      }
    }

    // Fallback: fetch from legacy employees collection only when team/employees_list does not exist yet
    const localTombstones = getDeletedEmployeeTombstones();
    const empCol = await getDocs(collection(db, 'employees'));
    if (!empCol.empty) {
      const list: Employee[] = [];
      empCol.forEach(d => list.push(d.data() as Employee));
      const filtered = filterOutDeletedEmployees(list, localTombstones.ids, localTombstones.names);
      if (filtered.length > 0) {
        return {
          ok: true,
          data: filtered,
          initialized: true,
          deletedIds: localTombstones.ids,
          deletedNames: localTombstones.names
        };
      }
    }
    return {
      ok: true,
      data: null,
      initialized: false,
      deletedIds: localTombstones.ids,
      deletedNames: localTombstones.names
    };
  } catch (error) {
    if (isQuotaError(error)) markWriteQuotaExceeded();
    const errMsg = error instanceof Error ? error.message : String(error);
    lastEmployeesFetchError = errMsg;
    handleFirestoreError(error, OperationType.GET, path);
    return { ok: false, data: null, error: errMsg };
  }
}

export async function fetchEmployeesFromCloud(): Promise<Employee[] | null> {
  const res = await fetchEmployeesFromCloudWithStatus();
  return res.data;
}

export function subscribeToCloudEmployees(callback: (employees: Employee[]) => void): () => void {
  const path = 'team/employees_list';
  try {
    const docRef = doc(db, 'team', 'employees_list');
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        const mergedTombstones = mergeDeletedEmployeeTombstones(data?.deletedIds, data?.deletedNames);
        if (Array.isArray(data?.employees)) {
          const filtered = filterOutDeletedEmployees(
            data.employees as Employee[],
            mergedTombstones.ids,
            mergedTombstones.names
          );
          callback(filtered);
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return () => {};
  }
}

/**
 * Saves or updates an employee's avatar directly to Firestore.
 * Updates both the individual employee record and the centralized employees_list.
 */
export async function saveEmployeeAvatarToCloud(employeeId: string, avatarUrl: string | null): Promise<boolean> {
  if (isWriteQuotaPaused()) return false;
  try {
    // Update in the team/employees_list document (single write)
    const listDocRef = doc(db, 'team', 'employees_list');
    const snap = await getDoc(listDocRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data?.employees)) {
        const updatedEmployees = data.employees.map((e: Employee) => {
          if (e.id === employeeId) {
            return { ...e, avatarUrl: avatarUrl || undefined };
          }
          return e;
        });
        await setDoc(listDocRef, sanitizeForFirestore({
          employees: updatedEmployees,
          updatedAt: Date.now(),
          updatedAtFormatted: formatDutchDateTime()
        }));
      }
    }
    console.log(`[Firebase] Successfully updated avatar in cloud for employee: ${employeeId}`);
    return true;
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      console.error('[Firebase] Failed to save avatar to Firestore:', error);
    }
    return false;
  }
}

// ---------------------------------------------------------------------------
// E. NOTICES CLOUD PERSISTENCE
// ---------------------------------------------------------------------------

export async function saveNoticesToCloud(notices: Notice[]): Promise<void> {
  if (isWriteQuotaPaused()) return;
  try {
    const { activeNotices } = pruneExpiredNotices(notices);
    const docRef = doc(db, 'bulletin', 'notices_list');
    const sanitizedPayload = sanitizeForFirestore({
      notices: activeNotices,
      updatedAt: Date.now()
    });
    await setDoc(docRef, sanitizedPayload);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      console.warn('[Firebase] Could not save notices to Firestore:', error);
    }
  }
}

export async function fetchNoticesFromCloud(): Promise<Notice[] | null> {
  try {
    const docRef = doc(db, 'bulletin', 'notices_list');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (Array.isArray(data?.notices)) {
        return data.notices as Notice[];
      }
    }
  } catch (error) {
    console.warn('[Firebase] Could not fetch notices from Firestore:', error);
  }
  return null;
}

export function subscribeToCloudNotices(callback: (notices: Notice[]) => void): () => void {
  try {
    const docRef = doc(db, 'bulletin', 'notices_list');
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (Array.isArray(data?.notices)) {
          callback(data.notices as Notice[]);
        }
      }
    }, (error) => {
      console.warn('[Firebase] subscribeToCloudNotices error:', error);
    });
  } catch (error) {
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// F. SWAP REQUESTS CLOUD PERSISTENCE
// ---------------------------------------------------------------------------

export async function saveSwapRequestsToCloud(swapRequests: SwapRequest[]): Promise<void> {
  if (isWriteQuotaPaused()) return;
  try {
    const docRef = doc(db, 'schedule_requests', 'swaps_list');
    const sanitizedPayload = sanitizeForFirestore({
      swapRequests,
      updatedAt: Date.now()
    });
    await setDoc(docRef, sanitizedPayload);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      console.warn('[Firebase] Could not save swap requests to Firestore:', error);
    }
  }
}

export async function fetchSwapRequestsFromCloud(): Promise<SwapRequest[] | null> {
  try {
    const docRef = doc(db, 'schedule_requests', 'swaps_list');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (Array.isArray(data?.swapRequests)) {
        return data.swapRequests as SwapRequest[];
      }
    }
  } catch (error) {
    console.warn('[Firebase] Could not fetch swap requests from Firestore:', error);
  }
  return null;
}

export function subscribeToCloudSwapRequests(callback: (swaps: SwapRequest[]) => void): () => void {
  try {
    const docRef = doc(db, 'schedule_requests', 'swaps_list');
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (Array.isArray(data?.swapRequests)) {
          callback(data.swapRequests as SwapRequest[]);
        }
      }
    }, (error) => {
      console.warn('[Firebase] subscribeToCloudSwapRequests error:', error);
    });
  } catch (error) {
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// G. AVAILABILITIES COLLECTION CLOUD PERSISTENCE
// ---------------------------------------------------------------------------

export async function saveAllAvailabilitiesToCloud(availabilities: EmployeeAvailability[]): Promise<void> {
  if (isWriteQuotaPaused()) return;
  try {
    const docRef = doc(db, 'planning_data', 'all_availabilities');
    const sanitizedPayload = sanitizeForFirestore({
      availabilities,
      updatedAt: Date.now()
    });
    await setDoc(docRef, sanitizedPayload);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      console.warn('[Firebase] Could not save all availabilities to Firestore:', error);
    }
  }
}

export async function fetchAllAvailabilitiesFromCloudWithStatus(): Promise<CloudFetchResult<EmployeeAvailability[]>> {
  const map = new Map<string, EmployeeAvailability>();
  let anySucceeded = false;

  // 1. Fetch individual docs from collection `availabilities` (primary resilient storage)
  try {
    const colRef = collection(db, 'availabilities');
    const snapshot = await getDocs(colRef);
    anySucceeded = true;
    snapshot.forEach(docSnap => {
      const data = docSnap.data();
      if (data.employeeId && data.weekNumber) {
        const key = `${data.employeeId}_${data.weekNumber}`;
        map.set(key, {
          id: data.id || docSnap.id,
          employeeId: data.employeeId,
          weekNumber: data.weekNumber,
          days: data.days || [],
          employeeName: data.employeeName,
          department: data.department
        });
      }
    });
  } catch (error) {
    if (isQuotaError(error)) markWriteQuotaExceeded();
    console.warn('[Firebase] Could not fetch from availabilities collection:', error);
  }

  // 2. Also check planning_data/all_availabilities document
  try {
    const docRef = doc(db, 'planning_data', 'all_availabilities');
    const docSnap = await getDoc(docRef);
    anySucceeded = true;
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (Array.isArray(data?.availabilities)) {
        for (const item of data.availabilities) {
          if (item.employeeId && item.weekNumber) {
            const key = `${item.employeeId}_${item.weekNumber}`;
            if (!map.has(key)) {
              map.set(key, item);
            }
          }
        }
      }
    }
  } catch (error) {
    if (isQuotaError(error)) markWriteQuotaExceeded();
    console.warn('[Firebase] Could not fetch all availabilities doc from Firestore:', error);
  }

  if (map.size > 0) {
    return { ok: true, data: Array.from(map.values()) };
  }
  return { ok: anySucceeded, data: null };
}

export async function fetchAllAvailabilitiesFromCloud(): Promise<EmployeeAvailability[] | null> {
  const res = await fetchAllAvailabilitiesFromCloudWithStatus();
  return res.data;
}

/**
 * Reconstructs all staff and availabilities from the immutable availability_backups
 * and active availabilities collections, restoring the entire team to active state.
 */
export async function restoreFullTeamAndAvailabilitiesFromCloudArchive(): Promise<{
  employeeCount: number;
  availabilityCount: number;
  employees: Employee[];
  availabilities: EmployeeAvailability[];
}> {
  console.log('[Firebase] Starting full cloud archive restore...');
  const availSnap = await getDocs(collection(db, 'availabilities'));
  const backupSnap = await getDocs(collection(db, 'availability_backups'));

  const empMap = new Map<string, { id: string; name: string; department: Department }>();
  const availMap = new Map<string, EmployeeAvailability>();

  // Helper to register employee
  const registerEmp = (id: string, name: string, dept?: string) => {
    if (!id || !name) return;
    const cleanDept: Department = dept === 'keuken' ? 'keuken' : 'zaal';
    if (!empMap.has(id)) {
      empMap.set(id, { id, name: name.trim(), department: cleanDept });
    }
  };

  availSnap.forEach(d => {
    const data = d.data();
    if (data.employeeId) {
      registerEmp(data.employeeId, data.employeeName || data.employeeId, data.department);
      const key = `${data.employeeId}_${data.weekNumber}`;
      availMap.set(key, {
        id: data.id || d.id,
        employeeId: data.employeeId,
        weekNumber: data.weekNumber,
        days: data.days || [],
        employeeName: data.employeeName,
        department: data.department
      });
    }
  });

  backupSnap.forEach(d => {
    const data = d.data();
    if (data.employeeId) {
      registerEmp(data.employeeId, data.employeeName || data.employeeId, data.department);
      const key = `${data.employeeId}_${data.weekNumber}`;
      if (!availMap.has(key)) {
        availMap.set(key, {
          id: `w${data.weekNumber}_${data.employeeId}`,
          employeeId: data.employeeId,
          weekNumber: data.weekNumber,
          days: data.days || [],
          employeeName: data.employeeName,
          department: data.department
        });
      }
    }
  });

  // Always ensure Hans Stevens is present as manager
  if (!empMap.has('emp1')) {
    empMap.set('emp1', { id: 'emp1', name: 'Hans Stevens', department: 'zaal' });
  }

  // Pre-load current cloud employees and INITIAL_EMPLOYEES to preserve all fields (birthDate, phone, facebookUrl, etc.)
  const existingCloudEmployees = (await fetchEmployeesFromCloud()) || [];
  const existingEmployeesMap = new Map<string, Employee>();
  existingCloudEmployees.forEach(e => existingEmployeesMap.set(e.id, e));

  // Construct full Employee objects, preserving any existing contact info and settings
  const restoredEmployees: Employee[] = [];
  const PALETTE_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#14b8a6'];
  const PALETTE_BGS = [
    'bg-indigo-50 border-indigo-200 text-indigo-700',
    'bg-pink-50 border-pink-200 text-pink-700',
    'bg-amber-50 border-amber-200 text-amber-700',
    'bg-emerald-50 border-emerald-200 text-emerald-700',
    'bg-cyan-50 border-cyan-200 text-cyan-700',
    'bg-violet-50 border-violet-200 text-violet-700',
    'bg-rose-50 border-rose-200 text-rose-700',
    'bg-teal-50 border-teal-200 text-teal-700'
  ];

  let colorIdx = 0;
  empMap.forEach((info, id) => {
    const existing = existingEmployeesMap.get(id);
    const isManager = id === 'emp1' || info.name.toLowerCase().includes('hans stevens');
    const color = existing?.color || (isManager ? '#0d9488' : PALETTE_COLORS[colorIdx % PALETTE_COLORS.length]);
    const bg = existing?.textBgColor || (isManager ? 'bg-teal-50 border-teal-200 text-teal-700' : PALETTE_BGS[colorIdx % PALETTE_BGS.length]);
    const bgParts = bg.split(' ');
    colorIdx++;

    restoredEmployees.push({
      id,
      name: existing?.name || info.name,
      department: existing?.department || info.department,
      statuut: existing?.statuut || (isManager ? 'Vast' : (info.department === 'keuken' ? 'Flexi' : 'Student')),
      experience: existing?.experience || (isManager ? 'Verantwoordelijke' : 'Ervaren'),
      contractDaysPerWeek: existing?.contractDaysPerWeek ?? (isManager ? 5 : 2),
      role: existing?.role || (isManager ? 'beheerder' : 'personeel'),
      color,
      textBgColor: existing?.textBgColor || `${bgParts[0]} ${bgParts[1]}`,
      textColor: existing?.textColor || bgParts[2],
      email: existing?.email || (isManager ? 'hans.stevens@gemeenteschoolbierbeek.be' : undefined),
      phone: existing?.phone || (isManager ? '0474623264' : undefined),
      birthDate: existing?.birthDate,
      facebookUrl: existing?.facebookUrl,
      avatarUrl: existing?.avatarUrl,
      active: existing?.active ?? true,
      firstLoginComplete: existing?.firstLoginComplete ?? true,
      pin: existing?.pin || '1234'
    });
  });

  // Also include any employees in existingCloudEmployees that didn't have an availability record
  existingCloudEmployees.forEach(e => {
    if (!restoredEmployees.some(re => re.id === e.id)) {
      restoredEmployees.push(e);
    }
  });

  // Respect permanent deletion tombstones so removed staff never return from historical backups
  const tombstones = getDeletedEmployeeTombstones();
  const activeRestoredEmployees = filterOutDeletedEmployees(
    restoredEmployees,
    tombstones.ids,
    tombstones.names
  );

  // Deduplicate and resolve any duplicate IDs
  const { cleanEmployees: finalEmployees, idRemap } = deduplicateEmployeesWithRemap(activeRestoredEmployees);
  const activeEmpIds = new Set(finalEmployees.map(e => e.id));
  const rawAvailabilities = Array.from(availMap.values());
  const restoredAvailabilities = remapAvailabilitiesEmployeeIds(rawAvailabilities, idRemap).filter(a =>
    activeEmpIds.has(a.employeeId)
  );

  // Save to Firestore collections
  await saveEmployeesToCloud(finalEmployees, tombstones);
  await saveAllAvailabilitiesToCloud(restoredAvailabilities);

  // Sync to individual docs in batch
  const batch = writeBatch(db);
  for (const a of restoredAvailabilities) {
    const docRef = doc(db, 'availabilities', `w${a.weekNumber}_${a.employeeId}`);
    batch.set(docRef, sanitizeForFirestore({
      id: `w${a.weekNumber}_${a.employeeId}`,
      employeeId: a.employeeId,
      weekNumber: a.weekNumber,
      employeeName: a.employeeName,
      department: a.department || 'zaal',
      days: a.days || [],
      lastUpdated: Date.now(),
      formattedDate: formatDutchDateTime()
    }), { merge: true });
  }
  await batch.commit();

  console.log(`[Firebase] Successfully restored ${restoredEmployees.length} employees and ${restoredAvailabilities.length} availabilities.`);
  return {
    employeeCount: restoredEmployees.length,
    availabilityCount: restoredAvailabilities.length,
    employees: restoredEmployees,
    availabilities: restoredAvailabilities
  };
}

export function subscribeToCloudAllAvailabilities(callback: (availabilities: EmployeeAvailability[]) => void): () => void {
  try {
    const docRef = doc(db, 'planning_data', 'all_availabilities');
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (Array.isArray(data?.availabilities)) {
          callback(data.availabilities as EmployeeAvailability[]);
        }
      }
    }, (error) => {
      console.warn('[Firebase] subscribeToCloudAllAvailabilities error:', error);
    });
  } catch (error) {
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// H. CHANGE LOGS PERSISTENCE
// ---------------------------------------------------------------------------

export async function saveLogsToCloud(logs: ChangeLog[]): Promise<void> {
  if (isWriteQuotaPaused()) return;
  try {
    const docRef = doc(db, 'audit', 'activity_logs');
    const sanitizedPayload = sanitizeForFirestore({
      logs: logs.slice(0, 100),
      updatedAt: Date.now()
    });
    await setDoc(docRef, sanitizedPayload);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      console.warn('[Firebase] Could not save logs to Firestore:', error);
    }
  }
}

export async function fetchLogsFromCloud(): Promise<ChangeLog[] | null> {
  try {
    const docRef = doc(db, 'audit', 'activity_logs');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (Array.isArray(data?.logs)) {
        return data.logs as ChangeLog[];
      }
    }
  } catch (error) {
    console.warn('[Firebase] Could not fetch logs from Firestore:', error);
  }
  return null;
}

// ---------------------------------------------------------------------------
// APP SETTINGS (AVAILABILITY SUBMISSION TOGGLE, ETC.)
// ---------------------------------------------------------------------------

export async function saveAppSettingsToCloud(settings: Partial<AppSettings>): Promise<void> {
  const current = getLocalAppSettings();
  safeStorage.setItem('cafe_app_settings', JSON.stringify({ ...current, ...settings }));
  if (isWriteQuotaPaused()) return;
  try {
    const docRef = doc(db, 'settings', 'general');
    const payload = sanitizeForFirestore({
      ...settings,
      updatedAt: Date.now()
    });
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      console.warn('[Firebase] Could not save app settings to Firestore:', error);
    }
  }
}

export function getLocalAppSettings(): AppSettings {
  try {
    const saved = safeStorage.getItem('cafe_app_settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed.lockedWeeks)) {
        parsed.lockedWeeks = [CURRENT_WEEK_NUMBER, NEXT_WEEK_NUMBER];
      }
      return parsed;
    }
  } catch {}
  return {
    availabilitySubmissionEnabled: true,
    lockedWeeks: [CURRENT_WEEK_NUMBER, NEXT_WEEK_NUMBER],
    availabilityLockMessage: 'Het doorgeven van beschikbaarheden voor deze week is afgesloten door de beheerder.',
    autoAvailabilityRemindersEnabled: true,
    reminderDayOfWeek: 3, // Woensdag
    reminderWeeksAhead: 2 // 2 weken vooraf
  };
}

export async function fetchAppSettingsFromCloud(): Promise<AppSettings> {
  try {
    const docRef = doc(db, 'settings', 'general');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data() as AppSettings;
      safeStorage.setItem('cafe_app_settings', JSON.stringify(data));
      return data;
    }
  } catch (error) {
    console.warn('[Firebase] Could not fetch app settings from Firestore:', error);
  }
  return getLocalAppSettings();
}

export function subscribeToAppSettings(callback: (settings: AppSettings) => void): () => void {
  try {
    const docRef = doc(db, 'settings', 'general');
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as AppSettings;
        safeStorage.setItem('cafe_app_settings', JSON.stringify(data));
        callback(data);
      }
    }, (err) => {
      console.warn('[Firebase] Error in settings listener:', err);
    });
  } catch (e) {
    console.warn('[Firebase] Failed to setup settings listener:', e);
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// C. EXPORT UTILITIES (DOWNLOAD DIRECT JSON / CSV OF BACKUPS)
// ---------------------------------------------------------------------------

export function exportBackupAsJSON(data: any, fileName: string) {
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ---------------------------------------------------------------------------
// D. FIRESTORE ERROR HANDLING & NOTIFICATION PREFERENCES PERSISTENCE
// ---------------------------------------------------------------------------

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo: auth?.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('[Firebase Error] ', JSON.stringify(errInfo));
  return errInfo;
}

/**
 * Saves employee notification preferences to Firestore with localStorage cache fallback
 */
export async function saveEmployeeNotificationPreferencesToCloud(
  preferences: EmployeeNotificationPreferences
): Promise<boolean> {
  const path = `notification_preferences/${preferences.employeeId}`;
  try {
    const payload = sanitizeForFirestore({
      ...preferences,
      updatedAt: Date.now(),
      formattedDate: formatDutchDateTime(Date.now())
    });

    // 1. Direct local storage cache for immediate offline responsiveness
    safeStorage.setItem(
      `cafe_notif_prefs_${preferences.employeeId}`,
      JSON.stringify(payload)
    );

    if (isWriteQuotaPaused()) {
      return true;
    }

    // 2. Persist to Firestore collection
    const docRef = doc(db, 'notification_preferences', preferences.employeeId);
    await setDoc(docRef, payload, { merge: true });
    console.log(`[Firebase] Notificatievoorkeuren opgeslagen voor medewerker ${preferences.employeeId} in Firestore.`);
    return true;
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    // Even if cloud write encounters network/quota issue, local storage ensures uninterrupted staff experience
    return true;
  }
}

/**
 * Fetches employee notification preferences from Firestore with local storage fallback
 */
export async function fetchEmployeeNotificationPreferencesFromCloud(
  employeeId: string
): Promise<EmployeeNotificationPreferences> {
  const path = `notification_preferences/${employeeId}`;
  try {
    const docRef = doc(db, 'notification_preferences', employeeId);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as EmployeeNotificationPreferences;
      safeStorage.setItem(`cafe_notif_prefs_${employeeId}`, JSON.stringify(data));
      return data;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  // Check localStorage cache
  try {
    const local = safeStorage.getItem(`cafe_notif_prefs_${employeeId}`);
    if (local) {
      return JSON.parse(local) as EmployeeNotificationPreferences;
    }
  } catch {}

  // Fallback to sensible defaults
  return getDefaultNotificationPreferences(employeeId);
}

/**
 * Real-time listener for employee notification preferences
 */
export function subscribeToEmployeeNotificationPreferences(
  employeeId: string,
  callback: (prefs: EmployeeNotificationPreferences) => void
): () => void {
  const path = `notification_preferences/${employeeId}`;
  try {
    const docRef = doc(db, 'notification_preferences', employeeId);
    return onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as EmployeeNotificationPreferences;
          safeStorage.setItem(`cafe_notif_prefs_${employeeId}`, JSON.stringify(data));
          callback(data);
        } else {
          callback(getDefaultNotificationPreferences(employeeId));
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// E. EFFECTIEF GEWERKTE UREN (WORKED HOURS) FIRESTORE PERSISTENCE
// ---------------------------------------------------------------------------

/**
 * Saves the complete list of worked hours entries to planning_data/all_worked_hours for fast sync.
 */
export async function saveAllWorkedHoursToCloud(entries: WorkedHoursEntry[]): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = 'planning_data/all_worked_hours';
  try {
    const docRef = doc(db, 'planning_data', 'all_worked_hours');
    const payload = sanitizeForFirestore({
      entries,
      updatedAt: Date.now(),
      updatedAtFormatted: formatDutchDateTime()
    });
    await setDoc(docRef, payload);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

/**
 * Saves a single worked hours entry to /worked_hours/{entryId}.
 */
export async function saveWorkedHoursEntryToCloud(entry: WorkedHoursEntry): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = `worked_hours/${entry.id}`;
  try {
    const docRef = doc(db, 'worked_hours', entry.id);
    const payload = sanitizeForFirestore({
      ...entry,
      updatedAt: entry.updatedAt || Date.now(),
      formattedDate: entry.formattedDate || formatDutchDateTime(entry.updatedAt || Date.now())
    });
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

/**
 * Deletes a worked hours entry from /worked_hours/{entryId}.
 */
export async function deleteWorkedHoursEntryFromCloud(entryId: string): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = `worked_hours/${entryId}`;
  try {
    await deleteDoc(doc(db, 'worked_hours', entryId));
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

/**
 * Fetches worked hours entries from planning_data/all_worked_hours (or fallback collection /worked_hours).
 */
export async function fetchAllWorkedHoursFromCloudWithStatus(): Promise<CloudFetchResult<WorkedHoursEntry[]>> {
  const path = 'planning_data/all_worked_hours';
  try {
    const docRef = doc(db, 'planning_data', 'all_worked_hours');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data?.entries)) {
        return { ok: true, data: data.entries as WorkedHoursEntry[] };
      }
    }

    const colSnap = await getDocs(collection(db, 'worked_hours'));
    if (!colSnap.empty) {
      const list: WorkedHoursEntry[] = [];
      colSnap.forEach(d => list.push(d.data() as WorkedHoursEntry));
      return { ok: true, data: list };
    }

    return { ok: true, data: null };
  } catch (error) {
    if (isQuotaError(error)) markWriteQuotaExceeded();
    const errMsg = error instanceof Error ? error.message : String(error);
    handleFirestoreError(error, OperationType.GET, path);
    return { ok: false, data: null, error: errMsg };
  }
}

/**
 * Subscribes to real-time updates for worked hours entries across all devices.
 */
export function subscribeToCloudWorkedHours(
  callback: (entries: WorkedHoursEntry[]) => void
): () => void {
  const path = 'planning_data/all_worked_hours';
  try {
    const docRef = doc(db, 'planning_data', 'all_worked_hours');
    return onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data?.entries)) {
            callback(data.entries as WorkedHoursEntry[]);
          }
        }
      },
      (error) => {
        if (isQuotaError(error)) markWriteQuotaExceeded();
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return () => {};
  }
}

// ---------------------------------------------------------------------------
// F. BEHEERDER APP-TIJDSREGISTRATIE (MANAGER WORK LOGS) PERSISTENCE
// ---------------------------------------------------------------------------

export async function saveAllManagerWorkLogsToCloud(logs: ManagerWorkLogEntry[]): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = 'planning_data/manager_work_logs';
  try {
    const docRef = doc(db, 'planning_data', 'manager_work_logs');
    const payload = sanitizeForFirestore({
      logs,
      updatedAt: Date.now(),
      updatedAtFormatted: formatDutchDateTime()
    });
    await setDoc(docRef, payload);
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function saveManagerWorkLogToCloud(entry: ManagerWorkLogEntry): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = `manager_work_logs/${entry.id}`;
  try {
    const docRef = doc(db, 'manager_work_logs', entry.id);
    const payload = sanitizeForFirestore({
      ...entry,
      updatedAt: entry.updatedAt || Date.now(),
      formattedDate: entry.formattedDate || formatDutchDateTime(entry.updatedAt || Date.now())
    });
    await setDoc(docRef, payload, { merge: true });
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deleteManagerWorkLogFromCloud(logId: string): Promise<void> {
  if (isWriteQuotaPaused()) return;
  const path = `manager_work_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'manager_work_logs', logId));
  } catch (error) {
    if (isQuotaError(error)) {
      markWriteQuotaExceeded();
    } else {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function fetchAllManagerWorkLogsFromCloudWithStatus(): Promise<CloudFetchResult<ManagerWorkLogEntry[]>> {
  const path = 'planning_data/manager_work_logs';
  try {
    const docRef = doc(db, 'planning_data', 'manager_work_logs');
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data?.logs)) {
        return { ok: true, data: data.logs as ManagerWorkLogEntry[] };
      }
    }

    const colSnap = await getDocs(collection(db, 'manager_work_logs'));
    if (!colSnap.empty) {
      const list: ManagerWorkLogEntry[] = [];
      colSnap.forEach(d => list.push(d.data() as ManagerWorkLogEntry));
      return { ok: true, data: list };
    }

    return { ok: true, data: null };
  } catch (error) {
    if (isQuotaError(error)) markWriteQuotaExceeded();
    const errMsg = error instanceof Error ? error.message : String(error);
    handleFirestoreError(error, OperationType.GET, path);
    return { ok: false, data: null, error: errMsg };
  }
}

export function subscribeToManagerWorkLogs(
  callback: (logs: ManagerWorkLogEntry[]) => void
): () => void {
  const path = 'planning_data/manager_work_logs';
  try {
    const docRef = doc(db, 'planning_data', 'manager_work_logs');
    return onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data?.logs)) {
            callback(data.logs as ManagerWorkLogEntry[]);
          }
        }
      },
      (error) => {
        if (isQuotaError(error)) markWriteQuotaExceeded();
        handleFirestoreError(error, OperationType.GET, path);
      }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return () => {};
  }
}



