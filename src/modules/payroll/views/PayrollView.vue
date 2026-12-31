<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiConfirmDialog } from '@/shared/components'
import { usePermissions } from '@/shared/composables/use-permissions'
import { usePayroll } from '../composables/use-payroll'
import PayrollToolbar from '../components/PayrollToolbar.vue'
import PayrollMonthTabs from '../components/PayrollMonthTabs.vue'
import PayrollTable from '../components/PayrollTable.vue'
import PayStaffModal from '../components/PayStaffModal.vue'
import StaffExtraDialog from '@/shared/components/staff-extras/StaffExtraDialog.vue'
import { StaffExtraKind } from '@/shared/enums/staff-extra-kind.enum'
import type { StaffSalary } from '../interfaces/staff-salary.interface'
import StaffOverviewModal from '@/modules/staff/components/StaffOverviewModal.vue'
import PayrollMonthBanner from '../components/PayrollMonthBanner.vue'
import PayrollTotals from '../components/PayrollTotals.vue'
import { useAdvanceCarry } from '../composables/use-advance-carry'

const { canPaySalary, canDeductSalary, canViewStaffPerformance } = usePermissions()
const { t } = useI18n()
const p = usePayroll()
onMounted(p.init)
const carry = useAdvanceCarry(p.load)
const askCarry = (row: StaffSalary) => carry.ask({ userId: row.userId, forMonth: row.forMonth, over: row.overAmount ?? 0 })
const extraRef = ref<InstanceType<typeof StaffExtraDialog> | null>(null)
/** A bonus defaults to the row's month; an advance to the current one. */
const openExtra = (kind: StaffExtraKind, row: StaffSalary) =>
  extraRef.value?.open(kind, { userId: row.userId, name: `${row.user.firstName} ${row.user.lastName}`, month: row.forMonth })
</script>

<template>
  <div class="space-y-4">
    <PayrollToolbar
      v-model:search="p.filters.search"
      :year="p.filters.year"
      :years="p.yearOptions.value"
      @update:year="p.setYear"
    />

    <PayrollMonthTabs
      :model-value="p.filters.month"
      :months="p.monthOptions.value"
      :year="p.filters.year"
      @update:model-value="p.setMonth"
    />

    <PayrollMonthBanner :for-month="p.forMonth.value" />

    <PayrollTable
      :rows="p.visibleRows.value"
      :loading="p.loading.value"
      :can-pay="canPaySalary"
      :can-view-staff="canViewStaffPerformance"
      @pay="p.openPay"
      @details="p.openDetails"
      @carry="askCarry"
      @open-staff="p.openStaff"
      @advance="openExtra(StaffExtraKind.ADVANCE, $event)"
      @bonus="openExtra(StaffExtraKind.BONUS, $event)"
    />

    <PayrollTotals :rows="p.visibleRows.value" />

    <StaffExtraDialog ref="extraRef" @saved="p.load" />
    <UiConfirmDialog
      :model-value="carry.state.open" :title="t('payroll.carry.title')" :message="carry.message.value"
      :loading="carry.state.loading" @update:model-value="carry.state.open = $event" @confirm="carry.confirm"
    />

    <PayStaffModal
      :model-value="p.pay.open"
      :staff="p.pay.staff"
      :loading="p.pay.loading"
      :can-deduct="canDeductSalary"
      :deduction-ready="p.deductionReady.value"
      v-model:amount="p.pay.amount"
      v-model:comment="p.pay.comment"
      v-model:with-deduction="p.pay.withDeduction"
      v-model:deduction-amount="p.pay.deductionAmount"
      v-model:deduction-reason="p.pay.deductionReason"
      v-model:deduction-type="p.pay.deductionType"
      @update:model-value="p.pay.open = $event"
      @confirm="p.confirmPay"
    />

    <StaffOverviewModal
      :open="p.staffModal.open"
      :user-id="p.staffModal.userId"
      :month="p.forMonth.value"
      @close="p.staffModal.open = false"
      @changed="p.load"
    />
  </div>
</template>
