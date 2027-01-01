package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"manarah.security.jwt.secret=" + PlatformReceiptFoundationTest.SECRET,
        "manarah.demo.seed-enabled=false", "manarah.receipts.trusted-boundary-verified=true",
        "manarah.receipts.trusted-proxy-cidrs[0]=127.0.0.0/8", "server.forward-headers-strategy=none"})
@AutoConfigureMockMvc
class PlatformApplicationTrackingHttpSecurityTest {
    @DynamicPropertySource static void database(DynamicPropertyRegistry properties) {
        com.manarah.TestDatabase.register(properties, "tracking-http-" + UUID.randomUUID());
    }
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformPlanRepository plans;
    @Autowired PlatformApplicationRepository applications;
    @Autowired PlatformApplicationInvoiceRepository invoices;
    @Autowired PlatformApplicationTokenService tokens;
    @MockitoBean StringRedisTemplate redis;
    PlatformApplication application;
    PlatformApplicationInvoice invoice;
    String token, path;

    @BeforeEach void fixtures() {
        doReturn(0L).when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
        var p = new PlatformPlan(); p.setCode("TRACK_" + UUID.randomUUID()); p.setName("Stored plan");
        p.setPrice(new BigDecimal("125.00")); p.setCurrency("EGP"); p.setPublished(false); p = plans.saveAndFlush(p);
        application = new PlatformApplication();
        application.setPublicRef("SUB-" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT));
        application.setIdempotencyKeyHash("a" + UUID.randomUUID().toString().replace("-", "") + "0".repeat(31));
        application.setRequestFingerprint("a".repeat(64)); application.setAccountType("TEACHER");
        application.setFullName("Synthetic owner"); application.setEmail("secret@example.test"); application.setPhone("+201234567890");
        application.setInstitutionName("Synthetic institution"); application.setMessage("private note");
        application.setPlanId(p.getId()); application.setPlanCode(p.getCode()); application.setPlanName(p.getName());
        application.setPlanPrice(p.getPrice()); application.setPlanCurrency(p.getCurrency());
        application.setStatus("SUBMITTED"); application.setSubmittedAt(Instant.now().minusSeconds(8L * 86400).truncatedTo(java.time.temporal.ChronoUnit.SECONDS));
        application = applications.saveAndFlush(application);
        invoice = new PlatformApplicationInvoice(); invoice.setApplicationId(application.getId());
        invoice.setAmount(p.getPrice()); invoice.setCurrency(p.getCurrency()); invoice.setStatus("UNPAID");
        invoice.setIssuedAt(application.getSubmittedAt()); invoice.setExpiresAt(invoice.getIssuedAt().plusSeconds(7L * 86400));
        invoice = invoices.saveAndFlush(invoice); token = tokens.issue(application);
        path = "/api/public/platform/applications/" + application.getPublicRef();
    }
    org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder read(String suffix) {
        return get(path + suffix).header("Authorization", "Application " + token).header("X-Forwarded-For", "192.0.2.10");
    }
    List<Long> counts() {
        return List.of("platform_applications", "platform_application_invoices", "platform_application_events", "users", "tenants", "platform_subscriptions")
                .stream().map(table -> jdbc.queryForObject("SELECT count(*) FROM " + table, Long.class)).toList();
    }
    @Test void currentSnapshotsAndExpiredInvoiceAreReadWithoutBusinessWrites() throws Exception {
        var before = counts();
        var app = mvc.perform(read("")).andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.applicationStatus").value("SUBMITTED"))
                .andExpect(jsonPath("$.administrativeApprovalStatus").value("PENDING"))
                .andExpect(jsonPath("$.receiptIntakeEnabled").value(false)).andReturn().getResponse();
        assertThat(app.getHeaders("Vary")).anyMatch(v -> v.contains("Authorization"));
        assertThat(app.getContentAsString()).doesNotContain("secret@example.test", "private note", "accessToken", "applicationId");
        mvc.perform(read("/invoice")).andExpect(status().isOk()).andExpect(jsonPath("$.amount").value(125.00))
                .andExpect(jsonPath("$.currency").value("EGP")).andExpect(jsonPath("$.expired").value(true))
                .andExpect(jsonPath("$.financialConfirmationStatus").value("NOT_CONFIRMED"));
        mvc.perform(read("/payment-instructions")).andExpect(status().isOk())
                .andExpect(jsonPath("$.availability").value("UNAVAILABLE")).andExpect(jsonPath("$.instructions").isEmpty());
        assertThat(counts()).isEqualTo(before);
        assertThatThrownBy(() -> jdbc.update("UPDATE platform_application_invoices SET amount=1 WHERE id=?", invoice.getId()))
                .isInstanceOf(org.springframework.dao.DataAccessException.class);
        assertThat(invoices.findById(invoice.getId()).orElseThrow().getAmount()).isEqualByComparingTo("125.00");
        jdbc.update("UPDATE platform_applications SET status='REJECTED', reject_reason='OTHER', reject_message='سبب الرفض' WHERE id=?", application.getId());
        mvc.perform(read("")).andExpect(status().isOk()).andExpect(jsonPath("$.administrativeApprovalStatus").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionMessage").value("سبب الرفض"));
        jdbc.update("UPDATE platform_applications SET status='SOMETHING_NEW' WHERE id=?", application.getId());
        mvc.perform(read("")).andExpect(status().isServiceUnavailable()).andExpect(header().string("Retry-After", "30")).andExpect(jsonPath("$.details.code").value("TRACKING_STATE_UNAVAILABLE"));
    }
    @Test void loginCookieIdorQueryAndDependenciesCannotBypassFence() throws Exception {
        for (String suffix : List.of("", "/invoice", "/payment-instructions")) {
            mvc.perform(get(path + suffix).header("X-Forwarded-For", "192.0.2.10"))
                    .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.details.code").value("APPLICATION_ACCESS_DENIED"));
            mvc.perform(get(path.replace(application.getPublicRef(), "SUB-" + "F".repeat(32)) + suffix)
                    .header("X-Forwarded-For", "192.0.2.10").header("Authorization", "Application " + token))
                    .andExpect(status().isUnauthorized());
        }
        mvc.perform(read("").queryParam("token", token)).andExpect(status().isBadRequest());
        doThrow(new org.springframework.data.redis.RedisConnectionFailureException("private"))
                .when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
        mvc.perform(read("")).andExpect(status().isServiceUnavailable()).andExpect(header().string("Retry-After", "30")).andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.details.code").value("TRACKING_UNAVAILABLE"));
    }
    @Test void databaseRejectsAnyBusinessWriteDuringAllThreeReads() throws Exception {
        var tables = List.of("platform_applications", "platform_application_invoices", "platform_application_events",
                "users", "tenants", "platform_subscriptions");
        jdbc.execute("CREATE FUNCTION b2_forbid_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'GET attempted business write'; END; $$");
        try {
            for (String table : tables) jdbc.execute("CREATE TRIGGER b2_no_write BEFORE INSERT OR UPDATE OR DELETE ON "
                    + table + " FOR EACH STATEMENT EXECUTE FUNCTION b2_forbid_write()");
            for (String suffix : List.of("", "/invoice", "/payment-instructions"))
                mvc.perform(read(suffix)).andExpect(status().isOk());
        } finally {
            for (String table : tables) jdbc.execute("DROP TRIGGER IF EXISTS b2_no_write ON " + table);
            jdbc.execute("DROP FUNCTION b2_forbid_write()");
        }
    }
}
