<template>
  <section class="space-y-2">
    <h3 class="font-semibold text-foreground">{{ t('registry.months.title') }}</h3>
    <UiTable :columns="columns" :rows="rows as unknown as Record<string, unknown>[]" row-key="forMonth" :row-click="(row) => emit('open', (row as unknown as RegistryMonthSummary).forMonth)">
      <template #cell-forMonth="{ row }">{{ formatMonthName((row as RegistryMonthSummary).forMonth) }}</template>
      <template #cell-teacherShare="{ row }"><span class="font-mono">{{ formatSom((row as RegistryMonthSummary).teacherShare) }}</span></template>
      <template #cell-stateAmount="{ row }">
        <span class="font-mono">{{ (row as RegistryMonthSummary).stateAmount === null ? t('registry.cards.notEntered') : formatSom((row as RegistryMonthSummary).stateAmount) }}</span>
      </template>
      <template #cell-profit="{ row }">
        <span :class="cn('font-mono font-semibold', profitClass((row as RegistryMonthSummary).profit))">{{ formatSom((row as RegistryMonthSummary).profit) }}</span>
      </template>
    </UiTable>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiTable } from '@/shared/components'
import { cn } from '@/shared/utils/cn'
import { formatSom } from '@/shared/utils/format-money'
import { formatMonthName } from '@/shared/utils/format-month'
import type { TableColumn } from '@/shared/interfaces/table-column.interface'
import type { RegistryMonthSummary } from '../interfaces/registry.interface'

const { t } = useI18n()
defineProps<{ rows: RegistryMonthSummary[] }>()
const emit = defineEmits<{ open: [month: string] }>()

const profitClass = (v: number | null) => (v === null ? 'text-muted-foreground' : v < 0 ? 'text-danger' : 'text-success')

const columns = computed<TableColumn[]>(() => [
  { key: 'forMonth', label: t('registry.months.month'), primary: true },
  { key: 'students', label: t('registry.months.students'), align: 'right' },
  { key: 'teacherShare', label: t('registry.months.teachers'), align: 'right' },
  { key: 'stateAmount', label: t('registry.months.state'), align: 'right' },
  { key: 'profit', label: t('registry.months.profit'), align: 'right' },
])
</script>
