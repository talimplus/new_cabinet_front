import type { PaymentStatus } from '../enums/payment-status.enum'

export interface PaymentStudent {
  firstName: string
  lastName: string
}

export interface PaymentGroup {
  name: string
}

/**
 * A row from GET /payments.
 *
 * ⚠️ The DECIMAL columns arrive as strings (`"138461.54"`), while the computed
 * fields (`remainingAmount`, `payableNow`, …) arrive as real numbers — verified
 * against the dev backend. Everything typed `number | string` here is display
 * only; arithmetic uses the numeric fields.
 */
export interface Payment {
  id: number
  student: PaymentStudent
  group: PaymentGroup | null
  amountDue: number | string
  amountPaid: number | string
  remainingAmount: number
  status: PaymentStatus
  /** State-registry month: nothing is billed to the student (amountDue 0), the state pays. */
  isRegistry?: boolean
  /** Base of the teacher's % in a registry month (decimal string). */
  registryAmount?: string | number
  forMonth: string
  dueDate: string
  hardDueDate: string
  isOverdue: boolean
  lessonsPlanned: number
  lessonsBillable: number
  lessonsExcused?: number
  refundedAmount?: number
  /** Manually written off by an admin, with the mandatory reason. */
  manualExcludedAmount?: number | string
  manualExcludedReason?: string | null
  /** Discount percent applied to this month's fee. */
  discountPercentApplied?: number
  /**
   * Fixed discount actually taken off THIS row: the monthly so'm amount × the
   * row's lessons share (billable / planned) — same formula as `amountDue`.
   * A discount not tied to a subject is taken ONCE from the student's total —
   * it shows on the main group's row only.
   */
  discountAmountApplied?: number
  /** The fixed discount as configured (so'm/month), before the lessons share. */
  discountAmountMonthly?: number
  createdAt: string
  hasPendingReceipt?: boolean
  pendingReceiptsCount?: number
  /** Taken by reception but not yet confirmed by an admin. */
  pendingAmount?: number
  /** amountPaid + pendingAmount — what the student actually handed over. */
  receivedAmount?: number
  /** amountDue − receivedAmount — what is still collectable from the student. */
  payableNow?: number
  /**
   * Only GET /payments/student/{id}/summary fills these; the list leaves them
   * undefined, so every use site must stay optional.
   */
  perLessonAmount?: number
  fullAmount?: number
  isProrated?: boolean
}
