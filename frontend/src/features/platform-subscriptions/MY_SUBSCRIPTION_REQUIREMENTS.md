# My Platform Subscription («اشتراكي»): backend requirements

For: Hashem (backend). Status: requirements only. No frontend code calls any endpoint below yet.

The page lives at `/app/my-subscription` and is shown in the sidebar to `TEACHER` and `CENTER_ADMIN` only.
Today it makes no request. The plan, status, dates, usage and invoices all read "غير متاح".
The static catalogue in `plans.js` only drives the plan-change options and the rules text.

## Why this is needed

Nothing in the backend models the platform rental. The existing `com.manarah.subscription` package is about
students subscribing to teachers. These endpoints are a separate concept, which is why they use the
`platform-subscription` prefix. Do not reuse or extend the student subscription tables or DTOs for this.

## 1. Endpoints

| # | Method and path | Purpose |
|---|---|---|
| 1 | `GET /api/me/platform-subscription` | Current plan and status |
| 2 | `GET /api/me/platform-subscription/usage` | Seats, active students and storage, with the limits |
| 3 | `GET /api/me/platform-subscription/invoices?page=&size=` | Invoices and payment history, newest first |
| 4 | `POST /api/me/platform-subscription/renewals` | Submit a renewal payment for review |
| 5 | `POST /api/me/platform-subscription/plan-change-requests` | Ask to change plan |
| 6 | `GET /api/me/platform-subscription/plan-change-requests` | The owner's own requests and their state |
| 7 | `GET /api/center/me/limits` | A center's teacher seats against its plan (CENTER_ADMIN only) |
| 8 | `GET /api/me/platform-subscription/invoices/{id}` | One of the owner's own invoices, in full (Phase 6) |

Endpoint 1 (`GET /api/me/platform-subscription`) returns the subscription only. It is **not** an invoice-details
endpoint. Invoice details come from endpoint 8. Sales settlements are a separate contract, in
`BILLING_SETTLEMENTS_REQUIREMENTS.md`.

## 2. Role and tenant rules

- Allowed roles: `TEACHER` and `CENTER_ADMIN`. Enforce with `@PreAuthorize("hasAnyRole('TEACHER','CENTER_ADMIN')")`.
- `ASSISTANT`, `CONTENT_MANAGER`, `STUDENT`, `PARENT` and every admin role get 403 on these paths.
- The owner is always derived from the session. A teacher sees only their own academy's subscription. A center
  admin sees only their own center's. Never accept an owner, tenant, academy or center id from the request.
- An owner with no subscription gets endpoint 1 with `status: "NONE"`, not a 404.
- Super Admin views of every owner's billing belong under the admin area and are out of scope here.

## 3. Response shapes

### Subscription (endpoint 1)

```json
{
  "planKey": "growth",
  "status": "ACTIVE",
  "monthlyFee": 999,
  "startedAt": "2026-10-01",
  "currentPeriodStart": "2026-10-01",
  "currentPeriodEnd": "2026-11-14",
  "nextRenewalDate": "2026-11-14",
  "bonusAppliedAt": "2026-10-01",
  "lastConfirmedPaymentAt": "2026-10-01T10:12:00Z",
  "pendingPlanChange": null
}
```

- `planKey` is one of `starter`, `growth`, `academy`, `enterprise`, or null when `status` is `NONE`.
- `monthlyFee` is computed by the server. For Enterprise it is the agreed amount.

### Usage (endpoint 2)

```json
{
  "teacherSeats": { "used": 3, "limit": 3 },
  "activeStudents": { "used": 340, "limit": 300 },
  "storageBytes": { "used": 271000000000, "limit": 300000000000 },
  "measuredAt": "2026-11-09T06:00:00Z"
}
```

- Limits come from the server's plan record, so Enterprise custom limits work.
- Storage is in bytes with decimal units (1 GB = 1,000,000,000 bytes), matching how plans are sold.
- Define "active student" once on the server and document it. The extra-student charge depends on it.

### Invoice (endpoint 3, one item of a page)

```json
{
  "id": 81,
  "number": "INV-2026-0081",
  "periodStart": "2026-10-01",
  "periodEnd": "2026-11-14",
  "planKey": "growth",
  "baseAmount": 999,
  "extraStudents": 40,
  "extraStudentsCharge": 280,
  "total": 1279,
  "paymentState": "VERIFIED",
  "reference": "5528-1034",
  "submittedAt": "2026-10-01T09:44:00Z",
  "verifiedAt": "2026-10-01T10:12:00Z",
  "rejectionReason": null
}
```

Never return receipt bytes or a permanent receipt URL in this list. `rejectionReason` is the customer-facing text
shown when `paymentState` is `REJECTED`, and null otherwise.

Phase 6 also reads these list fields, all optional:

- `kind`: `FIRST_PAYMENT` or `RENEWAL`.
- `paymentMethod`: `INSTAPAY` or `BANK_TRANSFER`.

### Invoice details (endpoint 8)

Everything in the list item, plus:

