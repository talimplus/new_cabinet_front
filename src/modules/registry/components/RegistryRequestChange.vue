<template>
  <UiBadge :variant="row.isRegistry ? 'success' : 'warning'">
    {{ t(row.isRegistry ? 'registry.requests.putOn' : 'registry.requests.takeOff') }}
  </UiBadge>
  <span class="mt-1 block whitespace-nowrap text-xs text-foreground">
    {{ t('registry.requests.fromDay', { date: formatDate(row.fromDate) }) }}
  </span>
  <span v-if="row.paidMonths.length" class="block text-xs font-semibold text-warning">
    {{ t('registry.requests.paidNote', { months: paid }) }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiBadge } from '@/shared/components'
import { formatDate } from '@/shared/utils/format-date'
import { formatMonthName } from '@/shared/utils/format-month'
import { formatSom } from '@/shared/utils/format-money'
import type { RegistryRequestRow } from '../interfaces/registry-request.interface'

const { t } = useI18n()
const props = defineProps<{ row: RegistryRequestRow }>()
/** Months paid since the day — approving asks whether they go on the registry too. */
const paid = computed(() =>
  props.row.paidMonths
    .map((m) => t('students.registry.paidMonth', { month: formatMonthName(m.forMonth), amount: formatSom(m.amount) }))
    .join(', '),
)
</script>
