import type { AuditAction } from '../enums/audit-action.enum'
import type { AuditModule } from '../enums/audit-module.enum'

/** Query params of GET /audit-logs (organization-wide, no `centerId`). */
export interface AuditLogsParams {
  page?: number
  perPage?: number
  fromDate?: string
  toDate?: string
  actorId?: number
  module?: AuditModule
  action?: AuditAction
  success?: boolean
  search?: string
}
