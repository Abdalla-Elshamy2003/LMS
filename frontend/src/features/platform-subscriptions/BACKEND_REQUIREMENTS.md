# Platform subscription applications: backend requirements

For: Hashem (backend). Status: **done, kept for history**. Applications, invoices, subscriptions and settlements are served by
`backend/src/main/java/com/manarah/platformsubscription/` (migration V61) and the screens use them. Where this text and the code
differ, the code is right. Receipt images are the one part that is not offered in the UI.

The Super Admin review UI now lives inside the existing `/app/leads` page (details at `/app/leads?application=<id>`).
Today it reads only `GET /api/leads`. Everything subscription-specific is shown as "غير متاح" until these endpoints exist.

## Why this is needed

`LeadView` has no plan, payment, review, provisioning or audit fields, and `status` is always `NEW`.
The frontend currently spots an application only by the plan summary that the Contact page appends to the
editable `message`. That text is customer-written and unverified. It must never drive approval, payment
verification or provisioning. The real values must come from the server.

## 1. Extend the public Contact request

`POST /api/public/contact`: add optional fields to `ContactRequest`. Existing callers keep working.

| Field | Type | Notes |
|---|---|---|
| `planKey` | string, nullable | `starter`, `growth`, `academy`, `enterprise`. Reject unknown keys. |
| `expectedTeachers` | integer, nullable | Positive whole number. |

Once these exist, the frontend stops parsing the message.

## 2. Endpoints

All admin endpoints are under the existing lead area and are tenant-scoped like `GET /api/leads`.

| # | Method and path | Purpose | Allowed roles |
|---|---|---|---|
| 1 | `GET /api/leads?type=&status=&plan=&q=` | List applications and inquiries | SUPER_ADMIN, BRANCH_ADMIN |
| 2 | `GET /api/leads/{id}` | Application details | SUPER_ADMIN, BRANCH_ADMIN |
| 3 | `GET /api/leads/{id}/payment` | Payment verification state | SUPER_ADMIN, BRANCH_ADMIN |
| 4 | `POST /api/leads/{id}/payment/confirm` | Record a verified payment | **SUPER_ADMIN only** |
| 5 | `POST /api/leads/{id}/payment/reject` | Reject the receipt | **SUPER_ADMIN only** |
| 6 | `POST /api/leads/{id}/approve` | Approve and start provisioning | **SUPER_ADMIN only** |
| 7 | `POST /api/leads/{id}/reject` | Reject the application | **SUPER_ADMIN only** |
| 8 | `GET /api/leads/{id}/audit` | Audit history | SUPER_ADMIN, BRANCH_ADMIN |
| 9 | `GET /api/leads/{id}/provisioning` | Account provisioning status | SUPER_ADMIN, BRANCH_ADMIN |

BRANCH_ADMIN can open `/app/leads` today, so every write endpoint must enforce SUPER_ADMIN on the server with
`@PreAuthorize`. Hiding buttons in the UI is not a control.

Endpoint 1 must stay backward compatible: with no query parameters it returns the same list as today.

## 3. Response shapes

### Lead list item and details (endpoints 1 and 2)

Existing `LeadView` fields, unchanged, plus:

```json
{
  "type": "APPLICATION",
  "ref": "SUB-2026-0142",
  "planKey": "growth",
  "expectedTeachers": 3,
  "proposedAccountType": "CENTER_ADMIN",
  "reviewStatus": "AWAITING_PAYMENT_REVIEW",
  "paymentState": "SUBMITTED"
}
```

`type` is `APPLICATION` or `INQUIRY`. Legacy rows with no plan are `INQUIRY`.
Endpoint 2 also embeds the `payment` and `provisioning` objects below.

### Payment (endpoint 3)

```json
{
  "state": "SUBMITTED",
  "requiredAmount": 999,
  "claimedAmount": 999,
  "receivedAmount": null,
  "reference": "5528-1034",
  "submittedAt": "2026-11-05T09:44:00Z",
  "verifiedAt": null,
  "verifiedBy": null,
  "receiptUrl": "https://…signed…",
  "receiptUrlExpiresAt": "2026-11-05T10:00:00Z"
}
```

`receiptUrl` must be a short-lived signed URL to private storage, issued only to authorised admins.
Never return receipt bytes inline or a permanent public URL. `requiredAmount` is computed by the server from
the plan, not taken from the customer.

### Confirm payment (endpoint 4) request

