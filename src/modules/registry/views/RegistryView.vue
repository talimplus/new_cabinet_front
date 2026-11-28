<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-lg font-bold text-foreground">{{ t('registry.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ t('registry.subtitle') }}</p>
    </div>

    <div v-if="r.loading.value" class="grid place-items-center py-16 text-muted-foreground"><UiSpinner /></div>

    <div v-else-if="!r.months.value.length" class="rounded-lg border border-border bg-surface p-6 text-center shadow-card">
      <p class="text-sm text-foreground">{{ t(r.enabled.value ? 'registry.emptyMonths' : 'registry.disabled') }}</p>
      <RouterLink v-if="canManageRegistry" :to="{ name: 'registry-settings' }" class="mt-2 inline-block text-sm font-semibold text-primary hover:underline">
        {{ t('registry.goSettings') }}
      </RouterLink>
    </div>

    <template v-else>
      <RegistryMonthTabs :months="r.months.value" :model-value="r.selected.value" @change="r.selectMonth" />
      <div v-if="r.detailLoading.value && !r.detail.value" class="grid place-items-center py-10"><UiSpinner /></div>
      <template v-else-if="r.detail.value">
        <RegistrySummaryCards :totals="r.detail.value.totals" />
        <RegistryStateCard
          v-for="c in r.detail.value.centers"
          :key="c.centerId"
          v-model:amount="r.draftOf(c.centerId).amount"
          v-model:note="r.draftOf(c.centerId).note"
          :center="c"
          :can-manage="r.canManage.value"
          :saving="r.draftOf(c.centerId).saving"
          @save="r.saveState(c.centerId)"
        />
        <RegistryTeachersTable :rows="r.detail.value.teachers" />
        <RegistryStudentsTable :rows="r.detail.value.students" />
      </template>
      <RegistryMonthsTable :rows="r.months.value" @open="r.selectMonth" />
      <RegistryHowItWorks />
    </template>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiSpinner } from '@/shared/components'
import { usePermissions } from '@/shared/composables/use-permissions'
import { useRegistry } from '../composables/use-registry'
import RegistryMonthTabs from '../components/RegistryMonthTabs.vue'
import RegistrySummaryCards from '../components/RegistrySummaryCards.vue'
import RegistryStateCard from '../components/RegistryStateCard.vue'
import RegistryTeachersTable from '../components/RegistryTeachersTable.vue'
import RegistryStudentsTable from '../components/RegistryStudentsTable.vue'
import RegistryMonthsTable from '../components/RegistryMonthsTable.vue'
import RegistryHowItWorks from '../components/RegistryHowItWorks.vue'

const { t } = useI18n()
const { canManageRegistry } = usePermissions()
const r = useRegistry()
onMounted(r.init)
</script>
