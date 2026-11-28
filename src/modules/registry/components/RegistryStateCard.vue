<template>
  <section class="rounded-lg border border-border bg-surface p-4 shadow-card">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h3 class="font-semibold text-foreground">{{ t('registry.state.title', { name: center.name }) }}</h3>
      <span class="text-xs text-muted-foreground">
        {{ t('registry.state.centerLine', { students: center.students, teachers: formatSom(center.teacherShare) }) }}
      </span>
    </div>
    <p v-if="!center.enabledForMonth" class="mt-1 text-xs text-warning">{{ t('registry.state.disabledMonth') }}</p>

    <div v-if="canManage" class="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
      <UiMoneyInput v-model="amount" :label="t('registry.state.amount')" :hint="t('registry.state.amountHint')" />
      <UiInput v-model="note" :label="t('registry.state.note')" :placeholder="t('registry.state.notePlaceholder')" />
      <UiButton :loading="saving" @click="emit('save')">{{ t('common.save') }}</UiButton>
    </div>
    <p v-else class="mt-3 text-sm text-foreground">
      {{ t('registry.state.amount') }}:
      <span class="font-mono font-semibold">{{ center.stateAmount === null ? t('registry.cards.notEntered') : formatSom(center.stateAmount) }}</span>
      <span v-if="center.note" class="text-muted-foreground"> · {{ center.note }}</span>
    </p>

    <p v-if="center.profit !== null" class="mt-2 text-sm">
      {{ t('registry.state.profitLine') }}:
      <span :class="cn('font-mono font-semibold', center.profit < 0 ? 'text-danger' : 'text-success')">{{ formatSom(center.profit) }}</span>
    </p>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { UiButton, UiInput, UiMoneyInput } from '@/shared/components'
import { cn } from '@/shared/utils/cn'
import { formatSom } from '@/shared/utils/format-money'
import type { RegistryCenterMonth } from '../interfaces/registry.interface'

const { t } = useI18n()

/** One center's state money for the open month. An emptied amount removes it. */
defineProps<{ center: RegistryCenterMonth; canManage: boolean; saving?: boolean }>()
const amount = defineModel<number | string>('amount', { required: true })
const note = defineModel<string>('note', { required: true })
const emit = defineEmits<{ save: [] }>()
</script>
