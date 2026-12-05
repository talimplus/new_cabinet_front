/** Body of `PUT /payments/refund-credit/student/:studentId`. */
export interface CreditRefundForm {
  /** So'm handed back. Omitted → the whole credit balance. */
  amount?: number
}

/** Response of `PUT /payments/refund-credit/student/:studentId`. */
export interface CreditRefundResponse {
  /** Moved from the credit balance to `refundedAmount`. */
  refunded: number
  /** Credit still left with the student. */
  creditLeft: number
}
