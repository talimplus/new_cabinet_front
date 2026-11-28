<template>
  <section class="space-y-2">
    <h3 class="font-semibold text-foreground">{{ t('registry.teachers.title') }}</h3>
    <p class="text-xs text-muted-foreground">{{ t('registry.teachers.hint') }}</p>
    <UiTable :columns="columns" :rows="rows as unknown as Record<string, unknown>[]" row-key="teacherId" :empty-text="t('registry.teachers.empty')">
      <template #cell-percent="{ row }"><span class="font-mono">{{ (row as RegistryTeacherRow).percent }}%</span></template>
      <template #cell-baseAmount="{ row }"><span class="font-mono">{{ formatSom((row as RegistryTeacherRow).baseAmount) }}</span></template>
      <template #cell-share="{ row }"><span class="font-mono font-semibold">{{ formatSom((row as RegistryTeacherRow).share) }}</span></template>
    </UiTable>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiTable } from '@/shared/components'
import { formatSom } from '@/shared/utils/format-money'
import type { TableColumn } from '@/shared/interfaces/table-column.interface'
import type { RegistryTeacherRow } from '../interfaces/registry.interface'

const { t } = useI18n()
defineProps<{ rows: RegistryTeacherRow[] }>()

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('registry.teachers.name'), primary: true },
  { key: 'students', label: t('registry.teachers.students'), align: 'right' },
  { key: 'baseAmount', label: t('registry.teachers.base'), align: 'right' },
  { key: 'percent', label: t('registry.teachers.percent'), align: 'right' },
  { key: 'share', label: t('registry.teachers.share'), align: 'right' },
])
</script>
