# Platform subscriptions, Super Admin view: backend requirements

For: Hashem (backend). Status: requirements only. No frontend code calls any endpoint below yet.

The tab «اشتراكات المنصة» lives inside the Control Center (`/app/control?tab=platform-subscriptions`) and is
shown to `SUPER_ADMIN` only. Today `PlatformSubscriptionsAdmin` receives `summary = null` and
`subscriptions = null`, so every figure and the table read "غير متاح". No numbers are estimated.

This covers every owner's rental. The owner's own view is in `MY_SUBSCRIPTION_REQUIREMENTS.md`.

## 1. Endpoints

All are **SUPER_ADMIN only**, enforced on the server with `@PreAuthorize("hasRole('SUPER_ADMIN')")`.
Hiding the tab is not a control: `BRANCH_ADMIN` and `ACADEMIC_MANAGER` can open `/app/control`.

| # | Method and path | Purpose |
|---|---|---|
| 1 | `GET /api/admin/platform-subscriptions?status=&plan=&ownerType=&payment=&q=&page=&size=` | List of teacher and center subscriptions |
| 2 | `GET /api/admin/platform-subscriptions/summary` | Tiles and plan distribution |
| 3 | `GET /api/admin/platform-subscriptions/{id}` | One subscription in full |
| 4 | `GET /api/admin/platform-subscriptions/{id}/invoices` | Its renewal invoices and payment states |
| 5 | `POST /api/admin/platform-subscriptions/{id}/invoices/{invoiceId}/confirm` | Confirm a renewal payment, which extends the period |
| 6 | `POST /api/admin/platform-subscriptions/{id}/invoices/{invoiceId}/reject` | Reject a renewal receipt, with a reason |
| 7 | `POST /api/admin/platform-subscriptions/{id}/renewal-payments` | Record a payment received outside the app («تسجيل دفعة تجديد») |
| 8 | `PATCH /api/admin/platform-subscriptions/{id}/plan` | Change plan, which takes effect from the next period unless stated |
| 9 | `POST /api/admin/platform-subscriptions/{id}/pause` and `/resume` | «إيقاف مؤقت» |
| 10 | `GET /api/admin/platform-plan-change-requests?state=` and `POST …/{id}/approve` and `/reject` | Review owners' plan-change requests |

Every write must be audited with the existing `/api/audit` conventions: actor, subscription id, before and after.

## 2. Response shapes

### List item (endpoint 1)

```json
{
  "id": 42,
  "ownerName": "…",
  "ownerType": "CENTER_ADMIN",
  "planKey": "academy",
  "status": "EXPIRING_SOON",
  "startedAt": "2026-06-09",
  "currentPeriodEnd": "2026-11-09",
  "nextRenewalDate": "2026-11-09",
  "usage": {
    "teacherSeats": { "used": 5, "limit": 5 },
    "activeStudents": { "used": 540, "limit": 1000 },
    "storageBytes": { "used": 410000000000, "limit": 1000000000000 }
  },
  "paymentState": "VERIFIED"
}
```

- `ownerType` is `TEACHER` or `CENTER_ADMIN`. `status` and `paymentState` use the enums in
  `MY_SUBSCRIPTION_REQUIREMENTS.md` §4.
- `paymentState` is the state of the latest invoice. Keep it separate from `status`.
- Search (`q`) matches the owner name on the server. The UI also filters the loaded page.

### Summary (endpoint 2)

```json
{
  "active": 38,
  "pendingReview": 5,
  "expiringWithin7Days": 7,
  "monthlyRentalRevenue": 41350,
  "planCounts": { "starter": 17, "growth": 13, "academy": 7, "enterprise": 1 },
  "teacherAccounts": 21,
  "centerAccounts": 17
}
```

- Computed by the server over **all** subscriptions, not one list page. Send each figure as a number. The UI shows
  "غير متاح" for a missing figure, and it draws the plan distribution only when all four plans have a count.
- `monthlyRentalRevenue` is platform rental only. It excludes the 30/70 sales revenue share and classroom accounting.

## 3. Rules the server must own

- Confirming a payment (endpoints 5 and 7) extends the period. The 14 bonus days are added only on an owner's first
  confirmed payment, never on renewal.
- A plan change must not drop below current usage without an explicit decision. For example, a center with 5 active
  teachers can't move to Growth (3) until teachers are deactivated.
- Pausing must not delete data. Define what a paused owner can still open.
- Amounts are computed by the server from the plan record. Never take an amount from the client except as the
  admin-entered "received amount" of a recorded payment.

## 4. Where the frontend plugs in

| Component | Prop or flag |
|---|---|
| `adminSubscriptions.js` | `ADMIN_SUBSCRIPTION_CAPABILITIES.canRecordRenewal`, `canChangePlan`, `canPause`, all `false` today |
| `PlatformSubscriptionsAdmin` | `summary` (endpoint 2), `subscriptions` (endpoint 1 items) |
| `AdminSubscriptionPanel` | `row` (a list item, or endpoint 3) |

Integration will load endpoints 1 and 2 in `ControlCenter`'s tab and add the action handlers in a separate,
reviewed change.
