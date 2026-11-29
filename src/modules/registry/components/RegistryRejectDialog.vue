<template>
  <UiModal
    :model-value="modelValue"
    :title="t('registry.requests.rejectTitle')"
    size="sm"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="row" class="space-y-3 text-sm">
      <p>{{ t('registry.requests.rejectQuestion', { name: row.studentName ?? '' }) }}</p>
      <UiTextarea v-model="reason" :label="t('registry.requests.rejectReason')" :rows="2" :disabled="loading" />
    </div>
    <template #footer>
      <UiButton variant="outline" :disabled="loading" @click="emit('update:modelValue', false)">
        {{ t('common.cancel') }}
      </UiButton>
      <UiButton variant="danger" :loading="loading" @click="emit('reject')">
        {{ t('registry.requests.reject') }}
      </UiButton>
    </template>
  </UiModal>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { UiButton, UiModal, UiTextarea } from '@/shared/components'
import type { RegistryRequestRow } from '../interfaces/registry-request.interface'

const { t } = useI18n()
defineProps<{ modelValue: boolean; row: RegistryRequestRow | null; loading?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; reject: [] }>()
const reason = defineModel<string>('reason', { default: '' })
</script>
