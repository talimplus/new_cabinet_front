<template>
  <div v-if="visible" class="rounded-lg border border-border bg-surface-muted p-3">
    <UiCheckbox v-model="model" :label="t('students.registry.label')" :disabled="!canEdit" />
    <p class="ms-[30px] mt-1 text-xs text-muted-foreground">{{ t('students.registry.hint') }}</p>
    <div v-if="(model || stored) && canEdit" class="ms-[30px] mt-2 max-w-xs">
      <UiDatepicker
        v-model="from"
        :clearable="false"
        :label="t(model ? 'students.registry.fromLabel' : 'students.registry.offFromLabel')"
        :hint="t('students.registry.fromHint')"
      />
    </div>
    <p v-if="pending" class="ms-[30px] mt-2 rounded-md bg-warning-soft px-2 py-1.5 text-xs font-semibold text-warning">
      {{ t(pending.isRegistry ? 'students.registry.pendingOn' : 'students.registry.pendingOff', { date: formatDate(pending.fromDate), by: pending.requestedBy ?? '—' }) }}
    </p>
    <p v-if="needsApproval && model !== stored" class="ms-[30px] mt-1 text-xs text-muted-foreground">
      {{ t('students.registry.needsApproval') }}
    </p>
    <p v-if="!centerEnabled" class="ms-[30px] mt-1 text-xs font-semibold text-warning">
      {{ t('students.registry.centerOff') }}
    </p>
    <p v-else-if="model && !stored" class="ms-[30px] mt-1 text-xs text-foreground">
      {{ t('students.registry.onHint') }}
    </p>
    <p v-else-if="!model && stored" class="ms-[30px] mt-1 text-xs font-semibold text-warning">
      {{ t('students.registry.offHint') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCheckbox, UiDatepicker } from '@/shared/components'
import { useScopeStore } from '@/stores/scope.store'
import { formatDate } from '@/shared/utils/format-date'
import type { StudentRegistryRequest } from '../interfaces/student.interface'

const { t } = useI18n()

interface Props {
  centerId: number | null
  /** The mark when the form opened. */
  stored: boolean
  /** `students.registry` — without it the mark is only shown. */
  canEdit: boolean
  /** A mark already waiting for approval. */
  pending?: StudentRegistryRequest | null
  /** No `registry.approve` — saving sends the change to an approver. */
  needsApproval?: boolean
}
const props = defineProps<Props>()
const model = defineModel<boolean>({ required: true })
/** The day the mark is set / removed from (past days allowed — the months are re-billed). */
const from = defineModel<Date | null>('from', { required: true })

const scope = useScopeStore()
const centerEnabled = computed(
  () => !!scope.centers.find((c) => c.id === props.centerId)?.registryEnabled,
)
/**
 * The mark is offered only where the center has the registry on; a student who
 * already carries it keeps seeing it (so it can be removed) even after the
 * center turned the registry off.
 */
const visible = computed(() => centerEnabled.value || props.stored)
</script>
