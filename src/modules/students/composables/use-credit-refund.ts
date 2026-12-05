import { computed, ref } from 'vue'
import { refundStudentCredit } from '../api/student-card.api'
import { formatSom } from '@/shared/utils/format-money'
import { useNotificationStore } from '@/stores/notification.store'
import { t } from '@/locales'

/**
 * "Pulni qaytardim": the cashier marks overpaid money as handed back. The
 * system never refunds on its own — overpayment closes other debts first and
 * the rest stays as the student's credit until this is pressed.
 */
export function useCreditRefund(
  studentId: () => number | null,
  credit: () => number,
  onDone: () => void,
) {
  const notify = useNotificationStore()
  const open = ref(false)
  const saving = ref(false)
  const amount = ref<number | ''>('')

  const error = computed(() => {
    const value = Number(amount.value || 0)
    if (value <= 0) return t('payments.validation.amountGreaterThanZero')
    if (value > credit()) {
      return t('payments.validation.amountNotExceed', { amount: formatSom(credit()) })
    }
    return undefined
  })

  function start(): void {
    amount.value = credit()
    open.value = true
  }

  async function submit(): Promise<void> {
    const id = studentId()
    if (!id || error.value) return
    saving.value = true
    try {
      const res = await refundStudentCredit(id, { amount: Number(amount.value) })
      notify.success(t('students.view.credit.done', { amount: formatSom(res.refunded) }))
      open.value = false
      onDone()
    } finally {
      saving.value = false
    }
  }

  return { open, saving, amount, error, start, submit }
}
