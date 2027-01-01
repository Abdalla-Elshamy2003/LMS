package com.manarah.platformsubscription.billing;

import com.fasterxml.jackson.databind.JsonNode;
import com.manarah.PeopleTestBase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.*;

/** From an application to a working account, then renewals, plan changes, the end of a period and the owner's sales share. */
@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=true", "manarah.demo.password=manarah123", "manarah.platform-admin.tenant-ids=1"})
@AutoConfigureMockMvc
class PlatformBillingFlowTest extends PeopleTestBase {
    static final String RUN = "platform-billing-" + UUID.randomUUID(), PASS = "TestPass123!";
    static final AtomicInteger N = new AtomicInteger(100);
    @DynamicPropertySource static void database(DynamicPropertyRegistry p) { com.manarah.TestDatabase.register(p, RUN); }

    @Autowired JdbcTemplate db;
    @Autowired PlatformBillingService billing;
    String admin;

    @BeforeEach void plans() throws Exception {
        admin = login("admin@manarah.io");
        for (Object[] p : new Object[][]{{"STARTER", 499, 1, 1}, {"GROWTH", 999, 3, 300}}) db.update("""
                INSERT INTO platform_plans (code, name, price, currency, published, public_key, pricing_mode, commercial_terms)
                VALUES (?, ?, ?, 'EGP', true, lower(?), 'FIXED', jsonb_build_object('version', 1, 'effectiveAt', '2026-01-01T00:00:00Z',
                 'eligibleAccountTypes', '["TEACHER","CENTER"]'::jsonb, 'billingPeriod', 'CALENDAR_MONTH',
                 'teacherSeats', jsonb_build_object('mode', 'LIMITED', 'value', ?::int), 'activeStudents', jsonb_build_object('mode', 'LIMITED', 'value', ?::int),
                 'storageBytes', jsonb_build_object('mode', 'LIMITED', 'value', 1000000), 'additionalStudentPrice', 10, 'features', '{}'::jsonb, 'restrictions', '{}'::jsonb))
                ON CONFLICT (code) DO NOTHING""", p[0], p[0], p[1], p[0], p[2], p[3]);
    }

