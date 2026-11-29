import { computed, reactive, ref, watch } from 'vue'
import { t } from '@/locales'
import { useNotificationStore } from '@/stores/notification.store'
import { useConfirmStore } from '@/stores/confirm.store'
import { formatMonthName } from '@/shared/utils/format-month'
import { formatSom } from '@/shared/utils/format-money'
import { formatDate } from '@/shared/utils/format-date'
import {
  approveRegistryRequest,
  fetchRegistryRequests,
  fetchRegistryRequestsCount,
  rejectRegistryRequest,
} from '../api/registry.api'
import { RegistryRequestStatus } from '../enums/registry-request-status.enum'
import type { RegistryRequestRow } from '../interfaces/registry-request.interface'
import type { TabItem } from '@/shared/interfaces/tab-item.interface'

const LIMIT = 20

/**
 * Registry marks set by staff without `registry.approve` — the approver
 * confirms (the mark is written and the months re-billed) or rejects them,
 * like pending payment receipts.
 */
export function useRegistryRequests() {
  const notify = useNotificationStore()
  const confirm = useConfirmStore()

  const status = ref<RegistryRequestStatus>(RegistryRequestStatus.PENDING)
  const page = ref(1)
  const rows = ref<RegistryRequestRow[]>([])
  const total = ref(0)
  const pendingCount = ref(0)
  const loading = ref(false)
  const processingId = ref<number | null>(null)
  const rejectDialog = reactive({ open: false, row: null as RegistryRequestRow | null, reason: '' })

  const totalPages = computed(() => Math.max(1, Math.ceil(total.value / LIMIT)))
  const tabs = computed<TabItem[]>(() => [
    { key: RegistryRequestStatus.PENDING, labelKey: 'registry.requests.tabs.pending', badge: pendingCount.value || undefined, badgeAlert: true },
    { key: RegistryRequestStatus.APPROVED, labelKey: 'registry.requests.tabs.approved' },
    { key: RegistryRequestStatus.REJECTED, labelKey: 'registry.requests.tabs.rejected' },
  ])

  async function load(): Promise<void> {
    loading.value = true
    try {
      const [list, count] = await Promise.all([
        fetchRegistryRequests({ status: status.value, page: page.value, limit: LIMIT }),
        fetchRegistryRequestsCount(),
      ])
      rows.value = list.items
      total.value = list.total
      pendingCount.value = count.pending
    } finally {
      loading.value = false
    }
  }

  watch(status, () => {
    page.value = 1
    void load()
  })
  watch(page, () => void load())

  /** "Put on" with paid months since the day: ask the same question the form asked. */
  async function askIncludePaid(row: RegistryRequestRow): Promise<boolean> {
    const months = row.paidMonths
      .map((m) => t('students.registry.paidMonth', { month: formatMonthName(m.forMonth), amount: formatSom(m.amount) }))
      .join(', ')
    return confirm.ask({
      title: t('students.registry.paidTitle'),
      message: t('registry.requests.paidMessage', {
        months,
        answer: t(row.includePaidMonths ? 'registry.requests.answerYes' : 'registry.requests.answerNo'),
      }),
      confirmLabel: t('students.registry.paidConfirm'),
      cancelLabel: t('students.registry.paidDecline'),
    })
  }

  async function approve(row: RegistryRequestRow): Promise<void> {
    // First the approval itself (closing it aborts), then — only for "put on" with paid
    // months — the same yes/no the form asked ("no" keeps those months ordinary).
    const ok = await confirm.ask({
      title: t('registry.requests.approveTitle'),
      message: t(row.isRegistry ? 'registry.requests.approveOn' : 'registry.requests.approveOff', {
        name: row.studentName ?? '',
        date: formatDate(row.fromDate),
      }),
      confirmLabel: t('registry.requests.approve'),
    })
    if (!ok) return
    const includePaidMonths = row.isRegistry && row.paidMonths.length ? await askIncludePaid(row) : undefined
    processingId.value = row.id
    try {
      await approveRegistryRequest(row.id, { includePaidMonths })
      notify.success(t('registry.requests.approved'))
      await load()
    } finally {
      processingId.value = null
    }
  }

  function openReject(row: RegistryRequestRow): void {
    Object.assign(rejectDialog, { open: true, row, reason: '' })
  }

  async function reject(): Promise<void> {
    const row = rejectDialog.row
    if (!row) return
    processingId.value = row.id
    try {
      await rejectRegistryRequest(row.id, rejectDialog.reason)
      notify.success(t('registry.requests.rejected'))
      rejectDialog.open = false
      await load()
    } finally {
      processingId.value = null
    }
  }

  return { status, page, rows, total, totalPages, tabs, loading, processingId, rejectDialog, load, approve, openReject, reject }
}
