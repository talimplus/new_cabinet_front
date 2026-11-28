import { http } from '@/shared/api/http'
import type {
  RegistryMonthResponse,
  RegistryMonthsResponse,
  RegistrySettingsForm,
  RegistrySettingsResponse,
  RegistrySettingsResult,
  RegistryStatePaymentForm,
  RegistryStatePaymentResponse,
} from '../interfaces/registry.interface'

/** Month tabs with totals; `centerId` is appended by the interceptor. */
export async function fetchRegistryMonths(): Promise<RegistryMonthsResponse> {
  const { data } = await http.get<RegistryMonthsResponse>('/registry/months')
  return data
}

/** One month: totals, centers, teachers, students. `forMonth` — `YYYY-MM`. */
export async function fetchRegistryMonth(forMonth: string): Promise<RegistryMonthResponse> {
  const { data } = await http.get<RegistryMonthResponse>('/registry/month', { params: { forMonth } })
  return data
}

export async function saveRegistryStatePayment(
  form: RegistryStatePaymentForm,
): Promise<RegistryStatePaymentResponse> {
  const { data } = await http.put<RegistryStatePaymentResponse>('/registry/state-payments', form)
  return data
}

export async function fetchRegistrySettings(): Promise<RegistrySettingsResponse> {
  const { data } = await http.get<RegistrySettingsResponse>('/registry/settings')
  return data
}

export async function saveRegistrySetting(form: RegistrySettingsForm): Promise<RegistrySettingsResult> {
  const { data } = await http.put<RegistrySettingsResult>('/registry/settings', form)
  return data
}
