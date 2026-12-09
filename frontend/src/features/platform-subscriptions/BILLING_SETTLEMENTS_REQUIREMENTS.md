# Platform billing and sales settlements: backend requirements

For: Hashem (backend). Status: requirements only. No frontend code calls any endpoint below yet.

Two money flows are covered here. They must stay separate in the data model, the APIs and the UI:

| Flow | What it is | Where it shows |
|---|---|---|
| **Platform billing** | The monthly rental an owner pays Droos: plan fee plus extra-student charge. Paid by InstaPay and verified manually. | Owner: «اشتراكي» → «الفواتير وسجل الدفع». Admin: Control Center → «فواتير الاشتراكات» (SUPER_ADMIN). |
| **Sales settlements** | The owner's 70% share of eligible net student collections (Droos keeps 30%), paid out by manual transfer. | Owner: `/app/settlements` «التسويات والأرباح» (TEACHER, CENTER_ADMIN). Admin: not built yet (§4). |

Neither flow touches the student payment pages (`/app/payments`, `/app/my-payments`), `PaymentsAdmin` or a center's
classroom accounting (`/app/center/accounts`). Do not reuse their tables or DTOs.

Related documents:

- `BACKEND_REQUIREMENTS.md` (Phase 2) covers the application's first payment.
- `MY_SUBSCRIPTION_REQUIREMENTS.md` (Phase 3) covers the owner's subscription and invoices.
- `PLATFORM_ADMIN_REQUIREMENTS.md` (Phase 5) covers the admin subscription view.

Endpoints are numbered per document. Below, "MS-3" means endpoint 3 of `MY_SUBSCRIPTION_REQUIREMENTS.md` and "PA-5"
means endpoint 5 of `PLATFORM_ADMIN_REQUIREMENTS.md`.

## 1. Platform billing

### 1.1 Endpoints

| # | Method and path | Purpose | Roles |
|---|---|---|---|
| MS-3 | `GET /api/me/platform-subscription/invoices?page=&size=` | The owner's own invoice list (exists in Phase 3) | TEACHER, CENTER_ADMIN (own) |
| MS-8 | `GET /api/me/platform-subscription/invoices/{id}` | The owner's own invoice, in full (added in Phase 6) | TEACHER, CENTER_ADMIN (own) |
| B-1 | `GET /api/admin/platform-invoices?state=&period=&q=&page=&size=` | Every owner's invoices, across subscriptions | **SUPER_ADMIN** |
| B-2 | `GET /api/admin/platform-invoices/summary` | The billing tiles | **SUPER_ADMIN** |
| B-3 | `GET /api/admin/platform-invoices/{invoiceId}` | One invoice in full, with its owner | **SUPER_ADMIN** |
| PA-5 / PA-6 | `POST /api/admin/platform-subscriptions/{id}/invoices/{invoiceId}/confirm` and `/reject` | Verify or reject the payment (already specified in Phase 5) | **SUPER_ADMIN** |

- The general subscription endpoint MS-1 (`GET /api/me/platform-subscription`) is not an invoice endpoint.
  Invoice details come only from MS-8 (owner) and B-3 (admin).
- Payment verification is not redefined here. PA-5 and PA-6 are the only write paths.
- When an application is approved after its first payment (Phase 2, lead endpoints 4 and 6), create its first
  invoice with `kind: "FIRST_PAYMENT"` and the same reference, so it appears in both billing views.
- `period` is `YYYY-MM` and matches on `periodStart`. `q` matches the invoice number, owner name or reference on the
  server.

### 1.2 Invoice (MS-3 item, MS-8, B-1 item, B-3)

The list item already specified in MS-3, plus the fields below. MS-8 and B-3 also carry the "details" fields.

```json
{
  "id": 213,
  "number": "INV-2026-0213",
  "kind": "RENEWAL",
  "periodStart": "2026-11-19",
  "periodEnd": "2026-12-19",
  "planKey": "starter",
  "baseAmount": 499,
  "extraStudents": 8,
  "extraStudentsCharge": 80,
  "total": 579,
  "paymentMethod": "INSTAPAY",
  "paymentState": "PENDING_REVIEW",
  "reference": "5530-8821",
  "submittedAt": "2026-11-05T09:44:00Z",
  "verifiedAt": null,
  "rejectionReason": null,

  "extraStudentPrice": 10,
  "claimedAmount": 579,
  "bonusDays": 0,

  "owner": { "id": 77, "type": "TEACHER", "name": "…" }
}
```

