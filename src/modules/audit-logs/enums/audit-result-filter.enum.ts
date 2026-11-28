/** UI-only filter over `success` (sent as `success=true|false`, or omitted). */
export enum AuditResultFilter {
  ALL = 'all',
  SUCCESS = 'success',
  FAILED = 'failed',
}

export const AUDIT_RESULT_FILTER_LABEL_KEYS: Record<AuditResultFilter, string> = {
  [AuditResultFilter.ALL]: 'auditLogs.filter.resultAll',
  [AuditResultFilter.SUCCESS]: 'auditLogs.filter.resultSuccess',
  [AuditResultFilter.FAILED]: 'auditLogs.filter.resultFailed',
}