    static LocalDate today() { return LocalDate.now(BillingInput.CAIRO); }
    static String ref() { return "TRX-" + UUID.randomUUID(); }
    static Map<String, Object> paid(Object amount, String reference) {
        return new HashMap<>(Map.of("receivedAmount", amount, "reference", reference, "receivedOn", today().toString(), "method", "INSTAPAY", "verifiedByAdmin", true));
    }
    long apply(String type, String plan) throws Exception {
        int n = N.incrementAndGet();
        var body = Map.of("planId", db.queryForObject("SELECT id FROM platform_plans WHERE code = ?", Long.class, plan), "accountType", type, "fullName", "صاحب الطلب " + n,
                "email", "apply" + n + "@example.com", "phone", "+2010" + String.format("%08d", n), "institutionName", "مؤسسة " + n, "expectedStudents", "50", "expectedTeachers", "1");
        var res = mvc.perform(MockMvcRequestBuilders.post("/api/public/platform/applications").header("Idempotency-Key", UUID.randomUUID().toString())
                .header("X-Forwarded-For", "10.9.0." + n)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))).andReturn().getResponse();
        assertThat(res.getStatus()).as(res.getContentAsString()).isEqualTo(201);
        return json.readTree(res.getContentAsString()).path("applicationId").asLong();
    }
    record Account(String token, long tenantId, long subscriptionId, String username) {}
    Account open(String type, String plan, int price) throws Exception {
        long id = apply(type, plan);
        post("/api/platform/admin/applications/" + id + "/confirm-payment", admin, paid(price, ref()));
        String user = "owner" + id;
        var body = new HashMap<String, Object>(Map.of("username", user, "password", PASS));
        if (type.equals("TEACHER")) body.put("slug", "owner-" + id);
        long tenant = post("/api/platform/admin/applications/" + id + "/approve", admin, body).path("review").path("ownerId").asLong();
        return new Account(signIn(user), tenant, db.queryForObject("SELECT id FROM platform_subscriptions WHERE tenant_id = ?", Long.class, tenant), user);
    }
    String signIn(String user) throws Exception { return post("/api/auth/login", null, Map.of("email", user, "password", PASS)).path("accessToken").asText(); }
    void endedDaysAgo(Account a, int days) {
        db.update("UPDATE platform_subscriptions SET starts_at = now() - interval '60 days', expires_at = ? WHERE id = ?",
                java.sql.Timestamp.from(today().minusDays(days).atStartOfDay(BillingInput.CAIRO).toInstant()), a.subscriptionId());
    }

    @Test void applicationBecomesAWorkingAccountOnlyAfterPaymentAndApproval() throws Exception {
        long id = apply("TEACHER", "STARTER");
        String base = "/api/platform/admin/applications/" + id, reference = ref();
        Map<String, Object> login = Map.of("username", "first.owner", "password", PASS, "slug", "first-owner");
        assertThat(code(POST, base + "/approve", admin, login)).isEqualTo(409);
        assertThat(code(POST, base + "/confirm-payment", admin, paid(498.99, reference))).isEqualTo(400);
        var unchecked = paid(499, reference); unchecked.put("verifiedByAdmin", false);
        assertThat(code(POST, base + "/confirm-payment", admin, unchecked)).isEqualTo(400);
        var future = paid(499, reference); future.put("receivedOn", today().plusDays(2).toString());
        assertThat(code(POST, base + "/confirm-payment", admin, future)).isEqualTo(400);
        for (String other : new String[]{login("teacher@manarah.io"), login("student@manarah.io")})
            assertThat(code(POST, base + "/confirm-payment", other, paid(499, reference))).isEqualTo(403);

        JsonNode confirmed = post(base + "/confirm-payment", admin, paid(499, reference));
        assertThat(confirmed.path("applicationStatus").asText()).isEqualTo("PAYMENT_CONFIRMED");
        assertThat(confirmed.path("financialConfirmationStatus").asText()).isEqualTo("FULLY_CONFIRMED");
        assertThat(confirmed.path("review").path("ownerId").isNull()).isTrue();
        assertThat(code(POST, base + "/confirm-payment", admin, paid(499, ref()))).isEqualTo(409);
        // The same transfer cannot pay for a second application.
        long second = apply("TEACHER", "STARTER");
        assertThat(code(POST, "/api/platform/admin/applications/" + second + "/confirm-payment", admin, paid(499, reference.toLowerCase()))).isEqualTo(409);

        // A refused sign-in leaves nothing behind.
        long tenants = db.queryForObject("SELECT count(*) FROM tenants", Long.class);
        assertThat(code(POST, base + "/approve", admin, Map.of("username", "first.owner", "password", "123", "slug", "first-owner"))).isEqualTo(400);
        assertThat(db.queryForObject("SELECT count(*) FROM tenants", Long.class)).isEqualTo(tenants);

        JsonNode approved = post(base + "/approve", admin, login);
        assertThat(approved.path("applicationStatus").asText()).isEqualTo("APPROVED");
        assertThat(approved.path("review").path("username").asText()).isEqualTo("first.owner");
        assertThat(approved.toString()).doesNotContain(PASS);
        assertThat(post(base + "/approve", admin, login).path("review").path("ownerId")).isEqualTo(approved.path("review").path("ownerId"));
        assertThat(db.queryForObject("SELECT count(*) FROM tenants", Long.class)).isEqualTo(tenants + 1);
        assertThat(code(POST, base + "/reject", admin, Map.of("reasonCode", "INCOMPLETE_DATA"))).isEqualTo(409);

        String owner = signIn("first.owner");
        JsonNode mine = get("/api/me/platform-subscription", owner);
        assertThat(mine.path("status").asText()).isEqualTo("ACTIVE");
        assertThat(mine.path("planKey").asText()).isEqualTo("starter");
        assertThat(mine.path("currentPeriodEnd").asText()).isEqualTo(RentalSubscription.monthAfter(today(), today().getDayOfMonth()).plusDays(14).toString());
        JsonNode invoices = get("/api/me/platform-subscription/invoices", owner);
        assertThat(invoices).hasSize(1);
        assertThat(invoices.get(0).path("bonusDays").asInt()).isEqualTo(14);
        assertThat(get("/api/me/platform-subscription/usage", owner).path("teacherSeats").path("limit").asInt()).isEqualTo(1);
        assertThat(get(base + "/events", admin).toString()).contains("PAYMENT_CONFIRMED", "APPLICATION_APPROVED");
    }

    @Test void rejectionNeedsAReasonAndClosesTheApplication() throws Exception {
        String base = "/api/platform/admin/applications/" + apply("CENTER", "GROWTH");
        assertThat(code(POST, base + "/reject", admin, Map.of("reasonCode", "BECAUSE"))).isEqualTo(400);
        assertThat(code(POST, base + "/reject", admin, Map.of("reasonCode", "OTHER"))).isEqualTo(400);
        JsonNode r = post(base + "/reject", admin, Map.of("reasonCode", "TRANSFER_NOT_RECEIVED", "customerMessage", "المبلغ ماوصلش"));
        assertThat(r.path("administrativeApprovalStatus").asText()).isEqualTo("REJECTED");
        assertThat(r.path("review").path("rejectMessage").asText()).isEqualTo("المبلغ ماوصلش");
        assertThat(code(POST, base + "/confirm-payment", admin, paid(999, ref()))).isEqualTo(409);
        assertThat(get("/api/platform/admin/applications?status=REJECTED", admin).toString()).contains("REJECTED").doesNotContain("\"SUBMITTED\"");
    }

    @Test void renewalIsPaidOnceAndFollowsThePeriodWithNoExtraBonus() throws Exception {
        Account a = open("TEACHER", "STARTER", 499);
        LocalDate end = LocalDate.parse(get("/api/me/platform-subscription", a.token()).path("currentPeriodEnd").asText());
        String renew = "/api/me/platform-subscription/renewals", reference = ref();
        assertThat(code(POST, renew, a.token(), Map.of("amount", 100, "reference", reference))).isEqualTo(400);
        long invoice = post(renew, a.token(), Map.of("amount", 499, "reference", reference)).path("id").asLong();
        assertThat(code(POST, renew, a.token(), Map.of("amount", 499, "reference", ref()))).isEqualTo(409);
        assertThat(get("/api/me/platform-subscription", a.token()).path("currentPeriodEnd").asText()).isEqualTo(end.toString());
        assertThat(code(POST, "/api/admin/platform-invoices/" + invoice + "/confirm", a.token(), paid(499, reference))).isEqualTo(403);

        ok(POST, "/api/admin/platform-invoices/" + invoice + "/confirm", admin, paid(499, reference));
        assertThat(code(POST, "/api/admin/platform-invoices/" + invoice + "/confirm", admin, paid(499, reference))).isEqualTo(409);
        JsonNode after = get("/api/me/platform-subscription", a.token());
        assertThat(after.path("currentPeriodEnd").asText()).isEqualTo(RentalSubscription.monthAfter(end, end.getDayOfMonth()).toString());

        // A refused one changes nothing, and another owner cannot read it.
        long refused = post(renew, a.token(), Map.of("amount", 499, "reference", ref())).path("id").asLong();
        ok(POST, "/api/admin/platform-invoices/" + refused + "/reject", admin, Map.of("reason", "التحويل مش ظاهر"));
        assertThat(get("/api/me/platform-subscription/invoices/" + refused, a.token()).path("rejectionReason").asText()).isEqualTo("التحويل مش ظاهر");
        assertThat(get("/api/me/platform-subscription", a.token()).path("currentPeriodEnd")).isEqualTo(after.path("currentPeriodEnd"));
        Account other = open("TEACHER", "STARTER", 499);
        assertThat(code(GET, "/api/me/platform-subscription/invoices/" + refused, other.token(), null)).isEqualTo(404);
        assertThat(get("/api/admin/platform-invoices?state=REJECTED", admin).path("total").asLong()).isPositive();
        assertThat(get("/api/admin/platform-invoices/summary", admin).path("confirmedThisMonthAmount").decimalValue()).isGreaterThanOrEqualTo(new BigDecimal("998"));
    }

    @Test void lateRenewalKeepsItsDatesInGraceAndStartsTodayAfterIt() throws Exception {
        Account grace = open("TEACHER", "STARTER", 499), expired = open("TEACHER", "STARTER", 499);
        endedDaysAgo(grace, 3); endedDaysAgo(expired, 20);
        assertThat(get("/api/me/platform-subscription", grace.token()).path("status").asText()).isEqualTo("GRACE");
        assertThat(get("/api/me/platform-subscription", expired.token()).path("status").asText()).isEqualTo("EXPIRED");
        assertThat(post("/api/admin/platform-subscriptions/" + grace.subscriptionId() + "/renewal-payments", admin, paid(499, ref())).path("periodStart").asText())
                .isEqualTo(today().minusDays(3).toString());
        assertThat(post("/api/admin/platform-subscriptions/" + expired.subscriptionId() + "/renewal-payments", admin, paid(499, ref())).path("periodStart").asText())
                .isEqualTo(today().toString());
        assertThat(get("/api/me/platform-subscription", expired.token()).path("status").asText()).isEqualTo("ACTIVE");
    }

    @Test void monthEndsComeBackToTheirOwnDay() {
        LocalDate feb = RentalSubscription.monthAfter(LocalDate.of(2027, 1, 31), 31);
        assertThat(feb).isEqualTo(LocalDate.of(2027, 2, 28));
        assertThat(RentalSubscription.monthAfter(feb, 31)).isEqualTo(LocalDate.of(2027, 3, 31));
    }

    @Test void endedOrPausedSubscriptionLocksCourseEditingOnly() throws Exception {
        Account a = open("TEACHER", "STARTER", 499);
        long course = course(a.token(), "كورس قبل الانتهاء");
        endedDaysAgo(a, 1);
        Reply locked = send(POST, "/api/courses", a.token(), Map.of("title", "جديد", "subject", "علوم", "price", 0));
        assertThat(locked.status()).isEqualTo(403);
        assertThat(locked.body().toString()).contains("SUBSCRIPTION_READ_ONLY");
        get("/api/courses/" + course, a.token());
        assertThat(student(a.token(), "طالب بعد الانتهاء")).isPositive();
        post("/api/admin/platform-subscriptions/" + a.subscriptionId() + "/renewal-payments", admin, paid(499, ref()));
        course(a.token(), "رجع يشتغل");

        assertThat(code(POST, "/api/admin/platform-subscriptions/" + a.subscriptionId() + "/pause", admin, Map.of("reason", " "))).isEqualTo(400);
        ok(POST, "/api/admin/platform-subscriptions/" + a.subscriptionId() + "/pause", admin, Map.of("reason", "طلب العميل"));
        assertThat(get("/api/me/platform-subscription", a.token()).path("status").asText()).isEqualTo("SUSPENDED");
        assertThat(code(POST, "/api/courses", a.token(), Map.of("title", "جديد", "subject", "علوم", "price", 0))).isEqualTo(403);
        ok(POST, "/api/admin/platform-subscriptions/" + a.subscriptionId() + "/resume", admin, Map.of());
        course(a.token(), "بعد الإيقاف");

        // Owners from before the plans are never restricted.
        String legacy = login("teacher@manarah.io");
        assertThat(course(legacy, "كورس قديم")).isPositive();
        // Each stage is announced once.
        endedDaysAgo(a, 2);
        assertThat(billing.sendNotices()).isPositive();
        assertThat(billing.sendNotices()).isZero();
    }

    @Test void centerSeatsAndPlanChangeStartWithTheNextInvoice() throws Exception {
        Account c = open("CENTER", "STARTER", 499);
        Map<String, Object> one = Map.of("name", "مدرس أول", "subject", "علوم", "phone", "01012340001", "centerPercent", 30, "active", true);
        Map<String, Object> two = Map.of("name", "مدرس تاني", "subject", "علوم", "phone", "01012340002", "centerPercent", 30, "active", true);
        ok(POST, "/api/center/teachers", c.token(), one);
        assertThat(get("/api/center/me/limits", c.token()).path("teacherSeats").path("used").asInt()).isEqualTo(1);
        Reply full = send(POST, "/api/center/teachers", c.token(), two);
        assertThat(full.status()).isEqualTo(409);
        assertThat(full.body().toString()).contains("TEACHER_LIMIT_REACHED");

        String changes = "/api/me/platform-subscription/plan-change-requests";
        assertThat(code(POST, changes, c.token(), Map.of("targetPlanKey", "starter"))).isEqualTo(409);
        assertThat(code(POST, changes, c.token(), Map.of("targetPlanKey", "nothing"))).isEqualTo(400);
        long first = post(changes, c.token(), Map.of("targetPlanKey", "growth")).path("id").asLong();
        assertThat(code(POST, changes, c.token(), Map.of("targetPlanKey", "growth"))).isEqualTo(409);
        ok(DELETE, changes + "/" + first, c.token(), null);
        long id = post(changes, c.token(), Map.of("targetPlanKey", "growth", "note", "محتاج مدرسين أكتر")).path("id").asLong();
        ok(POST, "/api/admin/platform-plan-change-requests/" + id + "/approve", admin, Map.of());

        JsonNode waiting = get("/api/me/platform-subscription", c.token());
        assertThat(waiting.path("planKey").asText()).isEqualTo("starter");
        assertThat(waiting.path("pendingPlanChange").path("state").asText()).isEqualTo("SCHEDULED");
        assertThat(waiting.path("upcomingInvoice").path("total").decimalValue()).isEqualByComparingTo("999");
        // Paid ahead of time: the new plan waits for its own period.
        post("/api/admin/platform-subscriptions/" + c.subscriptionId() + "/renewal-payments", admin, paid(999, ref()));
        assertThat(get("/api/me/platform-subscription", c.token()).path("planKey").asText()).isEqualTo("starter");
        db.update("UPDATE platform_subscriptions SET next_plan_from = ? WHERE id = ?", java.sql.Date.valueOf(today()), c.subscriptionId());
        assertThat(get("/api/me/platform-subscription", c.token()).path("planKey").asText()).isEqualTo("growth");
        ok(POST, "/api/center/teachers", c.token(), two);
        // Back to one seat with two working teachers is refused, by either side.
        assertThat(code(POST, changes, c.token(), Map.of("targetPlanKey", "starter"))).isEqualTo(409);
        assertThat(code(PATCH, "/api/admin/platform-subscriptions/" + c.subscriptionId() + "/plan", admin, Map.of("planKey", "starter"))).isEqualTo(409);
    }

    @Test void extraStudentsAreChargedAndAdminPagesAreTheAdminsOnly() throws Exception {
        Account a = open("TEACHER", "STARTER", 499);
        long course = course(a.token(), "كورس الزيادة");
        for (int i = 0; i < 3; i++) {
            long s = student(a.token(), "طالب زيادة " + i);
            db.update("INSERT INTO enrollments (tenant_id, student_id, course_id, status, enrolled_at) VALUES (?,?,?,'ACTIVE',now())", a.tenantId(), s, course);
        }
        JsonNode due = get("/api/me/platform-subscription", a.token()).path("upcomingInvoice");
        assertThat(due.path("extraStudents").asInt()).isEqualTo(2);
        assertThat(due.path("total").decimalValue()).isEqualByComparingTo("519");
        for (String path : new String[]{"/api/admin/platform-subscriptions", "/api/admin/platform-subscriptions/summary", "/api/admin/platform-invoices", "/api/admin/settlements",
                "/api/admin/settlement-payouts", "/api/admin/platform-plan-change-requests"}) {
            get(path, admin);
            assertThat(code(GET, path, a.token(), null)).as(path).isEqualTo(403);
            assertThat(code(GET, path, login("branch@manarah.io"), null)).as(path).isEqualTo(403);
        }
        for (String path : new String[]{"/api/me/platform-subscription", "/api/me/settlements/summary"}) {
            assertThat(code(GET, path, login("student@manarah.io"), null)).isEqualTo(403);
            assertThat(code(GET, path, admin, null)).isEqualTo(403);
        }
        // An owner from before the plans joins one with a first payment, once.
        JsonNode legacy = get("/api/admin/platform-subscriptions/unsubscribed-owners", admin);
        for (JsonNode o : legacy) if (o.path("type").asText().equals("TEACHER")) {
            var start = Map.of("ownerId", o.path("id").asLong(), "planKey", "growth", "payment", paid(999, ref()));
            assertThat(post("/api/admin/platform-subscriptions", admin, start).path("status").asText()).isEqualTo("ACTIVE");
            assertThat(code(POST, "/api/admin/platform-subscriptions", admin, start)).isEqualTo(409);
            break;
        }
    }

    @Test void ownersShareOfSalesIsHeldRequestedAndPaidOnce() throws Exception {
        Account a = open("TEACHER", "STARTER", 499);
        long course = course(a.token(), "كورس مدفوع"), buyer = student(a.token(), "مشتري");
        sale(a, course, buyer, "1000.00", 30, "PAID", "CARD", null);
        sale(a, course, buyer, "100.01", 1, "PAID", "CARD", null);
        sale(a, course, buyer, "300.00", 25, "REFUNDED", "CARD", null);
        sale(a, course, buyer, "50.00", 25, "PAID", "CARD", "SANDBOX-1");
        sale(a, course, buyer, "70.00", 25, "PENDING", "CARD", null);
        String mine = "/api/me/settlements";
        JsonNode s = get(mine + "/summary", a.token());
        assertThat(s.path("grossCollections").decimalValue()).isEqualByComparingTo("1400.01");
        assertThat(s.path("eligibleNet").decimalValue()).isEqualByComparingTo("1100.01");
        assertThat(s.path("ownerShare").decimalValue()).isEqualByComparingTo("770.01");
        assertThat(s.path("platformShare").decimalValue()).isEqualByComparingTo("330.00");
        assertThat(s.path("balance").path("available").decimalValue()).isEqualByComparingTo("700");
        assertThat(s.path("balance").path("held").decimalValue()).isEqualByComparingTo("70.01");
        assertThat(get(mine + "/lines", a.token()).toString()).doesNotContain("مشتري");
        Account other = open("TEACHER", "STARTER", 499);
        assertThat(get(mine + "/summary", other.token()).path("grossCollections").decimalValue()).isZero();
        assertThat(code(POST, mine + "/requests", other.token(), null)).isEqualTo(409);

        long payout = post(mine + "/requests", a.token(), null).path("id").asLong();
        assertThat(code(POST, mine + "/requests", a.token(), null)).isEqualTo(409);
        assertThat(get(mine + "/summary", a.token()).path("balance").path("available").decimalValue()).isZero();
        String admins = "/api/admin/settlement-payouts", reference = ref();
        var transfer = Map.of("method", "INSTAPAY", "reference", reference, "transferredOn", today().toString());
        assertThat(code(POST, admins + "/" + payout + "/reconcile", admin, null)).isEqualTo(409);
        ok(POST, admins + "/" + payout + "/transfer", admin, transfer);
        assertThat(code(POST, admins + "/" + payout + "/transfer", admin, transfer)).isEqualTo(409);
        ok(POST, admins + "/" + payout + "/reconcile", admin, null);
        JsonNode done = get(mine + "/summary", a.token()).path("balance");
        assertThat(done.path("paid").decimalValue()).isEqualByComparingTo("700");
        assertThat(done.path("outstanding").decimalValue()).isEqualByComparingTo("70.01");

        // A correction in the owner's favour opens 70; the same transfer recorded twice is one payout.
        ok(POST, "/api/admin/settlement-adjustments", admin, Map.of("ownerId", a.tenantId(), "kind", "ADJUSTMENT", "amount", -100, "description", "تصحيح", "idempotencyKey", UUID.randomUUID().toString()));
        var pay = new HashMap<String, Object>(Map.of("ownerId", a.tenantId(), "amount", 70, "method", "INSTAPAY", "reference", ref(), "transferredOn", today().toString(), "idempotencyKey", UUID.randomUUID().toString()));
        long first = post(admins, admin, pay).path("id").asLong();
        assertThat(post(admins, admin, pay).path("id").asLong()).isEqualTo(first);
        pay.put("idempotencyKey", UUID.randomUUID().toString()); pay.put("reference", ref());
        assertThat(code(POST, admins, admin, pay)).isEqualTo(400);
        // Cancelling a disputed transfer gives the amount back.
        ok(POST, admins + "/" + first + "/dispute", admin, Map.of("reason", "ماوصلش"));
        ok(POST, admins + "/" + first + "/cancel", admin, Map.of("reason", "ماوصلش"));
        assertThat(get(mine + "/summary", a.token()).path("balance").path("available").decimalValue()).isEqualByComparingTo("70");
        JsonNode row = get("/api/admin/settlements", admin).path("items").get(0);
        assertThat(row.path("ownerId").asLong()).isEqualTo(a.tenantId());
        assertThat(row.path("balance").path("available").decimalValue()).isEqualByComparingTo("70");
    }

    void sale(Account a, long course, long student, String amount, int daysAgo, String status, String method, String provider) {
        db.update("INSERT INTO course_purchase_orders (tenant_id, course_id, student_id, user_id, amount, currency, status, payment_method, provider_reference, reference, paid_at, refunded_at, created_at)"
                        + " VALUES (?,?,?,(SELECT min(id) FROM users WHERE tenant_id = ?),?,'EGP',?,?,?,?, (CASE WHEN ? <> 'PENDING' THEN now() - make_interval(days => ?) END)::text, CASE WHEN ? = 'REFUNDED' THEN now() END, now()::text)",
                a.tenantId(), course, student, a.tenantId(), new BigDecimal(amount), status, method, provider, "T-" + UUID.randomUUID(), status, daysAgo, status);
    }

    @Test void aPaymentRecordedByMistakeCanBeTakenBack() throws Exception {
        String branch = login("branch@manarah.io"), teacher = login("teacher@manarah.io");
        long s = student(admin, "طالب الدفعة الغلط");
        JsonNode created = post("/api/payments/invoices", admin, Map.of("studentId", s, "title", "مصاريف", "totalAmount", 300, "installments",
                java.util.List.of(Map.of("amount", 100, "dueDate", today().toString()), Map.of("amount", 200, "dueDate", today().plusDays(30).toString()))));
        long invoice = created.path("invoice").path("id").asLong();
        post("/api/payments/record", admin, Map.of("invoiceId", invoice, "amount", 100, "method", "CASH"));
        JsonNode two = post("/api/payments/record", admin, Map.of("invoiceId", invoice, "amount", 200, "method", "CASH"));
        assertThat(two.path("invoice").path("status").asText()).isEqualTo("PAID");
        long wrong = 0;
        for (JsonNode p : two.path("payments")) if (p.path("amount").decimalValue().compareTo(new BigDecimal(200)) == 0) wrong = p.path("id").asLong();
        String path = "/api/payments/" + wrong + "/void";
        assertThat(code(POST, path, teacher, Map.of("reason", "غلطة"))).isEqualTo(403);
        assertThat(code(POST, path, admin, Map.of("reason", " "))).isEqualTo(400);
        JsonNode back = post(path, branch, Map.of("reason", "اتسجلت على طالب غلط"));
        assertThat(back.path("invoice").path("status").asText()).isEqualTo("PARTIAL");
        assertThat(back.path("invoice").path("paidAmount").decimalValue()).isEqualByComparingTo("100");
        int paid = 0;
        for (JsonNode i : back.path("installments")) if (i.path("status").asText().equals("PAID")) paid++;
        assertThat(paid).isEqualTo(1);
        assertThat(back.path("payments").toString()).contains("اتسجلت على طالب غلط");
        assertThat(code(POST, path, branch, Map.of("reason", "تاني مرة"))).isEqualTo(409);
        // The right payment can be recorded straight away: the cancelled one is not its double.
        assertThat(post("/api/payments/record", admin, Map.of("invoiceId", invoice, "amount", 200, "method", "CASH")).path("invoice").path("status").asText()).isEqualTo("PAID");
    }
}
