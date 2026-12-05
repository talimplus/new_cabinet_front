<template>
  <section v-if="data.staff.length" class="space-y-2 rounded-lg border border-border bg-surface p-4">
    <header class="space-y-1">
      <h2 class="text-sm font-semibold text-foreground">{{ t('pendingReceipts.byStaff.title') }}</h2>
      <p class="text-xs text-muted-foreground">{{ t('pendingReceipts.byStaff.hint') }}</p>
    </header>
    <PendingByStaffItem v-for="s in data.staff" :key="s.userId ?? 0" :item="s" />
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import PendingByStaffItem from './PendingByStaffItem.vue'
import type { PendingByStaffResponse } from '../interfaces/pending-by-staff.interface'

const { t } = useI18n()

defineProps<{ data: PendingByStaffResponse }>()
</script>
