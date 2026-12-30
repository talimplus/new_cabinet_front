import { Permission } from '@/shared/enums/permission.enum'

/**
 * Endpoint → permission table, ported from `docs/03-roles-permissions.md` §4
 * (generated in the old repo from the backend's `@RequirePermissions(...)`).
 *
 * The request interceptor matches every outgoing call against this table and
 * **drops** calls the user has no key for, so a restricted user never fires a
 * request that can only come back 403. Hiding the UI is still required — this
 * only silences the noise (`docs/03-roles-permissions.md` §8).
 *
 * Rules:
 * - `permissions: []` means the endpoint is open to any authenticated user. Such
 *   rows must stay in the table: they stop a parametrised rule from swallowing a
 *   static one (`/centers/all` is open, `/centers/:id` is not).
 * - Several keys on one rule mean **OR** — any one suffices.
 * - A path with no rule is treated as open.
 */
export interface ApiPermissionRule {
  method: HttpMethod
  /** Path template; `:param` matches exactly one segment. */
  path: string
  permissions: Permission[]
  /** The endpoint accepts a `centerId` query param (⊕ in the doc). */
  acceptsCenterId?: boolean
}

export enum HttpMethod {
  GET = 'GET',
  POST = 'POST',
  PUT = 'PUT',
  PATCH = 'PATCH',
  DELETE = 'DELETE',
}

const { GET, POST, PUT, PATCH, DELETE } = HttpMethod

