/** Money totals of one month (whole scope, or one center). */
export interface RegistryTotals {
  /** Distinct registry students. */
  students: number
  /** Registry payment rows (a student in two groups = 2). */
  rows: number
  /** Σ group price × lessons share — what the students would have paid. */
  registryAmount: number
  /** Σ registryAmount × teacher % — paid out to teachers. */
  teacherShare: number
  /** Entered state money; null — not entered yet. */
  stateAmount: number | null
  /** stateAmount − teacherShare; null until the state money is entered. */
  profit: number | null
}

/** GET /registry/months item. */
export interface RegistryMonthSummary extends RegistryTotals {
  /** `YYYY-MM`. */
  forMonth: string
}

/** GET /registry/months. Newest month first. */
export interface RegistryMonthsResponse {
  /** Any center in scope has the registry on now. */
  enabled: boolean
  months: RegistryMonthSummary[]
}

export interface RegistryCenterMonth extends RegistryTotals {
  centerId: number
  name: string
  enabledNow: boolean
  enabledForMonth: boolean
  note: string | null
  stateUpdatedAt: string | null
}

export interface RegistryTeacherShare {
  teacherId: number
  name: string
  percent: number
  /** This teacher's part of the row (before the %). */
  base: number
  share: number
}

export interface RegistryTeacherRow {
  teacherId: number
  name: string
  percent: number
  students: number
  baseAmount: number
  share: number
}

export interface RegistryStudentRow {
  paymentId: number
  studentId: number
  firstName: string
  lastName: string
  centerId: number
  groupId: number
  groupName: string
  groupFee: number
  lessonsPlanned: number
  lessonsBillable: number
  /** Lessons on the registry — fewer than `lessonsBillable` when the mark starts mid-month. */
  registryLessons: number
  registryAmount: number
  /** The student's own part of a split month. */
  amountDue: number
  amountPaid: number
  /** Money the student paid for a month that went on the registry — overpaid (refund / carry over). */
  refundedAmount: number
  teachers: RegistryTeacherShare[]
  teacherShare: number
}

/** GET /registry/month?forMonth=YYYY-MM. */
export interface RegistryMonthResponse {
  forMonth: string
  isCurrentMonth: boolean
  totals: RegistryTotals
  centers: RegistryCenterMonth[]
  teachers: RegistryTeacherRow[]
  students: RegistryStudentRow[]
}

/** PUT /registry/state-payments body. `amount: null` removes the entered sum. */
export interface RegistryStatePaymentForm {
  centerId: number
  /** `YYYY-MM`, not in the future. */
  forMonth: string
  amount: number | null
  note?: string | null
}

export interface RegistryStatePaymentResponse {
  centerId: number
  forMonth: string
  amount: number | null
}

/** GET /registry/settings item. */
export interface RegistryCenterSetting {
  centerId: number
  name: string
  enabled: boolean
  /** Active/new students carrying the mark — the off-switch warns about them. */
  flaggedStudents: number
}

export interface RegistrySettingsResponse {
  centers: RegistryCenterSetting[]
}

/** PUT /registry/settings body. Takes effect from THIS month. */
export interface RegistrySettingsForm {
  centerId: number
  enabled: boolean
}

export interface RegistrySettingsResult {
  centerId: number
  enabled: boolean
  /** `YYYY-MM-01`; absent when nothing changed. */
  effectiveFrom?: string
  /** Students whose this-month payment changed. */
  affectedStudents: number
  /** Paid this month already — they join the registry next month. */
  deferredStudents: number
}
