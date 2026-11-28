<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-lg font-bold text-foreground">{{ t('auditLogs.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ t('auditLogs.subtitle') }}</p>
    </div>

    <AuditLogsFilters :filters="filters" :actor-options="actorOptions" @change="setFilters" @search="setSearch" />

    <p class="text-xs text-muted-foreground">{{ t('auditLogs.total', { count: total }) }}</p>
    <AuditLogsTable :rows="rows" :loading="loading" @open="openDetail" />
    <UiPagination :page="filters.page" :total-pages="totalPages" @update:page="setPage" />

    <AuditLogDetailModal :open="detailOpen" :state="detail" @close="closeDetail" />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiPagination } from '@/shared/components'
import AuditLogsFilters from '../components/AuditLogsFilters.vue'
import AuditLogsTable from '../components/AuditLogsTable.vue'
import AuditLogDetailModal from '../components/AuditLogDetailModal.vue'
import { useAuditLogs } from '../composables/use-audit-logs'

const { t } = useI18n()
const {
  filters, rows, total, totalPages, loading, actorOptions, detail, detailOpen,
  init, setFilters, setSearch, setPage, openDetail, closeDetail,
} = useAuditLogs()
onMounted(init)
</script>
