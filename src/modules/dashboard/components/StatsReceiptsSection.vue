<template>
  <section class="space-y-3">
    <div>
      <h2 class="text-base font-bold text-foreground">{{ t('statistics.receipts.title') }}</h2>
      <p class="text-xs text-muted-foreground">{{ t('statistics.receipts.subtitle') }}</p>
    </div>
    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <UiStatTile
        :label="t('statistics.receipts.confirmed')"
        :value="formatSom(data?.income.amount ?? 0)"
        :hint="t('statistics.receipts.confirmedHint', { count: data?.income.count ?? 0 })"
        :icon="CheckCheck"
        tone="success"
        :to="detailLink(StatsDetailKind.INCOME, query, { status: StatsIncomeStatus.CONFIRMED })"
      >
        <ul v-if="methods.length" class="mt-2 space-y-1 text-xs">
          <li v-for="m in methods" :key="m.method" class="flex justify-between gap-3 text-muted-foreground">
            <span>{{ methodLabel(m.method) }} · {{ m.count }}</span>
            <span class="font-mono text-foreground">{{ formatSom(m.amount) }}</span>
          </li>
        </ul>
      </UiStatTile>
      <UiStatTile
        :label="t('statistics.receipts.pending')"
        :value="formatSom(data?.pending.amount ?? 0)"
        :hint="t('statistics.receipts.pendingHint', { count: data?.pending.count ?? 0 })"
        :icon="Clock"
        :tone="(data?.pending.count ?? 0) > 0 ? 'warning' : 'neutral'"
        :to="detailLink(StatsDetailKind.INCOME, query, { status: StatsIncomeStatus.PENDING })"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiStatTile } from '@/shared/components'
import { CheckCheck, Clock } from '@/shared/icons'
import { formatSom } from '@/shared/utils/format-money'
import { PaymentMethod, PAYMENT_METHOD_LABEL_KEYS } from '@/shared/enums/payment-method.enum'
import { StatsDetailKind } from '../enums/stats-detail-kind.enum'
import { StatsIncomeStatus } from '../enums/stats-income-status.enum'
import { detailLink } from '../composables/use-detail-link'
import type { StatsOverviewResponse } from '../interfaces/stats-overview.interface'

const { t } = useI18n()
const props = defineProps<{ data: StatsOverviewResponse | null; query: Record<string, string> }>()

/** Confirmed money split by how it was paid (cash, card, …), biggest first. */
const methods = computed(() =>
  [...(props.data?.income.byMethod ?? [])].filter((m) => m.amount > 0).sort((a, b) => b.amount - a.amount),
)
const methodLabel = (method: string): string => {
  const key = PAYMENT_METHOD_LABEL_KEYS[method as PaymentMethod]
  return key ? t(key) : t('statistics.receipts.methodUnknown')
}
</script>
