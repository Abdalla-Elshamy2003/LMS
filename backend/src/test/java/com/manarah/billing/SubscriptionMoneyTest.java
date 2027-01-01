package com.manarah.billing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manarah.billing.gateway.FawryGateway;
import com.manarah.subscription.PlanAccess;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Codes, requests, receipts and what keeps a course open: each piece of money counts once and nothing is lost. */
@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=true", "manarah.demo.password=manarah123", "manarah.public-app-url=https://droos.example"
}) @AutoConfigureMockMvc
class SubscriptionMoneyTest {
    static final String RUN = "money-" + UUID.randomUUID(), PASS = "TestPass123!", YEAR = "الصف الثالث الثانوي";
    @DynamicPropertySource static void database(DynamicPropertyRegistry p) { com.manarah.TestDatabase.register(p, RUN); }

    static class Gateway implements FawryGateway {
        final AtomicInteger next = new AtomicInteger(5000);
        final Set<String> paid = ConcurrentHashMap.newKeySet();
        @Override public boolean configured() { return true; }
        @Override public FawryCode createFawryCode(String number, BigDecimal total, Customer c, List<Item> items, String webhookUrl, String returnUrl) {
            int n = next.incrementAndGet();
            return new FawryCode("" + n, "key" + n, "98" + n, Instant.now().plus(1, ChronoUnit.DAYS));
        }
        @Override public Optional<Boolean> isPaid(String id) { return Optional.of(paid.contains(id)); }
        @Override public boolean validPaidSignature(String id, String key, String method, String hash) { return ("signed:" + id + key + method).equals(hash); }
        @Override public boolean validCancelSignature(String ref, String method, String hash) { return ("signed:" + ref + method).equals(hash); }
    }
    @TestConfiguration static class Config { @Bean @Primary Gateway gateway() { return new Gateway(); } }

    record Reply(int status, JsonNode body) {}

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @Autowired Gateway gateway;
    @Autowired PlanAccess access;
    static final AtomicInteger seq = new AtomicInteger();
    String admin, teacher, slug;
    long academy, course, plan;

