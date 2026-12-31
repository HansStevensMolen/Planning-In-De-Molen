export interface DayAvailability {
  day: number; // 0 = Maandag, 1 = Dinsdag, ..., 6 = Zondag
  status: 'available' | 'unavailable' | 'preferred';
  notes?: string;
  startTime?: string;
  endTime?: string;
}

export interface EmployeeAvailability {
  id: string;
  employeeId: string;
  weekNumber: number;
  days: DayAvailability[];
  employeeName?: string;
  department?: Department | string;
  lastUpdated?: number;
  formattedDate?: string;
}

export type Department = 'zaal' | 'keuken';
export type KitchenTask = 'afwas' | 'koude kant' | 'passe' | 'warme kant';
export type EmployeeStatuut = 'Student' | 'Flexi' | 'Vast' | 'Extra';
export type ExperienceLevel = 'Beginner' | 'Gemiddeld' | 'Ervaren' | 'Verantwoordelijke';

export type RecurringFrequency = 'every_week' | 'even_weeks' | 'odd_weeks';

export interface RecurringShiftPreference {
  day: number; // 0 = Maandag, ..., 6 = Zondag
  status: 'available' | 'preferred' | 'unavailable';
  startTime?: string;
  endTime?: string;
  notes?: string;
}

export interface RecurringAvailability {
  frequency: RecurringFrequency; // 'every_week' | 'even_weeks' | 'odd_weeks'
  days: RecurringShiftPreference[];
  active: boolean;
  notes?: string;
  updatedAt?: number;
}

export interface Employee {
  id: string;
  name: string;
  department: Department;
  statuut: EmployeeStatuut;
  experience: ExperienceLevel;
  role?: 'beheerder' | 'medewerker' | 'personeel' | 'planning_kijker';
  contractDaysPerWeek?: number; // e.g. 4 for Pat & Matthias (fulltime 4 dagen regime), 5 for standard Vast
  color: string; // Used for UI backgrounds/borders
  textBgColor: string; // Tailwind background color
  textColor: string; // Tailwind text color
  email?: string;
  phone?: string;
  avatarUrl?: string; // Base64 data-URL or image URL
  facebookUrl?: string; // Link naar Facebook profiel
  active: boolean;
  firstLoginComplete?: boolean;
  pin?: string; // Persoonlijke 4-cijferige pincode voor personeelslogin (standaard '1234')
  birthDate?: string; // Geboortedatum (YYYY-MM-DD), wettelijk verplicht voor studenten
  manualLastScheduledDate?: string; // Handmatig ingevulde datum (YYYY-MM-DD) wanneer medewerker laatst stond ingepland
  recurringAvailability?: RecurringAvailability; // Vaste shiften per week of om de 2 weken (Flexi, Student, Extra)
  kitchenTasks?: KitchenTask[]; // Alleen zichtbaar voor beheerder (verborgen voor personeel): afwas, koude kant, passe, warme kant
}

export interface Shift {
  id: string;
  employeeId: string;
  department?: Department; // 'zaal' or 'keuken'
  weekNumber?: number; // e.g. 26, 27 (volgende week), 28, etc. Default: 26
  day: number; // 0 = Maandag, 1 = Dinsdag, ..., 6 = Zondag
  startTime: string;
  endTime: string;
  role?: string;
  notes?: string;
  acknowledged: boolean; // Has employee or manager confirmed?
  acknowledgedBy?: string; // Who confirmed (e.g. employee or manager)
  acknowledgedAt?: number; // Timestamp of confirmation
  status: 'published' | 'draft' | 'archived';
  updatedAt?: number;
  notifiedViaEmail?: boolean;
  notifiedViaWhatsApp?: boolean;
  isOpenShift?: boolean; // Shift opengesteld voor intekening
  lastReminderSentAt?: number; // Timestamp van laatst verstuurde shift-herinnering
  modifiedDuringWeek?: boolean; // Shift gewijzigd/toegevoegd tijdens de lopende week
  modifiedDuringWeekAt?: number; // Timestamp van de wijziging tijdens de week
  modifiedDuringWeekSummary?: string; // Korte toelichting van de wijziging tijdens de week
}

