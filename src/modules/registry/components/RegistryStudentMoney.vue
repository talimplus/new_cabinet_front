<template>
  <span class="block whitespace-nowrap font-mono">{{ row.amountPaid + row.refundedAmount > 0 ? formatSom(row.amountPaid + row.refundedAmount) : '—' }}</span>
  <span v-if="row.amountDue > 0" class="block whitespace-nowrap text-xs text-muted-foreground">
    {{ t('registry.students.ownPart', { due: formatSom(row.amountDue) }) }}
  </span>
  <span v-if="row.refundedAmount > 0" class="block whitespace-nowrap text-xs font-semibold text-warning" :title="t('registry.students.overpaidHint')">
    {{ t('registry.students.overpaid', { amount: formatSom(row.refundedAmount) }) }}
  </span>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { formatSom } from '@/shared/utils/format-money'
import type { RegistryStudentRow } from '../interfaces/registry.interface'

const { t } = useI18n()
defineProps<{ row: RegistryStudentRow }>()
</script>
