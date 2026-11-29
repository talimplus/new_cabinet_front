import { computed, reactive, ref, watch } from 'vue'
import { useStudentOptions } from './use-student-options'
import { WeekDay } from '@/modules/groups/enums/week-day.enum'
import { StudentPreferredTime } from '../enums/student-preferred-time.enum'
import { StudentStatus } from '../enums/student-status.enum'
import { GroupStatus } from '@/modules/groups/enums/group-status.enum'
import { isValidUzPhone, normalizePhone } from '@/shared/utils/format-phone'
import { mapBackendErrors } from '@/shared/utils/backend-errors'
import { toDateString, parseDate } from '@/shared/utils/format-date'
import type { Student } from '../interfaces/student.interface'
import type { StudentForm } from '../interfaces/student-form.interface'
import {
  applyDiscount,
  blankDiscount,
  discountFromStudent,
  hasDuplicateGroup,
  type DiscountBaseline,
  type DiscountState,
} from '../utils/student-discount'
import { t } from '@/locales'


interface StudentFormState extends DiscountState {
  firstName: string
  lastName: string
  phone: string
  secondPhone: string
  birthDate: Date | null
  referrerId: number | null
  /** Personal price per group id ('' — the group's own price). */
  groupFees: Record<number, string | number>
  heardAboutUs: string
  preferredTime: StudentPreferredTime | null
  preferredDays: WeekDay[]
  centerId: number | null
  groupIds: number[]
  /** Any number of subjects → `subjectIds`. */
  subjectIds: number[]
  passportSeries: string
  passportNumber: string
  jshshir: string
  comment: string
  /** Edit-only: the day the student joined the groups added now (default today). */
  groupJoinedAt: Date | null
  /** State registry mark. */
  isRegistry: boolean
  /** The day the mark is set / removed from. */
  registryFrom: Date | null
}

