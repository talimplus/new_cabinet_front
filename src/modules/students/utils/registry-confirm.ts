import { t } from '@/locales'
import { useConfirmStore } from '@/stores/confirm.store'
import { optionalRequest } from '@/shared/permissions/optional-request'
import { formatMonthName } from '@/shared/utils/format-month'
import { formatSom } from '@/shared/utils/format-money'
import { checkStudentRegistry } from '../api/students.api'
import type { StudentForm } from '../interfaces/student-form.interface'

/**
 * Before putting a student on the registry from a day whose month(s) the
 * student already paid for: ask whether those months go on the registry too.
 * "Yes" → they do, the paid money stays visible as an overpayment (refund or
 * carry over). "No" → those months stay paid as usual, the registry starts the
 * month after. Returns the payload to send.
 */
export async function confirmRegistryPaidMonths(studentId: number, form: StudentForm): Promise<StudentForm> {
  if (form.isRegistry !== true || !form.registryFrom) return form
  const check = await optionalRequest(checkStudentRegistry(studentId, form.registryFrom), null)
  const paid = check?.paidMonths ?? []
  if (!paid.length) return form
  const months = paid
    .map((m) => t('students.registry.paidMonth', { month: formatMonthName(m.forMonth), amount: formatSom(m.amount) }))
    .join(', ')
  const include = await useConfirmStore().ask({
    title: t('students.registry.paidTitle'),
    message: t('students.registry.paidMessage', { months }),
    confirmLabel: t('students.registry.paidConfirm'),
    cancelLabel: t('students.registry.paidDecline'),
  })
  return { ...form, registryIncludePaid: include }
}
