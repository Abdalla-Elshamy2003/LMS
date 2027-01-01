package com.manarah.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manarah.payment.gateway.PaymobGatewayService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Buying a course through the card gateway: a callback opens the course it was paid for, at its price, or nothing. */
@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=true", "manarah.demo.password=manarah123"
}) @AutoConfigureMockMvc
class GatewayCheckoutTest {
    static final String RUN = "gateway-" + UUID.randomUUID();
    @DynamicPropertySource static void database(DynamicPropertyRegistry p) { com.manarah.TestDatabase.register(p, RUN); }
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate db;
    @MockBean PaymobGatewayService gateway;
    static final AtomicInteger seq = new AtomicInteger(700);
    boolean down;
    String teacher, student;
    long course;

    record Reply(int status, JsonNode body) {}
    Reply send(MockHttpServletRequestBuilder req, String token, Object body) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        req.header("X-Forwarded-For", "10.23." + (int) (Math.random() * 250) + "." + (int) (Math.random() * 250));
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        var r = mvc.perform(req).andReturn().getResponse();
        return new Reply(r.getStatus(), r.getContentAsString().isBlank() ? json.nullNode() : json.readTree(r.getContentAsString()));
    }
    String login(String user) throws Exception {
        return send(post("/api/auth/login"), null, Map.of("email", user, "password", "manarah123")).body().path("accessToken").asText();
    }

    /** A new 150-pound course of the demo school's for every test, bought by its demo student. */
    @BeforeEach void course() throws Exception {
        when(gateway.isEnabled()).thenReturn(true);
        when(gateway.verifyWebhookHmac(any(), any())).thenReturn(true);
        when(gateway.createCheckout(any(), any(), any(), any())).thenAnswer(x -> down ? Optional.empty()
                : Optional.of(new PaymobGatewayService.CheckoutSession("https://pay.example/" + seq.incrementAndGet(), "" + seq.get(), Instant.now().plusSeconds(3600))));
        teacher = login("teacher@manarah.io");
        student = login("student@manarah.io");
        course = send(post("/api/courses"), teacher, Map.of("title", "كورس", "price", 150, "subject", "الفيزياء")).body().path("summary").path("id").asLong();
    }
    Reply buy() throws Exception { return send(post("/api/checkout/orders"), student, Map.of("courseId", course)); }
    String reference() throws Exception {
        Reply r = buy();
        assertThat(r.status()).as(String.valueOf(r.body())).isEqualTo(200);
        return r.body().path("reference").asText();
    }
    String status(String reference) { return db.queryForObject("select status from course_purchase_orders where reference = ?", String.class, reference); }
    void callback(String gatewayOrder, long cents, Map<String, Object> more) throws Exception {
        Map<String, Object> obj = new HashMap<>(Map.of("id", 9, "success", true, "pending", false, "amount_cents", cents, "currency", "EGP", "order", Map.of("id", gatewayOrder)));
        obj.putAll(more);
        assertThat(send(post("/api/payments/paymob/webhook").param("hmac", "x"), null, Map.of("obj", obj)).status()).isEqualTo(200);
    }

    @Test void onlyTheExactPaymentOpensTheCourse() throws Exception {
        String reference = reference(), gatewayOrder = "" + seq.get();
        // Another amount, a refund, or a reference written into an unsigned field: nothing opens.
        callback(gatewayOrder, 100, Map.of());
        callback(gatewayOrder, 15000, Map.of("is_refunded", true));
        callback("999999", 15000, Map.of("order", Map.of("id", "999999", "merchant_order_id", reference)));
        assertThat(status(reference)).isEqualTo("PENDING");
        callback(gatewayOrder, 15000, Map.of());
        callback(gatewayOrder, 15000, Map.of());
        assertThat(status(reference)).isEqualTo("PAID");
        assertThat(db.queryForObject("select count(*) from enrollments where course_id = ? and status = 'ACTIVE'", Long.class, course)).isEqualTo(1);
        assertThat(buy().status()).isEqualTo(409);
    }

    String enrolled() { return db.queryForObject("select status from enrollments where course_id = ?", String.class, course); }

    @Test void moneyGivenBackClosesTheCourseAndPartOfItDoesNot() throws Exception {
        String reference = reference(), gatewayOrder = "" + seq.get();
        callback(gatewayOrder, 15000, Map.of());
        assertThat(enrolled()).isEqualTo("ACTIVE");
        // Part of the money, or the refund of a payment that is not the one that bought it: still theirs.
        callback(gatewayOrder, 15000, Map.of("is_refunded", true, "refunded_amount_cents", 5000));
        callback(gatewayOrder, 15000, Map.of("is_refunded", true, "id", 10));
        assertThat(status(reference)).isEqualTo("PAID");
        assertThat(enrolled()).isEqualTo("ACTIVE");
        callback(gatewayOrder, 15000, Map.of("is_refunded", true, "refunded_amount_cents", 15000));
        assertThat(status(reference)).isEqualTo("REFUNDED");
        assertThat(enrolled()).isEqualTo("EXPIRED");
        // The refund's own successful transaction, and the callback sent again, do not open it.
        callback(gatewayOrder, 15000, Map.of("id", 11));
        callback(gatewayOrder, 15000, Map.of());
        assertThat(enrolled()).isEqualTo("EXPIRED");
        assertThat(db.queryForObject("select count(*) from notifications where title = 'فلوس كورس اتردت'", Long.class)).isPositive();
        assertThat(buy().status()).isEqualTo(200);
    }

    @Test void payingTwiceForOneCourseIsReported() throws Exception {
        reference();
        String firstOrder = "" + seq.get();
        db.update("update course_purchase_orders set checkout_expires_at = now() where course_id = ?", course);
        reference();
        String secondOrder = "" + seq.get();
        callback(firstOrder, 15000, Map.of());
        callback(secondOrder, 15000, Map.of("id", 12));
        assertThat(db.queryForObject("select count(*) from notifications where title = 'كورس اتدفع مرتين'", Long.class)).isPositive();
        // Giving one of the two back leaves the course open: the other still paid for it.
        callback(secondOrder, 15000, Map.of("id", 12, "is_refunded", true));
        assertThat(enrolled()).isEqualTo("ACTIVE");
    }

    @Test void aStalePageIsReplacedAndItsLateMoneyStillCounts() throws Exception {
        String first = reference(), firstOrder = "" + seq.get();
        assertThat(reference()).isEqualTo(first);
        assertThat(send(put("/api/courses/" + course), teacher, Map.of("title", "كورس", "price", 200)).status()).isEqualTo(200);
        JsonNode second = buy().body();
        assertThat(second.path("reference").asText()).isNotEqualTo(first);
        assertThat(second.path("amount").decimalValue()).isEqualByComparingTo("200");
        db.update("update course_purchase_orders set checkout_expires_at = now() where reference = ?", second.path("reference").asText());
        assertThat(reference()).isNotEqualTo(second.path("reference").asText());
        callback(firstOrder, 15000, Map.of());
        assertThat(status(first)).isEqualTo("PAID");
    }

    @Test void aGatewayThatIsDownSaysSoAndLeavesNoDeadOrder() throws Exception {
        down = true;
        assertThat(buy().status()).isEqualTo(400);
        assertThat(db.queryForObject("select count(*) from course_purchase_orders where course_id = ?", Long.class, course)).isZero();
        down = false;
        assertThat(buy().body().path("checkoutUrl").asText()).startsWith("https://pay.example/");
    }

    @Test void aCourseThatRanOutCanBeBoughtAndAClosedOneCannot() throws Exception {
        reference();
        callback("" + seq.get(), 15000, Map.of());
        db.update("update enrollments set status = 'INACTIVE' where course_id = ?", course);
        assertThat(buy().status()).isEqualTo(403);
        db.update("update enrollments set status = 'EXPIRED' where course_id = ?", course);
        assertThat(buy().status()).isEqualTo(200);
    }
}
