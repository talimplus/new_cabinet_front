/** `student_registry_requests.status` */
export enum RegistryRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  /** Replaced by a newer request, or the approver changed the mark directly. */
  CANCELLED = 'cancelled',
}
