/** One unconfirmed receipt in a cashier's hands. */
export interface StaffPendingReceipt {
  id: number
  amount: number
  checkNo: string | null
  /** When the money was taken (ISO). */
  receivedAt: string
  student: { id: number; firstName: string; lastName: string } | null
  group: { id: number; name: string } | null
  /** `YYYY-MM` the money was taken for. */
  forMonth: string | null
}

/**
 * One staff member's unconfirmed money. It already counts as paid for the
 * student; until the owner confirms it, the person who took it answers for it.
 */
export interface StaffPending {
  userId: number | null
  firstName: string | null
  lastName: string | null
  isActive: boolean
  count: number
  amount: number
  /** The oldest receipt still waiting (ISO). */
  oldestAt: string | null
  receipts: StaffPendingReceipt[]
}

/** Response of `GET /payments/pending-receipts/by-staff`. */
export interface PendingByStaffResponse {
  staff: StaffPending[]
  totalAmount: number
  totalCount: number
}

export function emptyPendingByStaff(): PendingByStaffResponse {
  return { staff: [], totalAmount: 0, totalCount: 0 }
}
