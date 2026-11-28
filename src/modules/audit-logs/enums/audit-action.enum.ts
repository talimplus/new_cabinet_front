/** `audit_logs.action` — backend `AuditAction` bilan bir xil. */
export enum AuditAction {
  /** POST — yaratish yoki biror amal (to'lov qabul qilish, ko'chirish ...). */
  ACTION = 'action',
  UPDATE = 'update',
  DELETE = 'delete',
  LOGIN = 'login',
  LOGOUT = 'logout',
}

export const AUDIT_ACTION_LABEL_KEYS: Record<AuditAction, string> = {
  [AuditAction.ACTION]: 'auditLogs.actions.action',
  [AuditAction.UPDATE]: 'auditLogs.actions.update',
  [AuditAction.DELETE]: 'auditLogs.actions.delete',
  [AuditAction.LOGIN]: 'auditLogs.actions.login',
  [AuditAction.LOGOUT]: 'auditLogs.actions.logout',
}

export const AUDIT_ACTION_VARIANTS: Record<AuditAction, 'primary' | 'neutral' | 'success' | 'warning' | 'danger' | 'info'> = {
  [AuditAction.ACTION]: 'primary',
  [AuditAction.UPDATE]: 'warning',
  [AuditAction.DELETE]: 'danger',
  [AuditAction.LOGIN]: 'info',
  [AuditAction.LOGOUT]: 'neutral',
}