/** Default registry day: the 1st of this month. */
function monthStart(): Date {
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function blankState(centerId: number | null): StudentFormState {
  return {
    firstName: '', lastName: '', phone: '', secondPhone: '', birthDate: null,
    referrerId: null, groupFees: {}, heardAboutUs: '', preferredTime: null,
    preferredDays: [], centerId, groupIds: [], subjectIds: [],
    passportSeries: '', passportNumber: '', jshshir: '', comment: '', groupJoinedAt: new Date(),
    isRegistry: false,
    registryFrom: monthStart(),
    ...blankDiscount(),
  }
}

/**
 * Student create/edit state. Owns the reactive form, the scoped select options
 * (reloaded on every open), validation and payload building. The
 * discount block toggles between a single discount (percent OR amount) and a
 * list of periods (each optionally limited to one group).
 */
export function useStudentForm(
  defaultCenterId: () => number | null,
  /** `students.personalFee` — without it the price field is hidden and never sent. */
  canSetPersonalFee: () => boolean = () => true,
  /** `students.registry` — without it the mark is shown read-only and never sent. */
  canSetRegistry: () => boolean = () => false,
) {
  const { subjects, groups, referrers, loadFor, clear } = useStudentOptions()

  const form = reactive<StudentFormState>(blankState(defaultCenterId()))
  /** Personal price per group when the edit opened (0 — the group price is used). */
  let storedFees: Record<number, number> = {}
  /** The registry mark when the form opened — only a change is sent. */
  const storedRegistry = ref(false)
  /** YYYY-MM-DD the stored mark started (null — none). */
  let storedRegistryFrom: string | null = null
  /** Upcoming prices (set in a paid month, start next month) — for the field hints. */
  const upcomingFees = ref<Record<number, { fee: number; from: string }>>({})
  const errors = reactive<Record<string, string>>({})
  /**
   * The subject only matters at reception: once the student is active (or
   * further) the select is hidden and the stored subjects are left untouched.
   */
  const showSubjects = ref(true)
  let isEditing = false
  const isEditingRef = ref(false)
  /** The discount as it was on open — decides what the switch/free months send. */
  let baseline: DiscountBaseline = { enabled: false, freeMonths: 0 }
  /** Groups the student was in when the edit opened. */
  const originalGroupIds = ref<number[]>([])
  /** Of them — added by mistake (no lessons, no money): the edit may drop them. */
  const removableGroupIds = ref<number[]>([])

  /**
   * Edit can only ADD a group: an ongoing group the student is already in is
   * locked. Changing groups goes through the transfer, which splits the month
   * and carries the overpayment over — removing it here would book the money
   * as a cash refund and bill the new group in full (the backend 422s too).
   * A finished group, or one the student was added to by mistake
   * (`removableGroupIds`), may still be dropped from the list.
   */
  const lockedGroupIds = computed(() =>
    originalGroupIds.value.filter((id) => {
      if (removableGroupIds.value.includes(id)) return false
      const option = groups.value.find((g) => g.value === id)
      return option?.status !== GroupStatus.FINISHED
    }),
  )
  const groupOptions = computed(() =>
    groups.value.map((g) => ({ ...g, disabled: lockedGroupIds.value.includes(g.value as number) })),
  )
  /** Edit-only: groups added in this edit — they get a join date. */
  const addedGroupIds = computed(() =>
    isEditingRef.value ? form.groupIds.filter((id) => !originalGroupIds.value.includes(id)) : [],
  )
  /** Select's change, with the locked groups always kept (the clear button wipes all). */
  function setGroupIds(ids: number[]): void {
    form.groupIds = Array.from(new Set([...lockedGroupIds.value, ...ids]))
  }

  function clearErrors(): void {
    Object.keys(errors).forEach((k) => delete errors[k])
  }

  function reset(editing: Student | null): void {
    clearErrors()
    Object.assign(form, blankState(defaultCenterId()))
    isEditing = !!editing
    isEditingRef.value = !!editing
    baseline = { enabled: false, freeMonths: 0 }
    hadDiscount.value = false
    storedFees = {}
    storedRegistry.value = !!editing?.isRegistry
    storedRegistryFrom = editing?.isRegistry ? (editing.registryFrom ?? null) : null
    upcomingFees.value = {}
    originalGroupIds.value = [...(editing?.groupIds ?? [])]
    removableGroupIds.value = [...(editing?.removableGroupIds ?? [])]
    showSubjects.value = !editing || editing.status === StudentStatus.NEW
    if (editing) fillFrom(editing)
    loadOptions()
  }

  /**
   * Reloaded on every open, not on a centerId change: the center rarely differs
   * between opens (a watcher then never fires and the selects stay empty), and
   * a group or subject added since the last open must show up.
   */
  function loadOptions(): void {
    if (typeof form.centerId === 'number') void loadFor(form.centerId)
    else clear()
  }

  function fillFrom(editing: Student): void {

    form.firstName = editing.firstName ?? ''
    form.lastName = editing.lastName ?? ''
    form.phone = editing.phone ?? ''
    form.secondPhone = editing.secondPhone ?? ''
    form.birthDate = parseDate(editing.birthDate)
    form.referrerId = editing.referrerId ?? null
    fillFees(editing)
    form.heardAboutUs = editing.heardAboutUs ?? ''
    form.preferredTime = editing.preferredTime ?? null
    form.preferredDays = [...(editing.preferredDays ?? [])]
    form.centerId = editing.centerId ?? defaultCenterId()
    form.groupIds = [...(editing.groupIds ?? [])]
    form.subjectIds = editing.subjects?.length
      ? editing.subjects.map((s) => s.id)
      : [editing.subjectId].filter((id): id is number => typeof id === 'number')
    form.passportSeries = editing.passportSeries ?? ''
    form.passportNumber = editing.passportNumber ?? ''
    form.jshshir = editing.jshshir ?? ''
    form.comment = editing.comment ?? ''
    form.isRegistry = !!editing.isRegistry
    form.registryFrom = parseDate(storedRegistryFrom) ?? monthStart()
    const discount = discountFromStudent(editing)
    Object.assign(form, discount)
    baseline = { enabled: discount.discountEnabled, freeMonths: discount.freeMonths }
    hadDiscount.value = baseline.enabled
  }

  /**
   * A field shows the price the admin last entered — the upcoming one when it
   * is scheduled — so saving the form unchanged sends nothing for the group.
   */
  function fillFees(editing: Student): void {
    for (const gf of editing.groupFees ?? []) {
      const shown = gf.upcomingMonthlyFee ?? gf.monthlyFee
      storedFees[gf.groupId] = shown
      form.groupFees[gf.groupId] = shown > 0 ? shown : ''
      if (gf.upcomingMonthlyFee != null && gf.upcomingFromMonth) {
        upcomingFees.value[gf.groupId] = { fee: gf.upcomingMonthlyFee, from: gf.upcomingFromMonth }
      }
    }
  }

  function validate(): boolean {
    clearErrors()
    if (!form.firstName.trim()) errors.firstName = t('students.validation.firstName')
    if (!form.lastName.trim()) errors.lastName = t('students.validation.lastName')
    if (!form.phone.trim()) errors.phone = t('students.validation.phone')
    else if (!isValidUzPhone(form.phone)) errors.phone = t('common.phoneInvalid')
    if (form.secondPhone.trim() && !isValidUzPhone(form.secondPhone)) {
      errors.secondPhone = t('common.phoneInvalid')
    }
    if (form.discountEnabled && !form.usePeriods && hasDuplicateGroup(form.baseDiscounts)) {
      errors.baseDiscounts = t('students.form.baseDiscountDuplicate')
    }
    return Object.keys(errors).length === 0
  }

  function num(value: string | number): number | undefined {
    if (value === '' || value === null) return undefined
    const n = Number(value)
    return Number.isNaN(n) ? undefined : n
  }

  function toPayload(): StudentForm {
    const payload: StudentForm = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phone: normalizePhone(form.phone),
    }
    if (form.secondPhone.trim()) payload.secondPhone = normalizePhone(form.secondPhone)
    const birth = toDateString(form.birthDate)
    if (birth) payload.birthDate = birth
    if (form.comment.trim()) payload.comment = form.comment.trim()
    if (form.heardAboutUs.trim()) payload.heardAboutUs = form.heardAboutUs.trim()
    if (form.preferredTime) payload.preferredTime = form.preferredTime
    if (form.preferredDays.length) payload.preferredDays = [...form.preferredDays]
    if (form.referrerId != null) payload.referrerId = form.referrerId
    if (form.centerId != null) payload.centerId = form.centerId
    applySubjects(payload)
    // On edit an emptied list goes too — a mistaken group of a new student is dropped.
    if (form.groupIds.length || originalGroupIds.value.length) payload.groupIds = [...form.groupIds]
    // A past join date for the added groups — the list confirms its impact first.
    const joined = toDateString(form.groupJoinedAt)
    if (addedGroupIds.value.length && joined && joined < toDateString(new Date())) {
      payload.groupJoinedAt = joined
    }
    applyFee(payload)
    applyRegistry(payload)

    // Identity: passport and jshshir are mutually exclusive.
    if (form.jshshir.trim()) {
      payload.jshshir = form.jshshir.trim()
    } else {
      if (form.passportSeries.trim()) payload.passportSeries = form.passportSeries.trim()
      if (form.passportNumber.trim()) payload.passportNumber = form.passportNumber.trim()
    }

    applyDiscount(form, payload, baseline)
    return payload
  }

  /**
   * Only with `students.personalFee` (the fields are hidden otherwise and the
   * group price applies). Each selected group has its own price; only the
   * groups whose value changed are sent. An emptied field sends 0 — the group
   * price. A stored mistake for past months is fixed by "Switch to the group price".
   */
  function applyFee(payload: StudentForm): void {
    if (!canSetPersonalFee()) return
    const changed = form.groupIds
      .map((groupId) => ({ groupId, monthlyFee: num(form.groupFees[groupId] ?? '') ?? 0 }))
      .filter((g) => g.monthlyFee !== (storedFees[g.groupId] ?? 0))
    if (changed.length) payload.groupFees = changed
  }

  /**
   * The mark goes with its day whenever either changed. The date matters for a
   * removal too — leaving it on the stored start would remove the whole period.
   */
  function applyRegistry(payload: StudentForm): void {
    if (!canSetRegistry()) return
    const from = toDateString(form.registryFrom) || toDateString(monthStart())
    const dateChanged = form.isRegistry && from !== storedRegistryFrom
    if (form.isRegistry === storedRegistry.value && !dateChanged) return
    payload.isRegistry = form.isRegistry
    payload.registryFrom = from
  }

  // Toggling the mark resets the day: back to the stored start, otherwise this month.
  watch(
    () => form.isRegistry,
    (on) => {
      const back = on && on === storedRegistry.value ? parseDate(storedRegistryFrom) : null
      form.registryFrom = back ?? monthStart()
    },
  )

  /**
   * Hidden select → nothing sent, the stored subjects stay. Shown on edit →
   * the full list always goes, so removing every subject ([]) is saved too.
   */
  function applySubjects(payload: StudentForm): void {
    if (!showSubjects.value) return
    if (!form.subjectIds.length && !isEditing) return
    payload.subjectIds = [...form.subjectIds]
  }

  /** The student had a discount on open — turning the switch off asks for a confirm. */
  const hadDiscount = ref(false)

  function setBackendErrors(error: unknown): void {
    Object.assign(errors, mapBackendErrors(error))
  }

  return {
    form, errors, subjects, groups, groupOptions, lockedGroupIds, addedGroupIds, referrers, showSubjects, upcomingFees, hadDiscount, storedRegistry,
    reset, validate, toPayload, setBackendErrors, setGroupIds,
  }
}
