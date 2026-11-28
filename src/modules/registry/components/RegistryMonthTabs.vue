<template>
  <div class="flex gap-1 overflow-x-auto rounded-lg border border-border bg-surface p-1">
    <button
      v-for="m in months"
      :key="m.forMonth"
      type="button"
      :class="cn(
        'h-11 shrink-0 rounded-md px-3 text-sm font-medium transition-colors md:h-8',
        m.forMonth === modelValue
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-surface-muted',
      )"
      @click="emit('change', m.forMonth)"
    >
      {{ formatMonthName(m.forMonth) }}
      <span class="ms-1 font-mono text-xs opacity-80">· {{ m.students }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { cn } from '@/shared/utils/cn'
import { formatMonthName } from '@/shared/utils/format-month'
import type { RegistryMonthSummary } from '../interfaces/registry.interface'

/** Newest month first; each tab shows how many registry students it had. */
defineProps<{ months: RegistryMonthSummary[]; modelValue: string | null }>()
const emit = defineEmits<{ change: [month: string] }>()
</script>
