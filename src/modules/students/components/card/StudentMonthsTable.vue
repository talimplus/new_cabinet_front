<template>
  <UiTable
    :columns="columns"
    :rows="(months as unknown as Record<string, unknown>[])"
    :loading="loading"
    row-key="paymentId"
    :empty-text="t('students.view.table.empty')"
  >
    <template #cell-forMonth="{ row }">
      <span class="whitespace-nowrap">{{ formatMonthName((row as StudentSummaryMonth).forMonth) }}</span>
    </template>
    <template #cell-groupName="{ row }">
      <RouterLink
        v-if="canViewGroups && (row as StudentSummaryMonth).groupId"
        :to="{ name: 'group-detail', params: { id: (row as StudentSummaryMonth).groupId } }"
        class="font-medium text-primary hover:underline"
      >
        {{ (row as StudentSummaryMonth).groupName }}
      </RouterLink>
      <span v-else>{{ (row as StudentSummaryMonth).groupName }}</span>
    </template>
    <template #cell-lessons="{ row }">
      <span v-if="(row as StudentSummaryMonth).lessonsPlanned != null" class="font-mono">
        {{ (row as StudentSummaryMonth).lessonsBillable ?? 0 }} /
        {{ (row as StudentSummaryMonth).lessonsPlanned }}
      </span>
      <span v-else class="text-muted-foreground">—</span>
    </template>
    <template #cell-amountDue="{ row }">
      <StudentMonthAmountCell :month="row as StudentSummaryMonth" />
    </template>
    <template #cell-amountPaid="{ row }">
      <span class="font-mono">{{ formatSom((row as StudentSummaryMonth).amountPaid) }}</span>
    </template>
    <!-- What to collect FROM THE STUDENT; the till's debt (pending receipts) is the hint below. -->
    <template #cell-payableNow="{ row }">
      <span
        class="font-mono"
        :class="(row as StudentSummaryMonth).payableNow > 0 && 'font-semibold text-danger'"
      >
        {{ formatSom((row as StudentSummaryMonth).payableNow) }}
      </span>
      <p v-if="(row as StudentSummaryMonth).pendingAmount > 0" class="text-xs text-muted-foreground">
        {{ t('students.view.table.cashDebtHint', {
          amount: formatSom((row as StudentSummaryMonth).cashDebt ?? (row as StudentSummaryMonth).pendingAmount),
        }) }}
      </p>
    </template>
    <template #cell-status="{ row }">
      <div class="flex flex-wrap items-center gap-1">
        <UiBadge :variant="PAYMENT_STATUS_VARIANTS[(row as StudentSummaryMonth).status]">
          {{ t(PAYMENT_STATUS_LABEL_KEYS[(row as StudentSummaryMonth).status]) }}
        </UiBadge>
        <!-- Counted as paid the moment reception wrote the receipt; only the
             owner's confirmation is still missing. -->
        <UiBadge v-if="(row as StudentSummaryMonth).pendingAmount > 0" variant="warning">
          {{ t('students.view.table.pendingConfirm') }}
        </UiBadge>
      </div>
    </template>
  </UiTable>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiTable, UiBadge } from '@/shared/components'
import { formatSom } from '@/shared/utils/format-money'
import { usePermissions } from '@/shared/composables/use-permissions'
import { formatMonthName } from '@/shared/utils/format-month'
import {
  PAYMENT_STATUS_LABEL_KEYS,
  PAYMENT_STATUS_VARIANTS,
} from '@/modules/payments/enums/payment-status.enum'
import StudentMonthAmountCell from './StudentMonthAmountCell.vue'
import type { StudentSummaryMonth } from '../../interfaces/student-summary.interface'
import type { TableColumn } from '@/shared/interfaces/table-column.interface'

const { t } = useI18n()
const { canViewGroups } = usePermissions()

defineProps<{ months: StudentSummaryMonth[]; loading?: boolean }>()

const columns = computed<TableColumn[]>(() => [
  { key: 'forMonth', label: t('students.view.table.month'), primary: true },
  { key: 'groupName', label: t('students.view.table.group') },
  { key: 'lessons', label: t('students.view.table.lessons') },
  { key: 'amountDue', label: t('students.view.table.amountDue'), align: 'right' },
  { key: 'amountPaid', label: t('students.view.table.amountPaid'), align: 'right' },
  { key: 'payableNow', label: t('students.view.table.payableNow'), align: 'right' },
  { key: 'status', label: t('students.view.table.status') },
])
</script>
