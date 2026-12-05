<template>
  <UiCollapse>
    <template #title>
      {{ name }}
      <UiBadge v-if="!item.isActive" class="ms-1">{{ t('pendingReceipts.byStaff.blocked') }}</UiBadge>
    </template>
    <template #meta>
      <span class="text-end">
        <span class="block font-mono text-sm font-semibold text-warning">{{ formatSom(item.amount) }}</span>
        <span class="block text-xs text-muted-foreground">
          {{ t('pendingReceipts.byStaff.summary', { count: item.count, days: daysSince(item.oldestAt) }) }}
        </span>
      </span>
    </template>
    <ul class="divide-y divide-border text-sm">
      <li v-for="r in item.receipts" :key="r.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
        <span class="min-w-0">
          <RouterLink v-if="r.student" :to="`/students/${r.student.id}`" class="font-medium text-primary hover:underline">
            {{ r.student.lastName }} {{ r.student.firstName }}
          </RouterLink>
          <span class="block text-xs text-muted-foreground">
            {{ [r.group?.name, r.forMonth && formatMonthName(r.forMonth)].filter(Boolean).join(' · ') }}
          </span>
        </span>
        <span class="text-end">
          <span class="block font-mono">{{ formatSom(r.amount) }}</span>
          <span class="block text-xs text-muted-foreground">
            {{ formatDate(r.receivedAt) }} · {{ t('pendingReceipts.byStaff.daysAgo', { days: daysSince(r.receivedAt) }) }}
          </span>
        </span>
      </li>
    </ul>
  </UiCollapse>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiBadge, UiCollapse } from '@/shared/components'
import { formatSom } from '@/shared/utils/format-money'
import { formatDate } from '@/shared/utils/format-date'
import { formatMonthName } from '@/shared/utils/format-month'
import type { StaffPending } from '../interfaces/pending-by-staff.interface'

const { t } = useI18n()

const props = defineProps<{ item: StaffPending }>()

const name = computed(() =>
  [props.item.lastName, props.item.firstName].filter(Boolean).join(' ') || t('pendingReceipts.byStaff.unknown'),
)

/** Whole days since the money was taken (0 = today). */
function daysSince(iso: string | null): number {
  if (!iso) return 0
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000))
}
</script>
