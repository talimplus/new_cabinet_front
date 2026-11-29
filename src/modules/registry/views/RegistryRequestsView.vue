<template>
  <div class="space-y-4">
    <div>
      <h1 class="text-lg font-bold text-foreground">{{ t('registry.requests.title') }}</h1>
      <p class="text-sm text-muted-foreground">{{ t('registry.requests.subtitle') }}</p>
    </div>
    <UiTabs v-model="status" :tabs="r.tabs.value" />
    <div v-if="r.loading.value && !r.rows.value.length" class="grid place-items-center py-16"><UiSpinner /></div>
    <RegistryRequestsTable
      v-else
      :rows="r.rows.value"
      :pending="r.status.value === RegistryRequestStatus.PENDING"
      :processing-id="r.processingId.value"
      @approve="r.approve"
      @reject="r.openReject"
    />
    <UiPagination v-model:page="r.page.value" :total-pages="r.totalPages.value" />
    <RegistryRejectDialog
      v-model="r.rejectDialog.open"
      v-model:reason="r.rejectDialog.reason"
      :row="r.rejectDialog.row"
      :loading="r.processingId.value !== null"
      @reject="r.reject"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiPagination, UiSpinner, UiTabs } from '@/shared/components'
import { useRegistryRequests } from '../composables/use-registry-requests'
import { RegistryRequestStatus } from '../enums/registry-request-status.enum'
import RegistryRequestsTable from '../components/RegistryRequestsTable.vue'
import RegistryRejectDialog from '../components/RegistryRejectDialog.vue'

const { t } = useI18n()
const r = useRegistryRequests()
const status = computed({
  get: () => r.status.value as string,
  set: (v: string) => (r.status.value = v as RegistryRequestStatus),
})
onMounted(r.load)
</script>