    Reply send(MockHttpServletRequestBuilder req, String token, Object body) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        req.header("X-Forwarded-For", "10." + ThreadLocalRandom.current().nextInt(250) + "." + ThreadLocalRandom.current().nextInt(250) + ".7");
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        var r = mvc.perform(req).andReturn().getResponse();
        String text = r.getContentAsString();
        return new Reply(r.getStatus(), text.isBlank() ? json.nullNode() : json.readTree(text));
    }
    JsonNode ok(MockHttpServletRequestBuilder req, String token, Object body) throws Exception {
        Reply r = send(req, token, body);
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body();
    }
    String login(String user, String pass) throws Exception { return ok(post("/api/auth/login"), null, Map.of("email", user, "password", pass)).path("accessToken").asText(); }
    String student(String name) throws Exception {
        int n = seq.incrementAndGet();
        return ok(post("/api/public/register"), null, Map.of("fullName", name, "email", "money" + n + "@example.com", "password", PASS,
                "phone", String.format("010%08d", n), "tenantSlug", slug, "grade", YEAR)).path("accessToken").asText();
    }

    /** A teacher of their own for every test: one priced course, and the year sold for 2 months (200) or 12 (900). */
    @BeforeEach void teacher() throws Exception {
        int n = seq.incrementAndGet();
        slug = "money-" + n;
        admin = login("admin@manarah.io", "manarah123");
        academy = ok(post("/api/academies"), admin, Map.of("name", "مستر " + n, "slug", slug, "username", "money.teacher" + n, "password", PASS)).path("id").asLong();
        db.update("update teacher_academies set published = true where id = ?", academy);
        teacher = login("money.teacher" + n, PASS);
        for (String m : List.of("VODAFONE_CASH", "INSTAPAY")) ok(put("/api/admin/payment-methods/" + m), admin, Map.of("enabled", true, "account", "01011110000"));
        course = newCourse("كورس المدرس", 100);
        plan = ok(put("/api/plans"), teacher, Map.of("year", YEAR, "subject", "الرياضيات", "price", 200, "months", 2,
                "extraOptions", List.of(Map.of("months", 12, "price", 900)))).path("id").asLong();
    }
    long newCourse(String title, int price) throws Exception {
        return ok(post("/api/courses"), teacher, Map.of("title", title, "price", price, "subject", "الرياضيات", "grade", YEAR)).path("summary").path("id").asLong();
    }
    JsonNode invoice(String student, int months, String method) throws Exception {
        return ok(post("/api/me/invoices"), student, Map.of("planId", plan, "months", months, "method", method));
    }
    String status(String student, long invoice) throws Exception { return ok(get("/api/me/invoices/" + invoice), student, null).path("status").asText(); }
    int open(String student, long course) throws Exception { return send(get("/api/courses/" + course), student, null).status(); }
    long monthsLeft(String student) throws Exception {
        JsonNode s = ok(get("/api/me/subscriptions"), student, null).get(0);
        return s.path("endsAt").isNull() ? 0 : Math.round(ChronoUnit.DAYS.between(Instant.now(), Instant.parse(s.path("endsAt").asText())) / 30.4);
    }
    String planCode(Integer months) throws Exception {
        return ok(post("/api/plans/" + plan + "/codes"), teacher, months == null ? Map.of("count", 1) : Map.of("count", 1, "months", months)).get(0).path("code").asText();
    }
    long requestOf(String name) throws Exception {
        for (JsonNode r : ok(get("/api/plans/requests"), teacher, null)) if (name.equals(r.path("studentName").asText())) return r.path("id").asLong();
        return 0;
    }
    JsonNode bundle() throws Exception {
        return ok(post("/api/bundles"), admin, Map.of("slug", slug + "-pack", "name", "باقة", "price", 500, "published", true,
                "members", List.of(Map.of("academyId", academy, "subject", "الرياضيات"))));
    }
    void expirePlan() {
        db.update("update plan_subscriptions set ends_at = cast(now() - interval '1 minute' as text) where plan_id = ? and status = 'ACTIVE'", plan);
        access.expire(Instant.now());
    }

    /** Sends the same code from every student at the same moment. */
    List<Integer> race(String code, List<String> students) throws Exception {
        var pool = Executors.newFixedThreadPool(students.size());
        var gate = new CyclicBarrier(students.size());
        try {
            List<Future<Integer>> all = new ArrayList<>();
            for (String s : students) all.add(pool.submit(() -> {
                gate.await();
                return send(post("/api/courses/redeem-code"), s, Map.of("code", code)).status();
            }));
            List<Integer> out = new ArrayList<>();
            for (var f : all) out.add(f.get(60, TimeUnit.SECONDS));
            return out;
        } finally { pool.shutdownNow(); }
    }
    List<String> crowd() throws Exception {
        List<String> out = new ArrayList<>();
        for (int i = 0; i < 6; i++) out.add(student("زحمة " + i));
        return out;
    }
    void oneWinner(List<Integer> replies) {
        assertThat(replies.stream().filter(x -> x == 200).count()).as(replies.toString()).isEqualTo(1);
        assertThat(replies.stream().filter(x -> x == 409).count()).as(replies.toString()).isEqualTo(replies.size() - 1);
    }

    @Test void aCourseCodeHasOneWinner() throws Exception {
        String code = ok(post("/api/courses/" + course + "/access-codes"), teacher, Map.of("count", 1)).get(0).path("code").asText();
        oneWinner(race(code, crowd()));
        assertThat(db.queryForObject("select count(*) from enrollments where course_id = ? and status = 'ACTIVE'", Long.class, course)).isEqualTo(1);
    }

    @Test void aSubscriptionCodeHasOneWinner() throws Exception {
        oneWinner(race(planCode(null), crowd()));
        assertThat(db.queryForObject("select count(*) from plan_subscriptions where plan_id = ?", Long.class, plan)).isEqualTo(1);
    }

    @Test void aPackageCodeHasOneWinner() throws Exception {
        long id = bundle().path("id").asLong();
        String code = ok(post("/api/bundles/" + id + "/codes"), admin, Map.of("count", 1)).get(0).path("code").asText();
        oneWinner(race(code, crowd()));
        assertThat(db.queryForObject("select count(*) from bundle_subscriptions where bundle_id = ?", Long.class, id)).isEqualTo(1);
    }

    @Test void aCodeStartsItsOwnMonthsNotTheOldRequests() throws Exception {
        String s = student("طالب الكود");
        long invoice = invoice(s, 12, "INSTAPAY").path("id").asLong();
        // The teacher sees what was asked for, not the plan's base price.
        JsonNode asked = ok(get("/api/plans/requests"), teacher, null).get(0);
        assertThat(asked.path("months").asInt()).isEqualTo(12);
        assertThat(asked.path("price").decimalValue()).isEqualByComparingTo("900");

        ok(post("/api/courses/redeem-code"), s, Map.of("code", planCode(null)));
        assertThat(monthsLeft(s)).isEqualTo(2);
        assertThat(status(s, invoice)).isEqualTo("CANCELLED");
        assertThat(send(post("/api/admin/invoices/" + invoice + "/confirm"), admin, Map.of()).status()).isEqualTo(409);
        assertThat(ok(get("/api/plans/requests"), teacher, null)).isEmpty();

        // The teacher renewing at the desk: the plan's months again, or another length it is sold for.
        long studentId = db.queryForObject("select student_id from plan_subscriptions where plan_id = ? limit 1", Long.class, plan);
        invoice(s, 12, "INSTAPAY");
        ok(post("/api/plans/" + plan + "/students/" + studentId + "/renew"), teacher, null);
        assertThat(monthsLeft(s)).isEqualTo(4);
        assertThat(send(post("/api/plans/" + plan + "/students/" + studentId + "/renew"), teacher, Map.of("months", 5)).status()).isEqualTo(400);

        // A code keeps the length it was made for when the plan changes later.
        String year = planCode(12), base = planCode(null);
        ok(put("/api/plans"), teacher, Map.of("id", plan, "price", 300, "months", 3, "extraOptions", List.of()));
        String other = student("طالب السنة"), third = student("طالب الشهرين");
        ok(post("/api/courses/redeem-code"), other, Map.of("code", year));
        ok(post("/api/courses/redeem-code"), third, Map.of("code", base));
        assertThat(monthsLeft(other)).isEqualTo(12);
        assertThat(monthsLeft(third)).isEqualTo(2);
    }

    @Test void aReceiptUnderReviewSurvivesACodeAndIsNeverRejectedAway() throws Exception {
        String s = student("طالب الإيصال");
        long invoice = invoice(s, 2, "INSTAPAY").path("id").asLong();
        mvc.perform(multipart("/api/me/invoices/" + invoice + "/receipt").param("reference", "IP-1").header("Authorization", "Bearer " + s));
        long request = requestOf("طالب الإيصال");
        assertThat(send(post("/api/plan-subscriptions/" + request + "/reject"), teacher, Map.of("reason", "مش عارفه")).status()).isEqualTo(409);

        ok(post("/api/courses/redeem-code"), s, Map.of("code", planCode(null)));
        assertThat(monthsLeft(s)).isEqualTo(2);
        assertThat(status(s, invoice)).isEqualTo("AWAITING_REVIEW");
        long payment = db.queryForObject("select id from payment_submissions where invoice_id = ?", Long.class, invoice);
        // Two people approve at once: the paid months are added once, after the running period.
        var pool = Executors.newFixedThreadPool(2);
        var gate = new CyclicBarrier(2);
        Callable<Integer> approve = () -> { gate.await(); return send(post("/api/admin/payments/" + payment + "/approve"), admin, null).status(); };
        assertThat(List.of(pool.submit(approve), pool.submit(approve)).stream().map(f -> { try { return f.get(); } catch (Exception e) { return -1; } }).toList())
                .containsExactlyInAnyOrder(200, 409);
        pool.shutdown();
        assertThat(monthsLeft(s)).isEqualTo(4);
    }

    @Test void rejectingARequestKeepsTheMoneysHistory() throws Exception {
        String s = student("طالب مرفوض");
        JsonNode fawry = invoice(s, 2, "FAWRY");
        String gid = "" + gateway.next.get();
        long request = requestOf("طالب مرفوض");
        ok(post("/api/plan-subscriptions/" + request + "/reject"), teacher, Map.of("reason", "السنة مش مناسبة"));
        assertThat(status(s, fawry.path("id").asLong())).isEqualTo("CANCELLED");
        JsonNode mine = ok(get("/api/me/subscriptions"), s, null).get(0);
        assertThat(mine.path("rejection").asText()).isEqualTo("السنة مش مناسبة");
        assertThat(db.queryForObject("select count(*) from notifications where body like '%السنة مش مناسبة%'", Long.class)).isPositive();
        assertThat(ok(get("/api/plans/" + plan + "/subscribers"), teacher, null)).isEmpty();

        // The code is paid anyway: the invoice is found, nothing starts by itself, and head office hears about it.
        gateway.paid.add(gid);
        assertThat(pay(gid).body().path("status").asText()).isEqualTo("paid");
        assertThat(open(s, course)).isEqualTo(403);
        assertThat(db.queryForObject("select count(*) from notifications where body like ?", Long.class, "%" + fawry.path("number").asText() + "%مبقاش مستني دفع%")).isPositive();
        // They can ask again.
        ok(post("/api/me/plans/" + plan + "/request"), s, null);
        assertThat(ok(get("/api/me/subscriptions"), s, null).get(0).hasNonNull("rejection")).isFalse();
    }

    Reply pay(String gid) throws Exception {
        return send(post("/api/public/payments/fawaterak/webhook_json"), null, Map.of("invoice_id", gid, "invoice_key", "key" + gid,
                "payment_method", "Fawry", "invoice_status", "paid", "hashKey", "signed:" + gid + "key" + gid + "Fawry"));
    }

    @Test void aRenewedFawryInvoiceStillTakesItsOldCode() throws Exception {
        String s = student("طالب فوري");
        long invoice = invoice(s, 2, "FAWRY").path("id").asLong();
        String first = "" + gateway.next.get();
        db.update("update payment_invoices set expires_at = now() - interval '1 minute' where id = ?", invoice);
        ok(post("/api/me/invoices/" + invoice + "/renew"), s, null);
        String second = "" + gateway.next.get();
        // The old code running out at the gateway leaves the new one alone.
        ok(post("/api/public/payments/fawaterak/webhook_json"), null, Map.of("referenceId", "key" + first, "paymentMethod", "Fawry",
                "hashKey", "signed:key" + first + "Fawry"));
        assertThat(status(s, invoice)).isEqualTo("UNPAID");
        gateway.paid.add(first);
        assertThat(pay(first).body().path("status").asText()).isEqualTo("paid");
        assertThat(status(s, invoice)).isEqualTo("PAID");
        assertThat(monthsLeft(s)).isEqualTo(2);
        // Paid twice, with both codes: one period, and head office is told to return the other.
        gateway.paid.add(second);
        assertThat(pay(second).body().path("status").asText()).isEqualTo("already_paid");
        assertThat(monthsLeft(s)).isEqualTo(2);
        assertThat(db.queryForObject("select count(*) from notifications where title = 'فاتورة اتدفعت مرتين'", Long.class)).isPositive();
    }

    @Test void aPriceChangeReplacesTheOpenInvoice() throws Exception {
        String s = student("طالب السعر");
        JsonNode old = invoice(s, 2, "INSTAPAY");
        assertThat(invoice(s, 2, "INSTAPAY").path("id").asLong()).isEqualTo(old.path("id").asLong());
        ok(put("/api/plans"), teacher, Map.of("id", plan, "price", 250, "months", 2));
        JsonNode now = invoice(s, 2, "INSTAPAY");
        assertThat(now.path("total").decimalValue()).isEqualByComparingTo("250");
        assertThat(status(s, old.path("id").asLong())).isEqualTo("CANCELLED");
    }

    @Test void aCourseStaysOpenWhileAnythingCoversIt() throws Exception {
        String s = student("طالب التغطية");
        long own = newCourse("كورس اشتراه لوحده", 150);
        long pack = bundle().path("id").asLong();
        String packCode = ok(post("/api/bundles/" + pack + "/codes"), admin, Map.of("count", 1)).get(0).path("code").asText();
        ok(post("/api/courses/redeem-code"), s, Map.of("code", packCode));
        // The plan starts while the package already has everything open; the package ends first.
        ok(post("/api/courses/redeem-code"), s, Map.of("code", planCode(null)));
        String ownCode = ok(post("/api/courses/" + own + "/access-codes"), teacher, Map.of("count", 1)).get(0).path("code").asText();
        ok(post("/api/courses/redeem-code"), s, Map.of("code", ownCode));
        long sub = ok(get("/api/bundles/" + pack + "/subscribers"), admin, null).path("items").get(0).path("id").asLong();
        ok(delete("/api/bundles/subscriptions/" + sub), admin, null);
        assertThat(open(s, course)).isEqualTo(200);
        assertThat(open(s, own)).isEqualTo(200);
        // Then the plan: only the course bought with its own code is left.
        expirePlan();
        assertThat(open(s, course)).isEqualTo(403);
        assertThat(open(s, own)).isEqualTo(200);
        // A code for a course that is open for good is refused, and stays usable.
        String spare = ok(post("/api/courses/" + own + "/access-codes"), teacher, Map.of("count", 1)).get(0).path("code").asText();
        assertThat(send(post("/api/courses/redeem-code"), s, Map.of("code", spare)).status()).isEqualTo(409);
        ok(post("/api/courses/redeem-code"), student("صاحبه"), Map.of("code", spare));
    }

    @Test void deletingAPackageAsksFirstAndClosesWhatItOpened() throws Exception {
        String s = student("طالب الباقة");
        long pack = bundle().path("id").asLong();
        JsonNode codes = ok(post("/api/bundles/" + pack + "/codes"), admin, Map.of("count", 2));
        ok(post("/api/courses/redeem-code"), s, Map.of("code", codes.get(0).path("code").asText()));
        long second = newCourse("كورس قفله المدرس", 80);
        ok(get("/api/me/packages"), s, null);
        assertThat(open(s, second)).isEqualTo(200);
        // A course the teacher closed for the student isn't reopened by looking at the package.
        db.update("update enrollments set status = 'INACTIVE' where course_id = ?", second);
        ok(get("/api/me/packages"), s, null);
        assertThat(open(s, second)).isEqualTo(403);

        assertThat(send(delete("/api/bundles/" + pack), admin, null).status()).isEqualTo(409);
        assertThat(open(s, course)).isEqualTo(200);
        ok(delete("/api/bundles/" + pack).param("confirm", "true"), admin, null);
        assertThat(open(s, course)).isEqualTo(403);
        assertThat(send(post("/api/courses/redeem-code"), student("متأخر"), Map.of("code", codes.get(1).path("code").asText())).status()).isEqualTo(400);
        assertThat(db.queryForObject("select count(*) from bundle_subscriptions where bundle_id = ?", Long.class, pack)).isEqualTo(1);
        // Its link is free for a new package.
        bundle();
    }

    @Test void anUnusedSubscriptionCodeCanBeRevoked() throws Exception {
        String code = planCode(null);
        long id = ok(get("/api/plans/" + plan + "/codes"), teacher, null).get(0).path("id").asLong();
        ok(delete("/api/plans/codes/" + id), teacher, null);
        assertThat(send(post("/api/courses/redeem-code"), student("طالب الملغي"), Map.of("code", code)).status()).isEqualTo(400);
        assertThat(send(delete("/api/plans/codes/" + id), teacher, null).status()).isEqualTo(409);
    }

    @Test void aHiddenFreeCourseCannotBeTaken() throws Exception {
        long hidden = newCourse("مجاني مخفي", 0);
        db.update("update courses set status = 'HIDDEN' where id = ?", hidden);
        String s = student("طالب فضولي");
        assertThat(send(post("/api/enrollments/self"), s, Map.of("courseId", hidden)).status()).isNotEqualTo(200);
        assertThat(send(post("/api/me/catalog/" + hidden + "/request"), s, null).status()).isNotEqualTo(200);
        assertThat(db.queryForObject("select count(*) from enrollments where course_id = ?", Long.class, hidden)).isZero();
    }

    @Test void classicInvoicesTakeEachPaymentOnce() throws Exception {
        long studentId = ok(get("/api/students"), admin, null).path("content").path(0).path("id").asLong(
                db.queryForObject("select min(s.id) from students s join users u on u.tenant_id = s.tenant_id where u.email = 'admin@manarah.io'", Long.class));
        String soon = java.time.LocalDate.now().plusDays(3).toString(), late = java.time.LocalDate.now().minusDays(3).toString();
        assertThat(send(post("/api/payments/invoices"), admin, Map.of("studentId", studentId, "totalAmount", 300,
                "installments", List.of(Map.of("amount", 100, "dueDate", late)))).status()).isEqualTo(400);
        JsonNode made = ok(post("/api/payments/invoices"), admin, Map.of("studentId", studentId, "title", "مصاريف", "totalAmount", 300,
                "installments", List.of(Map.of("amount", 100, "dueDate", late), Map.of("amount", 200, "dueDate", soon))));
        long id = made.path("invoice").path("id").asLong(), first = made.path("installments").get(0).path("id").asLong();
        assertThat(send(post("/api/payments/record"), admin, Map.of("invoiceId", id, "installmentId", first, "amount", 50)).status()).isEqualTo(400);

        // Reminders go once, not on every press, and a late installment is still reminded.
        db.update("insert into notification_rules (tenant_id, name, trigger_type, channels, notify_parent, notify_teacher, active, created_at) "
                + "select tenant_id, 'قسط', 'INSTALLMENT_DUE', 'IN_APP', true, false, true, cast(now() as text) from students where id = ?", studentId);
        assertThat(ok(post("/api/payments/run-reminders"), admin, null).path("sent").asInt()).isGreaterThanOrEqualTo(2);
        JsonNode again = ok(post("/api/payments/run-reminders"), admin, null);
        assertThat(again.path("sent").asInt()).isZero();
        assertThat(again.path("skipped").asInt()).isGreaterThanOrEqualTo(2);
        db.update("update installments set last_reminded_at = now() - interval '4 days' where id = ?", first);
        assertThat(ok(post("/api/payments/run-reminders"), admin, null).path("sent").asInt()).isEqualTo(1);

        // Two desks take the last 300 at once: one of them is told it is already paid.
        var pool = Executors.newFixedThreadPool(2);
        var gate = new CyclicBarrier(2);
        Callable<Integer> take = () -> { gate.await(); return send(post("/api/payments/record"), admin, Map.of("invoiceId", id, "amount", 300)).status(); };
        assertThat(List.of(pool.submit(take), pool.submit(take)).stream().map(f -> { try { return f.get(); } catch (Exception e) { return -1; } }).toList())
                .containsExactlyInAnyOrder(200, 409);
        pool.shutdown();
        JsonNode done = ok(get("/api/payments/invoices/" + id), admin, null);
        assertThat(done.path("invoice").path("remaining").decimalValue()).isEqualByComparingTo("0");
        assertThat(done.path("installments").findValuesAsText("status")).containsOnly("PAID");
        assertThat(done.path("payments")).hasSize(1);

        // The same part payment sent twice (a retry) is one payment; one with its own transfer number is another.
        long other = ok(post("/api/payments/invoices"), admin, Map.of("studentId", studentId, "title", "كتب", "totalAmount", 500)).path("invoice").path("id").asLong();
        assertThat(send(post("/api/payments/record"), admin, Map.of("invoiceId", other, "amount", 100)).status()).isEqualTo(200);
        assertThat(send(post("/api/payments/record"), admin, Map.of("invoiceId", other, "amount", 100)).status()).isEqualTo(409);
        assertThat(send(post("/api/payments/record"), admin, Map.of("invoiceId", other, "amount", 100, "reference", "T-2")).status()).isEqualTo(200);
        assertThat(ok(get("/api/payments/invoices/" + other), admin, null).path("invoice").path("paidAmount").decimalValue()).isEqualByComparingTo("200");

        // A certificate for the same course and grade is issued once.
        long course = db.queryForObject("select min(course_id) from enrollments where student_id = ? and status = 'ACTIVE'", Long.class, studentId);
        assertThat(send(post("/api/certificates/issue"), admin, Map.of("studentId", studentId, "courseId", course, "grade", "امتياز خاص")).status()).isEqualTo(200);
        assertThat(send(post("/api/certificates/issue"), admin, Map.of("studentId", studentId, "courseId", course, "grade", "امتياز خاص")).status()).isEqualTo(409);
    }
}
