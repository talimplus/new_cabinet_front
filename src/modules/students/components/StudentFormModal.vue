<template>
  <UiModal
    :model-value="modelValue"
    :title="editing ? t('students.form.editTitle') : t('students.form.createTitle')"
    size="lg"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div class="space-y-4">
      <div class="grid gap-3 sm:grid-cols-2">
        <UiInput v-model="form.lastName" :label="t('students.form.lastName')" :error="errors.lastName" required />
        <UiInput v-model="form.firstName" :label="t('students.form.firstName')" :error="errors.firstName" required />
        <UiPhoneInput v-model="form.phone" :label="t('students.form.phone')" :error="errors.phone" required />
        <UiPhoneInput v-model="form.secondPhone" :label="t('students.form.secondPhone')" :error="errors.secondPhone" />
        <UiDatepicker v-model="form.birthDate" :label="t('students.form.birthDate')" :error="errors.birthDate" />
        <UiSelect :model-value="form.preferredTime" :options="timeOptions" :label="t('students.form.preferredTime')" :searchable="false" @update:model-value="form.preferredTime = ($event as StudentPreferredTime | null)" />
        <UiSelect :model-value="form.preferredDays" :options="dayOptions" mode="multiple" :label="t('students.form.preferredDays')" @update:model-value="form.preferredDays = ($event as WeekDay[])" />
        <UiSelect v-if="showSubjects" :model-value="form.subjectIds" :options="subjects" mode="multiple" :label="t('students.form.subject')" :disabled="!form.centerId" @update:model-value="form.subjectIds = ($event as number[])" />
        <UiSelect :model-value="form.groupIds" :options="groupOptions" mode="multiple" :label="t('students.form.groups')" :hint="lockedGroupIds.length ? t('students.form.groupsLockedHint') : undefined" :error="errors.groupIds" :clearable="!lockedGroupIds.length" :disabled="!form.centerId" @update:model-value="setGroupIds(($event as number[] | null) ?? [])" />
        <UiDatepicker v-if="addedGroupIds.length" v-model="form.groupJoinedAt" :clearable="false" :max-date="new Date()" :min-date="branding.openedOn" :label="t('students.form.groupJoinedAt')" :hint="t('students.form.groupJoinedAtHint')" :error="errors.groupJoinedAt" />
        <UiSelect :model-value="form.referrerId" :options="referrers" :label="t('students.form.referrer')" :disabled="!form.centerId" @update:model-value="form.referrerId = toNum($event)" />
        <UiInput v-model="form.heardAboutUs" :label="t('students.form.heardAboutUs')" />
      </div>
      <StudentRegistryField v-model="form.isRegistry" v-model:from="form.registryFrom" :center-id="form.centerId" :stored="storedRegistry" :can-edit="canSetRegistry" :pending="editing?.registryRequest" :needs-approval="!canApproveRegistry" />
      <StudentGroupFeesField v-if="canSetPersonalFee && !form.isRegistry" v-model="form.groupFees" :groups="selectedGroups" :upcoming="upcomingFees" />
      <UiTextarea v-model="form.comment" :label="t('students.form.comment')" :rows="2" />
      <StudentIdentityFields v-model:passport-series="form.passportSeries" v-model:passport-number="form.passportNumber" v-model:jshshir="form.jshshir" />
      <StudentDiscountSection v-model:enabled="form.discountEnabled" v-model:free-months="form.freeMonths" :free-window="editing?.freeWindow" :stored-free-months="editing?.freeMonths" v-model:use-periods="form.usePeriods" v-model:base-discounts="form.baseDiscounts" :confirm-off="hadDiscount" :error="errors.baseDiscounts" v-model:periods="form.discountPeriods" :group-options="selectedGroups" />
    </div>

    <template #footer>
      <UiButton variant="outline" @click="emit('update:modelValue', false)">{{ t('common.cancel') }}</UiButton>
      <UiButton :loading="loading" @click="onSave">{{ t('common.save') }}</UiButton>
    </template>
  </UiModal>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiModal, UiInput, UiPhoneInput, UiSelect, UiDatepicker, UiTextarea, UiButton } from '@/shared/components'
import StudentIdentityFields from './StudentIdentityFields.vue'
import StudentDiscountSection from './StudentDiscountSection.vue'
import StudentGroupFeesField from './StudentGroupFeesField.vue'
import StudentRegistryField from './StudentRegistryField.vue'
import { useStudentForm } from '../composables/use-student-form'
import { usePermissions } from '@/shared/composables/use-permissions'
import { useBrandingStore } from '@/stores/branding.store'
import { StudentPreferredTime, PREFERRED_TIME_LABEL_KEYS } from '../enums/student-preferred-time.enum'
import { WeekDay, WEEK_DAY_LABEL_KEYS } from '@/modules/groups/enums/week-day.enum'
import type { Student } from '../interfaces/student.interface'
import type { StudentForm } from '../interfaces/student-form.interface'

const { t } = useI18n()

/** Personal price is admin-only by default — reception typed the group price there by mistake. */
const { canSetPersonalFee, canSetRegistry, canApproveRegistry } = usePermissions()
const props = defineProps<{
  modelValue: boolean
  editing: Student | null
  defaultCenterId: number | null
  loading?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; submit: [payload: StudentForm] }>()

const { form, errors, subjects, groups, groupOptions, lockedGroupIds, addedGroupIds, referrers, showSubjects, upcomingFees, hadDiscount, storedRegistry, reset, validate, toPayload, setBackendErrors, setGroupIds } =
  useStudentForm(() => props.defaultCenterId, () => canSetPersonalFee.value, () => canSetRegistry.value)

const timeOptions = computed(() =>
  Object.values(StudentPreferredTime).map((v) => ({ label: t(PREFERRED_TIME_LABEL_KEYS[v]), value: v })),
)
const dayOptions = computed(() =>
  Object.values(WeekDay).map((v) => ({ label: t(WEEK_DAY_LABEL_KEYS[v]), value: v })),
)

const branding = useBrandingStore() // join date: not before the organization opened
const toNum = (v: unknown): number | null => (typeof v === 'number' ? v : null)
// A discount period can be limited to one of the groups picked above (e.g. the cheaper subject).
const selectedGroups = computed(() => groups.value.filter((g) => form.groupIds.includes(g.value as number)))

watch(() => props.modelValue, (open) => { if (open) reset(props.editing) })

function onSave() {
  if (validate()) emit('submit', toPayload())
}
defineExpose({ setBackendErrors })
</script>
