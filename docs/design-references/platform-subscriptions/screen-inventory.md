# Screen inventory

All images are **design references with fictional data**, watermarked "DEMO". "Captured shell" = the real, unmodified
React component rendered by the running app (against a local mock API with fictional users). "Injected content" =
HTML for the proposed page placed into the real shell's content area at capture time. "Reconstructed" = built from
verified source because it does not exist in the app yet. Nothing was captured from, or authenticated against,
production or any real account.

Proposed routes use new, non-colliding paths (`/app/subscriptions`, `/app/my-package`, `/app/bundles` and
the centre's `/app/center/accounts` already exist for other purposes).

## Public

### 01 — `01-public-home-pricing-section.png` (1440×6340)
- **Placement:** new `#pricing` section on `/` (Home), after "منظومة كاملة", plus an "الأسعار" link in `MarketingNav`.
- **Role:** guest. **Purpose:** introduce the four plans on the landing page.
- **Reused:** real `MarketingNav`, Home hero/sections/FAQ/CTA, `MarketingFooter`, chip/heading section pattern, `btn-primary`/`btn-soft`.
- **New later:** `PlanCard`, `PlanGrid`, nav link.
- **Data / APIs:** plan catalogue `GET /api/public/platform-plans` (key, name, monthlyPrice, teacherLimit, studentLimit, storageGb, extraStudentPrice, bonusDays=14, custom=false/true).
- **Shell:** captured (real Home). Teachers/packages sections show their real empty states because the mock API returns none. The pricing section is injected.

### 02 — `02-public-pricing-desktop.png` (1440×2322)
- **Placement:** `/pricing` (currently redirects to `/`; the redirect would be replaced). **Role:** guest.
- **Purpose:** full comparison — cards, comparison table, 4-step "how to start", revenue-share note.
- **Reused:** real `MarketingNav` (solid), `PageHero`, `MarketingFooter`, `card`, table pattern.
- **New later:** `PricingPage`, `PlanComparisonTable`, `HowItWorks`.
- **Data / APIs:** same catalogue endpoint. **Shell:** captured nav/hero(text swapped)/footer; body injected.

### 03 — `03-public-pricing-mobile.png` (390×4281)
- Same page at 390 px (mobile emulation). Cards stack in one column; comparison table is hidden below `md` because the cards already carry every field; hamburger nav is the real mobile nav. **Shell:** captured; body injected.

### 04 — `04-contact-plan-application.png` (1440×1727)
- **Placement:** `/contact?plan=growth` (existing page). **Role:** guest.
- **Purpose:** show the selected plan and expected counts inside the existing form; fields filled with fictional values.
- **Reused (unchanged):** all six existing fields, page hero, channel cards, submit button, footer. The existing `expectedStudents` select is kept.
- **Added in the mock-up:** selected-plan summary block with "change plan", an expected-teachers input, an over-limit hint, a "next: InstaPay" note. **No request-type selector.**
- **New later / data:** extend `POST /api/public/contact` (`ContactRequest`) with optional `planKey`, `expectedTeachers`; `institutionType` still free text.
- **Notes:** the "500 - 200" in the select is the app's own bidi rendering of the existing "200 - 500" option in an RTL select — pre-existing, not introduced here. **Shell:** captured; blocks injected into the real form.

### 05 — `05-contact-payment-and-receipt.png` (1440×2145)
- Same page after choosing a plan: InstaPay steps, amount due, reference, amount sent, receipt dropzone (file attached), acknowledgement, submit "أرسل الطلب والإيصال". InstaPay address is a fictional placeholder.
- **New later / data:** receipt upload `POST /api/public/contact/{id}/receipt` (multipart, image/PDF ≤ 5 MB) or in the same request; `paymentReference`, `amountSent`. **Shell:** captured; payment block injected.

### 06 — `06-application-pending-confirmation.png` (1440×1499)
- Post-submit state replacing the form card (the current thank-you card pattern): "received — awaiting payment review", reference `SUB-2026-0142`, four-step timeline, "nothing activated before review". Amber hourglass, **no success/paid state**.
- **Data:** `applicationRef`, `status`. **Shell:** captured; card content replaced.

## Super Admin (`SUPER_ADMIN`; sidebar = real admin sidebar, new items tagged "جديد")

### 07 — `07-super-admin-leads-list.png` (1440×1769)
- **Placement:** existing `/app/leads` ("طلبات التواصل", sidebar badge = pending reviews). **Purpose:** unified inbox of subscription applications and legacy inquiries.
- **Reused:** `Leads.jsx` list-card pattern, stat tiles, filter chips, search input, `EmptyState`.
- **New later:** application card variant (plan chip, usage chip, payment-evidence chip, status chip, reference), status filters, tabs (الكل / طلبات الاشتراك / استفسارات عامة), `GET /api/leads?type=&status=&q=` returning `planKey, expectedStudents, expectedTeachers, paymentEvidence, status, ref`.
- **Shell:** captured (real sidebar with two injected finance items, real header). Content injected.

### 08 — `08-super-admin-application-details.png` (1440×1245)
- **Route:** `/app/leads/:id`. **Purpose:** one application: applicant, proposed account type, plan vs usage (within limits), **step 1 payment verification** (receipt, claimed amount/reference) kept separate from **step 2 approval & provisioning** (locked until payment confirmed), audit timeline, first-payment rule.
- **New later:** `ApplicationDetail`, `ReceiptViewer`, `ProvisioningSteps`, `AuditTimeline` (reuses existing `/api/audit` conventions). APIs: `GET /api/leads/{id}`, `POST /api/leads/{id}/payment/confirm|reject`, `POST /api/leads/{id}/approve`.
- **Shell:** captured; content injected.

### 09 — `09-super-admin-payment-review.png` (1440×1245)
- **Placement:** modal over 08 (real `Modal` look). **Purpose:** record verified payment — amount received, statement reference, date, mandatory "I verified the money arrived", preview of the paid period (5 Nov → 5 Dec + 14 days → 19 Dec 2026), note that confirmation does not create the account.
- **Data:** `receivedAmount`, `reference`, `receivedOn`, `verifiedByAdmin`. **Shell:** captured; modal injected.

### 10 — `10-super-admin-reject-application.png` (1440×1245)
- **Placement:** modal over 08. **Purpose:** rejection reason (preset + free text), customer message, final confirmation, warning that refunds are manual.
- **Data:** `reasonCode`, `customerMessage`. **Shell:** captured; modal injected.

### 11 — `11-super-admin-subscriptions-overview.png` (1440×1268)
- **Route:** `/app/platform/subscriptions` ("اشتراكات المنصة", under المالية). **Purpose:** active / pending / expiring counts, recurring rental revenue (excludes sales), plan distribution, attention list, searchable table (client, plan, status, renewal, teachers, students, payment) with a detail panel and actions (record renewal payment, change plan, pause).
- **Reused:** stat tiles, filter bar, table pattern, `ProgressBar` look. **New later:** `SubscriptionsTable`, `SubscriptionPanel`. APIs: `GET /api/platform/subscriptions`, `PATCH …/{id}`.
- **Shell:** captured; content injected.

### 16 — `16-platform-billing-history.png` (1440×900)
- **Route:** `/app/platform/billing` ("فواتير الاشتراكات"). **Purpose:** subscription invoices across customers — InstaPay pending / confirmed / rejected, references, totals, Excel export. A note states that student collections / 70-30 settlements and classroom accounting live elsewhere.
- **Reused:** `Payments.jsx` table + chip filters, stat tiles, Excel button. APIs: `GET /api/platform/invoices`. **Shell:** captured; content injected.

## Teacher (`TEACHER`; real teacher sidebar, new items tagged under الحساب)

### 12 — `12-teacher-my-subscription.png` (1440×1018)
- **Route:** `/app/my-subscription` ("اشتراكي في دروس"). **Purpose:** plan and status, renewal date, first-payment bonus (already used), usage meters (teacher seat neutral at 1/1, active students 108/100 with extra charge, storage), next-invoice estimate, upgrade hint, invoice history.
- **Reused:** Center-home dark hero banner, stat tiles, meters, history table. **New later:** `SubscriptionHero`, `UsageMeters`, `InvoiceHistory`. APIs: `GET /api/me/subscription`, `GET /api/me/subscription/invoices`.
- **Shell:** captured; content injected. (Plan used: Starter.)

### 15 — `15-subscription-renewal.png` (1440×900)
- **Route:** `/app/my-subscription/renew`. **Purpose:** renewal wizard — summary (499 + 8 × 10 = 579 EGP), InstaPay steps, reference, amount, receipt, submit; note that the 14-day bonus applies to the first payment only; possible payment states (pending / confirmed / rejected).
- **APIs:** `POST /api/me/subscription/renewals` (multipart). **Shell:** captured; content injected.

### 17 — `17-teacher-settlements.png` (1440×1032)
- **Route:** `/app/settlements` ("التسويات والأرباح"). **Purpose:** sales revenue share, explicitly separate from rental. Gross 50,000 − fees 1,000 − taxes 3,000 = eligible net 46,000 → owner 70% = 32,200 / Droos 30% = 13,800; owner balance split into paid 20,000 + available 5,200 + held 7,000; outstanding 12,200; settlement history with transfer references and "reconciled / awaiting transfer" states; "request settlement".
- **New later:** `SettlementSummary`, `SettlementsTable`; admin-side manual transfer recording & reconciliation (not drawn). APIs: `GET /api/me/settlements`, `POST /api/me/settlements/request`.
- **Shell:** captured; content injected. (All figures fictional and internally consistent.)

## Centre (`CENTER_ADMIN`; real centre sidebar, new item under الإعدادات)

### 13 — `13-center-my-subscription.png` (1440×1224)
- **Route:** `/app/center/subscription` ("اشتراك المنصة"). **Purpose:** Academy plan (1,999 EGP, 5 teachers, 600 students, 1 TB shared), 90% student usage alert, teacher seat at limit, upgrade / Enterprise option, renewal and billing history. A note distinguishes it from the classroom accounting page "الحسابات".
- **Shell:** captured (note: the real centre header has no search/bell); content injected.

### 14 — `14-center-teacher-limit-warning.png` (1440×900)
- **Placement:** existing `/app/center/teachers` ("المدرسين والمجموعات") with a limit banner, disabled "مدرس جديد" button and a blocking modal offering to suspend a teacher or ask about Enterprise.
- **New later:** limit banner + modal; backend rejects creating a 6th teacher on Academy. APIs: `GET /api/center/me/limits`. **Shell:** captured; content injected.

## Items intentionally not drawn
Admin screen for recording manual settlement transfers; Enterprise quote workflow; email templates; plan-change confirmation; mobile versions of dashboard screens (only the public pricing page has a mobile reference, as requested).
