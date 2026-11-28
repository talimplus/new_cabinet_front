<template>
  <UiButton class="w-full sm:w-auto" variant="outline" :disabled="running" :title="t('payments.recalc.hint')" @click="run">
    <UiIcon :icon="RefreshCw" :size="16" :class="running && 'animate-spin'" />
    {{ t('payments.recalc.button') }}
  </UiButton>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { UiButton, UiIcon } from '@/shared/components'
import { RefreshCw } from '@/shared/icons'
import { usePaymentRecalc } from '../composables/use-payment-recalc'

const { t } = useI18n()
const props = defineProps<{ reload: () => Promise<void> | void }>()
const { running, run } = usePaymentRecalc(() => props.reload())
</script>
