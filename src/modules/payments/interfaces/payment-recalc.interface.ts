/** POST /payments/recalculate — what the sync changed in the last 3 months. */
export interface PaymentsRecalcResponse {
  /** Missing monthly rows that were created. */
  created: number
  /** Open rows whose sum / lessons / status changed. */
  updated: number
  /** Zero rows with no lessons that were removed. */
  deleted: number
  durationMs: number
}
