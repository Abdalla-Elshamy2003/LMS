# Platform subscription — user flow

Approved decisions this flow encodes: Independent Teacher = `TEACHER`; Academy / Center = existing `CENTER_ADMIN`
(no new `ACADEMY` role); the customer **chooses a plan before paying**; payment is a **manual InstaPay transfer with
receipt upload**; the Super Admin **independently verifies the real payment** before approval; **no account exists
before approval**; the first confirmed payment grants **one calendar month + 14 bonus days, once only** (not a
free trial); sales revenue share (**30% Droos / 70% teacher or centre**) is separate from the monthly rental.

## 1. End-to-end journey

```
Guest ─► Pricing (home section / /pricing) ─► Contact (existing form + plan) ─► InstaPay transfer + receipt
      ─► Pending confirmation ─► Admin: payment review ─► Admin: approval + account provisioning
      ─► First sign-in ─► "My Subscription" ─► Renewal (monthly) …
```

| # | Step | Who | Screen(s) | What happens |
|---|---|---|---|---|
| 1 | Discover plans | Guest | 01, 02, 03 | Four plans: Starter 499 · Growth 999 · Academy 1,999 · Enterprise (custom). Every paid card states "first confirmed payment = 1 month + 14 days". CTA leads to Contact with the plan preselected (`/contact?plan=growth`). Enterprise CTA opens Contact / WhatsApp for a custom quote. |
| 2 | Apply | Guest | 04 | The **existing** Contact fields (name, email, phone, institution type, expected students, message) plus a selected-plan summary and an expected-teachers count. No request-type selector. Over-limit counts show the extra-student price. |
| 3 | Pay | Guest | 05 | InstaPay steps, amount due, transfer reference, amount sent, receipt upload, acknowledgement. Submitting stores the application with payment evidence. |
| 4 | Wait | Guest | 06 | "Received — awaiting payment review." Reference `SUB-…`, timeline, explicit statement that nothing is activated before review. **Never shows a success/paid state.** |
| 5 | Review payment | Super Admin | 07, 08, 09 | Opens the application, inspects the receipt, **verifies the money actually arrived** in the InstaPay account, enters amount/reference/date, ticks the confirmation, confirms. The modal previews the first-payment period (month + 14 days). Confirming payment does **not** create the account. |
| 6 | Reject (alternative) | Super Admin | 10 | Reason (preset + free text), message to the customer, explicit confirmation. No account; any received money must be refunded manually. |
| 7 | Approve + provision | Super Admin | 08 | Separate second step, locked until payment is confirmed. Creates the tenant/branch + `TEACHER` or `CENTER_ADMIN` login and starts the subscription (paid month + 14 days). Provisioning status and audit trail are shown. |
| 8 | Operate | Teacher / Centre | 12, 13, 14 | "My Subscription": plan, status, renewal date, bonus used, usage meters, next-invoice estimate, history. Limits surface as warnings (90%) and blocks (teacher seat full). |
| 9 | Renew | Teacher / Centre | 15 | Same InstaPay + receipt flow for the next cycle, including extra-student charges. **No bonus days** on renewals. Status stays "awaiting payment review" until the admin confirms; the current period keeps running meanwhile. |
| 10 | Oversee | Super Admin | 11, 16 | Subscriptions overview (active, pending, expiring, distribution, ownership) and platform billing history (InstaPay pending / confirmed / rejected, references). |
| 11 | Settle sales share | Super Admin → Teacher | 17 | Separate from rental: eligible net collections, 30/70 split, held / available / paid / outstanding, manual transfers recorded and reconciled. |

## 2. Application status model (admin view)

`بانتظار الدفع` (no receipt yet) → `بانتظار مراجعة الدفع` (receipt uploaded) → `الدفع مؤكد · بانتظار الاعتماد` →
`مقبول · الحساب منشأ`; or `مرفوض` from either review state; `تفاوض Enterprise` for custom quotes (no payment).
Payment-evidence status (no receipt / receipt uploaded / confirmed / mismatched) is shown **separately** from the
application status so payment verification and account approval are never conflated.

Ordinary legacy contact leads (no plan) are listed in the same `/app/leads` area with an "استفسار عام" badge. The
distinction between legacy leads and subscription applications is a **data-model** matter (nullable plan/payment
columns on the existing `contact_leads` row, or a linked application record); the public Contact UI gets no selector.
The Super Admin filter tabs (الكل / طلبات الاشتراك / استفسارات عامة) are an admin-side convenience only.

## 3. Money rules shown in the designs
- Plans: Starter 499 EGP · 1 teacher · 100 active students · 100 GB · +10 EGP/extra student. Growth 999 · 3 · 300 · 300 GB · +7.
  Academy 1,999 · 5 · **600** · 1 TB · +5. Enterprise: custom price and limits.
- First confirmed payment: paid calendar month **+ 14 days**, applied once. Example used: confirmed 5 Nov 2026 →
  paid month to 5 Dec → bonus to **19 Dec 2026** (the next renewal date).
- Renewal invoice = plan price + extra students × per-student price (e.g. Starter 499 + 8 × 10 = **579 EGP**).
- Sales share: from **eligible net collections after payment fees and taxes**, 70% owner / 30% Droos; amounts are
  *held* during the refund window, then *available*, then paid by manual transfer and reconciled.
  Fictional example: 50,000 − 1,000 fees − 3,000 taxes = 46,000 → owner 32,200 (paid 20,000 + available 5,200 + held 7,000), Droos 13,800.

## 4. Teacher vs Centre differences
| | Teacher (`TEACHER`) | Centre / academy (`CENTER_ADMIN`) |
|---|---|---|
| Typical plan | any plan; screens use Starter | any plan; screens use Academy |
| Seat meter | 1 teacher seat (the owner) — full is normal, shown neutral | up to 5 teachers; at the limit it turns into a warning and **blocks "add teacher"** (screen 14) |
| Shell | Teacher sidebar (new items under **الحساب**) | Centre sidebar (new item under **الإعدادات**); no search/bell in header |
| Storage | own library | one pool shared by all centre teachers |
| Existing finance | settlements for *sales share* | classroom accounting stays in **الحسابات** — platform rental is a different page |
| Upgrade path | Growth / Academy | Enterprise for >5 teachers |
Institution type does **not** pick the plan; it only suggests the account type to provision (independent teacher →
`TEACHER`; online academy / training centre / school / university / other → `CENTER_ADMIN`, subject to the centre model).

## 5. Open questions for the product owner
1. Definition of "active student" and when it is counted (billing-day snapshot vs monthly peak).
2. Pro-rating of extra-student charges and plan changes mid-cycle; downgrade rules.
3. Does the centre model (attendance, gate cards, books) fit online academies and universities, or do they need a lighter centre profile?
4. VAT / tax presentation on subscription invoices.
5. Refund window length (drives the "held" balance) and who triggers manual settlements.
6. Should the Enterprise path use the same Contact form with no payment block?
7. The "الأكثر اختياراً" highlight on Growth is a design placeholder — keep, change, or drop it.
8. The existing Contact "expected students" ranges (1–50 … 1,000+) do not line up with plan limits (100/300/600); decide whether to replace them with a number.
