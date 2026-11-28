<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <UiInput type="date" :model-value="filters.fromDate" :label="t('auditLogs.filter.from')" @update:model-value="(v) => emit('change', { fromDate: String(v ?? '') })" />
    <UiInput type="date" :model-value="filters.toDate" :label="t('auditLogs.filter.to')" @update:model-value="(v) => emit('change', { toDate: String(v ?? '') })" />
    <UiSelect
      :model-value="filters.actorId"
      :options="actorOptions"
      :label="t('auditLogs.filter.actor')"
      clearable
      @update:model-value="(v) => emit('change', { actorId: typeof v === 'number' ? v : null })"
    />
    <UiSelect
      :model-value="filters.module"
      :options="moduleOptions"
      :label="t('auditLogs.filter.module')"
      clearable
      @update:model-value="(v) => emit('change', { module: isModule(v) ? v : null })"
    />
    <UiSelect
      :model-value="filters.action"
      :options="actionOptions"
      :label="t('auditLogs.filter.action')"
      clearable
      @update:model-value="(v) => emit('change', { action: isAction(v) ? v : null })"
    />
    <UiSelect
      :model-value="filters.result"
      :options="resultOptions"
      :clearable="false"
      :label="t('auditLogs.filter.result')"
      @update:model-value="(v) => emit('change', { result: v as AuditResultFilter })"
    />
    <UiInput
      :model-value="filters.search"
      :label="t('auditLogs.filter.search')"
      :placeholder="t('auditLogs.filter.searchPlaceholder')"
      class="sm:col-span-2"
      @update:model-value="(v) => emit('search', String(v ?? ''))"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiInput, UiSelect } from '@/shared/components'
import { AuditAction, AUDIT_ACTION_LABEL_KEYS } from '../enums/audit-action.enum'
import { AuditModule, AUDIT_MODULE_LABEL_KEYS } from '../enums/audit-module.enum'
import { AuditResultFilter, AUDIT_RESULT_FILTER_LABEL_KEYS } from '../enums/audit-result-filter.enum'
import type { SelectOption } from '@/shared/interfaces/select-option.interface'
import type { AuditLogsFilters } from '../composables/use-audit-logs'

const { t } = useI18n()
defineProps<{ filters: AuditLogsFilters; actorOptions: SelectOption[] }>()
const emit = defineEmits<{ change: [patch: Partial<AuditLogsFilters>]; search: [value: string] }>()

const isModule = (v: unknown): v is AuditModule => Object.values(AuditModule).includes(v as AuditModule)
const isAction = (v: unknown): v is AuditAction => Object.values(AuditAction).includes(v as AuditAction)

const moduleOptions = computed<SelectOption[]>(() =>
  Object.values(AuditModule)
    .map((m) => ({ label: t(AUDIT_MODULE_LABEL_KEYS[m]), value: m }))
    .sort((a, b) => a.label.localeCompare(b.label)),
)
const actionOptions = computed<SelectOption[]>(() =>
  Object.values(AuditAction).map((a) => ({ label: t(AUDIT_ACTION_LABEL_KEYS[a]), value: a })),
)
const resultOptions = computed<SelectOption[]>(() =>
  Object.values(AuditResultFilter).map((r) => ({ label: t(AUDIT_RESULT_FILTER_LABEL_KEYS[r]), value: r })),
)
</script>
