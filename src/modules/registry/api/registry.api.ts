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
import type {
  ApproveRegistryRequestForm,
  RegistryRequestsParams,
  RegistryRequestsResponse,
} from '../interfaces/registry-request.interface'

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

/** Registry marks waiting for approval (or reviewed ones); `centerId` by the interceptor. */
export async function fetchRegistryRequests(params: RegistryRequestsParams): Promise<RegistryRequestsResponse> {
  const { data } = await http.get<RegistryRequestsResponse>('/registry/requests', { params })
  return data
}

export async function fetchRegistryRequestsCount(): Promise<{ pending: number }> {
  const { data } = await http.get<{ pending: number }>('/registry/requests/count')
  return data
}

/** Writes the mark and re-bills the months. */
export async function approveRegistryRequest(id: number, form: ApproveRegistryRequestForm): Promise<void> {
  await http.post(`/registry/requests/${id}/approve`, form)
}

export async function rejectRegistryRequest(id: number, reason: string): Promise<void> {
  await http.post(`/registry/requests/${id}/reject`, { reason: reason.trim() || undefined })
}
