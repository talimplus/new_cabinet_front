# API Integration Reference (verified)

> How the TalimPlus CRM backend works: auth, the HTTP contract, every endpoint,
> the real request/response shapes, and the business rules the frontend relies on.
>
> **Verification status:** every section below was checked on **2026-09-23**
> against the live dev backend (`http://localhost:3004`) — the OpenAPI spec
> (`/api-json`, 105 paths / **143 operations** / 109 schemas) plus live calls with
> a seeded test dataset. Shapes marked *(old-project verified)* come from the old
> `cabinet_front` TypeScript models, which were written against this same backend.
> See §10 for what was verified how.
>
> **Backend is unchanged** in the rebuild, so everything here must be preserved.

**Product:** TalimPlus — CRM for private education centers in Uzbekistan.
**Backend:** NestJS REST API, Bearer JWT auth, PostgreSQL.

---

## 1. Environment & how to verify a contract

Base URL comes from one env var:

| Env | `VITE_API_URL` |
|---|---|
| development | `http://localhost:3004` |
| production | `https://api.talimplus.uz` |

**OpenAPI spec:** `${VITE_API_URL}/api-json` (both dev and prod serve it).
A `talim-swagger` MCP server is wired in `.mcp.json` against the same spec.

⚠️ **The spec has request contracts but almost no response contracts.**
140 of 143 operations declare `responses.200` with **no schema** (a NestJS
default). Only 3 attendance operations ship a response schema. So:

- **Params / request bodies** → read from `/api-json` (authoritative).
- **Response shapes** → get from a live call, or from this document (§5–§6),
  or cross-check the old project's `src/types/*.ts`. **Never guess.**

Test account (dev): `claude.test.talim@gmail.com` / `password123` — an **admin**
with `permissions: ["*"]`, organization "Claude Test Org", 2 centers.

Probe recipe:

```bash
TOKEN=$(curl -s -X POST http://localhost:3004/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"claude.test.talim@gmail.com","password":"password123"}' \
  | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s).access_token))")

curl -s "http://localhost:3004/payments?centerId=4&forMonth=2026-09" \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
```

---

## 2. The HTTP contract

### 2.1 Auth on every request
- JWT is stored in `localStorage` under the key **`token`**.
- Every request carries `Authorization: Bearer <token>`.
- **No refresh token.** An expired/invalid token simply forces re-login.
- `POST /auth/logout` blacklists the current token server-side until it expires.

### 2.2 Error responses — the real shapes

All verified live:

| Case | Status | Body |
|---|---|---|
| No / bad token | 401 | `{ "message": "Unauthorized", "statusCode": 401 }` |
| Wrong login password | **401** | `{ "message": "Parol noto‘g‘ri", "error": "Unauthorized", "statusCode": 401 }` |
| Validation failure | **422** | `{ "statusCode": 422, "message": "Validation Failed", "errors": { "name": "name must be a string" } }` |
| Business rule | 400 | `{ "message": "ACTIVE → zzz o‘tish mumkin emas", "error": "Bad Request", "statusCode": 400 }` |
| Not found | 404 | `{ "message": "O‘quvchi topilmadi", "error": "Not Found", "statusCode": 404 }` |
| Forbidden | 403 | `{ message, error: "Forbidden", statusCode: 403 }` |

⚠️ **`errors[field]` is a plain STRING**, not an array — unlike what the old doc
claimed. Field-error mappers must accept **both** `string` and `string[]`
(`shared/utils/backend-errors.ts` already does).

⚠️ **Login failure is a 401.** The generic "401 → wipe token and go to /login"
rule would swallow the message on the login screen. The interceptor must not
redirect when already on `/login`, and the login screen opts out of the global
toast so it can show the message on the field.

### 2.3 Interceptor rules
1. **401** → remove token, redirect to `/login`. No toast. (Skip the redirect if
   already on `/login` / `/register`.)
2. **Any other error** (4xx / 5xx / network) → one **global toast**, then rethrow.
   Screens never show their own generic error toast.
3. Screens only map **field-level** errors onto form fields (`errors` object).
4. Per-request opt-out exists (`skipGlobalError`) for screens showing the error inline.

### 2.4 Message resolution order
1. No response (network/timeout) → generic network text.
2. Body is a non-empty string → use it.
3. `body.message` is a string → use it.
4. `body.message` is an array → join with `, `.
5. `body.error` is a string → use it.
6. `body.errors` object → first non-empty value (string **or** first array item).
7. Fallback by status: `>= 500` server error · `403` forbidden · else unknown.

### 2.5 Blob (Excel) errors
`GET /payments/export` is fetched with `responseType: 'blob'`. On failure the
error body is **also a Blob** — it must be read as text and JSON-parsed before
the message is extracted, otherwise the message is lost.

### 2.6 Automatic `centerId` injection  ⭐ ported behavior
The old app injects the globally selected center into every request that accepts
it. Two rules make this safe:

- Only endpoints flagged `acceptsCenterId` get the param (the backend uses
  `forbidNonWhitelisted`, so an unexpected `centerId` returns **422**).
- If the caller already passed `centerId`, it is not overwritten.

The `acceptsCenterId` flag lives in the generated endpoint table — see
`03-roles-permissions.md` §4, which lists it per endpoint.

### 2.7 Client-side permission pre-check  ⭐ ported behavior
Before sending, the old app matches `method + path` against a generated table of
`@RequirePermissions(...)` rules. If the user lacks the permission the request is
**not sent** (a `PermissionDeniedError` is thrown locally and shown to nobody) —
this avoids pointless 403s and error toasts behind UI that should already be
hidden. The backend remains the real guard. Table: `03-roles-permissions.md` §4.

---

## 3. Authentication

### 3.1 Endpoints
| Action | Method | Path | Body |
|---|---|---|---|
| Register | POST | `/auth/register` | `RegisterAuthDto` |
| Login | POST | `/auth/login` | `{ email, password }` |
| Logout | POST | `/auth/logout` | — |
| Current user | GET | `/auth/me` | — |

`RegisterAuthDto`: `organizationName*, password*, centerName*, firstName*, lastName*, phone*, email?, login?`

### 3.2 Login response (verified)
```jsonc
// POST /auth/login → 201
{
  "access_token": "eyJhbGciOi…",
  "user": {
    "id": 40,
    "email": "claude.test.talim@gmail.com",
    "role": "admin",            // base role type
    "roleId": 2,
    "roleName": "Administrator", // admin-defined display name
    "permissions": ["*"]         // permission keys, or ["*"] for admin
  }
}
```

### 3.3 `GET /auth/me` (verified)
```jsonc
{
  "user": {
    "id": 40, "email": "…", "role": "admin",
    "roleId": 2, "roleName": "Administrator",
    "centerId": null,            // null for org-level admin
    "permissions": ["*"]
  }
}
```

⚠️ Note the envelope: login returns `user` at the top level of its body, and
`/auth/me` also wraps in `{ user }`. **`permissions[]` is the whole authorization
model** — the frontend must gate on these keys, not on `role`.

### 3.4 Session bootstrap
- On app start, if a token exists and the route isn't `/login` / `/register`,
  fetch `/auth/me` **before rendering**.
- Failure → clear the token, go to `/login`.
- Navigation guards do the same rehydration when the user isn't loaded yet.

### 3.5 Home page after login
Pick the first page the user actually has permission for (not by role name), so
any admin-created role lands somewhere sensible:

`statistics.view → /statistics` · `teacher.today → /today` · `groups.view → /groups` ·
`students.view → /students` · `leads.view → /leads` · `payments.view → /payments` ·
`syllabus.view → /syllabuses` · fallback `/profile`.

The same resolver runs when a guard blocks a route.

---

## 4. Cross-cutting behavior

### 4.1 Pagination
List endpoints take `page` & `perPage` and return:
```jsonc
{ "data": [...], "meta": { "total": 1, "page": 1, "perPage": 10, "totalPages": 1 } }
```
Exceptions (verified):
- **`GET /rooms`** returns `meta: { total }` only — **no `page`/`perPage`/`totalPages`**.
  Treat rooms as unpaginated.
- **`GET /payments/pending-receipts`** adds **`meta.totalAmount`** — the sum of
  *all* pending receipts matching the filter (not just the page). It drives the
  "Confirm all" button.

### 4.2 Unpaginated `/all` endpoints (bare arrays)
These return a **bare JSON array**, not `{ data }`:
`/centers/all`, `/students/all`, `/groups/all`, `/group/all` (alias),
`/users/teachers`, `/students/referrals`, `/roles`, `/roles/permissions`,
`/staff-salaries`, `/staff/{userId}/deductions`, `/students/{id}/discount-periods`.

⚠️ `/subjects` has **no** `/all` variant — call `/subjects?perPage=999`.

### 4.3 Center scoping (multi-center)
Most resources filter by `centerId`. The pattern:
1. Load `/centers/all`.
2. Pick the one with `isDefault`, else the first.
3. Keep it globally; the header switcher can also select **"All centers"**
   (send **no** `centerId` at all).
4. Don't fetch a scoped list before a center is resolved.
5. New records use the active center, or the default center when "All" is selected.

Users whose role can't switch centers are pinned to their own `centerId`.

### 4.4 Status-change endpoints (inconsistent by design)
| Resource | Call | Notes |
|---|---|---|
| Student | `PUT /students/change-status/{id}?status={status}` + body `{ status, comment?, returnLikelihood? }` | status is sent **twice** (query + body); `returnLikelihood` is required for `stopped` / `ignored` |
| Group | `PUT /groups/change-status/{id}` body `{ status }` (also accepts `?status=`) | — |
| Lead | `PUT /leads/change-status/{id}` body `{ status, reason? }` | `reason` is appended to the comment |

Transitions are enforced server-side: an illegal one returns
`400 { message: "ACTIVE → zzz o‘tish mumkin emas" }`.

### 4.5 Filter sentinels
The UI uses `status: 'all'` as a sentinel — **strip it** before the request.
`undefined` params are dropped by axios automatically.

### 4.6 Numbers arrive as strings ⚠️
Postgres `numeric` columns are serialized as **strings**. Verified on:
`student.monthlyFee` `"500000"`, `student.discountPercent` `"10"`,
`group.monthlyFee` `"500000"`, `payment.amountDue` `"138461.54"`,
`payment.amountPaid` `"0.00"`, `payment.refundedAmount`,
`payment.transferredOutAmount`, `payment.manualExcludedAmount`,
`pendingReceipt.amount`, `user.phone` (when digits only).

But **computed** fields on the same objects are real numbers:
`payment.remainingAmount`, `receivedAmount`, `payableNow`, `pendingAmount`,
and everything inside `/payments/student/{id}/summary`.

→ Interfaces must model this honestly (`string` where the backend sends a
string) and the UI converts with a helper. Never `Number()` implicitly in a
template.

### 4.7 Date & month formats
- `date` fields: `YYYY-MM-DD` (e.g. `dueDate`, `workDate`, `lessonDates[]`).
- Timestamps: ISO 8601 with `Z`.
- Month filters in **requests**: `YYYY-MM`.
- ⚠️ In **responses**, `forMonth` is sometimes a full date: `payment.forMonth`
  and `staffSalary.forMonth` come back as `YYYY-MM-01`, while
  `summary.months[].forMonth` is `YYYY-MM`. Slice before comparing.
- `startTime` is `HH:mm` in the schedule board but `HH:mm:ss` in
  `group.schedules[]` and `teachers/me/today`.

### 4.8 Timezone
Every center and group carries an IANA `timezone` (default `Asia/Tashkent`).
"Today", lesson dates and the working day are computed in the **group's**
timezone — the attendance response returns both `timezone` and `today` so the
client never computes them itself.

---

## 5. Endpoint reference — all 143 operations

Legend: `*` required · body fields listed as `name: type`.
Response column shows the **real** shape (verified) — `{…}` means the full entity.

### 5.1 Auth (4)
| Method | Path | Params / Body | Response |
|---|---|---|---|
| POST | `/auth/register` | `RegisterAuthDto` | created org/user |
| POST | `/auth/login` | `{ email*, password* }` | `{ access_token, user }` §3.2 |
| POST | `/auth/logout` | — | — |
| GET | `/auth/me` | — | `{ user }` §3.3 |

### 5.2 Organizations & subscriptions (4)
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/organizations/branding` | — | `{ organizationId, name, logoUrl, faviconUrl, brandingUpdatedAt }` |
| PUT | `/organizations/branding` | `{ name?, logoUrl?, faviconUrl? }` | same |
| GET | `/organizations/{id}` | — | organization |
| GET | `/subscriptions/organization/{id}` | — | subscription |

`logoUrl` / `faviconUrl` accept a `data:image/…;base64,…` **or** an `https://…`
URL. An **empty string removes** the image. Client-side size limits used by the
old app: logo ≤ 300 KB, favicon ≤ 100 KB.

