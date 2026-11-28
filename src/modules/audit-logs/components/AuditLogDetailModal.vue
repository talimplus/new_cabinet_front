<template>
  <UiModal :model-value="open" :title="t('auditLogs.detail.title')" size="lg" @update:model-value="(v) => !v && emit('close')">
    <div v-if="state.row" class="space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <UiBadge :variant="AUDIT_ACTION_VARIANTS[state.row.action]">{{ t(AUDIT_ACTION_LABEL_KEYS[state.row.action]) }}</UiBadge>
        <span class="font-semibold text-foreground">{{ state.row.summary || state.row.path }}</span>
      </div>
      <dl class="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
        <template v-for="item in facts" :key="item.label">
          <dt class="text-muted-foreground">{{ item.label }}</dt>
          <dd class="min-w-0 break-words text-foreground" :class="item.mono && 'font-mono text-xs'">{{ item.value }}</dd>
        </template>
      </dl>
      <UiSpinner v-if="state.loading" />
      <template v-else-if="state.detail">
        <section v-for="block in blocks" :key="block.label">
          <h3 class="mb-1 text-xs font-semibold uppercase text-muted-foreground">{{ block.label }}</h3>
          <pre class="max-h-72 overflow-auto rounded-md bg-surface-muted p-3 font-mono text-xs text-foreground">{{ block.json }}</pre>
        </section>
      </template>
    </div>
  </UiModal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiModal, UiBadge, UiSpinner } from '@/shared/components'
import { formatDateTime } from '@/shared/utils/format-date'
import { AUDIT_ACTION_LABEL_KEYS, AUDIT_ACTION_VARIANTS } from '../enums/audit-action.enum'
import { AUDIT_MODULE_LABEL_KEYS } from '../enums/audit-module.enum'
import type { AuditDetailState } from '../composables/use-audit-logs'

const { t } = useI18n()
const props = defineProps<{ open: boolean; state: AuditDetailState }>()
const emit = defineEmits<{ close: [] }>()

const isEmpty = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'object' && Object.keys(v as object).length === 0)

const facts = computed(() => {
  const r = props.state.row
  if (!r) return []
  const d = props.state.detail
  const actor = r.actor ? `${r.actor.firstName ?? ''} ${r.actor.lastName ?? ''}`.trim() : t('auditLogs.deletedActor')
  return [
    { label: t('auditLogs.table.date'), value: formatDateTime(r.createdAt), mono: true },
    { label: t('auditLogs.table.actor'), value: actor },
    { label: t('auditLogs.table.module'), value: t(AUDIT_MODULE_LABEL_KEYS[r.module] ?? 'auditLogs.modules.other') },
    { label: t('auditLogs.detail.request'), value: `${r.method} ${r.url}`, mono: true },
    { label: t('auditLogs.detail.entity'), value: r.entityId ?? '—', mono: true },
    {
      label: t('auditLogs.table.result'),
      value: r.success
        ? t('auditLogs.result.success')
        : `${t('auditLogs.result.failed', { code: r.statusCode })}${r.errorMessage ? ` — ${r.errorMessage}` : ''}`,
    },
    { label: t('auditLogs.detail.ip'), value: r.ip ?? '—', mono: true },
    { label: t('auditLogs.detail.device'), value: d?.userAgent ?? '—', mono: true },
    { label: t('auditLogs.detail.duration'), value: t('auditLogs.detail.ms', { ms: r.durationMs }), mono: true },
  ]
})

const blocks = computed(() => {
  const d = props.state.detail
  if (!d) return []
  return [
    { label: t('auditLogs.detail.params'), value: d.params },
    { label: t('auditLogs.detail.query'), value: d.query },
    { label: t('auditLogs.detail.body'), value: d.body },
  ]
    .filter((b) => !isEmpty(b.value))
    .map((b) => ({ label: b.label, json: JSON.stringify(b.value, null, 2) }))
})
</script>