export const API_PERMISSIONS: ApiPermissionRule[] = [
  // ---- auth / organization (open) ----
  { method: POST, path: '/auth/login', permissions: [] },
  { method: POST, path: '/auth/logout', permissions: [] },
  { method: POST, path: '/auth/register', permissions: [] },
  { method: GET, path: '/auth/me', permissions: [] },
  { method: GET, path: '/organizations/branding', permissions: [] },
  { method: PUT, path: '/organizations/branding', permissions: [Permission.ORGANIZATION_SETTINGS] },
  { method: GET, path: '/organizations/:id', permissions: [] },
  { method: GET, path: '/subscriptions/organization/:id', permissions: [] },

  // ---- users ----
  { method: GET, path: '/users/me', permissions: [] },
  { method: PUT, path: '/users/me', permissions: [] },
  {
    method: GET,
    path: '/users/employees',
    permissions: [Permission.USERS_VIEW, Permission.GROUPS_CREATE, Permission.GROUPS_UPDATE],
    acceptsCenterId: true,
  },
  {
    method: GET,
    path: '/users/teachers',
    permissions: [Permission.USERS_VIEW, Permission.GROUPS_VIEW, Permission.STUDENTS_VIEW],
    acceptsCenterId: true,
  },
  { method: GET, path: '/users/email/:email', permissions: [Permission.USERS_VIEW] },
  { method: GET, path: '/users', permissions: [Permission.USERS_VIEW], acceptsCenterId: true },
  { method: POST, path: '/users', permissions: [Permission.USERS_CREATE] },
  { method: PUT, path: '/users/:id/active', permissions: [Permission.USERS_UPDATE] },
  { method: PUT, path: '/users/:id/dismiss', permissions: [Permission.USERS_UPDATE] },
  { method: PUT, path: '/users/:id/reinstate', permissions: [Permission.USERS_UPDATE] },
  { method: GET, path: '/users/:id', permissions: [Permission.USERS_VIEW] },
  { method: PUT, path: '/users/:id', permissions: [Permission.USERS_UPDATE] },
  { method: DELETE, path: '/users/:id', permissions: [Permission.USERS_DELETE] },

  // ---- roles ----
  { method: GET, path: '/roles/permissions', permissions: [Permission.ROLES_VIEW] },
  { method: GET, path: '/roles', permissions: [Permission.ROLES_VIEW] },
  { method: POST, path: '/roles', permissions: [Permission.ROLES_MANAGE] },
  { method: PUT, path: '/roles/:id', permissions: [Permission.ROLES_MANAGE] },
  { method: POST, path: '/roles/:id/reset', permissions: [Permission.ROLES_MANAGE] },
  { method: DELETE, path: '/roles/:id', permissions: [Permission.ROLES_MANAGE] },

  // ---- centers ----
  { method: GET, path: '/centers/all', permissions: [] },
  { method: GET, path: '/centers', permissions: [Permission.CENTERS_VIEW] },
  { method: GET, path: '/centers/:id', permissions: [Permission.CENTERS_VIEW] },
  { method: POST, path: '/centers', permissions: [Permission.CENTERS_MANAGE] },
  { method: PUT, path: '/centers/:id', permissions: [Permission.CENTERS_MANAGE] },
  { method: DELETE, path: '/centers/:id', permissions: [Permission.CENTERS_MANAGE] },
  { method: POST, path: '/centers/:id/capture-ip', permissions: [Permission.CENTERS_MANAGE] },

  // ---- students ----
  { method: GET, path: '/students/all', permissions: [Permission.STUDENTS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/students/referrals', permissions: [Permission.STUDENTS_VIEW] },
  { method: POST, path: '/students/transfer/preview', permissions: [Permission.STUDENTS_TRANSFER] },
  { method: POST, path: '/students/transfer', permissions: [Permission.STUDENTS_TRANSFER] },
  { method: PUT, path: '/students/change-status/:id', permissions: [Permission.STUDENTS_CHANGE_STATUS] },
  { method: GET, path: '/students/:id/attendance', permissions: [Permission.ATTENDANCE_VIEW] },
  { method: GET, path: '/students/:id/reactivation', permissions: [Permission.STUDENTS_CHANGE_STATUS] },
  { method: GET, path: '/students/:id/registry-check', permissions: [Permission.STUDENTS_REGISTRY, Permission.REGISTRY_APPROVE] },
  { method: POST, path: '/students/:id/leave-group', permissions: [Permission.STUDENTS_CHANGE_STATUS] },
  { method: POST, path: '/students/:id/start-date/preview', permissions: [Permission.STUDENTS_CHANGE_STATUS, Permission.STUDENTS_UPDATE] },
  { method: POST, path: '/students/:id/personal-fee/clear/preview', permissions: [Permission.STUDENTS_PERSONAL_FEE] },
  { method: POST, path: '/students/:id/personal-fee/clear', permissions: [Permission.STUDENTS_PERSONAL_FEE] },
  { method: GET, path: '/students/:id/discount-periods', permissions: [Permission.STUDENTS_DISCOUNTS] },
  { method: POST, path: '/students/:id/discount-periods', permissions: [Permission.STUDENTS_DISCOUNTS] },
  { method: PUT, path: '/students/:id/discount-periods/:periodId', permissions: [Permission.STUDENTS_DISCOUNTS] },
  { method: DELETE, path: '/students/:id/discount-periods/:periodId', permissions: [Permission.STUDENTS_DISCOUNTS] },
  { method: GET, path: '/students', permissions: [Permission.STUDENTS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/student', permissions: [Permission.STUDENTS_VIEW], acceptsCenterId: true },
  { method: POST, path: '/students', permissions: [Permission.STUDENTS_CREATE] },
  { method: GET, path: '/students/:id', permissions: [Permission.STUDENTS_VIEW] },
  { method: GET, path: '/students/:id/timeline', permissions: [Permission.STUDENTS_VIEW] },
  { method: PUT, path: '/students/:id', permissions: [Permission.STUDENTS_UPDATE] },
  { method: DELETE, path: '/students/:id', permissions: [Permission.STUDENTS_DELETE] },

  // ---- bayram kunlari ----
  {
    method: GET,
    path: '/holidays',
    permissions: [Permission.SCHEDULE_VIEW, Permission.GROUPS_VIEW, Permission.ATTENDANCE_VIEW],
    acceptsCenterId: true,
  },
  { method: POST, path: '/holidays', permissions: [Permission.SCHEDULE_MANAGE] },
  { method: PUT, path: '/holidays/:id', permissions: [Permission.SCHEDULE_MANAGE] },
  { method: DELETE, path: '/holidays/:id', permissions: [Permission.SCHEDULE_MANAGE] },

  // ---- harakatlar jurnali (tashkilot bo'yicha, centerId yo'q) ----
  { method: GET, path: '/audit-logs', permissions: [Permission.AUDIT_VIEW] },
  { method: GET, path: '/audit-logs/:id', permissions: [Permission.AUDIT_VIEW] },

  // ---- davlat reestri (filial bo'yicha; "Barcha filiallar" — butun tashkilot) ----
  {
    method: GET,
    path: '/registry/settings',
    permissions: [Permission.REGISTRY_VIEW, Permission.REGISTRY_MANAGE],
    acceptsCenterId: true,
  },
  { method: PUT, path: '/registry/settings', permissions: [Permission.REGISTRY_MANAGE] },
  { method: GET, path: '/registry/months', permissions: [Permission.REGISTRY_VIEW], acceptsCenterId: true },
  { method: GET, path: '/registry/month', permissions: [Permission.REGISTRY_VIEW], acceptsCenterId: true },
  { method: PUT, path: '/registry/state-payments', permissions: [Permission.REGISTRY_MANAGE] },
  { method: GET, path: '/registry/requests', permissions: [Permission.REGISTRY_APPROVE], acceptsCenterId: true },
  { method: GET, path: '/registry/requests/count', permissions: [Permission.REGISTRY_APPROVE], acceptsCenterId: true },
  { method: POST, path: '/registry/requests/:id/approve', permissions: [Permission.REGISTRY_APPROVE] },
  { method: POST, path: '/registry/requests/:id/reject', permissions: [Permission.REGISTRY_APPROVE] },

  // ---- attendance: kelmaganlar ro'yxati ----
  { method: GET, path: '/attendance/absences', permissions: [Permission.ATTENDANCE_VIEW], acceptsCenterId: true },
  { method: PUT, path: '/attendance/absences/:id/follow-up', permissions: [Permission.ATTENDANCE_MANAGE] },

  // ---- groups ----
  { method: GET, path: '/groups/all', permissions: [Permission.GROUPS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/groups/:id/pauses', permissions: [Permission.GROUPS_VIEW] },
  { method: GET, path: '/groups/:id/timeline', permissions: [Permission.GROUPS_VIEW] },
  { method: POST, path: '/groups/:id/pauses', permissions: [Permission.GROUPS_UPDATE] },
  { method: DELETE, path: '/groups/:id/pauses/:pauseId', permissions: [Permission.GROUPS_UPDATE] },
  { method: GET, path: '/group/all', permissions: [Permission.GROUPS_VIEW], acceptsCenterId: true },
  { method: PUT, path: '/groups/change-status/:id', permissions: [Permission.GROUPS_CHANGE_STATUS] },
  { method: POST, path: '/groups/:id/finish', permissions: [Permission.GROUPS_CHANGE_STATUS] },
  { method: GET, path: '/groups/:id/members', permissions: [Permission.GROUPS_VIEW] },
  { method: POST, path: '/groups/:id/start-date/preview', permissions: [Permission.GROUPS_CHANGE_STATUS, Permission.GROUPS_UPDATE] },
  { method: GET, path: '/groups/:groupId/attendance/lesson-dates', permissions: [Permission.ATTENDANCE_VIEW] },
  { method: GET, path: '/groups/:groupId/attendance', permissions: [Permission.ATTENDANCE_VIEW] },
  { method: POST, path: '/groups/:groupId/attendance/submit', permissions: [Permission.ATTENDANCE_MANAGE] },
  { method: POST, path: '/groups/:groupId/attendance/clear', permissions: [Permission.ATTENDANCE_MANAGE] },
  { method: POST, path: '/groups/:groupId/attendance/reschedule', permissions: [Permission.ATTENDANCE_MANAGE] },
  { method: PUT, path: '/groups/:groupId/plan/syllabus', permissions: [Permission.GROUP_PLAN_ATTACH] },
  { method: PUT, path: '/groups/:groupId/plan/lessons/:lessonNumber/topics', permissions: [Permission.GROUP_PLAN_MANAGE] },
  { method: POST, path: '/groups/:groupId/plan/distribute', permissions: [Permission.GROUP_PLAN_MANAGE] },
  { method: GET, path: '/groups/:groupId/plan', permissions: [Permission.GROUP_PLAN_VIEW] },
  { method: GET, path: '/groups', permissions: [Permission.GROUPS_VIEW], acceptsCenterId: true },
  { method: POST, path: '/groups', permissions: [Permission.GROUPS_CREATE] },
  { method: GET, path: '/groups/:id', permissions: [Permission.GROUPS_VIEW] },
  { method: PUT, path: '/groups/:id', permissions: [Permission.GROUPS_UPDATE] },
  { method: DELETE, path: '/groups/:id', permissions: [Permission.GROUPS_DELETE] },

  // ---- schedule ----
  { method: GET, path: '/group-schedule/board', permissions: [Permission.SCHEDULE_VIEW], acceptsCenterId: true },
  {
    method: POST,
    path: '/group-schedule/conflicts',
    permissions: [Permission.SCHEDULE_VIEW, Permission.GROUPS_CREATE, Permission.GROUPS_UPDATE],
  },
  { method: GET, path: '/group-schedule', permissions: [Permission.SCHEDULE_VIEW] },
  { method: GET, path: '/group-schedule/:id', permissions: [Permission.SCHEDULE_VIEW] },
  { method: POST, path: '/group-schedule', permissions: [Permission.SCHEDULE_MANAGE] },
  { method: PUT, path: '/group-schedule/:id', permissions: [Permission.SCHEDULE_MANAGE] },
  { method: DELETE, path: '/group-schedule/:id', permissions: [Permission.SCHEDULE_MANAGE] },

  // ---- leads ----
  { method: PUT, path: '/leads/change-status/:id', permissions: [Permission.LEADS_UPDATE] },
  { method: POST, path: '/leads/:id/transfer-to-student', permissions: [Permission.LEADS_TRANSFER] },
  { method: GET, path: '/leads', permissions: [Permission.LEADS_VIEW], acceptsCenterId: true },
  { method: POST, path: '/leads', permissions: [Permission.LEADS_CREATE] },
  { method: PUT, path: '/leads/:id', permissions: [Permission.LEADS_UPDATE] },
  { method: DELETE, path: '/leads/:id', permissions: [Permission.LEADS_DELETE] },

  // ---- payments ----
  { method: GET, path: '/payments/export', permissions: [Permission.PAYMENTS_EXPORT], acceptsCenterId: true },
  { method: GET, path: '/payments/pending-receipts', permissions: [Permission.RECEIPTS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/payments/pending-receipts/by-staff', permissions: [Permission.RECEIPTS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/payments/receipts-stats', permissions: [Permission.RECEIPTS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/payments/receipt/:receiptId/check', permissions: [Permission.PAYMENTS_VIEW] },
  { method: GET, path: '/payments/student/:studentId/summary', permissions: [Permission.PAYMENTS_VIEW] },
  { method: GET, path: '/payments/:paymentId/receipts', permissions: [Permission.PAYMENTS_VIEW] },
  { method: PUT, path: '/payments/mark-as-paid/:id', permissions: [Permission.PAYMENTS_CREATE] },
  { method: PUT, path: '/payments/pay-partial/:id', permissions: [Permission.PAYMENTS_CREATE] },
  { method: PUT, path: '/payments/pay-debt/student/:studentId', permissions: [Permission.PAYMENTS_CREATE] },
  { method: PUT, path: '/payments/refund-credit/student/:studentId', permissions: [Permission.PAYMENTS_CREATE] },
  { method: PUT, path: '/payments/calculate/:id', permissions: [Permission.PAYMENTS_RECALCULATE] },
  { method: POST, path: '/payments/recalculate', permissions: [Permission.PAYMENTS_RECALCULATE], acceptsCenterId: true },
  { method: PUT, path: '/payments/preview-exclusion/:id', permissions: [Permission.PAYMENTS_EXCLUSION] },
  { method: PUT, path: '/payments/apply-exclusion/:id', permissions: [Permission.PAYMENTS_EXCLUSION] },
  { method: PUT, path: '/payments/confirm-receipts', permissions: [Permission.RECEIPTS_CONFIRM] },
  { method: PUT, path: '/payments/confirm-receipt/:id', permissions: [Permission.RECEIPTS_CONFIRM] },
  { method: PUT, path: '/payments/reject-receipt/:id', permissions: [Permission.RECEIPTS_REJECT] },
  { method: GET, path: '/payments', permissions: [Permission.PAYMENTS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/payments/:id', permissions: [Permission.PAYMENTS_VIEW] },
  { method: PUT, path: '/payments/:id', permissions: [Permission.PAYMENTS_UPDATE] },

  // ---- job candidates (HR) ----
  { method: GET, path: '/candidates', permissions: [Permission.CANDIDATES_VIEW], acceptsCenterId: true },
  { method: POST, path: '/candidates', permissions: [Permission.CANDIDATES_MANAGE] },
  { method: GET, path: '/candidates/:id', permissions: [Permission.CANDIDATES_VIEW] },
  { method: PUT, path: '/candidates/:id', permissions: [Permission.CANDIDATES_MANAGE] },
  { method: DELETE, path: '/candidates/:id', permissions: [Permission.CANDIDATES_MANAGE] },
  { method: PUT, path: '/candidates/:id/status', permissions: [Permission.CANDIDATES_MANAGE] },
  { method: POST, path: '/candidates/:id/hire', permissions: [Permission.CANDIDATES_MANAGE] },

  // ---- expenses ----
  { method: GET, path: '/expenses', permissions: [Permission.EXPENSES_VIEW], acceptsCenterId: true },
  { method: POST, path: '/expenses', permissions: [Permission.EXPENSES_CREATE] },
  { method: GET, path: '/expenses/:id', permissions: [Permission.EXPENSES_VIEW] },
  { method: PUT, path: '/expenses/:id', permissions: [Permission.EXPENSES_UPDATE] },
  { method: DELETE, path: '/expenses/:id', permissions: [Permission.EXPENSES_DELETE] },

  // ---- payroll / staff ----
  { method: GET, path: '/staff-salaries', permissions: [Permission.PAYROLL_VIEW], acceptsCenterId: true },
  { method: PUT, path: '/staff-salaries/pay/:id', permissions: [Permission.PAYROLL_PAY] },
  { method: GET, path: '/staff-salaries/forecast', permissions: [Permission.PAYROLL_VIEW, Permission.STAFF_PERFORMANCE_VIEW, Permission.PAYROLL_PAY] },
  { method: GET, path: '/staff-salaries/details', permissions: [Permission.PAYROLL_VIEW] },
  { method: GET, path: '/staff-salaries/:id/details', permissions: [Permission.PAYROLL_VIEW] },
  { method: POST, path: '/staff/deductions', permissions: [Permission.PAYROLL_DEDUCT] },
  { method: DELETE, path: '/staff/deductions/:id', permissions: [Permission.PAYROLL_DEDUCT] },
  // Advances / bonuses — listed before the `/staff/:userId/...` rules so a
  // param segment can never swallow the literal `advances` / `bonuses`.
  { method: POST, path: '/staff/advances', permissions: [Permission.PAYROLL_PAY] },
  { method: POST, path: '/staff/advances/carry', permissions: [Permission.PAYROLL_PAY] },
  { method: DELETE, path: '/staff/advances/:id', permissions: [Permission.PAYROLL_PAY] },
  { method: PATCH, path: '/staff/advances/:id', permissions: [Permission.PAYROLL_PAY] },
  { method: POST, path: '/staff/bonuses', permissions: [Permission.PAYROLL_PAY] },
  { method: DELETE, path: '/staff/bonuses/:id', permissions: [Permission.PAYROLL_PAY] },
  { method: PATCH, path: '/staff/bonuses/:id', permissions: [Permission.PAYROLL_PAY] },
  { method: GET, path: '/staff/me/overview', permissions: [Permission.STAFF_ATTENDANCE_VIEW_OWN] },
  {
    method: GET,
    path: '/staff/:userId/overview',
    permissions: [Permission.STAFF_PERFORMANCE_VIEW, Permission.STAFF_ATTENDANCE_VIEW_OWN],
  },
  { method: GET, path: '/staff/:userId/deductions', permissions: [Permission.STAFF_PERFORMANCE_VIEW] },
  { method: GET, path: '/staff/:userId/bonuses', permissions: [Permission.STAFF_PERFORMANCE_VIEW] },

  // ---- staff attendance ----
  { method: POST, path: '/staff-attendance/check-in', permissions: [Permission.STAFF_ATTENDANCE_CHECK_IN] },
  { method: GET, path: '/staff-attendance/me/today', permissions: [Permission.STAFF_ATTENDANCE_VIEW_OWN] },
  { method: GET, path: '/staff-attendance/me', permissions: [Permission.STAFF_ATTENDANCE_VIEW_OWN], acceptsCenterId: true },
  { method: GET, path: '/staff-attendance/report', permissions: [Permission.STAFF_ATTENDANCE_VIEW], acceptsCenterId: true },
  { method: POST, path: '/staff-attendance/manual', permissions: [Permission.STAFF_ATTENDANCE_MANAGE] },
  { method: POST, path: '/staff-attendance/:id/confirm', permissions: [Permission.STAFF_ATTENDANCE_MANAGE] },
  { method: DELETE, path: '/staff-attendance/:id', permissions: [Permission.STAFF_ATTENDANCE_MANAGE] },
  { method: GET, path: '/staff-attendance', permissions: [Permission.STAFF_ATTENDANCE_VIEW], acceptsCenterId: true },

  // ---- subjects / rooms ----
  // No `/subjects/all`: the backend never had one — subject option lists use
  // `/subjects` with a large perPage (same as the old app's fetchAllSubjects).
  { method: GET, path: '/subjects', permissions: [Permission.SUBJECTS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/subjects/:id', permissions: [Permission.SUBJECTS_VIEW] },
  { method: POST, path: '/subjects', permissions: [Permission.SUBJECTS_MANAGE] },
  { method: PUT, path: '/subjects/:id', permissions: [Permission.SUBJECTS_MANAGE] },
  { method: DELETE, path: '/subjects/:id', permissions: [Permission.SUBJECTS_MANAGE] },
  { method: GET, path: '/rooms', permissions: [Permission.ROOMS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/rooms/:id', permissions: [Permission.ROOMS_VIEW] },
  { method: POST, path: '/rooms', permissions: [Permission.ROOMS_MANAGE] },
  { method: PUT, path: '/rooms/:id', permissions: [Permission.ROOMS_MANAGE] },
  { method: DELETE, path: '/rooms/:id', permissions: [Permission.ROOMS_MANAGE] },

  // ---- statistics ----
  { method: GET, path: '/statistics/dashboard', permissions: [Permission.STATISTICS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/statistics/overview', permissions: [Permission.STATISTICS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/statistics/trend', permissions: [Permission.STATISTICS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/statistics/details/:kind', permissions: [Permission.STATISTICS_VIEW], acceptsCenterId: true },

  // ---- syllabuses ----
  { method: POST, path: '/syllabuses/ai/chat', permissions: [Permission.SYLLABUS_AI] },
  { method: POST, path: '/syllabuses/ai/save', permissions: [Permission.SYLLABUS_AI] },
  {
    method: POST,
    path: '/syllabuses/:id/topics/:topicId/generate-content',
    permissions: [Permission.SYLLABUS_AI],
  },
  { method: PUT, path: '/syllabuses/:id/topics/reorder', permissions: [Permission.SYLLABUS_MANAGE] },
  { method: POST, path: '/syllabuses/:id/topics', permissions: [Permission.SYLLABUS_MANAGE] },
  { method: PUT, path: '/syllabuses/:id/topics/:topicId', permissions: [Permission.SYLLABUS_MANAGE] },
  { method: DELETE, path: '/syllabuses/:id/topics/:topicId', permissions: [Permission.SYLLABUS_MANAGE] },
  { method: GET, path: '/syllabuses', permissions: [Permission.SYLLABUS_VIEW], acceptsCenterId: true },
  { method: GET, path: '/syllabuses/:id', permissions: [Permission.SYLLABUS_VIEW] },
  { method: POST, path: '/syllabuses', permissions: [Permission.SYLLABUS_MANAGE] },
  { method: PUT, path: '/syllabuses/:id', permissions: [Permission.SYLLABUS_MANAGE] },
  { method: DELETE, path: '/syllabuses/:id', permissions: [Permission.SYLLABUS_MANAGE] },

  // ---- teacher cabinet ----
  { method: GET, path: '/teachers/me/today', permissions: [Permission.TEACHER_TODAY], acceptsCenterId: true },
  { method: GET, path: '/teachers/me/dashboard', permissions: [Permission.TEACHER_DASHBOARD] },

  // ---- telegram ----
  { method: GET, path: '/telegram/students/:studentId/link', permissions: [Permission.STUDENTS_VIEW] },
  { method: POST, path: '/telegram/students/:studentId/link/regenerate', permissions: [Permission.STUDENTS_UPDATE] },
  { method: DELETE, path: '/telegram/parents/:linkId', permissions: [Permission.STUDENTS_UPDATE] },
  { method: GET, path: '/telegram/settings', permissions: [Permission.TELEGRAM_SETTINGS] },
  { method: PUT, path: '/telegram/settings', permissions: [Permission.TELEGRAM_SETTINGS] },
  { method: PUT, path: '/telegram/bot-token', permissions: [Permission.TELEGRAM_SETTINGS] },
  { method: DELETE, path: '/telegram/bot-token', permissions: [Permission.TELEGRAM_SETTINGS] },
  { method: POST, path: '/telegram/debt-reminders/send-now', permissions: [Permission.TELEGRAM_SETTINGS] },
]