```json
{ "receivedAmount": 999, "reference": "5528-1034", "receivedOn": "2026-11-05", "verifiedByAdmin": true }
```

Reject if `verifiedByAdmin` is not `true`. Confirming payment must **not** create the account.

### Reject application (endpoint 7) request

```json
{ "reasonCode": "AMOUNT_MISMATCH", "customerMessage": "…" }
```

Reason codes: `AMOUNT_MISMATCH`, `TRANSFER_NOT_RECEIVED`, `RECEIPT_UNCLEAR`, `INCOMPLETE_DATA`, `OTHER`.

### Approve (endpoint 6)

No body. Allowed only when `paymentState` is `VERIFIED`, or for an agreed Enterprise quote.
Returns the updated `reviewStatus` and `provisioning`. Must be idempotent: a second call must not create a
second tenant or account.

### Audit history (endpoint 8)

```json
[{ "key": "received", "at": "2026-11-05T09:45:00Z", "actor": "website", "details": null }]
```

Keys used by the UI: `received`, `receipt`, `review`, `payment`, `approval`. Follow the existing
`/api/audit` conventions. Do not put receipt contents or payment account numbers in `details`.

### Provisioning (endpoint 9)

```json
{ "tenant": "DONE", "account": "IN_PROGRESS", "subscription": "NOT_STARTED", "error": null }
```

Each step is `NOT_STARTED`, `IN_PROGRESS`, `DONE` or `FAILED`.

## 4. Status enums

| Enum | Values |
|---|---|
| `reviewStatus` | `AWAITING_PAYMENT`, `AWAITING_PAYMENT_REVIEW`, `PAYMENT_CONFIRMED`, `APPROVED`, `REJECTED`, `ENTERPRISE_NEGOTIATION` |
| `paymentState` | `NONE`, `SUBMITTED`, `VERIFIED`, `REJECTED` |
| `proposedAccountType` | `TEACHER`, `CENTER_ADMIN` (no new role) |

Keep payment state separate from review status so payment and approval are never conflated.

## 5. Business rules the server must own

- No account exists before approval.
- The first confirmed payment grants one calendar month plus 14 bonus days, once per owner.
- Rejection never creates an account. Any money received is refunded manually.
- Institution type only suggests the account type. It never selects the plan.

## 6. Where the frontend plugs in

These props already exist and are unused until integration:

| Component | Prop or flag |
|---|---|
| `applications.js` | `REVIEW_CAPABILITIES.canApprove` and `canReject`, both `false` today |
| `PaymentVerificationSection` | `payment` |
| `ApplicationReviewActions` | `provisioning`, `onApprove`, `onReject`, `busy`, `error` |
| `ApplicationAuditHistory` | `events` |
| `applications.js` | `PAYMENT_REVIEW_CAPABILITIES.canConfirm` and `canRejectReceipt`, both `false` today |
| `PaymentReviewDialog` | `payment` |
| `receipt.js` | `RECEIPT_UPLOAD.enabled` (`false`) and `validateReceipt()`, not wired to any input yet |

Integration will add the API calls in a separate, reviewed change.

## 7. Phase 4 blockers (payment and receipt UI)

The Phase 4 screens (05, 06, 09, 10) are built as UI only. Each item below stays disabled or reads `غير متاح`
until the backend provides it.

| UI | Blocked on |
|---|---|
| Contact receipt field (05) | A secured receipt upload, e.g. `POST /api/public/contact/{id}/receipt` (multipart; PNG, JPG/JPEG or PDF; 5 MB max; MIME type and extension both checked on the server; private storage). The file input is disabled and the Contact body keeps its six fields. |
| Contact payment reference and amount sent (05) | `paymentReference` and `amountSent` on the application. Not rendered as inputs until they are stored. |
| Pending confirmation (06) | An application reference (e.g. `SUB-2026-0142`) and status returned by the submission. Only "contact request sent" is shown as done. No tracking number is shown. |
| Payment review dialog (09) | Endpoints 3 to 5, plus `verificationNotes` (stored with endpoint 4) and the paid period (`periodStart`, `periodEnd`, `bonusUntil`, `nextRenewal`) computed by the server from the confirmation date. The frontend computes no dates. |
| Rejection dialog (10) | Endpoint 7. The dialog sends a `reasonCode` from the list above. A `customerMessage` is required with `OTHER`, and the server should enforce this too. |