- `owner` is returned **only** by the admin endpoints B-1 and B-3. Owners never receive other owners' data.
- `paymentState` uses the enum in `MY_SUBSCRIPTION_REQUIREMENTS.md` §4: `NOT_SUBMITTED`, `PENDING_REVIEW`, `VERIFIED`,
  `REJECTED`.
- Amounts are EGP numbers with at most 2 decimals, final as issued. `total = baseAmount + extraStudentsCharge` is
  guaranteed by the server. The UI never recomputes it.
- No receipt bytes and no permanent receipt URL. No payer bank or wallet identifiers beyond the transfer `reference`.

### 1.3 Billing summary (B-2)

```json
{
  "confirmedThisMonthAmount": 41350,
  "pendingAmount": 2578,
  "pendingCount": 2,
  "rejectedAmount": 499,
  "rejectedCount": 1,
  "totalCount": 212,
  "asOf": "2026-11-12T06:00:00Z"
}
```

Computed over all invoices on the server, never from one list page. A missing figure is shown as "غير متاح".

## 2. Sales settlements (owner)

### 2.1 Endpoints

| # | Method and path | Purpose | Roles |
|---|---|---|---|
| S-1 | `GET /api/me/settlements/summary?period=` | Figures and balance for one period, plus the periods available | TEACHER, CENTER_ADMIN (own) |
| S-2 | `GET /api/me/settlements/lines?period=&kind=&page=&size=` | Eligible confirmed sales, refunds, chargebacks and adjustments | TEACHER, CENTER_ADMIN (own) |
| S-3 | `GET /api/me/settlements/payouts?status=&page=&size=` | The owner's manual payout history | TEACHER, CENTER_ADMIN (own) |
| S-4 | `POST /api/me/settlements/requests` | Ask for the available balance to be paid out | TEACHER, CENTER_ADMIN (own) |

- The owner is always derived from the session, as in `MY_SUBSCRIPTION_REQUIREMENTS.md` §2. Never accept an owner,
  tenant, academy or center id from the request. Every other role gets 403.
- A teacher **inside a center** is not a settlement owner. The center is. Return 403 for such a teacher.
- S-4 accepts no amount. The server pays out the current `available` balance. Reject a second request while one is
  `REQUESTED`. The UI button stays disabled until S-4 exists.

### 2.2 Settlement summary (S-1)

```json
{
  "period": "2026-11",
  "periods": ["2026-11", "2026-10", "2026-09"],
  "eligibleSalesCount": 214,
  "grossCollections": 50000,
  "paymentFees": 1000,
  "taxes": 3000,
  "refundsAndAdjustments": 0,
  "eligibleNet": 46000,
  "platformPercent": 30,
  "ownerPercent": 70,
  "platformShare": 13800,
  "ownerShare": 32200,
  "balance": { "paid": 20000, "available": 5200, "held": 7000, "outstanding": 12200 },
  "computedAt": "2026-11-12T06:00:00Z"
}
```

Deductions (`paymentFees`, `taxes`, `refundsAndAdjustments`) are sent as **positive** numbers. The server guarantees
these identities, and the UI checks them before showing any total as final:

1. `grossCollections − paymentFees − taxes − refundsAndAdjustments = eligibleNet`
2. `platformShare + ownerShare = eligibleNet`, with each share within 1 EGP of its percentage. The server owns the
   rounding rule, so document it.
3. `balance.paid + balance.available + balance.held = ownerShare` for the selected period.
4. `balance.outstanding = balance.available + balance.held`

If any figure is missing, the UI shows "غير متاح". If they don't reconcile, it shows a warning and "غير متسق", and it
never corrects them. `held` is the part still inside the refund window. Its length is still an open question in
`subscription-user-flow.md`. A refund after payout becomes a negative adjustment in a later period. Never edit a paid
period.

### 2.3 Settlement line (S-2 item)

```json
{
  "id": 9001,
  "kind": "REFUND",
  "occurredAt": "2026-11-03T12:00:00Z",
  "orderRef": "ORD-…",
  "description": "استرداد اشتراك كورس",
  "amount": 450,
  "eligibility": "ELIGIBLE"
}
```

