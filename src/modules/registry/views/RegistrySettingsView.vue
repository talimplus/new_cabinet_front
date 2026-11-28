<template>
  <div class="mx-auto max-w-3xl space-y-4">
    <div>
      <h1 class="text-lg font-bold text-foreground">{{ t('registry.settings.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ t('registry.settings.subtitle') }}</p>
    </div>

    <div v-if="s.loading.value && !s.centers.value.length" class="grid place-items-center py-16"><UiSpinner /></div>
    <template v-else>
      <RegistryCenterToggle
        v-for="c in s.centers.value"
        :key="c.centerId"
        :center="c"
        :saving="s.savingId.value === c.centerId"
        :can-manage="canManageRegistry"
        @toggle="(on: boolean) => s.toggle(c, on)"
      />
      <ul class="list-disc space-y-1.5 rounded-lg border border-border bg-surface-muted p-4 ps-8 text-sm text-foreground">
        <li>{{ t('registry.settings.ruleOn') }}</li>
        <li>{{ t('registry.settings.ruleOff') }}</li>
        <li>{{ t('registry.settings.ruleMarks') }}</li>
      </ul>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiSpinner } from '@/shared/components'
import { usePermissions } from '@/shared/composables/use-permissions'
import { useRegistrySettings } from '../composables/use-registry-settings'
import RegistryCenterToggle from '../components/RegistryCenterToggle.vue'

const { t } = useI18n()
const { canManageRegistry } = usePermissions()
const s = useRegistrySettings()
onMounted(s.load)
</script>
