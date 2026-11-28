<template>
  <div class="space-y-3">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <UiStatCard :label="t('registry.cards.students')" :value="String(totals.students)" :icon="GraduationCap" :hint="t('registry.cards.studentsHint', { amount: formatSom(totals.registryAmount) })" />
      <UiStatCard :label="t('registry.cards.teachers')" :value="formatSom(totals.teacherShare)" :icon="HandCoins" tone="warning" :hint="t('registry.cards.teachersHint')" />
      <UiStatCard :label="t('registry.cards.state')" :value="totals.stateAmount === null ? t('registry.cards.notEntered') : formatSom(totals.stateAmount)" :icon="Landmark" tone="info" :hint="t('registry.cards.stateHint')" />
      <UiStatCard :label="t('registry.cards.profit')" :value="totals.profit === null ? '—' : formatSom(totals.profit)" :icon="totals.profit !== null && totals.profit < 0 ? TrendingDown : TrendingUp" :tone="profitTone" colored :hint="t('registry.cards.profitHint')" />
    </div>
    <p class="rounded-lg border border-border bg-surface px-4 py-3 text-sm text-foreground">
      <template v-if="totals.stateAmount === null">{{ t('registry.formula.missing') }}</template>
      <template v-else>
        {{ t('registry.formula.text', {
          state: formatSom(totals.stateAmount),
          teachers: formatSom(totals.teacherShare),
          profit: formatSom(totals.profit),
        }) }}
      </template>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiStatCard } from '@/shared/components'
import { GraduationCap, HandCoins, Landmark, TrendingUp, TrendingDown } from '@/shared/icons'
import { formatSom } from '@/shared/utils/format-money'
import type { RegistryTotals } from '../interfaces/registry.interface'

const { t } = useI18n()
const props = defineProps<{ totals: RegistryTotals }>()

const profitTone = computed(() => {
  if (props.totals.profit === null) return 'neutral'
  return props.totals.profit < 0 ? 'danger' : 'success'
})
</script>