- `kind` is one of `SALE`, `REFUND`, `CHARGEBACK`, `ADJUSTMENT`. `amount` is positive, and its sign comes from
  `kind`. `eligibility` is one of `ELIGIBLE`, `HELD`, `EXCLUDED`.
- **No student personal data**: no names, phones or emails. `orderRef` is enough to find the transaction in the
  owner's existing payments screen.
- `ADJUSTMENT` lines carry a short admin-written reason in `description` and are audited (§4).

### 2.4 Payout (S-3 item)

```json
{
  "id": 16,
  "number": "STL-2026-016",
  "period": "2026-11",
  "partial": true,
  "amount": 5200,
  "method": "INSTAPAY",
  "reference": "TR-6590",
  "transferredAt": null,
  "status": "REQUESTED"
}
```

- `status` is one of `REQUESTED` («بانتظار تحويل الإدارة»), `TRANSFERRED` («تم التحويل · بانتظار المطابقة»),
  `RECONCILED` («تمت المطابقة») and `DISPUTED` («قيد المراجعة»).
- `method` is `INSTAPAY` or `BANK_TRANSFER`. **Never** return the destination account number, IBAN or wallet id. At
  most a masked hint, such as the last 4 digits, in a separate field.

## 3. Rules the server must own

- Every amount: shares, balances, invoice totals. The frontend uses 30/70 only as labels.
- Tenant isolation on every query. A SUPER_ADMIN reads across owners only through the `/api/admin/…` paths.
- Hiding a tab or a route is not access control. `/app/control` and `/app/settlements` can be opened by any
  signed-in user, and the UI shows other roles a notice only. Enforce the roles above with `@PreAuthorize`.
- Owner endpoints return 404 rather than 403 for another owner's ids, so they don't reveal that records exist.

## 4. Admin payouts and reconciliation (documented only; no UI in Phase 6)

All **SUPER_ADMIN only**, each write audited with the existing `/api/audit` conventions: actor, owner, before and
after, and the reason where given.

| # | Method and path | Purpose |
|---|---|---|
| A-1 | `GET /api/admin/settlements?period=&status=&q=&page=` | Owners with their period figures and balances |
| A-2 | `GET /api/admin/settlements/requests?status=` | Pending payout requests (from S-4) |
| A-3 | `POST /api/admin/settlement-payouts` | Record a manual transfer: `{ ownerId, period, amount, method, reference, transferredAt, requestId? }`. Status becomes `TRANSFERRED`. The amount must not exceed `available`. |
| A-4 | `POST /api/admin/settlement-payouts/{id}/reconcile` | Match against the bank statement: `{ statementReference, reconciledAt }`. Status becomes `RECONCILED`. |
| A-5 | `POST /api/admin/settlement-payouts/{id}/dispute` | `{ reason }`. Status becomes `DISPUTED`. |
| A-6 | `POST /api/admin/settlement-adjustments` | `{ ownerId, period, amount, direction, reason }`. Creates an `ADJUSTMENT` line. Never edits past lines. |
| A-7 | `GET /api/admin/settlement-payouts/{id}/audit` | The payout's audit history |

- A payout can't be recorded twice for the same request. Require an idempotency key on A-3.
- Recording (A-3) and reconciling (A-4) should be possible by different admins, so one person isn't both. Record who
  did each step.

## 5. Where the frontend plugs in

| Component | Prop or flag |
|---|---|
| `billing.js` | `BILLING_CAPABILITIES.canExportInvoices`, `canRequestSettlement`, both `false` today |
| `PlatformBillingAdmin` (Control Center tab) | `summary` (B-2), `invoices` (B-1 items), `loading`, `error` |
| `BillingHistory` → `PlatformInvoicesTable` and `PlatformInvoiceDetails` | `invoices` (MS-3). Details are loaded from MS-8 (owner) or B-3 (admin) |
| `pages/Settlements.jsx` | `summary` (S-1), `lines` (S-2), `payouts` (S-3), all `null` today. The period select reads `summary.periods` |
| `SettlementSummary`, `RevenueShareBreakdown` | `summary`, `check` (from `breakdownCheck(summary)`), `lines` |
| `PayoutHistory` | `payouts` |

Integration will add the API calls in a separate, reviewed change.
