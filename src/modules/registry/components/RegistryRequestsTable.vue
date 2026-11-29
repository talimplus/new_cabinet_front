<template>
  <UiTable
    :columns="columns"
    :rows="rows as unknown as Record<string, unknown>[]"
    :empty-text="t(pending ? 'registry.requests.empty' : 'registry.requests.emptyReviewed')"
    :row-click="(row) => router.push({ name: 'student-card', params: { id: (row as unknown as RegistryRequestRow).studentId } })"
  >
    <template #cell-student="{ row }">
      <span class="block font-semibold">{{ (row as RegistryRequestRow).studentName }}</span>
      <span class="block text-xs text-muted-foreground">{{ (row as RegistryRequestRow).groups ?? '—' }}</span>
    </template>
    <template #cell-change="{ row }"><RegistryRequestChange :row="row as RegistryRequestRow" /></template>
    <template #cell-requested="{ row }">
      <span class="block">{{ (row as RegistryRequestRow).requestedBy ?? '—' }}</span>
      <span class="block font-mono text-xs text-muted-foreground">{{ formatDateTime((row as RegistryRequestRow).createdAt) }}</span>
    </template>
    <template #cell-reviewed="{ row }">
      <span class="block">{{ (row as RegistryRequestRow).reviewedBy ?? '—' }}</span>
      <span class="block font-mono text-xs text-muted-foreground">{{ formatDateTime((row as RegistryRequestRow).reviewedAt) }}</span>
      <span v-if="(row as RegistryRequestRow).rejectReason" class="block text-xs text-danger">{{ (row as RegistryRequestRow).rejectReason }}</span>
    </template>
    <template v-if="pending" #actions="{ row }">
      <div class="flex justify-end gap-2">
        <UiButton size="sm" variant="outline" :disabled="processingId !== null" @click="emit('reject', row as RegistryRequestRow)">
          {{ t('registry.requests.reject') }}
        </UiButton>
        <UiButton size="sm" :loading="processingId === (row as RegistryRequestRow).id" :disabled="processingId !== null" @click="emit('approve', row as RegistryRequestRow)">
          {{ t('registry.requests.approve') }}
        </UiButton>
      </div>
    </template>
  </UiTable>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { UiButton, UiTable } from '@/shared/components'
import { formatDateTime } from '@/shared/utils/format-date'
import RegistryRequestChange from './RegistryRequestChange.vue'
import type { TableColumn } from '@/shared/interfaces/table-column.interface'
import type { RegistryRequestRow } from '../interfaces/registry-request.interface'

const { t } = useI18n()
const router = useRouter()
const props = defineProps<{ rows: RegistryRequestRow[]; pending: boolean; processingId: number | null }>()
const emit = defineEmits<{ approve: [row: RegistryRequestRow]; reject: [row: RegistryRequestRow] }>()

const columns = computed<TableColumn[]>(() => [
  { key: 'student', label: t('registry.requests.columns.student'), primary: true },
  { key: 'change', label: t('registry.requests.columns.change') },
  { key: 'centerName', label: t('registry.requests.columns.center'), hideOnMobile: true },
  { key: 'requested', label: t('registry.requests.columns.requested') },
  ...(props.pending ? [] : [{ key: 'reviewed', label: t('registry.requests.columns.reviewed') }]),
])
</script>