export interface WeekMeta {
  weekNumber: number;
  label: string;
  shortLabel: string;
  isCurrent?: boolean;
  isNext?: boolean;
  isUpcoming?: boolean;
  isArchived?: boolean;
  dateRange: string;
  daysFormatted: string[];
  dayDates?: string[];
  dayDatesFull?: string[];
}

export interface NoticeComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole?: 'beheerder' | 'medewerker';
  content: string;
  createdAt: number;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  date: string;
  category: 'planning' | 'wijziging' | 'belangrijk' | 'algemeen';
  department?: Department | 'all'; // Afdelingsspecifieke filtering ('zaal' | 'keuken' | 'all')
  author: string;
  targetEmployeeId?: string; // Optioneel gericht aan specifieke medewerker
  shiftId?: string; // Gekoppelde shift voor directe context
  comments?: NoticeComment[];
  reactions?: { [emoji: string]: string[] }; // emoji -> array of employeeIds who reacted
  readBy?: string[]; // Medewerkers die dit bericht hebben bekeken / gelezen
  dismissedBy?: string[]; // Medewerkers die deze melding hebben weggeduwd / gesloten
  managerAlertType?: 'open_shift_claimed' | 'open_shift_signup' | 'shift_swapped' | 'swap_requested';
  weekNumber?: number;
  createdAt?: number;
}

export interface SwapCandidate {
  employeeId: string;
  employeeName: string;
  signedUpAt: number;
  note?: string;
}

export interface SwapRequest {
  id: string;
  shiftId: string;
  requesterId: string; // 'beheerder' of id van aanvrager
  reason: string;
  targetEmployeeId?: string; // Optional specific target
  status: 'pending' | 'approved' | 'geweigerd';
  date: string;
  isOpenShift?: boolean; // Opengesteld door beheerder zodat kandidaten kunnen intekenen
  candidates?: SwapCandidate[]; // Medewerkers die hierop hebben ingetekend
}

export interface ChangeLog {
  id: string;
  timestamp: number;
  user: string;
  action: string;
  details: string;
}

export interface AvailabilitySubmissionBackup {
  id: string;
  employeeId: string;
  employeeName: string;
  department: Department;
  weekNumber: number;
  submittedAt: number;
  formattedDate: string;
  days: DayAvailability[];
  notes?: string;
  source?: 'google_forms' | 'staff_portal' | 'manual' | 'excel';
}

export interface ScheduleBackup {
  id: string;
  weekNumber: number;
  createdAt: number;
  formattedDate: string;
  createdBy: string;
  versionTitle: string;
  shiftsCount: number;
  publishedCount: number;
  draftCount: number;
  shifts: Shift[];
  notes?: string;
  autoGenerated?: boolean;
}

export interface AppSettings {
  availabilitySubmissionEnabled: boolean; // Manager can turn on/off availability submission by staff globally
  lockedWeeks?: number[]; // Explicit list of locked week numbers (e.g. [38, 39, 40]) configurable week-by-week
  availabilityLockMessage?: string; // Custom message when locked
  // Automatische herinneringen voor medewerkers die beschikbaarheid nog niet hebben ingevuld:
  autoAvailabilityRemindersEnabled?: boolean; // Default true: herinnering op de dag dat planning wordt opgesteld (woensdag, 2 weken vooraf)
  reminderDayOfWeek?: number; // 0=zo, 1=ma, 2=di, 3=woensdag (standaard 3 = woensdag)
  reminderWeeksAhead?: number; // 2 weken vooraf (standaard 2)
  lastAutoReminderRunDate?: string; // bijv. "2026-10-14" (YYYY-MM-DD) om dubbele verzending op dezelfde woensdag te voorkomen
  lastAutoReminderSentCount?: number;
  lastAutoReminderTimestamp?: number;
  updatedAt?: number;
  updatedBy?: string;
}

