# Agreed rules (designs 18–24): backend requirements and open decisions

For: Hashem (backend). Status: requirements only. No frontend code calls any endpoint below yet.

These screens were built as UI only, on top of the Batch 1 work described in `MY_SUBSCRIPTION_REQUIREMENTS.md`,
`BACKEND_REQUIREMENTS.md` and `BILLING_SETTLEMENTS_REQUIREMENTS.md`. Every status, date, count and amount comes from
the server; the frontend shows "غير متاح" until it does. Every write (close a course, request a plan change, search for
a teacher, send a membership request, accept or reject one) is disabled behind a capability flag that stays `false`
until the contract below exists and is reviewed.

## Where the frontend plugs in

| Seam | File | Today |
|---|---|---|
| Subscription, usage, invoices | `PlatformSubscriptionContext.jsx` (`PlatformSubscriptionProvider value={…}`) | No provider mounted → every consumer reads `null` |
| Teacher's center requests and memberships | `CenterMembershipContext.jsx` (`CenterMembershipProvider value={…}`) | Same |
| Course closure preview | `CloseCourseModal` prop `preview` | `null` |
| Plan-change quote | `PlanChangeRequestModal` prop `quote` | `null` |
| Teacher lookup and center seats | `ExistingTeacherRequestForm` props `lookup`, `seats` | `null` |
| Capability flags | `subscription.js` `SUBSCRIPTION_CAPABILITIES`, `courseClosure.js` `COURSE_CLOSURE_CAPABILITIES`, `membership.js` `CENTER_MEMBERSHIP_CAPABILITIES` | all `false` |

Integration mounts the two providers in `Layout.jsx`, loads the endpoints there, and flips the flags in a separate,
reviewed change. Nothing else in the pages needs to move.

## 1. Subscription status (designs 18, 19, 22) — APPROVED rules

`GET /api/me/platform-subscription` (endpoint 1 of `MY_SUBSCRIPTION_REQUIREMENTS.md`) gains:

| Field | Type | Rule |
|---|---|---|
| `status` | enum | Existing values plus **`LEGACY`**: an owner from before the plans existed. Classified by the server only. The UI never restricts a LEGACY owner. |
| `graceEndsAt` | date | Required when `status` is `GRACE`; also sent (in the past) with `EXPIRED` / `SUSPENDED` so the banner can say when the grace period ended. |
| `pendingPlanChange` | object or null | See section 3. |
| `upcomingInvoice` | object or null | The server's own preview of the next invoice: `planKey`, `periodStart`, `periodEnd`, `baseAmount`, `activeStudents`, `studentLimit`, `extraStudents`, `extraStudentsCharge`, `total`. Final as issued; the UI adds nothing up. |

Approved behaviour the server must own:

- Grace period: **7 calendar days** after `currentPeriodEnd`. During it, course management is read-only: the server
  rejects course create / edit / hide / delete / publish for the owner with a stable error code (for example
  `SUBSCRIPTION_READ_ONLY`) and an Arabic message. The frontend only *shows* actions as locked when `status` is
  explicitly `GRACE`, `EXPIRED` or `SUSPENDED`; it never enforces anything, and never infers a status from a missing
  record or a failed request.
- After the grace period: `EXPIRED`, then `SUSPENDED` as the server decides. Courses are never deleted or hidden.
- Enrolled students keep access to the content they paid for during GRACE (approved). What students can reach
  **after** the grace period, and whether new enrollments are accepted while suspended, is **OPEN** (see section 6).
- Renewal day: a subscription that renews on the 29th–31st renews on the last day of a shorter month. The server
  sets `nextRenewalDate`; the UI only shows the explanatory note when the day is ≥ 29.
- Active students are counted **once per owner** at the billing snapshot, even when enrolled in several courses
  (approved). The extra-student charge uses that count and the plan's extra price. Both are server figures.
- Subscription restrictions are separate from an account block (`ACCOUNT_BLOCKED`); the banner says so.

## 2. Course closure and refund (design 20) — OPEN, UI only

Proposed endpoints, not to be implemented until the policy is agreed:

| # | Method and path | Purpose | Roles |
|---|---|---|---|
| C1 | `GET /api/courses/{id}/closure-preview` | The refund preview for the teacher's own course | TEACHER (owner of the course) |
| C2 | `POST /api/courses/{id}/close` | Close the course, refund eligible students, post the balance deduction, all in **one transaction** | TEACHER (owner), idempotent |

Preview shape the dialog already reads (`closurePreview()` in `courseClosure.js`):

```json
{
  "windowStart": "2026-10-19",
  "eligibleCount": 12,
  "totalCount": 48,
  "refundTotal": 4200,
  "balanceDeduction": 4200,
  "students": [{ "id": 7, "name": "…", "subscribedAt": "2026-11-18", "paid": 350, "eligibility": "ELIGIBLE" }]
}
```

`eligibility` is `ELIGIBLE` or `OUTSIDE_WINDOW`. The UI shows these values as sent and computes none of them.

