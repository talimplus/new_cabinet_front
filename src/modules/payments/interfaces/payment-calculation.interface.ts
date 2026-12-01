/** Response from PUT /payments/calculate/{id}. */
export interface PaymentCalculationResponse {
  paymentId: number
  studentId: number
  studentName: string
  forMonth: string
  plannedStudyUntilDate: string
  lessonsPlanned: number
  lessonsBillable: number
  lessonsExcused?: number
  discountPercent: number
  /** Fixed-amount discount per full month (0 — none). */
  discountAmountMonthly?: number
  /** Its share for this month's billable lessons (what was subtracted). */
  discountAmountApplied?: number
  amountDue: number
  currentAmountDue: number
  difference: number
}
