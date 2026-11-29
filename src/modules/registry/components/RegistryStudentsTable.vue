<template>
  <section class="space-y-2">
    <h3 class="font-semibold text-foreground">{{ t('registry.students.title') }}</h3>
    <UiTable
      :columns="columns"
      :rows="rows as unknown as Record<string, unknown>[]"
      row-key="paymentId"
      :empty-text="t('registry.students.empty')"
      :row-click="(row) => router.push({ name: 'student-card', params: { id: (row as unknown as RegistryStudentRow).studentId } })"
    >
      <template #cell-name="{ row }">{{ (row as RegistryStudentRow).lastName }} {{ (row as RegistryStudentRow).firstName }}</template>
      <template #cell-groupFee="{ row }"><span class="font-mono">{{ formatSom((row as RegistryStudentRow).groupFee) }}</span></template>
      <template #cell-lessons="{ row }">
        <span class="font-mono">{{ (row as RegistryStudentRow).registryLessons }}/{{ (row as RegistryStudentRow).lessonsPlanned }}</span>
      </template>
      <template #cell-studentPaid="{ row }"><RegistryStudentMoney :row="row as RegistryStudentRow" /></template>
      <template #cell-registryAmount="{ row }"><span class="font-mono">{{ formatSom((row as RegistryStudentRow).registryAmount) }}</span></template>
      <template #cell-teachers="{ row }">
        <span v-for="s in (row as RegistryStudentRow).teachers" :key="s.teacherId" class="block whitespace-nowrap">
          {{ s.name }} <span class="font-mono text-muted-foreground">· {{ s.percent }}%</span>
        </span>
      </template>
      <template #cell-teacherShare="{ row }"><span class="font-mono font-semibold">{{ formatSom((row as RegistryStudentRow).teacherShare) }}</span></template>
    </UiTable>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { UiTable } from '@/shared/components'
import RegistryStudentMoney from './RegistryStudentMoney.vue'
import { formatSom } from '@/shared/utils/format-money'
import type { TableColumn } from '@/shared/interfaces/table-column.interface'
import type { RegistryStudentRow } from '../interfaces/registry.interface'

const { t } = useI18n()
const router = useRouter()
defineProps<{ rows: RegistryStudentRow[] }>()

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('registry.students.name'), primary: true },
  { key: 'groupName', label: t('registry.students.group') },
  { key: 'groupFee', label: t('registry.students.groupFee'), align: 'right' },
  { key: 'lessons', label: t('registry.students.lessons'), align: 'right' },
  { key: 'registryAmount', label: t('registry.students.amount'), align: 'right' },
  { key: 'studentPaid', label: t('registry.students.studentPaid'), align: 'right' },
  { key: 'teachers', label: t('registry.students.teacher') },
  { key: 'teacherShare', label: t('registry.students.share'), align: 'right' },
])
</script>
