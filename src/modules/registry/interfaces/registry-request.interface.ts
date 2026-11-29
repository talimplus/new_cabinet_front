import type { RegistryPaidMonth } from '@/modules/students/interfaces/student.interface'
import type { RegistryRequestStatus } from '../enums/registry-request-status.enum'

/** GET /registry/requests item. */
export interface RegistryRequestRow {
  id: number
  studentId: number
  studentName: string | null
  studentPhone: string | null
  /** Current group names, comma separated. */
  groups: string | null
  centerId: number | null
  centerName: string | null
  status: RegistryRequestStatus
  /** true — put on the registry, false — take off. */
  isRegistry: boolean
  /** The mark the student carries now. */
  currentIsRegistry: boolean
  /** YYYY-MM-DD */
  fromDate: string
  /** The requester's answer to "include the paid months too?". */
  includePaidMonths: boolean
  /** Pending "put on" only: months paid since `fromDate` (the approver is asked again). */
  paidMonths: RegistryPaidMonth[]
  requestedBy: string | null
  reviewedBy: string | null
  createdAt: string
  reviewedAt: string | null
  rejectReason: string | null
}

export interface RegistryRequestsParams {
  status: RegistryRequestStatus
  page: number
  limit: number
}

export interface RegistryRequestsResponse {
  items: RegistryRequestRow[]
  total: number
  page: number
  limit: number
}

/** POST /registry/requests/:id/approve body. */
export interface ApproveRegistryRequestForm {
  /** Omitted — the requester's answer. */
  includePaidMonths?: boolean
}
