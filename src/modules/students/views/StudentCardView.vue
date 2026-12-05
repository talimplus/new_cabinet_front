<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { UiButton, UiIcon, UiSpinner } from '@/shared/components'
import { HandCoins } from '@/shared/icons'
import { usePermissions } from '@/shared/composables/use-permissions'
import { useStudentCard } from '../composables/use-student-card'
import { usePayDebt } from '../composables/use-pay-debt'
import { useStudentDelete } from '../composables/use-student-delete'
import { useStudentTransfer } from '@/shared/composables/use-student-transfer'
import { fetchAllGroups } from '@/modules/groups/api/groups.api'
import StudentCardHeader from '../components/card/StudentCardHeader.vue'
import StudentInfoCard from '../components/card/StudentInfoCard.vue'
import StudentTelegramSection from '../components/card/StudentTelegramSection.vue'
import StudentStatsCards from '../components/card/StudentStatsCards.vue'
import StudentMonthsTable from '../components/card/StudentMonthsTable.vue'
import StudentCardModals from '../components/card/StudentCardModals.vue'
import StudentTimeline from '../components/card/StudentTimeline.vue'
import StudentAttendanceHistory from '../components/card/StudentAttendanceHistory.vue'
import type { StudentSummaryGroup } from '../interfaces/student-summary.interface'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { canEditStudent, canTakePayment, canTransferStudents, canViewStudents, canViewAttendance } = usePermissions()

const studentId = computed(() => {
  const raw = route.params.id
  const id = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(id) && id > 0 ? id : null
})

const card = useStudentCard(() => studentId.value)
const pay = usePayDebt(() => studentId.value, () => card.months.value, () => card.payableNow.value)
const transfer = useStudentTransfer(
  () => (studentId.value ? [studentId.value] : []), () => card.load(), () => fetchAllGroups(),
)

// A deleted student has no card left — back to the reception list (NEW students live there).
const del = useStudentDelete(() => router.push({ name: 'reception' }))
onMounted(card.load)

/** The pay-debt response already carries the refreshed summary. */
async function onPay(): Promise<void> {
  const summary = await pay.submit()
  if (summary) card.apply(summary)
}

const openTransfer = (group: StudentSummaryGroup) => transfer.open(group.id, group.name)
const payable = computed(() => card.payableNow.value > 0)
</script>

<template>
  <div class="space-y-4">
    <div v-if="card.loading.value && !card.summary.value" class="p-8 text-center">
      <UiSpinner :size="24" class="mx-auto text-muted-foreground" />
    </div>

    <p v-else-if="!card.summary.value" class="rounded-lg bg-warning-soft p-4 text-sm text-warning">
      {{ t('students.view.notFound') }}
    </p>

    <template v-else>
      <StudentCardHeader
        :student="card.student.value"
        :can-edit="canEditStudent" :edit-loading="card.editLoading.value"
        :can-delete="del.canDelete(card.student.value)"
        @edit="card.openEdit"
        @delete="card.student.value && del.request(card.student.value)"
        @changed="card.load"
      />

      <StudentInfoCard :student="card.student.value" :can-transfer="canTransferStudents" @transfer="openTransfer" />

      <StudentTelegramSection
        v-if="canViewStudents" :student-id="studentId" :student-name="card.fullName.value" :can-edit="canEditStudent"
      />

      <StudentStatsCards :totals="card.totals.value" :student-id="studentId" @changed="card.load" />

      <div class="flex flex-wrap items-center justify-end gap-3">
        <span v-if="!payable" class="text-sm text-muted-foreground">{{ t('students.view.allSettled') }}</span>
        <UiButton v-if="canTakePayment" :disabled="!payable" @click="pay.openModal">
          <UiIcon :icon="HandCoins" :size="16" />{{ t('students.view.payDebt') }}
        </UiButton>
      </div>

      <StudentMonthsTable :months="card.months.value" :loading="card.loading.value" />
      <StudentAttendanceHistory v-if="canViewAttendance" :student-id="studentId" :refresh-key="card.summary.value" />
      <StudentTimeline v-if="canViewStudents" :student-id="studentId" :refresh-key="card.summary.value" />
    </template>

    <StudentCardModals
      :card="card" :pay="pay" :transfer="transfer" :del="del"
      :payable-now="card.payableNow.value"
      @pay="onPay"
    />
  </div>
</template>