### 5.3 Users (10)
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/users` | `centerId, role?, name, phone, page, perPage` | `{ data, meta }` |
| POST | `/users` | `CreateUserDto` | user `{…}` |
| GET | `/users/{id}` | — | user |
| PUT | `/users/{id}` | `UpdateUserDto` | user |
| DELETE | `/users/{id}` | — | — ⚠️ **400** if the employee has history (salary, commission, receipts, taught a group) or is the admin — block instead |
| PUT | `/users/{id}/active` | `{ isActive* }` | user — **block / unblock** (2026-09-27). Blocked = can't log in, live token dies within 15 s, history kept |
| PUT | `/users/{id}/dismiss` | `{ dismissedAt?: 'YYYY-MM-DD', reason? }` | user — **dismiss** (2026-11-13, verified live): blocked + moved to the archive. Future date / before hire → 422 `dismissedAt`; teacher with unfinished groups → 400 (names in message). A dismissed user cannot be unblocked via `/active` (400) |
| PUT | `/users/{id}/reinstate` | — | user — take a dismissed employee back |
| GET | `/users/email/{email}` | — | user |
| GET | `/users/employees` | `centerId, name, phone, archived?, page, perPage` | `{ data, meta }` — default: working staff only; `archived=true` → dismissed only. Row has `isActive, dismissedAt, dismissalReason`. `/users/teachers` excludes dismissed |
| GET | `/users/teachers` | `centerId?, name?` | **bare array** |
| GET | `/users/me` | — | own profile `{…}` |
| PUT | `/users/me` | `{ firstName?, lastName?, login?, phone?, password? }` | profile |

`CreateUserDto`: `firstName*, lastName*, login*, phone*, password*, roleId*,
centerId*, role?, salary?, commissionPercentage?`

⚠️ **`roleId` is the required field** (from `GET /roles`). The legacy `role`
string is only a fallback when `roleId` is absent. The new app currently sends
`role` — that must change.

Employee row (verified):
```jsonc
{ "id", "firstName", "lastName", "login", "phone", "role", "isActive", "salary",
  "commissionPercentage", "createdAt",
  "center": {…}, "userRole": { "id","key","name","baseRole","permissions",
                               "isSystem","isLocked","createdAt","updatedAt" } }
```
A teacher's groups are **not** on this row — they come with the employee page
(`overview.groups`, §5.11).
`GET /users/me` additionally returns `organization {…}`, `centerId`,
`organizationId`, `roleId`, `roleName`.

### 5.4 Roles & permissions (6)
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/roles` | — | **bare array** of Role |
| GET | `/roles/permissions` | — | **bare array** of PermissionGroup |
| POST | `/roles` | `{ name*, baseRole*, permissions*[], key? }` | Role |
| PUT | `/roles/{id}` | `{ name?, baseRole?, permissions?[] }` | Role |
| POST | `/roles/{id}/reset` | — | Role — system role back to the preset name + permissions (403 locked, 400 custom role) |
| DELETE | `/roles/{id}` | — | — |