Decisions still needed from Hashem before C1/C2 are built (also listed inside the dialog):

1. "Last month" = 30 days or one calendar month before the closure date?
2. Is the deduction the full refund or only the owner's contractual (70%) share?
3. What happens when the owner's balance is insufficient (block closure, negative balance, hold)?
4. Do students outside the window keep access to the content after closure?
5. Refund + accounting entry must be atomic; define the failure behaviour.

## 3. Scheduled plan change (designs 21, 22) — OPEN semantics, UI only

Extends endpoints 5 and 6 of `MY_SUBSCRIPTION_REQUIREMENTS.md`.

Quote (what the request dialog shows before paying), proposed `POST /api/me/platform-subscription/plan-change-quotes`
with `{ "targetPlanKey": "growth" }`, returning:

```json
{
  "currentPeriodEnd": "2026-11-30",
  "effectiveDate": "2026-12-01",
  "baseAmount": 999,
  "activeStudents": 146,
  "studentLimit": 300,
  "extraStudentsCharge": 0,
  "amountDue": 999,
  "paymentAccount": "InstaPay account shown to the owner, served by the backend, never hard-coded"
}
```

Request (`POST …/plan-change-requests`): multipart with `targetPlanKey`, `reference`, `amount`, `receipt` (same receipt
rules as renewals). Creates a request in `PENDING`; changes nothing until a Super Admin confirms the payment.

`pendingPlanChange` on the subscription:

```json
{ "targetPlanKey": "growth", "state": "SCHEDULED", "effectiveDate": "2026-12-01", "amountDue": 999, "paymentState": "PENDING_REVIEW", "rejectionReason": null }
```

`state` ∈ `PENDING`, `SCHEDULED`, `APPROVED`, `REJECTED`. Cancelling a scheduled change needs its own endpoint
(`DELETE …/plan-change-requests/{id}`), and the rule for a cancellation after payment is open.

Decisions still needed:

1. "First of next month": calendar day 1, or the subscription's own renewal date? The UI assumes neither and shows the
   server's `effectiveDate`.
2. A downgrade while usage exceeds the smaller plan's limits: refuse, allow with extra-student charges, or warn?
3. Does the owner pay the new plan's full fee up front, and is any difference for the current month ever charged?

## 4. Existing teacher joins a center (design 23) — OPEN contract, UI only

| # | Method and path | Purpose | Roles |
|---|---|---|---|
| M1 | `GET /api/center/teacher-lookup?mobile=01…` | Exact-mobile lookup of a **TEACHER** account | CENTER_ADMIN |
| M2 | `POST /api/center/membership-requests` | Send a join request `{ teacherUserId, subject, centerPercent }` | CENTER_ADMIN |
| M3 | `GET /api/center/membership-requests` | The center's own requests and their states | CENTER_ADMIN |

M1 must: accept an exact normalised mobile only (no prefix or name search, no listing); rate-limit per center;
answer `{ "teacher": null }` for no match, a non-teacher account, or a blocked account, without distinguishing them;
return only `{ id, name, subject, stage, centers: [{ id, name }] }` where `centers` lists only the centers the
teacher has **agreed to show** (default: none). Never return phone, email, students or groups.

M2 creates a request in `PENDING`; no membership, group or seat exists until the teacher accepts. Reject a duplicate
pending request and a request to a teacher already in the center.

Seat accounting: the UI shows `GET /api/center/me/limits` (endpoint 7) as is and counts nothing. Whether a teacher
in several centers takes a seat in **each** center's plan, and whose plan that teacher's students count against, is
open (README questions 5 and 6).

## 5. Teacher accepts a center request (design 24) — OPEN contract, UI only

| # | Method and path | Purpose | Roles |
|---|---|---|---|
| T1 | `GET /api/me/center-requests` | Pending requests addressed to the signed-in teacher | TEACHER |
| T2 | `POST /api/me/center-requests/{id}/accept` | Accept: creates the membership | TEACHER (recipient only) |
| T3 | `POST /api/me/center-requests/{id}/reject` | Reject | TEACHER (recipient only) |
| T4 | `GET /api/me/center-memberships` | Centers the teacher teaches in | TEACHER |

Request item: `{ id, centerName, subject, centerPercent, sentBy, sentAt, state }`. The server scopes T1–T4 to the
session's user; a request that is not the caller's gets 404, never 403. The UI never treats a request as a membership
and shows no outcome without the server's confirmed response. T2 must also apply the seat rule once decided.

## 6. Open with Hashem (not converted into behaviour)

- Course-closure refund policy (section 2).
- Plan-change payment and effective-date semantics (section 3).
- Membership request / acceptance contracts and seat accounting across centers (sections 4, 5).
- Suspension effects on new enrollments and on existing students' access after the grace period.
- How a student subscribes with an access code while the teacher is suspended (README question 4).
- Whether the center only organises data or students also pay through it (README question 6).
