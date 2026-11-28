<template>
  <div class="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-surface p-4 shadow-card">
    <div class="min-w-0">
      <h3 class="font-semibold text-foreground">{{ center.name }}</h3>
      <p class="mt-0.5 text-xs text-muted-foreground">
        {{ t(center.enabled ? 'registry.settings.onState' : 'registry.settings.offState') }}
        · {{ t('registry.settings.flagged', { count: center.flaggedStudents }) }}
      </p>
    </div>
    <UiButton
      :variant="center.enabled ? 'outline' : 'primary'"
      :loading="saving"
      :disabled="!canManage"
      @click="emit('toggle', !center.enabled)"
    >
      {{ t(center.enabled ? 'registry.settings.turnOff' : 'registry.settings.turnOn') }}
    </UiButton>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { UiButton } from '@/shared/components'
import type { RegistryCenterSetting } from '../interfaces/registry.interface'

const { t } = useI18n()
defineProps<{ center: RegistryCenterSetting; saving: boolean; canManage: boolean }>()
const emit = defineEmits<{ toggle: [enabled: boolean] }>()
</script>
