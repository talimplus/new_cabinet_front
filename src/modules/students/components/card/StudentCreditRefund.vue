<template>
  <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-info-soft p-3 text-sm text-info">
    <span>{{ t('students.view.credit.note', { amount: formatSom(credit) }) }}</span>
    <UiButton v-if="canRefund" size="sm" variant="outline" @click="r.start">
      {{ t('students.view.credit.action') }}
    </UiButton>

    <UiModal v-model="r.open.value" :title="t('students.view.credit.title')" size="sm">
      <p class="mb-3 text-sm text-muted-foreground">{{ t('students.view.credit.hint') }}</p>
      <UiMoneyInput
        v-model="r.amount.value"
        :label="t('students.view.credit.amount')"
        :error="r.error.value"
      />
      <template #footer>
        <UiButton variant="outline" @click="r.open.value = false">{{ t('common.cancel') }}</UiButton>
        <UiButton :loading="r.saving.value" :disabled="!!r.error.value" @click="r.submit">
          {{ t('students.view.credit.confirm') }}
        </UiButton>
      </template>
    </UiModal>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { UiButton, UiModal, UiMoneyInput } from '@/shared/components'
import { formatSom } from '@/shared/utils/format-money'
import { useCreditRefund } from '../../composables/use-credit-refund'

const { t } = useI18n()

const props = defineProps<{ studentId: number | null; credit: number; canRefund: boolean }>()
const emit = defineEmits<{ changed: [] }>()

const r = useCreditRefund(() => props.studentId, () => props.credit, () => emit('changed'))
</script>
