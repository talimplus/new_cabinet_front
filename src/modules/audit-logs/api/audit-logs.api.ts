import { http } from '@/shared/api/http'
import type { PaginatedResponse } from '@/shared/interfaces/paginated.interface'
import type { AuditLog, AuditLogDetail } from '../interfaces/audit-log.interface'
import type { AuditLogsParams } from '../interfaces/audit-log-params.interface'

/** GET /audit-logs — every data-changing request in the organization, newest first. */
export async function fetchAuditLogs(params: AuditLogsParams): Promise<PaginatedResponse<AuditLog>> {
  const { data } = await http.get<PaginatedResponse<AuditLog>>('/audit-logs', { params })
  return data
}

/** GET /audit-logs/:id — one entry with the request params/body. */
export async function fetchAuditLog(id: number): Promise<AuditLogDetail> {
  const { data } = await http.get<AuditLogDetail>(`/audit-logs/${id}`)
  return data
}
