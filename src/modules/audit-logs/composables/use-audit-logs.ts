import { ref, reactive, computed } from 'vue'
import { fetchAuditLog, fetchAuditLogs } from '../api/audit-logs.api'
import { fetchUsers } from '@/modules/users/api/users.api'
import { AuditAction } from '../enums/audit-action.enum'
import { AuditModule } from '../enums/audit-module.enum'
import { AuditResultFilter } from '../enums/audit-result-filter.enum'
import { optionalRequest } from '@/shared/permissions/optional-request'
import { toDateString } from '@/shared/utils/format-date'
import { debounce } from '@/shared/utils/debounce'
import { useQueryState } from '@/shared/composables/use-query-state'
import { QueryParam } from '@/shared/enums/query-param.enum'
import type { SelectOption } from '@/shared/interfaces/select-option.interface'
import type { AuditLog, AuditLogDetail } from '../interfaces/audit-log.interface'
import type { AuditLogsParams } from '../interfaces/audit-log-params.interface'

export interface AuditLogsFilters {
  fromDate: string
  toDate: string
  actorId: number | null
  module: AuditModule | null
  action: AuditAction | null
  result: AuditResultFilter
  search: string
  page: number
  perPage: number
}

export interface AuditDetailState {
  row: AuditLog | null
  detail: AuditLogDetail | null
  loading: boolean
}

function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return toDateString(d)
}

/**
 * `/audit-logs` — who changed what and when, across the whole organization.
 * The list omits request bodies; opening a row loads them on demand.
 */
export function useAuditLogs() {
  const filters = reactive<AuditLogsFilters>({
    fromDate: daysAgo(7),
    toDate: toDateString(new Date()),
    actorId: null,
    module: null,
    action: null,
    result: AuditResultFilter.ALL,
    search: '',
    page: 1,
    perPage: 30,
  })
  useQueryState(filters, {
    kinds: {
      fromDate: QueryParam.DATE_STRING, toDate: QueryParam.DATE_STRING,
      actorId: QueryParam.NUMBER, module: QueryParam.STRING, action: QueryParam.STRING,
    },
    oneOf: {
      module: Object.values(AuditModule),
      action: Object.values(AuditAction),
      result: Object.values(AuditResultFilter),
    },
    debounce: ['search'],
    onExternalChange: () => load(),
  })

  const rows = ref<AuditLog[]>([])
  const total = ref(0)
  const totalPages = ref(1)
  const loading = ref(false)
  const actorOptions = ref<SelectOption[]>([])
  const detail = reactive<AuditDetailState>({ row: null, detail: null, loading: false })
  const detailOpen = computed(() => detail.row !== null)

  function params(): AuditLogsParams {
    return {
      page: filters.page,
      perPage: filters.perPage,
      fromDate: filters.fromDate || undefined,
      toDate: filters.toDate || undefined,
      actorId: filters.actorId ?? undefined,
      module: filters.module ?? undefined,
      action: filters.action ?? undefined,
      success:
        filters.result === AuditResultFilter.ALL ? undefined : filters.result === AuditResultFilter.SUCCESS,
      search: filters.search.trim() || undefined,
    }
  }

  // Only the latest request may write the list (debounced search, fast filter clicks).
  let requestSeq = 0
  async function load(): Promise<void> {
    const seq = ++requestSeq
    loading.value = true
    try {
      const res = await fetchAuditLogs(params())
      if (seq !== requestSeq) return
      rows.value = res.data
      total.value = res.meta.total
      totalPages.value = res.meta.totalPages || 1
    } finally {
      if (seq === requestSeq) loading.value = false
    }
  }

  async function loadActors(): Promise<void> {
    const res = await optionalRequest(fetchUsers({ perPage: 200 }), null)
    actorOptions.value = (res?.data ?? []).map((u) => ({
      label: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || `#${u.id}`,
      value: u.id,
    }))
  }

  async function init(): Promise<void> {
    await Promise.all([load(), loadActors()])
  }

  function reload(): void {
    filters.page = 1
    void load()
  }
  const reloadDebounced = debounce(reload)

  function setFilters(patch: Partial<AuditLogsFilters>): void {
    Object.assign(filters, patch)
    reload()
  }
  function setSearch(value: string): void {
    filters.search = value
    reloadDebounced()
  }
  function setPage(page: number): void {
    filters.page = page
    void load()
  }

  let detailSeq = 0
  async function openDetail(row: AuditLog): Promise<void> {
    const seq = ++detailSeq
    detail.row = row
    detail.detail = null
    detail.loading = true
    try {
      const res = await fetchAuditLog(row.id)
      if (seq === detailSeq) detail.detail = res
    } finally {
      if (seq === detailSeq) detail.loading = false
    }
  }
  function closeDetail(): void {
    detailSeq++
    detail.row = null
    detail.detail = null
    detail.loading = false
  }

  return {
    filters, rows, total, totalPages, loading, actorOptions, detail, detailOpen,
    init, load, setFilters, setSearch, setPage, openDetail, closeDetail,
  }
}
