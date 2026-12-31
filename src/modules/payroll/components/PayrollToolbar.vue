<template>
  <div class="flex flex-wrap items-center gap-3">
    <div class="w-full sm:max-w-xs">
      <UiInput
        type="search"
        :model-value="search"
        :placeholder="t('payroll.searchPlaceholder')"
        :aria-label="t('payroll.searchPlaceholder')"
        @input="emit('update:search', ($event.target as HTMLInputElement).value)"
      >
        <template #prefix><UiIcon :icon="Search" :size="16" /></template>
      </UiInput>
    </div>
    <div class="w-full max-w-[10rem]">
      <UiSelect
        :model-value="year"
        :options="yearOptions"
        :searchable="false"
        :clearable="false"
        @update:model-value="pickYear"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIcon, UiInput, UiSelect } from '@/shared/components'
import { Search } from '@/shared/icons'

const { t } = useI18n()

const props = defineProps<{ search: string; year: number; years: number[] }>()
const emit = defineEmits<{ 'update:search': [value: string]; 'update:year': [value: number] }>()

const yearOptions = computed(() => props.years.map((y) => ({ label: String(y), value: y })))
const pickYear = (v: unknown) => {
  if (typeof v === 'number') emit('update:year', v)
}
</script>
