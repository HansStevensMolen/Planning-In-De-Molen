import { Department, Employee, Shift } from '../types';
import { AppMode } from './i18n';

/**
 * Resolves an employee's canonical department ('zaal' | 'keuken').
 */
export function getEmployeeDepartment(employee?: Pick<Employee, 'department'> | null): Department {
  return employee?.department === 'keuken' ? 'keuken' : 'zaal';
}

/**
 * Resolves a shift's canonical department ('zaal' | 'keuken'),
 * falling back to the assigned employee's department and defaulting to 'zaal'.
 */
export function getShiftDepartment(shift: Shift, employees: Employee[] = []): Department {
  if (shift.department === 'keuken' || shift.department === 'zaal') {
    return shift.department;
  }
  if (shift.employeeId && shift.employeeId !== 'open_shift') {
    const emp = employees.find((e) => e.id === shift.employeeId);
    if (emp?.department === 'keuken' || emp?.department === 'zaal') {
      return emp.department;
    }
  }
  return 'zaal';
}

export const PATRICK_VIEWER_EMPLOYEE_ID = 'emp_patrick_verdrengh';

export function isManagerRole(employee?: Pick<Employee, 'role'> | null): boolean {
  return employee?.role === 'beheerder';
}

/**
 * Read-only schedule viewer role (e.g., Patrick Verdrengh) who can ONLY view
 * the Zaal and/or Keuken schedules without editing, swaps, availability, or manager tools.
 */
export function isScheduleViewerRole(
  employee?: Pick<Employee, 'role'> & Partial<Pick<Employee, 'id' | 'name'>> | null
): boolean {
  if (!employee) return false;
  if (employee.role === 'planning_kijker') return true;
  if (employee.id === PATRICK_VIEWER_EMPLOYEE_ID) return true;
  if (employee.name) {
    const normalized = employee.name
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (normalized === 'patrick verdrengh') return true;
  }
  return false;
}

/**
 * Operational staff member who can be scheduled for shifts and submit availability.
 * Excludes open_shift placeholders and read-only schedule viewer accounts.
 */
export function isOperationalStaffEmployee(
  employee?: Pick<Employee, 'id' | 'role'> | null
): boolean {
  return Boolean(employee && employee.id !== 'open_shift' && !isScheduleViewerRole(employee));
}

/**
 * Permanent ('Vast') employee from the Zaal (front of house) department.
 */
export function isPermanentZaalEmployee(
  employee?: Pick<Employee, 'department' | 'statuut' | 'role'> | null
): boolean {
  if (!employee || isManagerRole(employee) || isScheduleViewerRole(employee)) return false;
  return getEmployeeDepartment(employee) === 'zaal' && employee.statuut === 'Vast';
}

/**
 * Whether an employee may view/access the Zaal portal section.
 * Kitchen staff may NEVER view the Zaal section.
 */
export function canViewZaalSection(
  employee?: Pick<Employee, 'department' | 'role'> | null
): boolean {
  if (!employee) return true;
  if (isManagerRole(employee) || isScheduleViewerRole(employee)) return true;
  return getEmployeeDepartment(employee) === 'zaal';
}

/**
 * Whether an employee may view the Keuken planning (kitchen schedule).
 * Allowed for:
 * - Managers ('beheerder')
 * - Read-only schedule viewers ('planning_kijker')
 * - Kitchen staff (department === 'keuken')
 * - Permanent ('Vast') Zaal staff (read-only consultation)
 * Non-permanent Zaal staff (Flexi, Jobstudent, etc.) may NEVER view the kitchen planning.
 */
export function canViewKitchenPlanning(
  employee?: Pick<Employee, 'department' | 'statuut' | 'role'> | null
): boolean {
  if (!employee) return false;
  if (isManagerRole(employee) || isScheduleViewerRole(employee)) return true;
  if (getEmployeeDepartment(employee) === 'keuken') return true;
  return isPermanentZaalEmployee(employee);
}

/**
 * Whether an employee may actively work/claim shifts inside the Kitchen section.
 */
export function canInteractWithKitchenSection(
  employee?: Pick<Employee, 'department' | 'role'> | null
): boolean {
  if (!employee || isScheduleViewerRole(employee)) return false;
  if (isManagerRole(employee)) return true;
  return getEmployeeDepartment(employee) === 'keuken';
}

/**
 * Determines which employees may appear and sign in on StaffLogin for a given portal mode.
 * - Read-only schedule viewers ('planning_kijker') appear in both Zaal and Keuken login screens
 * - 'keuken' login: kitchen employees (+ schedule viewers)
 * - 'zaal' login: zaal employees (+ schedule viewers; kitchen staff are excluded)
 */
export function canAppearInStaffLoginForMode(
  employee: Pick<Employee, 'department' | 'active' | 'role'>,
  mode: AppMode
): boolean {
  if (employee.active === false) return false;
  if (isScheduleViewerRole(employee)) return true;
  const dept = getEmployeeDepartment(employee);
  if (mode === 'keuken') {
    return dept === 'keuken';
  }
  return dept === 'zaal';
}

/**
 * Determines whether a currently logged-in staff member may remain authenticated
 * in the requested portal mode.
 */
export function isEmployeeAllowedInPortalMode(
  employee: Pick<Employee, 'department' | 'statuut' | 'role'> | null | undefined,
  mode: AppMode
): boolean {
  if (!employee) return true;
  if (isManagerRole(employee) || isScheduleViewerRole(employee)) return true;
  if (mode === 'keuken') {
    return canViewKitchenPlanning(employee);
  }
  return canViewZaalSection(employee);
}

/**
 * Returns the forced portal mode for a logged-in non-manager staff member if they are
 * currently in a portal mode they are not allowed to access.
 * - Schedule viewers -> allowed in both (dedicated view)
 * - Kitchen staff -> always 'keuken' (never allowed in 'zaal')
 * - Permanent ('Vast') Zaal staff -> allowed in both 'zaal' and read-only 'keuken'
 * - Non-permanent Zaal staff -> always 'zaal' (never allowed in 'keuken')
 */
export function getEnforcedAppModeForStaff(
  employee: Pick<Employee, 'department' | 'statuut' | 'role'> | null | undefined,
  currentMode: AppMode
): AppMode {
  if (!employee || isManagerRole(employee) || isScheduleViewerRole(employee)) return currentMode;
  if (getEmployeeDepartment(employee) === 'keuken') return 'keuken';
  if (currentMode === 'keuken' && !canViewKitchenPlanning(employee)) return 'zaal';
  return currentMode;
}
