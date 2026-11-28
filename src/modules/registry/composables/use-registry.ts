import { computed, reactive, ref } from 'vue'
import { t } from '@/locales'
import { useNotificationStore } from '@/stores/notification.store'
import { usePermissions } from '@/shared/composables/use-permissions'
import { fetchRegistryMonth, fetchRegistryMonths, saveRegistryStatePayment } from '../api/registry.api'
import type {
  RegistryMonthResponse,
  RegistryMonthSummary,
} from '../interfaces/registry.interface'

/** Editable state money of one center for the open month. */
export interface StateDraft {
  amount: number | string
  note: string
  saving: boolean
}

/**
 * The registry page: month tabs (newest first), the open month's breakdown and
 * the per-center "money the state sent" fields. Profit = state money − what
 * the teachers got for the registry students.
 */
export function useRegistry() {
  const notify = useNotificationStore()
  const { canManageRegistry } = usePermissions()

  const loading = ref(false)
  const detailLoading = ref(false)
  const enabled = ref(false)
  const months = ref<RegistryMonthSummary[]>([])
  const selected = ref<string | null>(null)
  const detail = ref<RegistryMonthResponse | null>(null)
  const drafts = reactive<Record<number, StateDraft>>({})

  const selectedSummary = computed(
    () => months.value.find((m) => m.forMonth === selected.value) ?? null,
  )

  async function loadMonths(): Promise<void> {
    const res = await fetchRegistryMonths()
    enabled.value = res.enabled
    months.value = res.months
  }

  async function init(): Promise<void> {
    loading.value = true
    try {
      await loadMonths()
      const first = months.value[0]?.forMonth ?? null
      if (first) await selectMonth(first)
    } finally {
      loading.value = false
    }
  }

  function fillDrafts(res: RegistryMonthResponse): void {
    Object.keys(drafts).forEach((k) => delete drafts[Number(k)])
    for (const c of res.centers) {
      drafts[c.centerId] = { amount: c.stateAmount ?? '', note: c.note ?? '', saving: false }
    }
  }

  async function selectMonth(month: string): Promise<void> {
    selected.value = month
    detailLoading.value = true
    try {
      const res = await fetchRegistryMonth(month)
      if (selected.value !== month) return
      detail.value = res
      fillDrafts(res)
    } finally {
      detailLoading.value = false
    }
  }

  /** The draft of a center (created on first access, so the template never sees undefined). */
  function draftOf(centerId: number): StateDraft {
    const existing = drafts[centerId]
    if (existing) return existing
    drafts[centerId] = { amount: '', note: '', saving: false }
    return drafts[centerId]
  }

  /** Saves one center's state money; an emptied field removes it. */
  async function saveState(centerId: number): Promise<void> {
    const draft = drafts[centerId]
    if (!draft || !selected.value) return
    draft.saving = true
    try {
      const amount = draft.amount === '' ? null : Number(draft.amount)
      await saveRegistryStatePayment({
        centerId,
        forMonth: selected.value,
        amount,
        note: draft.note.trim() || null,
      })
      notify.success(t(amount === null ? 'registry.state.removed' : 'registry.state.saved'))
      await Promise.all([loadMonths(), selectMonth(selected.value)])
    } finally {
      draft.saving = false
    }
  }

  return {
    loading, detailLoading, enabled, months, selected, selectedSummary, detail, drafts,
    canManage: canManageRegistry,
    init, selectMonth, saveState, draftOf,
  }
}
