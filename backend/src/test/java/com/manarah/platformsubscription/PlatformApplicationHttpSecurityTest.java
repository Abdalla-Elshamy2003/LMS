package com.manarah.platformsubscription;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manarah.identity.repo.UserRepository;
import com.manarah.org.repo.TenantRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=")
@AutoConfigureMockMvc
class PlatformApplicationHttpSecurityTest {
    private static final String RUN = "platform-application-" + UUID.randomUUID();

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry props) {
        if (System.getenv("MANARAH_TEST_PG_URL") == null || System.getenv("MANARAH_TEST_PG_URL").isBlank())
            throw new IllegalStateException("Set MANARAH_TEST_PG_URL to an explicitly disposable PostgreSQL instance");
        com.manarah.TestDatabase.register(props, RUN);
        props.add("manarah.demo.seed-enabled", () -> "false");
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformPlanRepository plans;
    @Autowired PlatformApplicationRepository applications;
    @Autowired PlatformApplicationInvoiceRepository invoices;
    @Autowired PlatformApplicationEventRepository events;
    @Autowired PlatformSubscriptionRepository subscriptions;
    @Autowired TenantRepository tenants;
    @Autowired UserRepository users;
    @Autowired PlatformApplicationTokenService tokens;
    @MockitoBean StringRedisTemplate redis;
    @SuppressWarnings("unchecked")
    private final ValueOperations<String, String> operations = mock(ValueOperations.class);

    @BeforeEach
    void rateLimitAvailable() {
        reset(operations);
        when(redis.opsForValue()).thenReturn(operations);
        when(operations.increment(anyString())).thenReturn(1L);
        when(redis.expire(anyString(), any())).thenReturn(true);
    }

    private PlatformPlan plan(boolean published) {
        PlatformPlan p = new PlatformPlan();
        p.setCode("PLAN_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        p.setName("Monthly plan");
        p.setPrice(new BigDecimal("125.00"));
        p.setCurrency("EGP");
        PlatformPlanCatalogContractTest.complete(p);
        p.setPublished(published);
        return plans.saveAndFlush(p);
    }

    private String body(Long planId) {
        return "{\"planId\":" + planId + ",\"accountType\":\"CENTER\",\"fullName\":\"Owner\","
                + "\"email\":\"owner@example.test\",\"phone\":\"+201234567890\","
                + "\"institutionName\":\"Example Center\",\"expectedTeachers\":\"3\"}";
    }

    @Test void quoteCannotCreateInitialInvoiceAndEligibilityIsServerOwned()throws Exception {
        var p=plan(false);p.setPricingMode("QUOTE");p.setPrice(null);p.setPublished(true);p=plans.saveAndFlush(p);
        long before=applications.count(), invoiceCount=invoices.count();
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key","quote-"+UUID.randomUUID())
            .contentType("application/json").content(body(p.getId())))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("PLAN_QUOTE_REQUIRED"));
        assertThat(applications.count()).isEqualTo(before);assertThat(invoices.count()).isEqualTo(invoiceCount);
        var fixed=plan(false);var t=PlatformPlanCatalogContractTest.terms();
        fixed.setCommercialTerms(new PlatformPlanCatalogService.Terms(t.billingPeriod(),java.util.Set.of("TEACHER"),t.teacherSeats(),t.activeStudents(),t.storageBytes(),t.additionalStudentPrice(),t.features(),t.restrictions(),t.version(),t.effectiveAt()));
        fixed.setPublished(true);fixed=plans.saveAndFlush(fixed);
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key","eligibility-"+UUID.randomUUID())
            .contentType("application/json").content(body(fixed.getId())))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.message").value("PLAN_ACCOUNT_TYPE_INELIGIBLE"));
        assertThat(applications.count()).isEqualTo(before);assertThat(invoices.count()).isEqualTo(invoiceCount);
    }

    private JsonNode submit(String key, String body) throws Exception {
        String response = mvc.perform(post("/api/public/platform/applications")
                        .header("Idempotency-Key", key).contentType("application/json").content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(response);
    }

    @Test
    void publicCatalogContainsPublishedPlansOnly() throws Exception {
        PlatformPlan published = plan(true);
        PlatformPlan draft = plan(false);
        mvc.perform(get("/api/public/platform/plans")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.code=='" + published.getCode() + "')]").isNotEmpty())
                .andExpect(jsonPath("$[?(@.code=='" + draft.getCode() + "')]").isEmpty());
    }

    @Test
    void anonymousSubmissionSnapshotsPriceAndNeverCreatesIdentityOrSubscription() throws Exception {
        PlatformPlan p = plan(true);
        long usersBefore = users.count(), tenantsBefore = tenants.count(), periodsBefore = subscriptions.count();
        JsonNode response = submit("application-key-0001", body(p.getId()));
        assertThat(response.get("publicRef").asText()).startsWith("SUB-");
        assertThat(response.get("applicationStatus").asText()).isEqualTo("SUBMITTED");
        assertThat(response.get("invoiceStatus").asText()).isEqualTo("UNPAID");
        PlatformApplication application = applications.findById(response.get("applicationId").asLong()).orElseThrow();
        PlatformApplicationInvoice invoice = invoices.findByApplicationId(application.getId()).orElseThrow();
        assertThat(application.getPlanCode()).isEqualTo(p.getCode());
        assertThat(application.getPlanName()).isEqualTo(p.getName());
        assertThat(application.getPlanPrice()).isEqualByComparingTo("125.00");
        assertThat(invoice.getAmount()).isEqualByComparingTo("125.00");
        assertThat(invoice.getCurrency()).isEqualTo("EGP");
        assertThat(invoice.getExpiresAt()).isEqualTo(invoice.getIssuedAt().plusSeconds(7 * 86400));
        assertThat(events.findByApplicationIdOrderByIdAsc(application.getId())).extracting(PlatformApplicationEvent::getEventType)
                .containsExactly("APPLICATION_SUBMITTED");
        assertThat(users.count()).isEqualTo(usersBefore);
        assertThat(tenants.count()).isEqualTo(tenantsBefore);
        assertThat(subscriptions.count()).isEqualTo(periodsBefore);
        assertThat(application.getIdempotencyKeyHash()).doesNotContain("application-key-0001");
        tokens.verify(response.get("accessToken").asText(), application.getId(), application.getPublicRef());
        mvc.perform(get("/api/platform/subscriptions/me")
                        .header("Authorization", "Bearer " + response.get("accessToken").asText()))
                .andExpect(status().isUnauthorized());
        p.setPrice(new BigDecimal("999.00"));
        assertThatThrownBy(() -> plans.saveAndFlush(p)).isInstanceOf(org.springframework.dao.DataAccessException.class);
        assertThat(plans.findById(p.getId()).orElseThrow().getPrice()).isEqualByComparingTo("125.00");
        assertThat(applications.findById(application.getId()).orElseThrow().getPlanPrice())
                .isEqualByComparingTo("125.00");
        assertThatThrownBy(() -> jdbc.update("UPDATE platform_applications SET plan_price = 0 WHERE id = ?",
                application.getId())).isInstanceOf(org.springframework.dao.DataAccessException.class);
        assertThatThrownBy(() -> jdbc.update("UPDATE platform_application_invoices SET amount = 0 WHERE id = ?",
                invoice.getId())).isInstanceOf(org.springframework.dao.DataAccessException.class);
    }

    @Test
    void replayIsIdenticalAndChangedPayloadConflicts() throws Exception {
        PlatformPlan p = plan(true);
        String request = body(p.getId());
        JsonNode first = submit("application-key-0002", request);
        JsonNode replay = submit("application-key-0002", request);
        assertThat(replay).isEqualTo(first);
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0002")
                        .contentType("application/json").content(request.replace("Owner", "Another")))
                .andExpect(status().isConflict());
        assertThat(applications.count()).isGreaterThanOrEqualTo(1);
        assertThat(invoices.findByApplicationId(first.get("applicationId").asLong())).isPresent();
        assertThat(events.findByApplicationIdOrderByIdAsc(first.get("applicationId").asLong())).hasSize(1);
    }

    @Test
    void rejectsMissingKeyInvalidInputDraftAndMissingPlan() throws Exception {
        PlatformPlan p = plan(true);
        mvc.perform(post("/api/public/platform/applications").contentType("application/json")
                .content(body(p.getId()))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0003")
                .contentType("application/json").content(body(p.getId()).replace("CENTER", "ADMIN")))
                .andExpect(status().isBadRequest());
        PlatformPlan draft = plan(false);
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0004")
                .contentType("application/json").content(body(draft.getId())))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0005")
                .contentType("application/json").content(body(Long.MAX_VALUE)))
                .andExpect(status().isNotFound());
    }

    @Test
    void clientFinancialAndIdentityFieldsCannotOverrideServerValues() throws Exception {
        PlatformPlan p = plan(true);
        JsonNode response = submit("application-key-0006", body(p.getId()).replace("\"expectedTeachers\"",
                "\"tenantId\":999,\"requesterId\":999,\"price\":0,\"currency\":\"USD\","
                        + "\"invoiceTotal\":0,\"paymentStatus\":\"PAID\",\"approvalStatus\":\"APPROVED\","
                        + "\"accountRole\":\"SUPER_ADMIN\",\"expectedTeachers\""));
        PlatformApplication application = applications.findById(response.get("applicationId").asLong()).orElseThrow();
        assertThat(application.getPlanPrice()).isEqualByComparingTo("125.00");
        assertThat(application.getPlanCurrency()).isEqualTo("EGP");
        assertThat(application.getAccountType()).isEqualTo("CENTER");
        assertThat(invoices.findByApplicationId(application.getId()).orElseThrow().getStatus()).isEqualTo("UNPAID");
    }

    @Test
    void rateLimitExcessAndRedisOutageStopSubmissionButOtherPublicRouteStaysOpen() throws Exception {
        PlatformPlan p = plan(true);
        long applicationCount = applications.count(), invoiceCount = invoices.count(), eventCount = events.count();
        when(operations.increment(anyString())).thenReturn(6L);
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0007")
                .contentType("application/json").content(body(p.getId()))).andExpect(status().isTooManyRequests());
        when(operations.increment(anyString())).thenThrow(new RedisConnectionFailureException("offline"));
        mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0008")
                .contentType("application/json").content(body(p.getId()))).andExpect(status().isServiceUnavailable());
        assertThat(applications.count()).isEqualTo(applicationCount);
        assertThat(invoices.count()).isEqualTo(invoiceCount);
        assertThat(events.count()).isEqualTo(eventCount);
        mvc.perform(post("/api/public/contact").contentType("application/json").content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void concurrentRetryCreatesOneApplicationInvoiceAndEvent() throws Exception {
        PlatformPlan p = plan(true);
        String request = body(p.getId());
        long before = applications.count();
        CountDownLatch start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var first = pool.submit(() -> { start.await(); return submit("application-key-concurrent", request); });
            var second = pool.submit(() -> { start.await(); return submit("application-key-concurrent", request); });
            start.countDown();
            JsonNode a = first.get(30, TimeUnit.SECONDS);
            JsonNode b = second.get(30, TimeUnit.SECONDS);
            assertThat(a).isEqualTo(b);
            assertThat(applications.count()).isEqualTo(before + 1);
            assertThat(invoices.findByApplicationId(a.get("applicationId").asLong())).isPresent();
            assertThat(events.findByApplicationIdOrderByIdAsc(a.get("applicationId").asLong())).hasSize(1);
        }
    }

    @Test
    void eventFailureRollsBackApplicationAndInvoice() throws Exception {
        PlatformPlan p = plan(true);
        long beforeApplications = applications.count(), beforeInvoices = invoices.count();
        jdbc.execute("CREATE FUNCTION fail_platform_app_event() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'test event failure'; END; $$ LANGUAGE plpgsql");
        jdbc.execute("CREATE TRIGGER fail_platform_app_event BEFORE INSERT ON platform_application_events FOR EACH ROW EXECUTE FUNCTION fail_platform_app_event()");
        try {
            mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0009")
                    .contentType("application/json").content(body(p.getId()))).andExpect(status().is5xxServerError());
            assertThat(applications.count()).isEqualTo(beforeApplications);
            assertThat(invoices.count()).isEqualTo(beforeInvoices);
        } finally {
            jdbc.execute("DROP TRIGGER fail_platform_app_event ON platform_application_events");
            jdbc.execute("DROP FUNCTION fail_platform_app_event()");
        }
    }

    @Test
    void invoiceFailureRollsBackApplication() throws Exception {
        PlatformPlan p = plan(true);
        long beforeApplications = applications.count();
        jdbc.execute("CREATE FUNCTION fail_platform_app_invoice() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'test invoice failure'; END; $$ LANGUAGE plpgsql");
        jdbc.execute("CREATE TRIGGER fail_platform_app_invoice BEFORE INSERT ON platform_application_invoices FOR EACH ROW EXECUTE FUNCTION fail_platform_app_invoice()");
        try {
            mvc.perform(post("/api/public/platform/applications").header("Idempotency-Key", "application-key-0010")
                    .contentType("application/json").content(body(p.getId()))).andExpect(status().is5xxServerError());
            assertThat(applications.count()).isEqualTo(beforeApplications);
        } finally {
            jdbc.execute("DROP TRIGGER fail_platform_app_invoice ON platform_application_invoices");
            jdbc.execute("DROP FUNCTION fail_platform_app_invoice()");
        }
    }
}
