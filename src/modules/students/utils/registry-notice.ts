import { t } from '@/locales'
import { useNotificationStore } from '@/stores/notification.store'
import { formatMonthName } from '@/shared/utils/format-month'
import type { Student } from '../interfaces/student.interface'

/**
 * After a save: tell when the state-registry mark takes effect. When money was
 * already taken this month the month stays paid and the registry starts next
 * month — that is a warning, the admin may have expected "from today".
 */
export function notifyRegistryChange(saved: Pick<Student, 'registry' | 'isRegistry'> | null | undefined): void {
  const change = saved?.registry
  if (!change) return
  const notify = useNotificationStore()
  const month = formatMonthName(change.effectiveFrom)
  if (change.deferred) {
    notify.warning(t('students.registry.deferred', { month }), 8000)
  } else if (saved?.isRegistry) {
    notify.info(t('students.registry.applied', { month }))
  } else {
    notify.info(t('students.registry.removed', { month }))
  }
}