```json
{
  "extraStudentPrice": 7,
  "claimedAmount": 1279,
  "bonusDays": 0
}
```

- Owner-scoped: an owner gets 404 for an invoice that is not theirs. Never 403, which would reveal that the invoice
  exists.
- `extraStudentPrice` is the per-student price **applied on this invoice**. The UI shows "40 × 7 ج.م" from it and
  never from the catalogue.
- Every amount is final as issued by the server. The UI adds nothing up.
- No receipt bytes and no permanent receipt URL. If a receipt preview is ever needed, add a separate short-lived
  signed link.

### Renewal (endpoint 4) request

Multipart form:

| Field | Type | Notes |
|---|---|---|
| `reference` | string | Transfer reference |
| `amount` | number | Amount the owner says they paid |
| `receipt` | file | JPEG, PNG or PDF, at most 5 MB, stored privately |

Creates an invoice in `PENDING_REVIEW` only. It must not extend the subscription. Only a Super Admin
confirming the payment extends it. Reject a second submission while one is already `PENDING_REVIEW`.

### Plan-change request (endpoint 5) request

```json
{ "targetPlanKey": "academy", "note": "نحتاج مدرسين إضافيين" }
```

Creates a request in `PENDING` for Super Admin review. It changes nothing immediately. Reject a request for the
current plan and a second one while another is `PENDING`. Enterprise is allowed for `CENTER_ADMIN` only and
starts a quote conversation, not an automatic change.

### Center limits (endpoint 7)

`GET /api/center/me/limits`, for `CENTER_ADMIN` only, scoped to the session's center:

```json
{ "planKey": "academy", "teacherSeats": { "used": 5, "limit": 5 }, "measuredAt": "2026-11-09T06:00:00Z" }
```

- `used` is the number of **active** center teachers, counted by the server. The frontend never counts its own
  teacher list for this.
- The create-teacher endpoint (`POST /api/center/teachers`) and re-activation must reject a teacher above the limit
  with a stable error code (for example `TEACHER_LIMIT_REACHED`) and an Arabic message. The existing form already
  shows server errors. The UI doesn't block creation itself.

### Renewal fields used by Phase 5

`RenewalRequest` shows:

- The current period as `currentPeriodStart` → `currentPeriodEnd`, and `nextRenewalDate`.
- The newest invoice's `paymentState` and `rejectionReason`.
- The InstaPay account details once the server provides them. Add a field for the account to show, served by the
  backend and never hard-coded in the frontend.

The amount payable must come from the renewal invoice. The frontend's own figure is labelled as an estimate.

## 4. Enums

| Enum | Values |
|---|---|
| Subscription `status` | `NONE`, `PENDING_ACTIVATION`, `ACTIVE`, `EXPIRING_SOON`, `GRACE`, `EXPIRED`, `SUSPENDED` |
| Invoice `paymentState` | `NOT_SUBMITTED`, `PENDING_REVIEW`, `VERIFIED`, `REJECTED` |
| Plan-change request `state` | `PENDING`, `APPROVED`, `REJECTED` |
| `planKey` | `starter`, `growth`, `academy`, `enterprise` |

Keep the payment state separate from the subscription status.

## 5. Business rules the server must own

- Plan prices and limits: Starter 499 (1 teacher, 100 students, 100 GB, extra 10), Growth 999 (3, 300,
  300 GB, extra 7), Academy 1999 (10, 1,000, 1 TB, extra 5), Enterprise by agreement. These must match `plans.js`.
- The extra-student charge is (active students above the limit) × the plan's extra price, per cycle.
- The 14 bonus days are added once per owner, on the first confirmed payment only. Renewals never get them.
- A center at its teacher-seat limit cannot add another teacher until the plan changes. Enforce this on the
  teacher-creation endpoint, not only in the UI.
- The 30/70 sales revenue share is separate from the rental and is not part of these invoices.

## 6. Where the frontend plugs in

`pages/MySubscription.jsx` holds `subscription`, `usage` and `invoices` as `null` today. Integration loads
endpoints 1 to 3 there and passes them down. The components already accept these props.

| Component | Prop or flag |
|---|---|
| `subscription.js` | `SUBSCRIPTION_CAPABILITIES.canRenew` and `canRequestPlanChange`, both `false` today |
| `SubscriptionOverview` | `subscription` |
| `UsageMeters` | `usage` |
| `RenewalInfo` | `subscription`, `usage` |
| `BillingHistory` | `invoices` (null = unavailable, `[]` = none yet). Selecting an invoice opens `PlatformInvoiceDetails`; integration loads endpoint 8 for it (Phase 6) |
| `PlanChangeOptions` | `currentPlanKey` |
| `RenewalRequest` (Phase 5) | `subscription`, `usage`, `invoices`, `loadError`; the submit uses `SUBSCRIPTION_CAPABILITIES.canRenew` |
| `TeacherLimitNotice` (Phase 5, in `CenterTeachers`) | `seats` (`{ used, limit }` from endpoint 7), `planKey` |

Integration will add the API calls in a separate, reviewed change.
