<template>
  <UiTable
    :columns="columns"
    :rows="rows as unknown as Row[]"
    :loading="loading"
    :empty-text="t('auditLogs.empty')"
    :row-class="rowClass"
    :row-click="(row) => emit('open', row as unknown as AuditLog)"
  >
    <template #cell-createdAt="{ row }">
      <span class="whitespace-nowrap font-mono text-xs">{{ formatDateTime((row as AuditLog).createdAt) }}</span>
    </template>
    <template #cell-actor="{ row }">
      <span class="font-semibold text-foreground">{{ actorName(row as AuditLog) }}</span>
    </template>
    <template #cell-what="{ row }">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <UiBadge :variant="AUDIT_ACTION_VARIANTS[(row as AuditLog).action]">{{ t(AUDIT_ACTION_LABEL_KEYS[(row as AuditLog).action]) }}</UiBadge>
          <span class="text-foreground">{{ (row as AuditLog).summary || (row as AuditLog).path }}</span>
        </div>
        <p class="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{{ (row as AuditLog).method }} {{ (row as AuditLog).url }}</p>
      </div>
    </template>
    <template #cell-module="{ row }">
      <span class="text-sm text-muted-foreground">{{ t(AUDIT_MODULE_LABEL_KEYS[(row as AuditLog).module] ?? 'auditLogs.modules.other') }}</span>
    </template>
    <template #cell-result="{ row }">
      <UiBadge v-if="(row as AuditLog).success" variant="success">{{ t('auditLogs.result.success') }}</UiBadge>
      <div v-else class="min-w-0">
        <UiBadge variant="danger">{{ t('auditLogs.result.failed', { code: (row as AuditLog).statusCode }) }}</UiBadge>
        <p v-if="(row as AuditLog).errorMessage" class="mt-0.5 line-clamp-2 text-[11px] text-danger">{{ (row as AuditLog).errorMessage }}</p>
      </div>
    </template>
  </UiTable>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiTable, UiBadge } from '@/shared/components'
import { formatDateTime } from '@/shared/utils/format-date'
import { AUDIT_ACTION_LABEL_KEYS, AUDIT_ACTION_VARIANTS } from '../enums/audit-action.enum'
import { AUDIT_MODULE_LABEL_KEYS } from '../enums/audit-module.enum'
import type { TableColumn } from '@/shared/interfaces/table-column.interface'
import type { AuditLog } from '../interfaces/audit-log.interface'

type Row = Record<string, unknown>
const { t } = useI18n()
defineProps<{ rows: AuditLog[]; loading?: boolean }>()
const emit = defineEmits<{ open: [AuditLog] }>()

const actorName = (r: AuditLog): string =>
  r.actor ? `${r.actor.firstName ?? ''} ${r.actor.lastName ?? ''}`.trim() : t('auditLogs.deletedActor')
const rowClass = (row: Row): string | undefined => ((row as unknown as AuditLog).success ? undefined : 'bg-danger-soft/40')

const columns = computed<TableColumn[]>(() => [
  { key: 'what', label: t('auditLogs.table.what'), primary: true },
  { key: 'createdAt', label: t('auditLogs.table.date') },
  { key: 'actor', label: t('auditLogs.table.actor') },
  { key: 'module', label: t('auditLogs.table.module') },
  { key: 'result', label: t('auditLogs.table.result') },
])
</script>