export interface TemplateShift {
  id?: string;
  day: number; // 0 = Maandag, ..., 6 = Zondag
  department: Department;
  startTime: string;
  endTime: string;
  role?: string;
  notes?: string;
  employeeId?: string; // Optioneel gekoppelde medewerker (bijv. 'emp2' voor Pat) of leeg/open
  employeeName?: string;
  preferredStatuut?: EmployeeStatuut;
}

export interface ScheduleTemplate {
  id: string;
  name: string; // bijv. 'Volle bezetting zaterdag'
  description?: string;
  category: 'day' | 'weekend' | 'week'; // Type sjabloon
  targetDay?: number; // 0-6 bij dagsjabloon (bijv. 5 voor Zaterdag)
  shifts: TemplateShift[];
  createdAt: number;
  updatedAt?: number;
  isBuiltIn?: boolean; // Systeemsjabloon of door beheerder aangemaakt
}

export interface EmployeeNotificationPreferences {
  employeeId: string;
  // WhatsApp kanaal
  whatsappNewShifts: boolean; // 'stuur WhatsApp voor nieuwe diensten'
  whatsappShiftChanges: boolean; // 'stuur WhatsApp voor wijzigingen'
  whatsappFreedShifts: boolean; // 'stuur WhatsApp bij vrijgekomen open diensten'
  whatsappReminders24h: boolean; // 'stuur WhatsApp herinnering 24u vóór dienst'
  // E-mail kanaal
  emailNewShifts: boolean; // 'stuur e-mail voor nieuwe diensten / nieuw weekrooster'
  emailShiftChanges: boolean; // 'stuur e-mail voor wijzigingen'
  emailSwapUpdates: boolean; // 'stuur e-mail bij updates van ruilverzoeken'
  // Push- & Browsernotificaties
  pushUrgentReminders: boolean; // 'stuur push-notificatie op smartphone (< 24u voor dienst)'
  pushOpenShifts: boolean; // 'stuur push-notificatie bij openstaande diensten'
  // Metadata
  updatedAt?: number;
  formattedDate?: string;
}

export const getDefaultNotificationPreferences = (employeeId: string): EmployeeNotificationPreferences => ({
  employeeId,
  whatsappNewShifts: true,
  whatsappShiftChanges: true,
  whatsappFreedShifts: true,
  whatsappReminders24h: true,
  emailNewShifts: true,
  emailShiftChanges: true,
  emailSwapUpdates: true,
  pushUrgentReminders: true,
  pushOpenShifts: true,
  updatedAt: Date.now()
});

export interface WorkedHoursEntry {
  id: string; // e.g. `wh_w${weekNumber}_d${day}_${employeeId}`
  employeeId: string;
  employeeName?: string;
  department: Department;
  weekNumber: number;
  day: number; // 0 = Maandag, ..., 6 = Zondag
  shiftId?: string; // Optioneel gekoppeld aan geplande Shift
  actualStartTime: string; // bijv. "16:00"
  actualEndTime: string; // bijv. "01:30"
  breakMinutes?: number; // Pauze in minuten (bijv. 0, 15, 30)
  hours: number; // Netto effectief gewerkte uren
  notes?: string;
  updatedAt: number;
  updatedBy?: string;
  formattedDate?: string;
}

export interface ManagerWorkLogEntry {
  id: string; // e.g. `mwl_${YYYY-MM-DD}`
  date: string; // YYYY-MM-DD (local date)
  weekNumber: number; // ISO week number
  managerName: string;
  totalSeconds: number;
  sessionsCount: number;
  firstActiveAt: number;
  lastActiveAt: number;
  notes?: string;
  updatedAt: number;
  formattedDate?: string;
}

