/** `audit_logs.module` — backend `AuditModule` bilan bir xil. */
export enum AuditModule {
  AUTH = 'auth',
  USERS = 'users',
  ROLES = 'roles',
  STUDENTS = 'students',
  LEADS = 'leads',
  CANDIDATES = 'candidates',
  GROUPS = 'groups',
  SCHEDULE = 'schedule',
  ATTENDANCE = 'attendance',
  HOLIDAYS = 'holidays',
  PAYMENTS = 'payments',
  PAYROLL = 'payroll',
  EXPENSES = 'expenses',
  STAFF_ATTENDANCE = 'staffAttendance',
  SYLLABUS = 'syllabus',
  CENTERS = 'centers',
  ROOMS = 'rooms',
  SUBJECTS = 'subjects',
  ORGANIZATION = 'organization',
  SUBSCRIPTIONS = 'subscriptions',
  REFERRALS = 'referrals',
  TELEGRAM = 'telegram',
  REGISTRY = 'registry',
  OTHER = 'other',
}

export const AUDIT_MODULE_LABEL_KEYS: Record<AuditModule, string> = Object.fromEntries(
  Object.values(AuditModule).map((m) => [m, `auditLogs.modules.${m}`]),
) as Record<AuditModule, string>
