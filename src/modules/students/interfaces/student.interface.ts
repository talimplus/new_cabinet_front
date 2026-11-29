import type { Subject } from '@/modules/subjects/interfaces/subject.interface'
import type { WeekDay } from '@/modules/groups/enums/week-day.enum'
import type { GroupStatus } from '@/modules/groups/enums/group-status.enum'
import type { StudentStatus } from '../enums/student-status.enum'
import type { StudentPreferredTime } from '../enums/student-preferred-time.enum'
import type { ReturnLikelihood } from '../enums/return-likelihood.enum'

/** A discount period as returned by GET /students (and the discount-periods endpoint). */
export interface DiscountPeriod {
  id: number
  studentId?: number
  fromMonth: string // ISO date, e.g. "2026-01-01"
  toMonth?: string | null
  /** Either `percent` or `amount` is > 0 (verified against the live API). */
  percent: number
  /** so'm per month; applied to full months only */
  amount?: number
  /** Limited to one group (e.g. the cheaper subject); null — all groups. */
  groupId?: number | null
  reason?: string | null
  createdAt?: string
}

/** A permanent (monthless) discount of one group; `groupId: null` — all groups. */
export interface BaseDiscount {
  groupId: number | null
  percent: number
  amount: number
  reason: string | null
  /** `YYYY-MM-01` it takes effect; null — since the start. */
  fromMonth: string | null
}

/**
 * A student row from GET /students. Note the backend returns `monthlyFee` and
 * `discountPercent` as STRINGS (e.g. "500000", "10") — coerce with Number() when
 * displaying/formatting.
 */
export interface Student {
  id: number
  firstName: string
  lastName: string
  phone: string
  secondPhone?: string | null
  birthDate?: string | null
  comment?: string | null
  heardAboutUs?: string | null
  preferredTime?: StudentPreferredTime | null
  preferredDays?: WeekDay[]
  passportSeries?: string | null
  passportNumber?: string | null
  jshshir?: string | null
  monthlyFee?: string | null
  discountPercent?: string | null
  /** so'm per month, the amount counterpart of `discountPercent` (string numeric) */
  discountAmount?: string | null
  discountReason?: string | null
  /** Permanent discounts per group (null — all groups), as last entered. */
  baseDiscounts?: BaseDiscount[]
  /** `GET /students/{id}` only: ongoing groups added by mistake — the edit may drop them. */
  removableGroupIds?: number[]
  /** First N months free (0 — none). */
  freeMonths?: number
  /** State-registry mark as last entered (the state pays; the student is not billed). */
  isRegistry?: boolean
  /** `GET /students/{id}` only: the day (YYYY-MM-DD) the current mark started; null — never set. */
  registryFrom?: string | null
  /** PUT/POST /students only — when the registry mark changed. */
  registry?: StudentRegistryChange | null
  /**
   * The mark waits for an approver (`registry.approve`): returned by POST/PUT when the
   * saver lacks it, and by `GET /students/{id}` while pending. The mark itself is unchanged.
   */
  registryRequest?: StudentRegistryRequest | null
  /** The free window (`GET /students/{id}` only); null until the student has a group. */
  freeWindow?: FreeWindow | null
  /** `GET /students/{id}` only: the personal price in each current group. */
  groupFees?: StudentGroupFee[]
  status: StudentStatus
  returnLikelihood?: ReturnLikelihood | null
  activatedAt?: string | null
  stoppedAt?: string | null
  centerId?: number
  subjectId?: number | null
  subject?: Subject | null
  /** Every subject the student signed up for, the primary one (`subject`) first. */
  subjects?: Subject[]
  groupIds?: number[]
  /** GET /students list: the same groups with name and status (for the table). */
  groups?: StudentGroupRef[]
  referrerId?: number | null
  discountPeriods?: DiscountPeriod[]
  createdAt?: string
  /** UI-only: per-row status-change spinner. */
  statusLoading?: boolean
}

/** A group a student is in, as the list returns it. */
export interface StudentGroupRef {
  id: number
  name: string
  status?: GroupStatus
}

/** GET /students/{id} expands each group with its price. */
export interface StudentDetailGroup extends StudentGroupRef {
  monthlyFee?: string | null
}

/**
 * GET /students/{id}. Same record as a list row, except the relations are
 * expanded: `groups` are objects (the list carries `groupIds`) and `center` is
 * the full entity. Verified against the dev backend.
 */
export interface StudentDetail extends Student {
  groups?: StudentDetailGroup[]
  center?: { id: number; name: string } | null
}

/** "First N months free" range: `[from, untilExclusive)`, YYYY-MM-DD. */
export interface FreeWindow {
  from: string
  untilExclusive: string
}

/**
 * The student's personal price in ONE group (`GET /students/{id}` → `groupFees`).
 * Each group has its own: a student in a 200k and a 500k group is not billed
 * one price for both. 0 — the group's own price applies.
 */
export interface StudentGroupFee {
  groupId: number
  groupName: string | null
  /** Personal price in effect this month (0 — group price). */
  monthlyFee: number
  /** Set in a month the student already paid for → takes effect next month. */
  upcomingMonthlyFee: number | null
  /** `YYYY-MM-01` the upcoming price starts. */
  upcomingFromMonth: string | null
  /** The group's own current price. */
  groupMonthlyFee: number
}

/** Returned by POST/PUT /students when `isRegistry` changed. */
export interface StudentRegistryChange {
  /** `YYYY-MM-DD` — the day the mark takes effect. */
  effectiveFrom: string
  /** The paid months were left out (the admin said "no") — the registry starts the month after. */
  deferred: boolean
}

/** A registry mark waiting for approval. */
export interface StudentRegistryRequest {
  id: number
  status: string
  /** true — put on the registry, false — take off. */
  isRegistry: boolean
  /** YYYY-MM-DD */
  fromDate: string
  includePaidMonths: boolean
  requestedBy: string | null
  createdAt: string
}

/** One month the student already paid for since the chosen registry day. */
export interface RegistryPaidMonth {
  /** YYYY-MM-01 */
  forMonth: string
  /** Confirmed + pending money for that month. */
  amount: number
}

/** GET /students/{id}/registry-check?from=YYYY-MM-DD */
export interface RegistryCheckResponse {
  from: string
  paidMonths: RegistryPaidMonth[]
}
