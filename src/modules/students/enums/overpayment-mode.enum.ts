/**
 * What happens to money paid above the new amount when a personal price is
 * dropped from a paid month (`POST /students/:id/personal-fee/clear` → `overpayment`).
 */
export enum OverpaymentMode {
  /**
   * Default. Stays the student's money: it first closes their other open debts,
   * the rest waits as credit for the next months (`creditAmount`).
   */
  CARRY = 'carry',
  /** After the other debts, the rest was handed back in cash (`refundedAmount`). */
  REFUND = 'refund',
}

export const OVERPAYMENT_MODE_LABEL_KEYS: Record<OverpaymentMode, string> = {
  [OverpaymentMode.REFUND]: 'students.personalFee.overpayment.refund',
  [OverpaymentMode.CARRY]: 'students.personalFee.overpayment.carry',
}
