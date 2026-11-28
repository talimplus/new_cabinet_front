import type { UserRole } from '@/shared/enums/user-role.enum'
import type { AuditAction } from '../enums/audit-action.enum'
import type { AuditModule } from '../enums/audit-module.enum'

export interface AuditLogActor {
  id: number
  firstName: string
  lastName: string
  role: UserRole
}

/** One row of GET /audit-logs. */
export interface AuditLog {
  id: number
  createdAt: string
  /** `null` — the employee was deleted. */
  actor: AuditLogActor | null
  module: AuditModule
  action: AuditAction
  method: string
  /** Route template, e.g. `/students/:id`. */
  path: string
  /** Real URL with ids and query string. */
  url: string
  /** Swagger summary of the endpoint (Uzbek); `null` when the endpoint has none. */
  summary: string | null
  entityId: string | null
  statusCode: number
  success: boolean
  errorMessage: string | null
  ip: string | null
  durationMs: number
}

/** GET /audit-logs/:id — the row plus what was sent (secrets are `[hidden]`). */
export interface AuditLogDetail extends AuditLog {
  handler: string | null
  params: Record<string, unknown>
  query: Record<string, unknown>
  body: unknown
  userAgent: string | null
  centerId: number | null
}
