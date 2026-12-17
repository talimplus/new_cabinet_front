import type { Subject } from '@/modules/subjects/interfaces/subject.interface'
import type { WeekDay } from '@/modules/groups/enums/week-day.enum'
import type { PaymentStatus } from '@/modules/payments/enums/payment-status.enum'
import type { PaymentCheck } from '@/shared/interfaces/payment-check.interface'
import type { BaseDiscount } from './student.interface'
import type { StudentStatus } from '../enums/student-status.enum'
import type { StudentPreferredTime } from '../enums/student-preferred-time.enum'

export interface StudentSummaryLesson {
  day: WeekDay
  /** "10:00:00" — trim to HH:mm for display. */
  startTime: string
}

export interface StudentSummaryGroup {
  id: number
  name: string
  monthlyFee: number
  /** The student's personal price in this group this month (0 — `monthlyFee` applies). */
  personalFee?: number
  days?: WeekDay[]
  schedule?: StudentSummaryLesson[]
}

/** Since when the student is stopped — may be earlier than the day it was recorded. */
export interface StudentStopInfo {
  /** `YYYY-MM-DD`, lessons from this day are not billed. */
  date: string
  /** `YYYY-MM-DD` the status was set; null for old data. */
  markedOn: string | null
  markedBy: string | null
}

/**
 * The profile half of GET /payments/student/{id}/summary. It is RICHER than
 * `GET /students/{id}`: `centerName`, `subject` and the groups' `schedule` only
 * exist here (verified against the dev backend), and the money fields arrive as
 * real numbers instead of decimal strings.
 */
export interface StudentSummaryProfile {
  id: number
  firstName: string
  lastName: string
  phone: string
  secondPhone?: string | null
  birthDate?: string | null
  preferredTime?: StudentPreferredTime | null
  preferredDays?: WeekDay[]
  studyDays?: WeekDay[]
  status: StudentStatus
  monthlyFee: number
  discountPercent: number
  /** so'm per month (0 — none); the amount counterpart of discountPercent */
  discountAmount?: number
  discountReason?: string | null
  /** Permanent discounts per group (null — all groups). */
  baseDiscounts?: BaseDiscount[]
  /** Stopped students only. */
  stopInfo?: StudentStopInfo | null
  centerId: number
  centerName?: string | null
  /** State-registry mark as last entered. */
  isRegistry?: boolean
  /** Today is actually on the registry (center on + mark in effect). */
  registryThisMonth?: boolean
  /** YYYY-MM-DD — the day the current mark started. */
  registryFrom?: string | null
  subject?: Subject | null
  /** Every subject, the primary one (`subject`) first. */
  subjects?: Subject[]
  groups: StudentSummaryGroup[]
}

export interface StudentSummaryTotals {
  totalDue: number
  totalPaid: number
  /** amountDue − amountPaid, across all months — the till's debt. */
  totalDebt: number
  /** Taken by reception, not yet confirmed. */
  totalPending: number
  totalReceived: number
  /** What is still collectable FROM THE STUDENT — the page's main figure. */
  payableNow: number
  /**
   * The student's credit: overpaid money no open debt could take yet. It moves
   * to the next month when that row opens, or is handed back (`refund-credit`).
   */
  creditAmount?: number
}

export interface StudentSummaryMonth {
  paymentId: number
  /** "2026-09". */
  forMonth: string
  groupId: number | null
  groupName: string
  amountDue: number
  amountPaid: number
  pendingAmount: number
  receivedAmount: number
  /**
   * Cash-desk debt = pendingAmount: taken by reception, not yet confirmed by
   * the owner. Computed by the backend (`paymentMoneyView`) — show as is.
   */
  cashDebt?: number
  /** Legacy: amountDue − amountPaid (confirmed) = payableNow + cashDebt. Not the cash debt. */
  remaining: number
  /** amountDue − receivedAmount. */
  payableNow: number
  status: PaymentStatus
  lessonsPlanned?: number
  lessonsBillable?: number
  lessonsExcused?: number
  effectiveBillable?: number
  /**
   * The un-prorated monthly fee after discounts (percent and so'm);
   * shown struck through when `isProrated`. fullAmount × billable / planned = amountDue.
   */
  fullAmount?: number
  perLessonAmount?: number
  isProrated?: boolean
  /** Discount percent applied to this group's fee this month. */
  discountPercent?: number
  /**
   * Fixed so'm discount actually taken off this row (monthly amount × lessons
   * share) — once per student, on the main group's row only.
   */
  discountAmount?: number
  manualExcludedAmount?: number
  manualExcludedLessons?: number | null
  manualExcludedReason?: string | null
  /** A state-registry month: the student owes nothing, the teacher's % comes from `registryAmount`. */
  isRegistry?: boolean
  /** Group price × lessons share — the base of the teacher's % in a registry month. */
  registryAmount?: number
  /** Lessons of the month on the registry (part of it when the mark starts mid-month). */
  registryLessons?: number
}

export interface StudentPaymentSummary {
  student: StudentSummaryProfile
  totals: StudentSummaryTotals
  /** Newest month first. */
  months: StudentSummaryMonth[]
  /** Only on the pay-debt response: one receipt per month that got paid. */
  checks?: PaymentCheck[]
}
