import { t } from '@/locales'
import { useNotificationStore } from '@/stores/notification.store'
import { formatMonthName } from '@/shared/utils/format-month'
import { formatDate } from '@/shared/utils/format-date'
import type { Student } from '../interfaces/student.interface'

/**
 * After a save: tell when the state-registry mark takes effect. When the paid
 * months were left out the registry starts the month after — a warning, the
 * admin may have expected the chosen day.
 */
export function notifyRegistryChange(
  saved: Pick<Student, 'registry' | 'isRegistry' | 'registryRequest'> | null | undefined,
): void {
  const notify = useNotificationStore()
  // No `registry.approve`: the mark waits for an approver, nothing changed yet.
  if (saved?.registryRequest) {
    notify.info(t('students.registry.requestSent'), 8000)
    return
  }
  const change = saved?.registry
  if (!change) return
  // A mid-month day reads as a date, the 1st as the month.
  const from = change.effectiveFrom
  const month = from.endsWith('-01') ? formatMonthName(from) : formatDate(from)
  if (change.deferred) {
    notify.warning(t('students.registry.deferred', { month }), 8000)
  } else if (saved?.isRegistry) {
    notify.info(t('students.registry.applied', { month }))
  } else {
    notify.info(t('students.registry.removed', { month }))
  }
}
