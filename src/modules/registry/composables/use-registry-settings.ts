import { ref } from 'vue'
import { t } from '@/locales'
import { useNotificationStore } from '@/stores/notification.store'
import { useConfirmStore } from '@/stores/confirm.store'
import { useScopeStore } from '@/stores/scope.store'
import { formatMonthName } from '@/shared/utils/format-month'
import { fetchRegistrySettings, saveRegistrySetting } from '../api/registry.api'
import type { RegistryCenterSetting, RegistrySettingsResult } from '../interfaces/registry.interface'

/**
 * The registry on/off switch per center. Turning it off while students carry
 * the mark asks first: from this month they are billed like everyone else
 * (past months stay as they were, the marks are kept for a later re-enable).
 */
export function useRegistrySettings() {
  const notify = useNotificationStore()
  const confirm = useConfirmStore()
  const scope = useScopeStore()

  const loading = ref(false)
  const centers = ref<RegistryCenterSetting[]>([])
  const savingId = ref<number | null>(null)

  async function load(): Promise<void> {
    loading.value = true
    try {
      centers.value = (await fetchRegistrySettings()).centers
    } finally {
      loading.value = false
    }
  }

  function report(res: RegistrySettingsResult): void {
    const month = formatMonthName(res.effectiveFrom)
    const key = res.enabled ? 'registry.settings.enabledDone' : 'registry.settings.disabledDone'
    notify.success(t(key, { month, count: res.affectedStudents }))
    if (res.deferredStudents > 0) {
      notify.warning(t('registry.settings.deferredDone', { count: res.deferredStudents }), 8000)
    }
  }

  async function toggle(center: RegistryCenterSetting, enabled: boolean): Promise<void> {
    if (!enabled && center.flaggedStudents > 0) {
      const ok = await confirm.ask({
        title: t('registry.settings.offTitle'),
        message: t('registry.settings.offMessage', { count: center.flaggedStudents, name: center.name }),
        confirmLabel: t('registry.settings.offConfirm'),
        variant: 'danger',
      })
      if (!ok) return
    }
    savingId.value = center.centerId
    try {
      report(await saveRegistrySetting({ centerId: center.centerId, enabled }))
      // The student form reads `registryEnabled` from the header's centers list.
      await Promise.all([load(), scope.loadCenters(true)])
    } finally {
      savingId.value = null
    }
  }

  return { loading, centers, savingId, load, toggle }
}
