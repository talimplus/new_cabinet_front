<template>
  <UiCollapse :title="t('registry.how.title')">
    <ul class="list-disc space-y-1.5 ps-5 text-sm text-foreground">
      <li v-for="key in items" :key="key">{{ t(key) }}</li>
    </ul>
  </UiCollapse>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { UiCollapse } from '@/shared/components'

const { t } = useI18n()
const items = [
  'registry.how.free',
  'registry.how.teacher',
  'registry.how.prorate',
  'registry.how.state',
  'registry.how.mark',
  'registry.how.off',
]
</script>