```jsonc
// Role
{ "id":2, "key":"admin", "name":"Administrator", "baseRole":"admin",
  "permissions":["*"], "isSystem":true, "isLocked":true, "userCount":1,
  "canReset":false, "isDefault":true,   // 2026-11-20: reset available / equals the preset
  "createdAt":"…", "updatedAt":"…" }

// PermissionGroup
{ "key":"students", "label":{"uz":"O‘quvchilar","ru":"Ученики"},
  "permissions":[ { "key":"students.view",
                    "label":{"uz":"O‘quvchilarni ko‘rish","ru":"Просмотр учеников"} } ] }
```
`baseRole` on create/update is limited to `teacher | manager | reception | other`
(`admin` can't be assigned). System roles can't change their `baseRole`; locked
roles (Administrator) can't be edited or deleted. Full catalog: `03-roles-permissions.md`.

### 5.5 Centers (6)
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/centers` | `page?, perPage?, name?` | `{ data, meta }` |
| GET | `/centers/all` | — | **bare array** |
| GET | `/centers/{id}` | — | Center |
| POST | `/centers` | `{ name*, isDefault? }` | Center |
| PUT | `/centers/{id}` | `{ name*, isDefault?, latitude?, longitude?, checkInRadiusMeters?, publicIp?, timezone? }` | Center |
| DELETE | `/centers/{id}` | — | — |
| POST | `/centers/{id}/capture-ip` | — | `{ publicIp }` |

```jsonc
// Center (verified)
{ "id":4, "name":"Markaz 1", "isDefault":true, "timezone":"Asia/Tashkent",
  "latitude":null, "longitude":null, "checkInRadiusMeters":150,
  "publicIp":null, "organizationId":5, "createdAt":"…" }
```
Geo/IP fields exist **only for staff attendance**: `capture-ip` is pressed while
on the center's Wi-Fi and stores the request's public IP. Send `null` (not `0`)
to clear coordinates.

### 5.6 Students (14)
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/students` | `StudentsParams` | `{ data, meta }` — each row also carries `groups: { id, name, status }[]` (2026-11-11, for the table's Group column) next to `groupIds` |
| GET | `/students/all` | `centerId?` | **bare array** |
| GET | `/students/referrals` | — | **bare array** (referrer picker) |
| GET | `/students/{id}` | — | Student detail |
| POST | `/students` | `CreateStudentDto` | Student |
| PUT | `/students/{id}` | `UpdateStudentDto` | Student |
| DELETE | `/students/{id}` | — | `{ success: true }` (only `new`, no history — see below) |
| PUT | `/students/change-status/{id}?status=` | `{ status*, comment?, returnLikelihood?, startDate?, stopDate?, returnDate?, groupId? }` | Student — `returnDate`/`groupId` only on a return (stopped/finished → ACTIVE), see below |
| GET | `/students/{id}/reactivation` | — | `{ status, statusChangedOn: 'YYYY-MM-DD' \| null, today, groups: { id, name, finished }[] }` — only for a `stopped`/`finished` student (else 400). Perm `students.changeStatus` |
| POST | `/students/transfer/preview` | `{ studentIds*[], fromGroupId*, transferDate? }` | per-student `{ debt, overpaid, attendanceAfterDate }` — the last is the count of source-group marks on/after `transferDate` (0 without it) |
| POST | `/students/transfer` | `{ studentIds*[], fromGroupId*, toGroupId*, transferDate?, reason?, closeSourceGroup? }` | `{ …, sourceGroupClosed, results[].deletedAttendance }` — **deletes** the student's source-group attendance on/after `transferDate` (attendance lives in one group only). A past date moves the held lessons' fee and teacher commission to the new group; the modal warns (`backdate`) |
| POST | `/students/{id}/leave-group` | `{ groupId*, stopDate?, returnLikelihood?, reason? }` | `{ studentId, groupId, stopDate, studentStopped, creditAmount, remainingDebt }` (`creditAmount` — overpaid money released; it goes to the student's other debts, never refunded automatically) — the student stops in **this group only** (`ACTIVE` student, unfinished group). `stopDate` is exclusive, ≤ today, default today; a `present/late` mark in this group on/after it → 422 `stopDate`. Their last unfinished group → `stopped`, `returnLikelihood` required (else 422). `remainingDebt` = all months of this group |
| GET | `/students/{id}/discount-periods` | — | **bare array** |
| POST | `/students/{id}/discount-periods` | `{ percent? \| amount?, groupId?, fromMonth*, toMonth?, reason? }` | period |
| PUT | `/students/{id}/discount-periods/{periodId}` | same, all optional; sending `percent` or `amount` switches the type | period |
| DELETE | `/students/{id}/discount-periods/{periodId}` | — | — |
| GET | `/student` | alias of `/students` | — |
| GET | `/students/{id}/timeline` | — | `{ items: StudentTimelineItem[] }` newest first (see below) |

`StudentsParams`: `centerId, name, phone, search, status, groupId,
returnLikelihood(never|maybe|sure), preferredTime(morning|evening), subjectId,
preferredDays[] (repeated param), page, perPage`

`CreateStudentDto`: `firstName*, lastName*, phone*, secondPhone?, birthDate?,
comment?, heardAboutUs?, preferredTime?, preferredDays?[], passportSeries?,
passportNumber?, jshshir?, referrerId?, monthlyFee?, discountPercent?,
discountAmount?, discountReason?, discountPeriods?[], status?, centerId?, groupIds?[], subjectId?,
subjectIds?[]`

**Edit only adds groups (2026-10-26).** `PUT /students/{id}` with a `groupIds`
that drops a group the student is in and that is not `finished` → 422
`{ errors: { groupIds: "O'quvchini guruhdan olib tashlab bo'lmaydi: \"A1\". …" } }`.
Changing groups goes through `POST /students/transfer` (month split, overpayment
carried over by receipt); removing it on edit booked the money as a cash refund
and billed the new group in full. The form disables those options, keeps them on
"clear", and shows a hint. A finished group can still be dropped.

**Stop date (2026-10-30, verified live).** `PUT /students/change-status/{id}?status=stopped`
body `stopDate?` (`YYYY-MM-DD`, exclusive, past allowed, default today). 422
`errors.stopDate` when it is before activation / the latest join / the org's
opening, or a lesson on/after it is marked present/late. The stop dialog
(`StudentReturnDialog` with `status`) asks it only for STOPPED.

**Payments — awaiting confirmation (2026-10-30, verified live).** A row whose
month is fully handed over (`amountPaid + pendingAmount >= amountDue`) is the
reception's responsibility: `isOverdue=false`, excluded from `status=unpaid|partial`
and `overdueOnly`; `GET /payments?pendingOnly=true` lists rows with pending
receipts (status filter option "Tasdiqlash kutilmoqda", `PaymentListFilter`).
The status cell shows "Tasdiqlash kutilmoqda" instead of "To'lanmagan"; the
`amountDue` column is labelled "Oy uchun hisoblangan". Dashboard
`payments.pendingAmount/pendingCount/collectableAmount`.

**Backdated start / join (2026-10-30, verified live).**
- `PUT /students/change-status/{id}?status=ACTIVE` body `{ startDate? }` — first
  activation only (new/ignored → ACTIVE): `activatedAt` = that day and each open
  membership moves back to `max(startDate, group.startDate)`. Returns
  (stopped/finished → ACTIVE) ignore it.
- **Return date (2026-11-11).** A return (stopped/finished → ACTIVE) takes
  `returnDate` (`YYYY-MM-DD`, default today): not before `statusChangedOn` from
  `GET /students/{id}/reactivation`, not after today (422 `returnDate`). Picking
  `statusChangedOn` undoes a mistaken status with no gap; a later day leaves the
  days between unbilled (a `present/late` mark there → 422). `groupId` also adds
  the student to that running group from `returnDate`; it is **required** (422
  `groupId`) when no unfinished group is left. Front: student card header →
  "Qayta faollashtirish" (`StudentReactivateDialog`). The card no longer offers
  "Boshqa guruhga ko'chirish" to a stopped student, and its transfer modal hides
  `closeSourceGroup` (it closes the whole group — group page only).
- **Teacher change (2026-11-11).** Group page → "O'qituvchini almashtirish"
  (`GroupTeacherChangeDialog`) sends a partial `PUT /groups/{id}`
  `{ teacherId, teacherEffectiveFrom, allowScheduleConflicts? }`
  (`GroupTeacherChangeForm`). Date ≤ today; the old teacher's paid month → 422
  `teacherEffectiveFrom`; the new teacher's busy week only warns.
- `PUT /students/{id}` body `groupJoinedAt?` (`YYYY-MM-DD`) — join date of the
  groups ADDED in this edit; ≤ today, not before a group's `startDate` (422
  `errors.groupJoinedAt`). An ACTIVE student's later `activatedAt` moves back too.
- `POST /students/{id}/start-date/preview` `{ startDate, groupIds? }` — same
  `rows/totals/paidSalaryMonths` shape as the group preview (+ `startDate`);
  `groupIds` omitted = activation. Perm `students.changeStatus` OR `students.update`.
- **Personal price is PER GROUP (2026-11-20, migration `…075`, `student_group_fees`):**
  a student in a 200k and a 500k group is not billed one price for both.
  `GET /students/{id}` → `groupFees: [{ groupId, groupName, monthlyFee, upcomingMonthlyFee,
  upcomingFromMonth, groupMonthlyFee }]` (current groups; `monthlyFee` 0 = group price).
  `POST/PUT /students` body `groupFees?: [{ groupId, monthlyFee }]` — only the changed
  groups are sent; same rule as the discount, per group (no money this month in THAT
  group → this month, else next month). `students.monthlyFee` is now only a mirror for
  the old front (the one fee if every current group has the same, else 0); an old-front
  `monthlyFee` that differs from it is applied to every current group. Summary
  (`GET /payments/student/{id}/summary`): `student.groups[].personalFee`,
  `months[].refundedAmount/creditAmount`, `totals.creditAmount`.
- **Personal price → group price (2026-11-20), per group:**
  `POST /students/{id}/personal-fee/clear/preview` `{ groupId, fromDate? }` → `{ groupId,
  groupName, fromDate, defaultFromDate, minDate, personalFee, rows, totals,
  paidSalaryMonths }` (backdate preview shape; `fromDate` omitted = activation day).
  `POST /students/{id}/personal-fee/clear` `{ groupId, fromDate, overpayment?: 'refund'|'carry' }`
  → `{ studentId, groupId, fromDate, overpayment, overpaidAmount, refundedAmount,
  carriedAmount, appliedAmount, waitingAmount }`. That group's price is 0 from that DAY
  (2026-11-24, mid-month allowed: each lesson uses its own day's price; earlier lessons and other groups untouched, discount kept); its rows to now are
  rebilled with force (paid too). Dearer group price → the difference is debt. Cheaper →
  the overpayment first pays the student's other open debts (oldest first, transfer
  receipts); what is left: `carry` (default since 2026-12-05) keeps it as
  `payments.creditAmount` for the next months (daily cron 00:10), `refund` books it to
  `refundedAmount` (cashier handed it back). Date: ≤ today,
  ≥ 24 months back (422 `fromDate`); no personal price in that group → 400; group the
  student never studied in → 422 `groupId`. Perm `students.personalFee`.
  UI: card header `StudentCardFee` (one price per group) + `StudentPersonalFeeDialog`.
- UI: `StudentStartDialog` — activation always asks the date (today → no
  preview); the edit form shows "Yangi guruhga qo'shilgan sana" when a group is added.

**Any number of subjects (2026-10-10, migration `…068`):** `secondSubjectId` is
gone; subjects live in the `student_subjects` join table. Send `subjectIds: number[]`
(all from the student's center, duplicates dropped, order kept — the first one is
mirrored into `subjectId`; `[]` on update clears them all). A bare `subjectId`
(old app) on update swaps only the primary subject and keeps the rest. Responses
(list, `GET /students/{id}`, payment summary) carry `subjects: { id, name }[]`
(primary first) next to `subject`; the `subjectId` list filter matches any of
them. The form shows the subject select (multiple, no limit) only while the
student is `new`; past reception `subjectIds` is not sent.

**First N months free (2026-10-10, migration `…069`):** `freeMonths` (0–12, the
form offers 0–3) on create/update; the response carries `freeMonths`, and
`GET /students/{id}` adds `freeWindow: { from, untilExclusive } | null` (null until
the student has a group). The window starts at the student's first lesson across
all groups and lasts N calendar months; lessons inside it are not billed. The form
hides the whole discount block behind a switch (off by default) with two tabs
(discounts / free months); `freeMonths` is sent only when it differs from the
stored value, so 0 never goes on create. Switching the block off on edit asks for a
confirm and sends `clearDiscount: true` (below).
A change touching a month with money → 422 `freeMonths`.

**Leads carry no group (2026-10-10):** the new app's lead form, filter and
transfer no longer offer a group (`groupIds` is sent as `[]` on transfer). The
backend still accepts `groupIds` / `groupId` for the old app.
**Phones:** the form stores `+998XXXXXXXXX` (`UiPhoneInput`); old rows keep any
spelling and are shown through `formatPhone()`. The student `search` and the
lead `phone` filter also compare digits only, so `97 752` finds `97-752-…`.

**Discounts (2026-09-26, verified live):** a discount is a percent (0..100) **or**
an amount in so'm per month — exactly one of them > 0, otherwise 422
(`errors.percent` / `errors.amount`). A period may carry `groupId` to apply only
to that group's payments (a two-subject student usually gets it on the cheaper
subject); `groupId: null` — all groups; a foreign group → 422 `errors.groupId`.
The amount applies to **full months only** (a mid-month join gets it from the
next month). Periods come back as `{ id, percent, amount, groupId, fromMonth,
toMonth, reason, createdAt }`; students carry `discountAmount` next to
`discountPercent` (numeric strings). UI: `DiscountType` enum + `formatDiscount()`.

**Changing the permanent discount (2026-09-27, verified live):** `PUT /students/{id}`
with a new `discountPercent` / `discountAmount` takes effect from the **current
month** if no money was taken for it yet (no `amountPaid`, no pending receipt), else
from the **next month**; past months are never repriced. The response shape is
unchanged — `discountPercent/Amount` echo the value the admin last entered, not
necessarily the one billed this month. Form hint: `students.form.discountChangeHint`.

**Permanent discounts per group, clearing, mistaken groups (2026-11-24, verified live):**
- `baseDiscounts: { groupId?, percent? | amount?, reason? }[]` on create/update — the
  FULL list (one per group; `groupId` omitted — all groups; both values / none → 422;
  duplicate group → 422 `baseDiscounts`). A group missing from it loses its discount by
  the ordinary rule, counted per group (money this month IN that group → next month).
  List, `GET /students/{id}` and the summary return `baseDiscounts: { groupId, percent,
  amount, reason, fromMonth }[]`. All-groups and group discounts add up.
  `discountPercent/Amount` — the all-groups one only (old front).
- `PUT /students/{id}` `clearDiscount: true` — every discount ends this month even if it
  is paid: this month's rows are rebilled with force (the difference is debt), past
  months untouched, periods cut at this month. A free window that began in an earlier
  month is left alone.
- `GET /students/{id}` → `removableGroupIds`: ongoing groups the edit may drop (NEW/IGNORED
  student, or added ≤ 30 days ago, not transferred; no attendance, money or receipts).
  Dropping one erases its membership and unpaid rows. An ACTIVE student can't end up
  without an ongoing group (422 `groupIds`).
- Stop / leave group: 422 `stopDate` when a lesson from that day on (today too) is marked
  present / late / **excused**; the message names the earliest allowed day. Summary:
  `student.stopInfo: { date, markedOn, markedBy } | null` (stopped only).
- Attendance: a past `lessonDate` needs `attendance.managePast` (admin only by default —
  removed from every other role by migration `…076`), else 403. `lesson-dates` rows carry
  `submittedByName`, `markedByOther`; `GET /students/{id}/attendance` items — `markedByOther`.
  Marks set/changed by anyone but the group's teacher (admin included): student timeline
  `attendance_marked` `{ lessonDate, oldStatus, status }`, group timeline
  `attendance_marked` `{ lessonDate, items: [{ studentId, studentName, oldStatus, newStatus }],
  createdByName }` (both only with `attendance.view`).
- `POST /groups/{id}/attendance/clear` `{ lessonDate, studentId }` → `{ cleared }`: removes one
  mark (unmarked again). Same rules as submit (today / past with `managePast`); a former
  student → 400. In the history `newStatus` / `status` is `cleared`.

⚠️ `UpdateStudentDto` is **narrower** than create — it has no `secondPhone`,
`comment`, `heardAboutUs`, `preferredTime`, `preferredDays`, passport fields,
`jshshir`, or `discountPeriods`; it adds `login` and `password`. Discount
periods are edited through their own endpoints after creation.

⚠️ **`DELETE /students/{id}`** (added 2026-10-01, key `students.delete`, admin-only
by default) is **irreversible** and deletes the login account, discounts, group
links, referrals and Telegram links with the student. Allowed only for status
`new` **and** no payment/attendance history; otherwise `400` with a message
(`"Faqat qabuldagi (NEW) o'quvchini o'chirish mumkin…"` / `"…to'lov yoki davomat
tarixi bor…"`), unknown id → `404 "O'quvchi topilmadi"`. The front shows the
action only for `new` rows (`useStudentDelete`); the history refusal arrives
only as the toasted backend message. Any other removal is a status change
(`stopped` / `ignored`).

⚠️ `POST /students` fails with `400 "Rol tanlanmagan"` when the organization has
no `student` base role seeded — a backend seeding concern, not a client bug.

```jsonc
// Student list row (verified)
{ "id","firstName","lastName","phone","secondPhone","birthDate","comment",
  "heardAboutUs","preferredTime","preferredDays":["monday"],"studyDays":["monday"],
  "passportSeries","passportNumber","jshshir",
  "monthlyFee":"500000",          // numeric string
  "discountPercent":"10",         // numeric string
  "discountReason","status":"ACTIVE","returnLikelihood",
  "activatedAt","stoppedAt","centerId","subjectId","createdAt",
  "subject":null, "groupIds":[14], "_groupIds":[14], "referrerId":null,
  "discountPeriods":[ { "id","studentId","fromMonth":"2026-01-01",
                        "toMonth":"2026-03-01","percent":15,"reason","createdAt" } ] }
```
- `studyDays` = the days derived from the student's groups (read-only), distinct
  from the wished-for `preferredDays`.
- `_groupIds` is an internal duplicate of `groupIds` — ignore it.
- In discount **periods**, `fromMonth`/`toMonth` come back as full dates
  (`2026-01-01`) although they're sent as `YYYY-MM`. `toMonth` is an
  **exclusive** upper bound.

`GET /students/{id}` adds `user {…}`, `center {…}`, `groups[]` (group entities,
**without** their schedule), `login`. It does **not** include `centerName`, and
its `groups[]` carry no `schedule` — the student card should read those from
`/payments/student/{id}/summary`, which does return both.

#### Student timeline — `GET /students/{id}/timeline` *(2026-10-13, verified live)*

Permission `students.view`. Everything that happened to one student, **newest
first**, in one response (no pagination — the client filters, pages and groups
by day). Payment events come only with `payments.view`, attendance events only
with `attendance.view`; the **backend** drops them, the client does not filter.

```jsonc
{ "items": [
  { "id": "event:4",            // stable key: <source>:<id>
    "type": "transferred",      // StudentTimelineType
    "category": "groups",       // status | groups | payments | attendance | profile
    "occurredAt": "2026-10-13T05:49:48.248Z",  // ISO, or "YYYY-MM-DD" when dateOnly
    "dateOnly": false,
    "actor": { "id": 52, "name": "Lazizbek Isaqov" },   // or null
    "group": null,                                     // { id, name } or null
    "details": { "fromGroupName": "Feruza-2", "toGroupName": "Feruza-1",
                 "transferDate": "2026-10-13", "reason": "…",
                 "carriedOverAmount": 0, "refundedAmount": 0, "remainingDebt": 373846.15 } } ] }
```

| `type` | Source | `details` |
|---|---|---|
| `lead_created`, `created` | `leads`, `students.createdAt` | `fromLead` |
| `activated` | `students.activatedAt` (first activation only) | — |
| `status_changed` | `student_events` (+ current `stoppedAt` for old data, `derived: true`) | `fromStatus`, `toStatus`, `returnLikelihood`, `comment` |
| `group_joined` / `group_left` | `student_group_enrollments` | `reason` (left) |
| `transferred` | `student_events` (actor + sums); older ones from enrollments | see sample |
| `payment_received` | `payment_receipts` (carry-over receipts excluded) | `amount`, `status`, `method`, `checkNo`, `forMonth` (`YYYY-MM`), `paidAt`, `comment`, `confirmedByName`, `confirmedAt` |
| `payment_refunded` | `payments.refundedAmount/refundedAt` | `amount`, `forMonth` |
| `payment_excluded` | `student_events` | `amount`, `lessons`, `comment`, `forMonth`, `newAmountDue` |
| `discount_period` | `student_discount_periods` — **dated by `fromMonth`** (rows are rewritten on every form save) | `percent`, `amount`, `fromMonth`, `toMonth`, `reason` |
| `fee_changed` | `student_base_discounts` | `monthlyFee`, `percent`, `amount`, `fromMonth`, `reason` |
| `referred` | `referrals` | `referrerId`, `referrerName` |
| `telegram_linked` / `telegram_unlinked` | `telegram_parent_links` | `parentName`, `username`, `blocked` |
| `attendance` | `attendance` — only `absent` / `late` / `excused` | `status`, `comment`; `actor` = who marked it |
| `profile_updated` | `student_events` | `fields: string[]` — keys only, **never values** (passport etc.) |

`student_events` (journal) exists only since 2026-10-13: status changes, edits,
transfer authors and exclusions before that date have no entry. Amounts here
are **numbers**, not numeric strings.

### 5.7 Groups (8) + schedule (7) + attendance (4) + lesson plan (4)

| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/groups` | `centerId?, name?, teacherId?, roomId, days[], page?, perPage?` | `{ data, meta }` |
| GET | `/groups/all` | `centerId?, teacherId?` | **bare array** |
| GET | `/groups/{id}` | — | Group |
| POST | `/groups` | `CreateGroupDto` | Group |
| PUT | `/groups/{id}` | `UpdateGroupDto` | Group |
| DELETE | `/groups/{id}` | — | — ⚠️ **400** when the group has payments or attendance — finish it instead |
| PUT | `/groups/change-status/{id}` | `{ status* }` (`new|started|finished`) | Group |
| GET | `/groups/{id}/pauses` | — | `[{ id, groupId, fromDate, toDate, reason, createdAt }]` (newest first) |
| POST | `/groups/{id}/pauses` | `{ fromDate*, toDate*, reason* }` (`YYYY-MM-DD`, inclusive) | pause · **422** on overlap (`fromDate`) or when attendance exists inside the range |
| DELETE | `/groups/{id}/pauses/{pauseId}` | — | `{ success: true }` |
| GET | `/groups/{id}/timeline` | — (`groups.view`) | **bare array**, newest first — see *Group timeline* below |
| GET | `/group/all` | alias | — |

`CreateGroupDto`: `name*, subjectId*, teacherId*, roomId*, monthlyFee*, days*[{day,startTime}],
timezone?, startDate?, endDate?, lessonDurationMinutes?(90), status?, centerId?`

`UpdateGroupDto` also takes **`scheduleEffectiveFrom`** and **`teacherEffectiveFrom`**
(`YYYY-MM-DD`, default today, read only when `days` / `teacherId` really
changed): lessons before that day keep the old schedule (journal, billing,
lateness) and the old teacher keeps the commission for them. The form sends
them only on a real change (2026-09-27). A teacher must be a `teacher`-type
user (422 `teacherId` otherwise).

**`teacherEffectiveFrom` 422s** (backend ba185ef, verified live 2026-10-21):
`{ errors: { teacherEffectiveFrom: "<uz text>" } }` (a string, not an array)
when the day is in the future, or when the replaced teacher's salary for that
month is already paid (*"Feruzaning 2026-09 oyligi berib bo'lingan — almashuv
sanasi 2026-10-01 dan oldin bo'lolmaydi"*). The form shows it verbatim under the
date field (`GroupTeacherFromDate`), which also disables days after today.

#### Group timeline — `GET /groups/{id}/timeline` *(2026-10-21, verified live)*

`[{ date: 'YYYY-MM-DD', type, title, data }]`, newest first; on one day group
events come before student events. `date` is the day the change took effect
(a fee: the month's 1st). `title` is a ready **Uzbek** sentence — the front
builds its own translated title from `data` (names become links) and falls
back to `title` only for an unknown `type`.

| `type` | `data` |
|---|---|
| `group_created`, `group_started`, `group_finished`, `group_end_planned` | `{}` |
| `teacher_assigned`, `teacher_changed` | `teacherId, teacherName, previousTeacherId, previousTeacherName` (names may be `null`) |
| `schedule_set`, `schedule_changed` | `days, previousDays` — `[{ day, startTime: 'HH:mm:ss' }]`, `previousDays: null` on set |
| `fee_set`, `fee_changed` | `monthlyFee, previousMonthlyFee` (numbers; `null` on set) |
| `pause`, `lesson_moved` | `fromDate, toDate, reason, createdByName` |
| `student_joined`, `student_left` (+ `reason`) | `studentId, studentName` |
| `student_transferred_in`, `student_transferred_out` | `studentId, studentName, groupId, groupName` (the *other* group) |

No category field — the front buckets types itself (`GROUP_TIMELINE_CATEGORY_OF`).
Status and room history are not stored; only pauses and moved lessons know who
made them.

**Paused periods** (`/groups/{id}/pauses`): lessons on those days are not held —
hidden from the journal, no attendance, not billed (`lessonsPlanned` unchanged,
`lessonsBillable` drops, so the fee shrinks by that share). Adding/removing a
pause recalculates the group's payments, fully paid months included.

`UpdateGroupDto` adds **`applyFeeFrom: 'next_month' | 'current_month'`** — a fee
change defaults to taking effect **next month**; `current_month` is only for
correcting a mistake.

```jsonc
// Group list row (verified)
{ "id","name","timezone","startDate","endDate","lessonDurationMinutes",
  "status":"new","startedAt":null,"monthlyFee":"500000","createdAt",
  "center":{…},"subject":{"id","name","createdAt"},
  "teacher":{"id","firstName","lastName","login","phone","role","salary",
             "commissionPercentage","createdAt"},
  "room":{"id","name","createdAt"},
  "schedules":[{"id","day":"monday","startTime":"10:00:00"}],
  "upcomingMonthlyFee":null, "upcomingFeeFromMonth":null }
```
`upcomingMonthlyFee` / `upcomingFeeFromMonth` are set when a fee change is
pending for next month — the list shows "from <date>: <fee>".
`studentsCount` (number, 2026-10-19) — students currently in the group (the
`students_groups_groups` junction, any status — same set as the detail page's
Students tab). Only the paginated `GET /groups` returns it, not `/groups/all*`.

Changing `endDate` recalculates the group's status **and its open payments**.
Starting a group requires `endDate` and `roomId`; missing ones come back as a
**422 with field errors**, which the UI maps onto the edit form.

**Schedule (`/group-schedule`)**
| Method | Path | Body / Params | Response |
|---|---|---|---|
| GET | `/group-schedule/board` | `centerId?` | `{ rooms[], lessons[] }` |
| POST | `/group-schedule/conflicts` | `{ days*[], roomId?, teacherId?, lessonDurationMinutes?, excludeGroupId? }` | conflicts[] |
| GET/POST/PUT/DELETE | `/group-schedule[/{id}]` | CRUD | — |

```jsonc
// board (verified)
{ "rooms":[{"id","name"}],
  "lessons":[{ "groupId","groupName","groupStatus","day":"monday",
               "startTime":"10:00","endTime":"11:30","durationMinutes":90,
               "roomId","roomName","teacherId","teacherName",
               "subjectId","subjectName" }] }
```
The board returns the **whole week** for all unfinished groups; the client
filters by day. Teachers see the full board too (room availability is shared).
`conflicts` returns facts only (`reason: 'room' | 'teacher'`, the blocking group
and its times) — the message is composed client-side for translation.

**Busy is a warning, not a wall (2026-10-26).** `POST/PUT /groups` still 422s a
room/teacher clash (`errors.roomId` / `errors.teacherId`, "… band: …") unless the
body carries **`allowScheduleConflicts: true`**. The form shows the live
`conflicts` result as a warning with a "save anyway" checkbox and sends the flag
only when it is ticked (a new check result clears the tick). Needed for two
teachers swapping groups: the first save always collides with the other teacher's
still-unchanged group. The backend logs every overridden clash.

#### Backdating — start date in the past *(2026-10-30, verified live)*

Money follows **dates, not status**: `billable = [group.startDate..endDate] ∩
membership window (joinedAt…leftAt) ∩ from activatedAt`. A group entered late
needs its real start date AND its members' join dates moved back.

| Method | Path | Body | Notes |
|---|---|---|---|
| `PUT` | `/groups/change-status/{id}` | `{ status: 'started', startDate?, backdateStudentIds?[] }` | `startDate` ≤ today, ≤ `endDate`, ≥ 24 months back; omitted ids → all candidates, `[]` → none |
| `PUT` | `/groups/{id}` | `{ …, startDate, backdateStudentIds?[] }` | edit; omitted ids → **none** |
| `POST` | `/groups/{id}/start-date/preview` | `{ startDate, backdateStudentIds?[] }` | writes nothing; perm `groups.changeStatus` OR `groups.update` |

Preview response (`GroupStartPreview`):
```json
{ "startDate": "2026-10-05", "prevStartDate": "2026-10-30", "attendanceBefore": 0,
  "candidates": [{ "studentId": 1120, "fullName": "Aziz Karimov", "status": "ACTIVE", "joinedAt": "2026-10-30" }],
  "rows": [{ "studentId": 1120, "studentName": "Aziz Karimov", "groupId": 213, "groupName": "UI-Demo guruh",
             "forMonth": "2026-10-01", "isNew": false, "currentDue": 46153.85, "newDue": 553846.15,
             "amountPaid": 0, "refund": 0 }],
  "totals": { "debtIncrease": 507692.3, "debtDecrease": 0, "refund": 0 },
  "paidSalaryMonths": [{ "teacherId": 49, "teacherName": "Ustoz Test266227", "forMonth": "2026-10-01" }] }
```
- `candidates` — open membership starting after the new date, the only window in
  this group, **never transferred-in** (their date came from the transfer).
- `attendanceBefore > 0` → applying answers 422 `errors.startDate`; the dialog
  disables Confirm.
- No date before the organization opened: `GET /organizations/branding` now
  returns `openedOn` (`YYYY-MM-DD`); every backdating picker uses it as `minDate`
  (`useBrandingStore().openedOn`), the backend answers 422 on the field otherwise.
- Applying re-bills `[min(old,new) month .. latest affected month]` with force
  (PAID rows too: fewer lessons → `refundedAmount`, more → debt). A month whose
  teacher salary is paid stays frozen; late money becomes carryover.
- UI: `GroupStartDialog` (NEW → STARTED, and the edit form when `startDate`
  changed) + shared `BackdateImpact`.

#### Finish a group *(2026-10-30, verified live)*
`POST /groups/{id}/finish` `{ endDate, targetGroupId?, studentIds?, reason? }` →
`{ transferred, finishedStudents, transferDate, … }`. `endDate` = last lesson day
(not future); ticked students move from the next day; a NEW target is started;
the rest finish with the group. UI: `GroupFinishDialog` — opened by STARTED →
FINISHED in the list and by "Guruhni yakunlash" on the detail page; "Yangi guruh
yaratish" opens `GroupFormModal` with `template` (prefilled from this group,
start = day after `endDate`).

#### Former groups & members *(2026-10-30, verified live)*
- `GET /groups?status=new,started` (default in the list) / `status=finished` —
  closed groups live under "Tugagan / yopilgan" (`GroupListScope`).
- Former students show `debt` (to collect, pending taken off) and `pending`;
  "To'lov qabul qilish" (`payments.create`) opens `GroupMemberPayModal` →
  `PUT /payments/pay-debt/student/{id}` with `groupId` (only this group's months).
- `GET /groups/{id}/members` → `GroupMember[]` (everyone who ever studied there:
  `joinedAt`, `leftAt`, `transferredToGroupName`, `isCurrent`, `debt` — null
  without `payments.view`). The Students tab lists the former ones below the table.
- `GET /students/{id}/attendance` → `{ groups, items }` — every mark across all
  groups, transferred-out and finished ones too (student card, `attendance.view`).

**Attendance (`/groups/{groupId}/attendance`)**
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `…/lesson-dates` | `mode(last|range), count?, from?, to?` | `LessonDatesViewDto` ✅ *(only schema'd response in the spec)* |
| POST | `…/submit` | `{ lessonDate*, items*[{studentId,status,comment?}] }` | attendance rows |
| POST | `…/reschedule` | `{ toDate*, fromDate?, reason? }` | — |
| GET | `…` (report) | `from*, to*` | attendance rows |

```jsonc
// lesson-dates (verified)
{ "timezone":"Asia/Tashkent", "today":"2026-09-23",
  "students":[{"id","firstName","lastName","joinedAt":"2026-09-01","leftAt":null}],
  "lessonDates":["2026-09-14","2026-09-16",…],
  "overridesByDate":{ "2026-09-16":{"type":"cancelled","movedTo":"2026-09-18","reason":"…"},
                      "2026-09-18":{"type":"extra","movedFrom":"2026-09-16","reason":"…"} },
  "attendanceByDate":{ "2026-09-14":{"exists":false,"rows":[]} } }
```
Rules that the UI must honour:
- Lesson dates come from **schedule + group start/end + timezone**, never from
  attendance rows. `exists: false` is normal.
- **`joinedAt` / `leftAt` define each student's membership window.** Cells before
  `joinedAt` or on/after `leftAt` (exclusive) are not editable and show "—".
- Status values: `present | absent | late | excused`. **`comment` is required
  when status is `excused`** — the backend returns 400 otherwise.
- Submitting is a bulk upsert keyed by `(groupId, studentId, lessonDate)`.
  Teachers may submit for today or any past date **in the current month**;
  admins may override any past date.
- Reschedule marks a scheduled date `cancelled` and adds an `extra` lesson on
  `toDate`; `toDate` must not already be a scheduled lesson date.

**Lesson plan (`/groups/{groupId}/plan`)**
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `…/plan` | — | `{ group, syllabus, timezone, today, totalLessons, horizonDate, lessons[] }` |
| PUT | `…/plan/syllabus` | `{ syllabusId: number\|null }` | plan |
| PUT | `…/plan/lessons/{lessonNumber}/topics` | `{ topicIds*[] }` | plan |
| POST | `…/plan/distribute` | `{ totalLessons?, instructions? }` | plan (AI) |

```jsonc
{ "group":{"id","name","status","startDate","endDate","subject":{"id","name"}},
  "syllabus":null, "timezone","today","totalLessons":39,"horizonDate":"2026-11-30",
  "lessons":[{"lessonNumber":1,"date":"2026-09-01","isPast":true,"isToday":false,"topics":[]}] }
```
Attaching a different syllabus **clears the previous topic assignments**.
`distribute` replaces the whole plan (hand edits afterwards are fine).

### 5.7.2 Holidays (2026-09-27)

| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/holidays` | `centerId?` ⊕, `year?` | `[{ id, centerId, fromDate, toDate, name, createdAt }]` — center's + org-wide (`centerId: null`) |
| POST | `/holidays` | `{ fromDate*, toDate*, name*, centerId? }` (`null` = whole org; non-admin pinned to own center) | holiday · **422** when attendance exists on those days |
| PUT | `/holidays/{id}` | same body as POST (full form) | holiday · **422** only for *newly* covered days with attendance · 404 when non-admin edits an org-wide / other center's one |
| DELETE | `/holidays/{id}` | — | `{ success: true }` |

No lessons on holidays in any group; the monthly fee does **not** change (holiday
lessons leave both planned and billable counts). The journal response
(`lesson-dates`) carries `holidays: [{ fromDate, toDate, name }]` for the range.

Payments list rows: `discountAmountApplied` — a fixed discount not tied to a
subject is taken **once** per student per month, on the main group's row only
(0 on the others). Student summary months carry `discountPercent` / `discountAmount`.
**Since 2026-11-30 a fixed (so'm) discount is prorated like the percent one:**
`amountDue = max(0, fee × (1 − percent/100) − amount) × billable / planned − manualExcluded`
(before, a part month dropped it entirely). `discountAmountApplied` (list, `GET /payments/{id}`)
and summary `discountAmount` are the share actually taken off the row
(`amount × billable / planned`); `discountAmountMonthly` (list, `GET /payments/{id}`) is the
configured monthly value. Summary `fullAmount` is the discounted full month, so
`fullAmount × billable / planned = amountDue` — the struck-through figure and the label
come from the same formula as the debt.
`PUT /users/{id}`: a changed `salary` / `commissionPercentage` applies from the
current month; earlier months keep the old values.

### 5.7.1 Absences — reception call list (2026-09-27)

| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/attendance/absences` | `centerId?` ⊕, `from?, to?` (`YYYY-MM-DD`), `groupId?, teacherId?, status?` (`absent`\|`excused`), `followedUp?` (bool), `search?` (name/phone), `page, perPage` (≤100) | `{ data, meta, summary }` |
| PUT | `/attendance/absences/{id}/follow-up` | `{ note* }` — empty string clears the mark | `{ id, followUpNote, followedUpAt }` |

Row (verified live):
```jsonc
{ "id": 58, "lessonDate": "2026-09-06", "status": "absent",
  "comment": "…teacher's journal note…",
  "followUpNote": null, "followedUpAt": null, "followedUpBy": null | { id, firstName, lastName },
  "student": { "id", "firstName", "lastName", "phone", "secondPhone" },
  "group": { "id", "name" }, "teacher": { "id", "firstName", "lastName" } | null,
  "absencesInRange": 3 }        // misses of this student in this group in the range
// summary: { absent, excused, notFollowedUp } — ignores status/followedUp filters
```
A teacher sees only their own groups.

### 5.7.3 Audit log — harakatlar jurnali (2026-11-28, verified live)

Every data-changing request (POST/PUT/PATCH/DELETE) is written by a global
backend interceptor; logins/logouts too. Organization-wide — **no `centerId`**.
Previews and `/group-schedule/conflicts` are not logged; 401/403 never reach it.

| Method | Path | Params | Response |
|---|---|---|---|
| GET | `/audit-logs` | `page, perPage` (≤100, default 30), `fromDate?, toDate?` (`YYYY-MM-DD`, inclusive), `actorId?`, `module?` (`AuditModule`), `action?` (`action`\|`update`\|`delete`\|`login`\|`logout`), `success?` (bool), `search?` (url / summary ILIKE, exact `entityId`) | `{ data, meta }` |
| GET | `/audit-logs/{id}` | — | row + `handler, params, query, body, userAgent, centerId` |

Row (verified live):
```jsonc
{ "id": 5, "createdAt": "2026-11-28T17:29:19.577Z",
  "actor": { "id", "firstName", "lastName", "role" } | null,   // null — deleted user
  "module": "holidays", "action": "action", "method": "POST",
  "path": "/holidays", "url": "/holidays",
  "summary": "Bayram kunini qo'shish" | null,                 // Swagger @ApiOperation
  "entityId": "1" | null,         // route :id, or the created row's id
  "statusCode": 201, "success": true, "errorMessage": null | "Validation Failed: {…}",
  "ip": "127.0.0.1", "durationMs": 58 }
// detail.body: request body; password/token/passport/jshshir → "[hidden]",
// data: URLs → "[file N KB]", long strings/arrays truncated.
```

### 5.8 Payments (18) — the largest surface

| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/payments` | `centerId?, page?, perPage?, status?, forMonth?, overdueOnly?, studentId?, groupId?, teacherId?, dateFrom?, dateTo?, search?` | `{ data, meta }` |
| GET | `/payments/export` | same filters, **no pagination** | **.xlsx blob** — one sheet per month: №, Ism Familiya, (O'qituvchi — only without `teacherId`), Narxi, Cheg, Berdi, Qarz, T-sana, Kv-ya, Imzo ("Reestr" on state-registry rows) |
| GET | `/payments/{id}` | — | Payment |
| PUT | `/payments/{id}` | `{ plannedStudyUntilDate? }` | Payment |
| PUT | `/payments/mark-as-paid/{id}` | `{ comment?, paymentMethod?, paidAt? }` | `{ receipt, payment, pending, check }` |
| PUT | `/payments/pay-partial/{id}` | `{ amount*, comment?, paymentMethod?, paidAt? }` | `{ receipt, payment, pending, check }` |
| PUT | `/payments/calculate/{id}` | `{ plannedStudyUntilDate* }` | calculation (preview only) |
| PUT | `/payments/preview-exclusion/{id}` | `{ excludeLessons?, excludeAmount? }` | preview (not saved) |
| PUT | `/payments/apply-exclusion/{id}` | `{ excludeLessons?, excludeAmount?, comment }` | saved |
| GET | `/payments/{paymentId}/receipts` | — | `{ data: Check[] }` |
| GET | `/payments/receipt/{receiptId}/check` | — | Check |
| GET | `/payments/pending-receipts` | `centerId?, page?, perPage?, dateFrom?, dateTo?, search?` | `{ data, meta(+totalAmount) }` |
| GET | `/payments/receipts-stats` | `centerId?, dateFrom?, dateTo?, search?` | stats |
| PUT | `/payments/confirm-receipt/{id}` | — | — |
| PUT | `/payments/reject-receipt/{id}` | — | — |
| PUT | `/payments/confirm-receipts` | `{ receiptIds?[] \| all*, centerId?, dateFrom?, dateTo?, search? }` | bulk result |
| PUT | `/payments/pay-debt/student/{studentId}` | `{ amount?, comment?, paymentMethod?, paidAt? }` | summary + `checks[]` |
| PUT | `/payments/refund-credit/student/{studentId}` | `{ amount? }` (omitted → whole credit) | `{ refunded, creditLeft }` — "Pulni qaytardim"; the ONLY way `refundedAmount` is written |
| GET | `/payments/pending-receipts/by-staff` | `centerId?, dateFrom?, dateTo?, search?` | `{ staff[{ userId, firstName, lastName, isActive, count, amount, oldestAt, receipts[{ id, amount, checkNo, receivedAt, student, group, forMonth }] }], totalAmount, totalCount }` — unconfirmed money per cashier, biggest first |
| GET | `/payments/student/{studentId}/summary` | — | `{ student, totals, months[] }` |

**Paid-money rule (2026-12-05, backend `payments/paid-money.ts`).** A receipt
counts as paid the moment reception writes it: the row's stored `amountPaid` and
`status` change at once (`pending` money included). Confirming is internal
control only — it changes no student money; rejecting takes the money back (and any
transfer receipt made from it). Teacher commission still counts **confirmed money only**:
confirming adds it to that month's teacher pay. Overpayment is never refunded automatically: it
becomes `creditAmount` and moves to the student's other open debts oldest-first.
To keep the screens unchanged, every **view** response splits the paid money:
`amountPaid` = confirmed part, `pendingAmount` = unconfirmed part (≤ paid),
`receivedAmount` = both, `remainingAmount` = `amountDue − amountPaid` (till debt),
`payableNow` = the real debt. A fully handed-in month is `status: paid` with
`hasPendingReceipt: true` — show "To'langan" plus the "tasdiq kutilmoqda" chip.

`search` (all four receipts endpoints, same filter): student first/last name in either order, group name, or phone digits (≥ 3). `confirm-receipts` applies it only with `all: true`.

`GET /payments` runs **`ensurePayments`** first: missing monthly rows are created
for ACTIVE students and their groups before the list is returned.

```jsonc
// Payment row (verified)
{ "id","studentId","groupId",
  "amountDue":"138461.54","amountPaid":"0.00",       // numeric strings
  "refundedAmount":0,"refundedAt":null,"transferredOutAmount":"0.00",
  "dueDate":"2026-09-10","hardDueDate":"2026-09-15",
  "lessonsPlanned":13,"lessonsBillable":4,"lessonsExcused":0,
  "manualExcludedAmount":"0.00","manualExcludedLessons":null,"manualExcludedReason":null,
  "plannedStudyUntilDate":null,"invoiceNo":null,
  "status":"unpaid","forMonth":"2026-09-01","createdAt",
  "student":{…},"group":{…,"teacher":{…}},
  // computed (real numbers):
  "isOverdue":false,"remainingAmount":138461.54,"receivedAmount":0,
  "payableNow":138461.54,"pendingAmount":0,
  "hasPendingReceipt":false,"pendingReceiptsCount":0,
  "discountPercentApplied":10,
  "discountBreakdown":[{"percent":10,"reason":"Base: aka"}] }
```

**The three money figures (must not be confused):**
| Field | Meaning |
|---|---|
| `amountPaid` | Confirmed by an admin — money in the till |
| `pendingAmount` | Taken by reception, awaiting confirmation — on that employee |
| `receivedAmount` | `amountPaid + pendingAmount` — what the student actually handed over |
| `cashDebt` | **Cash-desk debt ("Kassa qarzi")** = sum of this row's unconfirmed (`pending`) receipts, not capped by `amountPaid` (part may sit in `creditAmount`). List rows and `summary.months[]` (2026-12-17) |
| `remainingAmount` / summary `remaining` | Legacy `amountDue − amountPaid` = `payableNow + pending` — **not** the cash debt, do not display as such |
| `payableNow` | `amountDue − receivedAmount` — **what to still collect from the student** ⭐ |

Collection screens must use **`payableNow`**, never `remainingAmount`. All of these come
from one backend function (`paymentMoneyView`, `payments/paid-money.ts`); the front only shows them.

```jsonc
// pay-partial / mark-as-paid response (verified)
{ "receipt":{ "paymentId","amount","invoiceNo","installmentIndex",
              "checkNo":"1-A","transactionNo":"TRX-20260923-000049",
              "balanceBefore","balanceAfter","paidAt","receivedById","receivedAt",
              "confirmedById","confirmedAt","status":"confirmed",
              "paymentMethod":"cash","comment",
              "receiverCommissionPercentSnapshot","receiverCommissionAmountSnapshot",
              "transferFromPaymentId","id","createdAt" },
  "payment":{…},
  "pending":false,        // true when the payer was reception → awaits confirmation
  "check":{…} }           // print this immediately
```

```jsonc
// Check (also each element of /payments/{id}/receipts and /receipt/{id}/check)
{ "receiptId","checkNo":"1-A","transactionNo":"TRX-20260923-000049",
  "invoiceNo","installmentIndex","status":"confirmed",
  "student":{"id","firstName","lastName","fullName","phone"},
  "group":{"id","name"}, "teacher":{"id","fullName"},
  "forMonth":"2026-09","amount","balanceBefore","balanceAfter",
  "paymentMethod":"cash","paidAt","receivedAt","createdAt",
  "receivedBy":{"id","fullName"},"comment" }
```
`checkNo` grows per installment: `1`, `1-A`, `1-A-B`… `GET /payments/{id}/receipts`
returns **`{ data: [...] }`** ascending by `receivedAt`, including rejected ones —
one request powers both the history table and reprinting.

```jsonc
// preview-exclusion (verified)
{ "paymentId","forMonth","lessonsPlanned","lessonsBillable","perLessonAmount",
  "baseAmountDue","currentAmountDue","amountPaid",
  "excludeLessons","excludedAmount","newAmountDue","newRemaining" }

// calculate (verified)
{ "paymentId","studentId","studentName","forMonth","plannedStudyUntilDate",
  "lessonsPlanned","lessonsBillable","lessonsExcused","discountPercent",
  "amountDue","currentAmountDue","currentAmountPaid","pendingAmount",
  "totalPaid","remainingAmount","difference" }

// receipts-stats (verified)
{ "confirmed":{"count","amount"}, "pending":{…}, "rejected":{…}, "total":{…} }
// total = confirmed + pending (rejected money never reached the till)
```
`apply-exclusion` **requires `comment`** whenever `excludeLessons` or
`excludeAmount` is sent. `excludeAmount` wins if both are given. Apply it
**before** taking the payment, so the reduced `amountDue` is what gets paid.

```jsonc
// /payments/student/{studentId}/summary (verified)
{ "student":{ …student fields…, "centerId","centerName","subject",
              "groups":[{"id","name","monthlyFee","days":["monday"],
                         "schedule":[{"day","startTime":"10:00:00"}]}] },
  "totals":{"totalDue","totalPaid","totalDebt","totalPending","totalReceived","payableNow"},
  "months":[{ "paymentId","forMonth":"2026-09","groupId","groupName",
              "amountDue","amountPaid","pendingAmount","receivedAmount",
              "remaining","payableNow","status",
              "lessonsPlanned","lessonsBillable","lessonsExcused","effectiveBillable",
              "fullAmount","perLessonAmount","isProrated",
              "manualExcludedAmount","manualExcludedLessons","manualExcludedReason" }] }
```
Months are ordered **newest → oldest**; all values are real numbers here.
`pay-debt` spreads one amount over open months **oldest → newest** and returns
the updated summary plus **one check per month** in `checks[]`.

**Confirm-receipts (bulk)** takes either `receiptIds[]` **or** `all: true` (+ the
same filters). `all` is mandatory when `receiptIds` is absent, to prevent an
accidental confirm-everything. One failure doesn't stop the rest; the response
reports `requested, confirmedCount, confirmedAmount, skippedCount, failedCount,
confirmed[], skipped[], failed[]`.

**Who auto-confirms:** admin/super_admin payments are confirmed immediately;
reception/manager payments create a **pending** receipt for an admin to confirm.

### 5.8.1 Recalculate — "Yangilash" (2026-11-28)

`GET /payments` no longer recalculates anything on open (that made the page slow).
| Method | Path | Params | Response |
|---|---|---|---|
| POST | `/payments/recalculate` | `centerId?` ⊕ (admin; others pinned to own center) | `{ created, updated, deleted, durationMs }` |

`payments.recalculate`. Creates missing rows and recalculates open rows of the last
3 months; the backend also does this nightly (00:10). The page reloads the list after.

### 5.9 Expenses (5)
| Method | Path | Params / Body |
|---|---|---|
| GET | `/expenses` | `page?, perPage?, forMonth?, centerId?, search?` |
| GET | `/expenses/{id}` | — |
| POST | `/expenses` | `{ name*, amount*, centerId?, description?, forMonth? }` |
| PUT | `/expenses/{id}` | same, all optional |
| DELETE | `/expenses/{id}` | — |

`forMonth` defaults to the current month.

### 5.10 Payroll — staff salaries (4)
| Method | Path | Params / Body |
|---|---|---|
| GET | `/staff-salaries` | `forMonth?(YYYY-MM), centerId?` → **bare array** |
| PUT | `/staff-salaries/pay/{id}` | `{ amount*, comment?, deduction? }` |
| GET | `/staff-salaries/details` | `userId*, forMonth*(YYYY-MM)` → `SalaryDetails` (404 if no row) · `payroll.view` |
| GET | `/staff-salaries/{id}/details` | — → `SalaryDetails` · `payroll.view` |

The list **ensures** rows exist for the requested month (never empty when staff
exist). **Future months are rejected.**

`forMonth` is the **work month** (backend migration `…053`, 2026-09): the June
salary sits under June even though it is paid in July. The current month is open
and grows as students pay; a month marked `paid` is frozen — money that arrives
later for it goes to the next unpaid month as `earningCarryOverCommission`.
`earningForMonth` now always equals `forMonth` (kept for older clients).

`deduction`: `{ amount*, reason*, type?: 'late'|'unsettled_payment'|'other' }`.
Send `amount: 0` to record **only** a deduction with no payout.

StaffSalary *(old-project verified)*:
```ts
{ id, userId, forMonth, baseSalary, paidAmount, status: 'paid'|'unpaid'|'partial',
  paidAt, comment, createdAt, user: StaffUser, paymentHistory?: [{id,amount,comment,paidAt,paidBy}],
  // teachers only:
  earningForMonth?, earningBaseSalarySnapshot?, earningCommissionAmount?,
  earningCarryOverCommission?, earningTotalEarning?,
  // deductions:
  deductionAmount?, netSalary?, remaining?, deductionOutstanding? }
```
`remaining` already accounts for the deduction — prefer it over recomputing.

**Advances & bonuses (2026-11-11, backend contract):** rows also carry
`bonusAmount`, `advanceAmount` (the advance part of `deductionAmount`),
`fineAmount` (= deductionAmount − advanceAmount), `earnedAmount`
(base + bonus − fines), `advanceOutstanding` (advances not yet withheld).
`netSalary` = base + bonus − deductionAmount; `remaining` = netSalary − paidAmount;
`deductionOutstanding` now counts **fines only**. The table shows bonus (+) under
the total and fine / advance (−) separately in the deduction cell
(`utils/payroll-salary.ts → getFine/getAdvance`).

**Owner-readable payroll (2026-11-28, backend migration `…077`):**
- **An advance stays in the month it was given for** (in full, even above the
  salary) — never moved on its own. Rows carry `overAmount` (advance + fines +
  cash above the salary); the owner moves the excess with `POST /staff/advances/carry
  { userId, forMonth:'YYYY-MM' }` → `{ moved, toMonth }` (`payroll.pay`). Fines still
  fill months oldest → newest.
- `GET /staff-salaries/forecast?userId=&forMonth=YYYY-MM` → `SalaryForecast` (shared
  interface): per group due / paid / pending / unpaid, `shares`, `estimate`,
  `advanceGiven`, `overAmount`. Rows (teachers) carry `forecast{pendingShare,
  unpaidShare, estimate}`; details carry the full `forecast`. Shown by
  `shared/components/staff-extras/SalaryForecastCard` (advance dialog, staff page).
- List rows (teachers) also carry `earningCommissionGross` (full share before
  transfers), `transfersOut[]` / `transfersIn[]` — `SalaryTransfer
  { id, amount, fromMonth, toMonth|null, student{id,name}|null, group{id,name}|null,
  paidAt, confirmedAt }` (a late payment's share moved to another salary).
- `SalaryDetails`: `{ id, userId, forMonth, status, user{…,roleName}, monthOpen,
  closed, fixedSalary, commission{percent, groups[{groupId,groupName,paid,share}],
  total}|null, transfers{out,in}, bonuses[], fines[], advances[{id,type,amount,
  reason,forMonth,createdAt,createdBy,thisMonth,allocations[{month,amount}],
  notWithheld}], payments[], advanceDebt, totals{calculated,advance,fines,paid,
  remaining} }`.
- `POST /staff/advances` answer includes `allocations[{month,amount}]` and
  `monthOver` — the dialog warns when the month's advances exceed the salary.
- UI: columns calculated / expected / this month's advance / fine / cash given / remaining; status is
  derived from money (`getDisplayStatus`: unpaid, partial, paid, closed by advance);
  row click and 👁 → `/payroll/:userId/:month` (`SalaryDetailsView`).

### 5.11 Staff performance (5)
| Method | Path | Params / Body |
|---|---|---|
| GET | `/staff/me/overview` | `forMonth?` |
| GET | `/staff/{userId}/overview` | `forMonth?` |
| GET | `/staff/{userId}/deductions` | — → **bare array** |
| POST | `/staff/deductions` | `{ userId*, amount*, reason*, forMonth?, type? }` |
| DELETE | `/staff/deductions/{id}` | — (404 for an advance) |
| POST | `/staff/advances` | `{ userId*, amount*, forMonth?(YYYY-MM, ≤ next month), comment? }` → deduction row, `type:'advance'` · `payroll.pay` |
| DELETE | `/staff/advances/{id}` | — → `{ success: true }` · `payroll.pay` |
| PATCH | `/staff/advances/{id}` | `{ amount?, forMonth?(≤ next month, checked only if changed), comment? }` → updated deduction row. Advance is un-applied from every salary and withheld again (FIFO) from the new month on; `paidAmount` untouched · `payroll.pay` |
| POST | `/staff/bonuses` | `{ userId*, amount*, forMonth?(YYYY-MM, ≤ current), reason* }` → `{ id,userId,amount,reason,forMonth:'YYYY-MM-01',createdAt,createdBy }` · `payroll.pay` |
| DELETE | `/staff/bonuses/{id}` | — → `{ success: true }`; 400 once paid out · `payroll.pay` |
| PATCH | `/staff/bonuses/{id}` | `{ amount?, forMonth?(≤ current), reason? }` → bonus row; old and new month salaries re-synced; 400 if lowering/moving a bonus already paid out · `payroll.pay` |
| GET | `/staff/{userId}/bonuses` | — → **bare array** · `staffPerformance.view` |

`POST /staff/deductions` rejects `type:'advance'` (400) — fines and advances are
separate. An advance is money handed out now and withheld (FIFO, like a fine) from
the chosen work month's salary and the following ones; a bonus is added to the
chosen month's salary. Front: `staff/api/staff-pay-extras.api.ts`.
Overview (2026-11-11): `deductions` holds **fines only**; new `advances` (deduction
rows, `type:'advance'`) and `bonuses` arrays (all months, newest first);
`summary` gains `advanceThisMonth`, `advanceOutstanding`, `bonusThisMonth`;
`salary` gains `bonusAmount`, `advanceAmount`, `fineAmount`, `earnedAmount`.

```jsonc
// overview (verified, top level)
{ "user":{ "id","firstName","lastName","phone","login","role","roleName",
           "centerId","centerName","salary","commissionPercentage","createdAt" },
  "forMonth":"2026-09-01",
  "summary":{ "expectedDays","attendedDays","missedDays","lateDays",
              "totalLateMinutes","flaggedDays",
              "unsettledCount","unsettledAmount","rejectedCount","rejectedAmount",
              "deductionThisMonth","deductionOutstanding" },
  "months":[…], "lateRecords":[…], "attendanceRecords":[…],
  "unsettledReceipts":[…], "deductions":[…], "salary":null,
  "groups":[ { "id":195, "name":"1B", "status":"started", "subject":"Koreys tili",
               "room":"3-xona", "studentsCount":9, "startDate":"2026-07-02",
               "endDate":null,
               "schedules":[ { "day":"tuesday", "startTime":"14:00" } ] } ] }
```
`groups` (2026-10-19, verified against the DB) — only for `user.role = teacher`:
the groups they teach that are not `finished`, `started` first, then by name;
`schedules` are in week order, `startTime` is `HH:mm`; `studentsCount` counts
current members. Every other role gets `[]`. The page shows them in the
"Guruhlari" table (`StaffGroupsCard`); a name links to `/groups/:id` only with
`groups.view`.
Element shapes of `months` / `deductions` / `unsettledReceipts` / `salary` are in
the old project's `staff.types.ts` *(old-project verified)*. A deduction larger
than one month's salary carries over automatically to later months. A deduction
already applied to a **paid** salary cannot be removed.

### 5.12 Staff attendance (8)
| Method | Path | Params / Body |
|---|---|---|
| POST | `/staff-attendance/check-in` | `{ latitude?, longitude?, accuracyMeters?, deviceId? }` |
| GET | `/staff-attendance/me/today` | — |
| GET | `/staff-attendance/me` | paging + `from,to,confidence,onlyFlagged,onlyLate,centerId,userId` |
| GET | `/staff-attendance` | same filters |
| GET | `/staff-attendance/report` | `from*, to*, centerId?` |
| POST | `/staff-attendance/manual` | `{ userId*, workDate*, checkInTime*(HH:mm), note? }` |
| POST | `/staff-attendance/{id}/confirm` | — |
| DELETE | `/staff-attendance/{id}` | — |

```jsonc
// me/today (verified)
{ "date":"2026-09-23","checkedIn":false,"attendance":null,
  "firstLessonAt":null,"lessonsToday":0,"centerConfigured":false }
// report (verified)
{ "from","to","centerNotConfigured":false,
  "rows":[{ "user":{id,firstName,lastName,role},
            "expectedDays","attendedDays","missedDays","lateDays",
            "totalLateMinutes","flaggedDays" }] }
```
Check-in is allowed for base roles **teacher** and **reception** only (others → 403); reception sees the button in the header (`AppCheckInButton`), teachers on `/today`; reception has no lessons, so `lateMinutes` stays 0 and no `no_lesson_today` flag. Check-in is **one record per day** — pressing again returns the existing one with
`alreadyCheckedIn: true`. Geo/device data is optional; omitting it only lowers
`confidence` (`high|medium|low`) and adds `flags`
(`no_geo, low_gps_accuracy, far_from_center, ip_mismatch, center_not_configured,
shared_device, no_lesson_today`). Nothing is ever blocked. Manual records are
`source: 'manual'` and stay visibly unverified. Row shape:
`staffAttendance.types.ts` *(old-project verified)*.

### 5.13 Subjects (5) & Rooms (5)
| Method | Path | Params / Body |
|---|---|---|
| GET | `/subjects` | `centerId, name, page, perPage` → `{ data, meta }` |
| POST/PUT | `/subjects[/{id}]` | `{ name*, centerId* }` |
| GET | `/subjects/{id}` · DELETE | — |
| GET | `/rooms` | `centerId?, name?` → `{ data, meta:{ total } }` ⚠️ |
| POST/PUT | `/rooms[/{id}]` | `{ name*, centerId* }` |
| GET | `/rooms/{id}` · DELETE | — |

Both return `{ id, name, center: {…}, createdAt }` on create/update.

### 5.14 Statistics (1)
`GET /statistics/dashboard` — `centerId?, fromMonth?, toMonth?` (YYYY-MM).

```jsonc
// verified
{ "centerId":null,"fromMonth":"2026-09","toMonth":"2026-09",
  "payments":{ "statusEnum":{"PAID":"paid","UNPAID":"unpaid","PARTIAL":"partial"},
               "amountDue","amountPaid","refundedAmount","remainingAmount",
               "totalCount","paidCount","partialCount","unpaidCount" },
  "paymentsByMethod":[],
  "expenses":{"totalAmount","totalCount"},
  "payroll":{ "statusEnum":{…},"amountDue","amountPaid","remainingAmount",
              "totalCount","paidCount","partialCount","unpaidCount" },
  "students":{"totalCount","activeCount","addedCount","stoppedCount"},
  "netCashflow":0,
  "byMonth":[ { "month":"2026-08",
                "payments":{"amountDue","amountPaid","remainingAmount","refundedAmount"},
                "expenses":{"totalAmount"},
                "payroll":{"amountDue","amountPaid","remainingAmount"},
                "netCashflow" } ] }
```
- **Both `fromMonth` and `toMonth` are inclusive.** `09 → 10` is two months, so
  the dashboard defaults to a single month (`current → current`).
- `payments.amountDue` is what was **charged** for the period, not debt — the debt
  is `remainingAmount`. The UI labels it "Hisoblangan / Начислено".
- `byMonth` (added 2026-09-26) is the real monthly series: one row per month of the
  range, zero-filled, built from the same scoped queries — the totals above are its
  sum. Payroll's month is the **pay** month (salary for the previous month's work).
  `paymentsByMethod` is still range-level only.

### 5.15 Leads (6)
| Method | Path | Params / Body |
|---|---|---|
| GET | `/leads` | `centerId?, name?, phone?, status?, groupId?, followUpDate?, page?, perPage?` |
| POST | `/leads` | `CreateLeadDto` |
| PUT | `/leads/{id}` | `UpdateLeadDto` |
| DELETE | `/leads/{id}` | — |
| PUT | `/leads/change-status/{id}` | `{ status*, reason? }` |
| POST | `/leads/{id}/transfer-to-student` | **`CreateStudentDto`** |

Lead status enum (confirmed in the spec): **`new | converted | discarded | keyinroq`**
— `keyinroq` ("later") really is an Uzbek word in the backend enum.
`followUpDate` accepts the literal `'today'` or `YYYY-MM-DD`.

`CreateLeadDto`: `phone*` plus `firstName?, lastName?, secondPhone?, birthDate?,
monthlyFee?, discountPercent?, discountReason?, comment?, heardAboutUs?,
preferredTime?, preferredDays?[], passportSeries?, passportNumber?, jshshir?,
status?, groupIds?[], centerId?, followUpDate?`

Converting takes the **student** payload, creates the student and marks the lead
`converted`.

### 5.15.1 Job candidates — HR (5) *(2026-10-09, verified live)*
| Method | Path | Params / Body |
|---|---|---|
| GET | `/candidates` | `centerId?, search?, subjectId?, page?, perPage?` (≤100) |
| GET | `/candidates/{id}` | — |
| POST | `/candidates` | `CreateCandidateDto` |
| PUT | `/candidates/{id}` | `UpdateCandidateDto` (partial) |
| DELETE | `/candidates/{id}` | → `{ success: true }` |
| PUT | `/candidates/{id}/status` | `{ status* }` → row *(2026-11-13)* |
| POST | `/candidates/{id}/hire` | `{ login*, password* (≥6), roleId*, firstName?, lastName?, phone?, salary?, commissionPercentage? }` → row *(2026-11-13)* |

2026-11-13 (verified live): `position*` (`teacher|assistant|admin|manager|sales|marketing|accountant|other`)
— subject only for teacher (required → 422 `subjectId`) and assistant, cleared for the rest.
`status` (`new|hired|maybe|rejected`, default `new`) — list filters `status?, position?`.
`hire` creates the employee (needs `users.create` too; taken login/phone → 422), sets
`status=hired, hiredUserId`; a second hire → 400, a status change after it → 422 `status`.
⚠️ The login must be an e-mail: `POST /auth/login` validates `email` with `@IsEmail`.

Body: `lastName*, firstName*, phone*, experience*` (free text), `birthYear*`
(1940…current year), `subjectId?, address?, comment?` (`null`/'' clears),
`centerId` (admin; others are pinned to their own center). A subject from another
center → 422 `subjectId`. Phone is **not** unique. `search` matches first/last
name and phone digits.

Row: `{ id, centerId, firstName, lastName, phone, experience, birthYear, subjectId,
subject: { id, name } | null, position, status, hiredUserId, address, comment, createdAt, updatedAt }`.
`GET /candidates/{id}` and `PUT` return the same row shape (`toView`) — the
candidate card page (`/candidates/:id`, 2026-10-19) reads and edits through them.

### 5.16 Syllabuses + AI (12)
| Method | Path | Params / Body |
|---|---|---|
| GET | `/syllabuses` | `centerId, subjectId, name, page, perPage` |
| GET | `/syllabuses/{id}` | — (topics included) |
| POST | `/syllabuses` | `{ name*, subjectId*, description? }` |
| PUT | `/syllabuses/{id}` | partial |
| DELETE | `/syllabuses/{id}` | — |
| POST | `/syllabuses/{id}/topics` | `{ title*, description?, difficulty?, estimatedLessons?, guide?, lessonOutline?, homework? }` |
| PUT | `/syllabuses/{id}/topics/{topicId}` | partial |
| DELETE | `/syllabuses/{id}/topics/{topicId}` | — |
| PUT | `/syllabuses/{id}/topics/reorder` | `{ topicIds*[] }` |
| POST | `/syllabuses/{id}/topics/{topicId}/generate-content` | `{ audience?, instructions? }` |
| POST | `/syllabuses/ai/chat` | `{ subjectId?, messages*[{role,content}] }` |
| POST | `/syllabuses/ai/save` | `{ subjectId*, name*, description?, topics*[] }` |

`difficulty`: `easy | medium | hard`. Topic content fields (`guide`,
`lessonOutline`, `homework`) are **markdown**.
AI chat returns a discriminated union: `{ type: 'question', message }` or
`{ type: 'plan', message, plan }`. Nothing is saved until `ai/save`.
`generate-content` returns a draft only — the user edits and saves via PUT.

### 5.17 Telegram — parents bot (8)
| Method | Path | Params / Body |
|---|---|---|
| GET | `/telegram/students/{studentId}/link` | — |
| POST | `/telegram/students/{studentId}/link/regenerate` | — |
| DELETE | `/telegram/parents/{linkId}` | — |
| GET | `/telegram/settings` | — |
| PUT | `/telegram/settings` | `{ isEnabled?, notifyPaymentReceived?, notifyPaymentConfirmed?, notifyAbsence?, notifyDebt?, debtReminderDay? }` |
| PUT | `/telegram/bot-token` | `{ botToken* }` |
| DELETE | `/telegram/bot-token` | — |
| POST | `/telegram/debt-reminders/send-now` | — |

```jsonc
// student link (verified)
{ "studentId":29,"botUsername":null,"botConfigured":false,
  "deepLink":null,"qrDataUrl":null,"parents":[] }
// settings (verified)
{ "id","organizationId","botUsername","botTokenUpdatedAt",
  "isEnabled","notifyPaymentReceived","notifyPaymentConfirmed",
  "notifyAbsence","notifyDebt","debtReminderDay","createdAt","updatedAt",
  "botConfigured","botConnected","botTokenMasked" }
```
The QR encodes a **secret token**, not the student id. Regenerating invalidates
the old QR instantly but keeps already-linked parents. Unlinking a parent
deactivates the row (history is kept). The bot token is validated against
Telegram (`getMe`) when set — the username is derived, never typed. The token is
never returned, only `botTokenMasked`. `debtReminderDay` is **1–28**.
`send-now` ignores the `notifyDebt` switch (the button was pressed on purpose).

### 5.17a Statistics by day range (2026-11-16)

All `statistics.view`, `acceptsCenterId: true`. Verified against the live API.

| Endpoint | Params | Response |
|---|---|---|
| `GET /statistics/overview` | `fromDate`, `toDate` (`YYYY-MM-DD`, inclusive; default — current month) | `StatsOverviewResponse`: `income` (confirmed receipts booked to the month they paid FOR — paid in its own month → that day, otherwise the 1st of that month; `byMethod`, `otherMonthAmount/Count`), `pending`, `refunds`, `expenses`, `salaries` (+`salaryAmount`/`advanceAmount`), `balance`, `billing` (months the range touches: due/paid/pending/collectable + counts, `debtorsCount`), `students` (`active` now; `started`/`registered`/`stopped` in range), `billingFromMonth/ToMonth` |
| `GET /statistics/trend` | `months` = 3/6/12/24 | `{ points: [{ month, income, charged, students, started, stopped }] }` — `income` by the month paid for; independent of the page period |
| `GET /statistics/details/:kind` | `kind` ∈ `income\|expenses\|salaries\|students\|debts`; range + `page`, `perPage`, `search`; income `status=confirmed\|pending`; students `kind=active\|started\|registered\|stopped` | `{ fromDate, toDate, data[], meta, summary: { count, amount } }` (income adds row `otherMonth` and `summary.byReceivedMonth: [{ month: 'YYYY-MM', count, amount }]`) — row shapes in `modules/dashboard/interfaces/stats-details.interface.ts` |

Frontend: `/` (statistics) and `/statistics/:kind` (inner pages). The period lives in `?from=&to=` and is carried into the inner page; the trend switch is `?trend=6|12`.

### 5.17b State registry — davlat reestri (2026-11-29)

Reestrdagi o'quvchining oylik to'lovini davlat qoplaydi (integratsiya yo'q). Verified against the local API.

| Endpoint | Body / params | Response |
|---|---|---|
| `GET /registry/settings` ⊕ | — | `{ centers: [{ centerId, name, enabled, flaggedStudents }] }` |
| `PUT /registry/settings` | `{ centerId, enabled }` — SHU OYDAN | `{ centerId, enabled, effectiveFrom, affectedStudents, deferredStudents }` |
| `GET /registry/months` ⊕ | — | `{ enabled, months: [{ forMonth: 'YYYY-MM', students, rows, registryAmount, teacherShare, stateAmount\|null, profit\|null }] }` (newest first, ≤ 24) |
| `GET /registry/month` ⊕ | `forMonth=YYYY-MM` | `{ forMonth, isCurrentMonth, totals, centers[], teachers[], students[] }` — `modules/registry/interfaces/registry.interface.ts` |
| `PUT /registry/state-payments` | `{ centerId, forMonth: 'YYYY-MM', amount\|null, note? }` — `null` deletes; future month → 422 `forMonth` | `{ centerId, forMonth, amount }` |

- Student: `isRegistry` + `registryFrom` (YYYY-MM-DD, any day — past too) on `POST/PUT /students` (needs
  `students.registry`; center off → 422 `isRegistry`). Sent whenever the mark **or its day** changed; a removal
  goes from `registryFrom` too. A mid-month day splits the month by lessons: the student pays the lessons before
  it, the state the rest (`payments.registryLessons`).
- `GET /students/:id/registry-check?from=YYYY-MM-DD` (`students.registry`) → `{ from, paidMonths: [{ forMonth, amount }] }`
  — months since `from` the student already paid for. If any, the front asks; "yes" → `registryIncludePaid: true`
  (the paid money becomes `refundedAmount` — refund or carry over), "no" → the registry starts the month after
  the last paid one (`deferred: true`). `GET /students/:id` returns `registryFrom` (the current mark's day).
  Response then carries `registry: { effectiveFrom: YYYY-MM-DD, deferred }`. Past months are re-billed and the
  teacher's share lands in **that** month's earnings.
- `GET /students`, `GET /students/:id`: `isRegistry`. `GET /payments/student/:id/summary`: profile
  `isRegistry` + `registryThisMonth`; months `isRegistry` + `registryAmount`.
- Payment rows: `isRegistry`, `registryAmount` (decimal string), `registryLessons`. A whole-month registry row is
  `amountDue 0`, `status paid`; a split month keeps the student's own part as `amountDue`. `/registry/month`
  students also carry `registryLessons` (since 2026-12-31 without the lessons marked `absent`/`excused` — the
  state does not pay for them, so `registryAmount` drops too; ordinary students are not affected), `amountDue`, `amountPaid`, `refundedAmount` (paid in a registry month).
- **Approval** (2026-11-29): a saver without `registry.approve` does not change the mark — `POST/PUT /students`
  returns `registryRequest: { id, status: 'pending', isRegistry, fromDate, includePaidMonths, requestedBy, createdAt }`
  (and `registry: null`, `isRegistry` unchanged); `GET /students/:id` returns the pending one (or `null`). One
  pending per student — a new one cancels the old; an approver changing the mark directly cancels it too.
  - `GET /registry/requests?status=pending|approved|rejected|cancelled&page&limit` ⊕ (`registry.approve`) →
    `{ items: [{ id, studentId, studentName, studentPhone, groups, centerId, centerName, status, isRegistry,
    currentIsRegistry, fromDate, includePaidMonths, paidMonths[], requestedBy, reviewedBy, createdAt, reviewedAt,
    rejectReason }], total, page, limit }` — `paidMonths` only on pending "put on" rows.
  - `GET /registry/requests/count` ⊕ → `{ pending }`.
  - `POST /registry/requests/:id/approve` `{ includePaidMonths? }` (omitted — the requester's answer) →
    `{ id, registry }`; center off → 422 `isRegistry` (the request stays pending); reviewed → 400.
  - `POST /registry/requests/:id/reject` `{ reason? }` → `{ id, status: 'rejected' }`; reviewed → 400.
- `GET /centers/all`: `registryEnabled` (the student form shows the checkbox only there; the settings page
  reloads the centers list after a toggle).
- `GET /staff-salaries/forecast`: `groups[].registry`, `totals.registry`, `shares.registry` (already in the
  calculated salary — informational).

### 5.18a Teacher dashboard (2026-11-11)
`GET /teachers/me/dashboard` — `month?` (`YYYY-MM`, default current), `teacherId?`
(ignored for a `teacher`-role user, who always gets themself; anyone else must
send it, else 422 `errors.teacherId`). Perm `teacher.dashboard` (migration
`…072` adds it to every role that has `teacher.today`). Groups = the teacher's
current groups that are unfinished or still open in that month.

```jsonc
{ "teacher":{"id","fullName"}, "month":"2026-11",
  "totals":{ "groupsCount","studentsCount",          // active members, distinct
             "paidCount","partialCount","unpaidCount", // the month's payment rows
             "amountDue","amountPaid","debt","pendingAmount",
             "totalDebt",                               // all months ≤ month (= Σ groups[].totalDebt, uncapped)
             "attendance":{"present","late","absent","excused","rate"} }, // rate % or null
  "earning":{"baseSalary","commission","carryOver","total"} | null,
  "salary":{ "row":{ "baseSalary","bonusAmount","deductionAmount","advanceAmount","fineAmount",
                     "earnedAmount","netSalary","paidAmount","remaining",
                     "status":"paid|partial|unpaid" } | null,
             // earned = base + bonus − fines; net = earned − advances; remaining = net − paid
             "bonuses":[{ "id","amount","reason","createdAt" }],          // this month
             "advances":[{ "id","amount","appliedAmount","comment","createdAt" }], // from this month
             "advanceOutstanding" },                                      // not withheld yet
  "groups":[{ "id","name","status","studentsCount", …payment fields,
              "totalDebt",                              // this group, all months ≤ month
              "attendance":{…},
              // 2026-11-16: EVERY student of the group for the month (not only debtors):
              // enrollment window touches the month, OR a payment row for the month,
              // OR unpaid balance left in this group (even after leaving). Sorted by lastName.
              "students":[{ "studentId","groupId","firstName","lastName","phone",
                            "studentStatus",            // students.status (ACTIVE uppercase)
                            "joinedAt":"YYYY-MM-DD"|null, "leftAt":"YYYY-MM-DD"|null, // leftAt exclusive; null = still a member
                            "monthStatus":"paid|partial|unpaid"|null, // null = no row this month
                            "amountDue","amountPaid","pendingAmount","monthDebt", // the month's row
                            "totalDebt","debtMonths" }] }],          // all months ≤ month
  "trend":[{ "month":"2026-06","amountDue","amountPaid","attendanceRate" }], // 6, oldest first
  "debtors":[{ "studentId","groupId","firstName","lastName","phone","groupName",
               "totalDebt","monthDebt","debtMonths","monthStatus","pendingAmount" }] } // ≤100
```
Verified 2026-11-16 by running the `groups[].students` SQL on the local DB.
Front: `modules/teacher-dashboard` (`/my-dashboard`, menu "Mening statistikam").
The front derives a per-student state (`StudentPayState`): no row → `none`;
`paid`; `amountPaid + pendingAmount >= amountDue` with pending → `pending`
(handed in, waiting for admin); else `partial` / `unpaid`.

### 5.18 Teacher today (1)
`GET /teachers/me/today` — `centerId?` (admin only).

```jsonc
// verified
{ "date":"2026-09-23","scope":"center","canCheckIn":false,
  "lessons":[{ "group":{"id","name","status","subject":{…},"room":{…}},
               "teacher":{"id","firstName","lastName"},
               "date","startTime":"10:00:00","lessonNumber",
               "hasSyllabus":false,"topics":[],"previousTopics":[] }] }
```
A teacher gets `scope: "teacher"` + `canCheckIn: true` and only their own
lessons. Admin/manager get `scope: "center"` + `canCheckIn: false` and the whole
center's lessons **with teacher names, read-only**.

---

## 6. Data model rules

### 6.1 Naming (per `conventions.md` §4)
Entity `Student` · payload `StudentForm` · query `StudentsParams` ·
non-paginated response `DashboardResponse` · list `PaginatedResponse<T>`.

### 6.2 Enums — backend-exact values
| Enum | Values |
|---|---|
| Student status | `new`, **`ACTIVE`** (⚠️ uppercase, the others lowercase), `ignored`, `stopped`, `finished` |
| Return likelihood | `never`, `maybe`, `sure` |
| Preferred time | `morning`, `evening` |
| Week day | `monday` … `sunday` |
| Group status | `new`, `started`, `finished` |
| Attendance status | `present`, `absent`, `late`, `excused` |
| Payment status | `unpaid`, `partial`, `paid` |
| Payment method | `cash`, `card`, `bank_transfer`, `online` |
| Receipt status | `pending`, `confirmed`, `rejected` |
| Payroll status | `unpaid`, `partial`, `paid` |
| Lead status | `new`, `converted`, `discarded`, **`keyinroq`** |
| Deduction type | `late`, `unsettled_payment`, `other` |
| Topic difficulty | `easy`, `medium`, `hard` |
| User role (type) | `super_admin`, `admin`, `teacher`, `manager`, `reception`, `other`, `student` |
| Role `baseRole` | `admin`, `teacher`, `manager`, `reception`, `other` |
| Attendance confidence | `high`, `medium`, `low` |
| Attendance source | `self`, `reception`, `manual` |
| Override type | `cancelled`, `extra` |

### 6.3 Sensitive fields
`passportSeries`, `passportNumber`, `jshshir` are returned in list endpoints
**only to admin/super_admin** — the spec says so explicitly. `password` is never
returned (the create response echoes a hash; ignore it). `salary` and
`commissionPercentage` **are** returned on user objects.

---

## 7. The business chain

```
Lead ──convert──▶ Student ──enroll──▶ Group (schedule + attendance)
                     │                        │
                     ▼                        ▼
              Monthly Payment ◀── billed from attendance / lesson count
                     │
   ┌─────────────────┼──────────────────┐
   ▼                 ▼                  ▼
Receipt→confirm   Payroll           Dashboard
(reception→admin) (salary + teacher  (cashflow)
                   commission)
```

- **Reception** works the top: leads → enrol students → take money (creating
  **pending** receipts).
- **Teacher** works the middle: own groups, attendance, lesson plan, "today".
- **Admin/owner** works the bottom: confirm receipts, payments, payroll,
  expenses, dashboard.
- Attendance drives billing: `lessonsBillable` (minus `lessonsExcused`) times
  `perLessonAmount` gives `amountDue`; a mid-month join prorates it
  (`isProrated`, `fullAmount`).
- A confirmed receipt snapshots the receiver's commission
  (`receiverCommissionPercentSnapshot`) — that feeds payroll.

---

## 8. Known inconsistencies (resolved)

| # | Issue | Status |
|---|---|---|
| 1 | List responses were unwrapped inconsistently | ✅ Rule: every `*.api.ts` returns `response.data`; §4.2 lists the bare-array endpoints |
| 2 | Status-change shapes differ (query vs body) | ✅ Documented §4.4; students take **both** |
| 3 | Center scoping duplicated everywhere | ✅ One global scope + auto-injection §2.6, §4.3 |
| 4 | Global error handling | ✅ Interceptor owns toasts; screens map field errors only §2.3 |
| 5 | Lead status `keyinroq` | ✅ **Confirmed real** — it is in the backend enum |
| 6 | Student status `ACTIVE` uppercase | ✅ **Confirmed** — only this one is uppercase |
| 7 | Pending receipts shape | ✅ **Always** `{ data, meta }`; `meta.totalAmount` included |
| 8 | Sensitive fields in responses | ✅ Passport/JSHSHIR admin-only; password never returned |
| 9 | `errors[field]` array vs string | ✅ **It is a string** (422). Mappers accept both |
| 10 | Login failure is a 401 | ✅ Interceptor must not redirect from `/login`; screen opts out of the toast |
| 11 | `GET /rooms` meta lacks paging fields | ✅ Documented §4.1 — treat as unpaginated |
| 12 | Numeric columns arrive as strings | ✅ Documented §4.6 with the exact field list |
| 13 | `DELETE /students/{id}` assumed to exist | ✅ Added 2026-10-01 — only `new` students without history (§ students) |
| 14 | `POST /users` needs `roleId`, not `role` | ✅ Documented §5.3 |
| 15 | `/teacher-earnings` in the old permission table | ⚠️ **Not in the current spec** — treat as removed |

---

## 9. Frontend rules that follow from this document

1. Interfaces are written from §5/§6 — never from a guess (`conventions.md` §5.2.1).
2. Every `*.api.ts` function returns `response.data`, typed on both ends.
3. Numeric-string fields are typed `string` and converted in one helper.
4. `payableNow` is what the student owes; `remainingAmount` is the till's gap.
5. Money screens must handle the pending-receipt flow (reception ≠ admin).
6. Permission keys — not roles — gate UI (`03-roles-permissions.md`).
7. `centerId` comes from the global scope; screens don't each own a center select.
8. Excel export is a blob download; its errors need blob→JSON normalization.

---

## 10. Verification log (2026-09-23)

| What | How |
|---|---|
| 143 operations, params, request bodies | `GET /api-json` parsed in full |
| Auth, roles, permissions catalog (18 groups / **67 keys**) | Live calls as the test admin |
| Centers, users, employees, teachers, subjects, rooms | Live calls |
| Students (list / detail / all / referrals / discount periods) | Live calls against a seeded student |
| Groups, lesson-dates, plan, schedule board, teacher today | Seeded subject+room+teacher+group, then live calls |
| Payments, calculate, preview-exclusion, pay-partial, receipts, check, student summary, pending receipts, receipts-stats | Live calls after activating a student (payment auto-generated, partial payment made) |
| Dashboard, telegram settings, staff overview, staff attendance today/report | Live calls |
| Error shapes (401 / 422 / 400 / 404) | Deliberate failing calls |
| Payroll rows, staff overview sub-arrays, pending-receipt rows, attendance rows, schedule conflicts | *(old-project verified)* — the test org has no data for these yet |

**Not yet verified live** (no data in the test org): `staff-salaries` row shape,
`pending-receipts` row shape, `staff/{id}/deductions`, `group-schedule/conflicts`
response, `syllabuses` + AI responses, `payments/export` success path,
`students/transfer[/preview]`. Each is documented from the old project's models;
verify before implementing (`api-integration` skill).

**Companion docs:** `02-migration-matrix.md` (what is still missing in the
rebuild) · `03-roles-permissions.md` (the full permission model).

### Billing audit changes (2026-12-01)

- `PUT /payments/calculate/:id` also returns `discountAmountMonthly` (fixed
  discount per full month) and `discountAmountApplied` (its share for this
  month's lessons) — `PaymentCalcSummary` shows percent and/or amount.
- `PUT /students/change-status/:id?status=finished` accepts `stopDate`
  (YYYY-MM-DD, past allowed, default today) like `stopped`; billing stops that
  day (or the day after the last attended lesson). No `returnLikelihood`.
- Student form, periods mode: sends `baseDiscounts: []` when the student had a
  permanent discount — periods replace it. Overlapping periods of one group → 422
  `discountPeriods`; legacy `discountPercent` + `discountAmount` together → 422.
