import { ref } from 'vue'
import { recalculatePayments } from '../api/payments.api'
import { useNotificationStore } from '@/stores/notification.store'
import { t } from '@/locales'

/**
 * "Yangilash" — recalculates open payments on demand, then reloads the list.
 * The list itself no longer recalculates on open (that made the page slow).
 */
export function usePaymentRecalc(reload: () => Promise<void> | void) {
  const notify = useNotificationStore()
  const running = ref(false)

  async function run(): Promise<void> {
    if (running.value) return
    running.value = true
    try {
      const res = await recalculatePayments()
      const changed = res.created + res.updated + res.deleted
      notify.success(
        changed
          ? t('payments.messages.recalcDone', { updated: res.updated + res.deleted, created: res.created })
          : t('payments.messages.recalcNoChanges'),
      )
      await reload()
    } finally {
      running.value = false
    }
  }

  return { running, run }
}
