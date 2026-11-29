<template>
  <section v-if="months.length > 1 || hasOther" class="rounded-lg border border-border bg-surface p-3 shadow-card">
    <h3 class="text-sm font-semibold text-foreground">{{ t('statistics.detail.income.receivedTitle') }}</h3>
    <ul class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <li v-for="m in months" :key="m.month" class="flex items-center justify-between gap-3 rounded-md bg-surface-muted px-3 py-2 text-sm">
        <span class="text-muted-foreground">{{ t('statistics.detail.income.receivedMonth', { month: formatMonthName(m.month) }) }} · {{ m.count }}</span>
        <span class="font-mono font-semibold text-foreground">{{ formatSom(m.amount) }}</span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatMonthName } from '@/shared/utils/format-month'
import { formatSom } from '@/shared/utils/format-money'
import type { StatsReceivedMonth } from '../../interfaces/stats-details.interface'

/**
 * Income is booked to the month it paid for; this shows when it actually came
 * in — e.g. October: 13 148 000 in October, 370 000 in November.
 */
const { t } = useI18n()
const props = defineProps<{ months: StatsReceivedMonth[]; fromDate: string; toDate: string }>()
/** A single bucket outside the period (all of it paid late) still deserves the note. */
const hasOther = computed(() =>
  props.months.some((m) => m.month < props.fromDate.slice(0, 7) || m.month > props.toDate.slice(0, 7)),
)
</script>
