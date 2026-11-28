<template>
  <div class="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-surface p-4 shadow-card">
    <UiBackButton :fallback="{ name: backRoute }" />
    <span
      class="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary-soft text-lg font-bold text-on-primary-soft"
    >
      {{ initials }}
    </span>

    <div class="min-w-0">
      <h2 class="truncate text-lg font-semibold text-foreground">{{ fullName }}</h2>
      <p class="truncate text-sm text-muted-foreground">
        {{ t('students.view.card.phone') }}: {{ formatPhone(student?.phone) || '—' }}
      </p>
    </div>

    <UiBadge v-if="student" :variant="STUDENT_STATUS_VARIANTS[student.status]">
      {{ t(STUDENT_STATUS_LABEL_KEYS[student.status]) }}
    </UiBadge>
    <UiBadge v-if="student?.isRegistry" :variant="student.registryThisMonth ? 'info' : 'neutral'" :title="t(student.registryThisMonth ? 'students.registry.badgeHint' : 'students.registry.badgeInactive')">
      {{ t('students.registry.badge') }}
    </UiBadge>

    <div class="ms-auto flex flex-wrap items-center gap-4">
      <StudentCardFee :student="student" @changed="emit('changed')" />
      <UiButton v-if="canReactivate" variant="outline" @click="student && reactivateRef?.open(student.id, fullName, student.centerId)">
        <UiIcon :icon="RotateCcw" :size="16" />
        {{ t('students.reactivate.action') }}
      </UiButton>
      <UiButton v-if="canEdit" variant="outline" :loading="editLoading" @click="emit('edit')">
        <UiIcon :icon="Pencil" :size="16" />
        {{ t('common.edit') }}
      </UiButton>
      <UiButton v-if="canDelete" variant="danger" @click="emit('delete')">
        <UiIcon :icon="Trash2" :size="16" />
        {{ t('common.delete') }}
      </UiButton>
    </div>
    <StudentStopNote v-if="student?.stopInfo" :info="student.stopInfo" />
    <StudentReactivateDialog ref="reactivateRef" @done="emit('changed')" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiBadge, UiButton, UiIcon, UiBackButton } from '@/shared/components'
import { Pencil, Trash2, RotateCcw } from '@/shared/icons'
import { usePermissions } from '@/shared/composables/use-permissions'
import StudentReactivateDialog from './StudentReactivateDialog.vue'
import StudentStopNote from './StudentStopNote.vue'
import StudentCardFee from './StudentCardFee.vue'
import { formatPhone } from '@/shared/utils/format-phone'
import {
  STUDENT_STATUS_LABEL_KEYS,
  STUDENT_STATUS_VARIANTS,
  STUDENT_STATUS_LIST_ROUTES,
  StudentStatus,
} from '../../enums/student-status.enum'
import type { StudentSummaryProfile } from '../../interfaces/student-summary.interface'

const { t } = useI18n()

const props = defineProps<{
  student: StudentSummaryProfile | null
  canEdit?: boolean
  editLoading?: boolean
  /** Permission + NEW status — decided by `useStudentDelete().canDelete`. */
  canDelete?: boolean
}>()
/** `changed` — returned to active or switched to the group price: the card reloads. */
const emit = defineEmits<{ edit: []; delete: []; changed: [] }>()

/** Stopped / finished — e.g. a status set by mistake — goes back to active from a date. */
const { canChangeStudentStatus } = usePermissions()
const reactivateRef = ref<InstanceType<typeof StudentReactivateDialog> | null>(null)
const canReactivate = computed(
  () => canChangeStudentStatus.value && [StudentStatus.STOPPED, StudentStatus.FINISHED].includes(props.student?.status as StudentStatus),
)

const fullName = computed(() =>
  props.student ? `${props.student.firstName} ${props.student.lastName}`.trim() : '',
)
const backRoute = computed(() => (props.student ? STUDENT_STATUS_LIST_ROUTES[props.student.status] : 'students'))
const initials = computed(() =>
  `${props.student?.firstName?.[0] ?? ''}${props.student?.lastName?.[0] ?? ''}`.toUpperCase(),
)
</script>
