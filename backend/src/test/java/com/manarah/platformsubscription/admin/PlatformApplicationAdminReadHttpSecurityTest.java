package com.manarah.platformsubscription.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manarah.identity.domain.Role;
import com.manarah.identity.domain.User;
import com.manarah.identity.repo.UserRepository;
import com.manarah.security.JwtService;
import com.manarah.security.UserPrincipal;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import java.sql.Timestamp;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"manarah.security.jwt.secret=" + PlatformApplicationAdminReadHttpSecurityTest.SECRET,
        "manarah.demo.seed-enabled=false", "manarah.platform-admin.tenant-ids=900001,900002"})
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@org.junit.jupiter.api.Tag("isolated-container")
class PlatformApplicationAdminReadHttpSecurityTest {
    static final String SECRET = "dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=";
    static final String ROOT = "/api/platform/admin/applications";
    @DynamicPropertySource static void database(DynamicPropertyRegistry properties) {
        if (!"1".equals(System.getenv("S1A_ISOLATED_CONTAINER"))) throw new IllegalStateException("Isolated fixture required");
        com.manarah.TestDatabase.register(properties, "b3a-http-" + UUID.randomUUID());
    }
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper json;
    @Autowired PlatformApplicationAdminReadService service;
    @Autowired PlatformApplicationAdminAuthorization authorization;
    @MockitoSpyBean PlatformApplicationAdminReadRepository reads;
    @Autowired com.manarah.platformsubscription.PlatformPlanRepository plans;
    @Autowired PlatformTransactionManager transactions;
    Fixtures f;
    @BeforeAll void fixtures() { f = new Fixtures(jdbc, users, jwt); }
    MockHttpServletRequestBuilder read(String suffix) { return get(ROOT + suffix).header("Authorization", f.bearer(f.admin)); }
    JsonNode response(MockHttpServletRequestBuilder request) throws Exception {
        return json.readTree(mvc.perform(request).andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store")).andReturn().getResponse().getContentAsString());
    }

    @Test void snapshotsNullableFieldsAndUnavailableAxesAreExplicit() throws Exception {
        long id = f.application("snapshot", "TEACHER", Instant.now().minusSeconds(8 * 86400), "Applicant");
        var node = response(read("/" + id));
        assertThat(node.path("plan").path("price").decimalValue()).isEqualByComparingTo("125.00");
        assertThat(node.path("plan").path("name").asText()).isEqualTo("Sale snapshot");
        assertThat(node.path("planId").asLong()).isEqualTo(f.planId);
        assertThat(node.path("availability").asText()).isEqualTo("LEGACY_INCOMPLETE");
        assertThat(node.has("planTerms")).isTrue(); assertThat(node.get("planTerms").isNull()).isTrue();
        for (String field : List.of("institutionType", "expectedTeachers")) {
            assertThat(node.has(field)).isTrue(); assertThat(node.get(field).isNull()).isTrue();
        }
        assertThat(node.path("expectedStudents").asText()).isEqualTo("not a number");
        assertThat(node.path("administrativeApprovalStatus").asText()).isEqualTo("PENDING");
        assertThat(node.path("financialConfirmationStatus").asText()).isEqualTo("NOT_CONFIRMED");
        assertThat(node.path("subscriptionStatus").asText()).isEqualTo("NOT_STARTED");
        assertThat(node.path("receiptEvidence").asText()).isEqualTo("NOT_AVAILABLE");
        assertThat(node.path("review").path("decidedAt").isNull()).isTrue();
        assertThat(node.path("receiptIntakeEnabled").asBoolean()).isFalse();
        assertThat(node.path("invoiceExpired").asBoolean()).isTrue();
        assertThat(node.toString()).doesNotContain("idempotency", "fingerprint", "password", "Token", "receiptUrl");
        var invoice = response(read("/" + id + "/invoice"));
        assertThat(invoice.path("amount").decimalValue()).isEqualByComparingTo("125.00");
        assertThat(invoice.path("expired").asBoolean()).isTrue();
        assertThat(invoice.path("financialConfirmationStatus").asText()).isEqualTo("NOT_CONFIRMED");
        assertThat(invoice.has("observedAt")).isTrue();
        assertThat(jdbc.queryForObject("SELECT status FROM platform_application_invoices WHERE application_id=?", String.class, id)).isEqualTo("UNPAID");
    }

    @Test void catalogueTermsAreContextAndNeverReplaceSaleSnapshot() throws Exception {
        var p = new com.manarah.platformsubscription.PlatformPlan();
        p.setCode("TERMS_" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT)); p.setName("Current catalogue");
        p.setPrice(new java.math.BigDecimal("999.00")); p.setCurrency("EGP"); p.setPublicKey("terms-" + UUID.randomUUID());
        p.setPricingMode("FIXED");
        p.setCommercialTerms(new com.manarah.platformsubscription.PlatformPlanCatalogService.Terms("CALENDAR_MONTH",
                Set.of("TEACHER"), null, null, null, null, null, null, 1L, Instant.now().minusSeconds(60)));
        p = plans.saveAndFlush(p);
        long id = f.application("terms", "TEACHER", Instant.now(), "Applicant", p.getId());
        var detail = response(read("/" + id));
        assertThat(detail.path("planTerms").path("billingPeriod").asText()).isEqualTo("CALENDAR_MONTH");
        assertThat(detail.path("availability").asText()).isEqualTo("DRAFT");
        assertThat(detail.path("plan").path("price").decimalValue()).isEqualByComparingTo("125.00");
        assertThat(detail.path("plan").path("name").asText()).isEqualTo("Sale snapshot");
    }

    @Test void compoundKeysetPaginationHasNoDuplicatesAtEqualTimestamps() throws Exception {
        String group = "page-" + UUID.randomUUID(); Instant at = Instant.parse("2026-01-02T03:04:05.123456Z");
        long first = f.application(group, "TEACHER", at, group);
        long second = f.application(group, "TEACHER", at, group);
        long third = f.application(group, "TEACHER", at.minusSeconds(1), group);
        var a = response(read("").param("q", group).param("size", "1"));
        assertThat(a.path("items").get(0).path("id").asLong()).isEqualTo(second);
        String cursor = a.path("nextCursor").asText();
        var b = response(read("").param("q", group).param("size", "1").param("cursor", cursor));
        assertThat(b.path("items").get(0).path("id").asLong()).isEqualTo(first);
        var c = response(read("").param("q", group).param("size", "1").param("cursor", b.path("nextCursor").asText()));
        assertThat(c.path("items").get(0).path("id").asLong()).isEqualTo(third);
        assertThat(c.has("nextCursor")).isTrue(); assertThat(c.get("nextCursor").isNull()).isTrue();
        mvc.perform(read("").param("q", group).param("accountType", "TEACHER").param("cursor", cursor)).andExpect(status().isBadRequest());
        mvc.perform(read("").param("q", group + "other").param("cursor", cursor)).andExpect(status().isBadRequest());
        mvc.perform(read("").param("q", group).param("status", "SUBMITTED").param("cursor", cursor)).andExpect(status().isBadRequest());
    }

    @Test void literalLikeSearchIsCaseInsensitiveAcrossAllFiveFieldsAndFiltersUseAnd() throws Exception {
        String group = "like-" + UUID.randomUUID();
        long id = f.application(group, "CENTER", Instant.now(), "Exact %_! Match " + group);
        f.application(group, "TEACHER", Instant.now(), "Exact other Match " + group);
        var literal = response(read("").param("q", "  %_!  ").param("accountType", "CENTER").param("status", "SUBMITTED"));
        assertThat(literal.path("items").size()).isEqualTo(1);
        assertThat(literal.path("items").get(0).path("id").asLong()).isEqualTo(id);
        for (String value : List.of("exact %_! match", group + "@example.test", Fixtures.phone(group), "Institution " + group, f.publicRef(id)))
            assertThat(response(read("").param("q", value.toUpperCase(Locale.ROOT)).param("accountType", "CENTER")).path("items").size()).isEqualTo(1);
        assertThat(response(read("").param("q", "' OR 1=1 --")).path("items").size()).isZero();
    }

    @Test void nulInRawSearchIsRejectedBeforeRepositoryAccess() throws Exception {
        for (String q : List.of("ab\0cd", "\0abcd", "abcd\0")) {
            mvc.perform(read("").param("q", q))
                    .andExpect(status().isBadRequest())
                    .andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(result -> assertThat(result.getResolvedException())
                            .isInstanceOf(com.manarah.common.exception.ApiExceptions.BadRequestException.class)
                            .hasMessage("INVALID_ADMIN_APPLICATION_QUERY"));
        }
        org.mockito.Mockito.verifyNoInteractions(reads);
    }

    @Test void sizeDefaultsLimitsMalformedCursorsAndIdsAreValidated() throws Exception {
        String group = "sizes-" + UUID.randomUUID();
        for (int i = 0; i < 51; i++) f.application(group, "TEACHER", Instant.now(), group);
        assertThat(response(read("").param("q", group)).path("items").size()).isEqualTo(20);
        assertThat(response(read("").param("q", group).param("size", "50")).path("items").size()).isEqualTo(50);
        for (String value : List.of("0", "-1", "51", "", "bad", "2147483648"))
            mvc.perform(read("").param("size", value)).andExpect(status().isBadRequest());
        for (String value : List.of("", "invalid", "====", Base64.getUrlEncoder().withoutPadding().encodeToString("1,999999999999999999,0,1,-:-:-:".getBytes(java.nio.charset.StandardCharsets.UTF_8))))
            mvc.perform(read("").param("cursor", value)).andExpect(status().isBadRequest());
        for (String value : List.of("", " ", "a", "a".repeat(101))) mvc.perform(read("").param("q", value)).andExpect(status().isBadRequest());
        mvc.perform(read("").param("q", "a".repeat(100))).andExpect(status().isOk());
        mvc.perform(read("").param("status", "UNKNOWN")).andExpect(status().isBadRequest());
        mvc.perform(read("").param("status", "APPROVED")).andExpect(status().isOk());
        mvc.perform(read("").param("accountType", "OTHER")).andExpect(status().isBadRequest());
        mvc.perform(read("").param("size", "1", "2")).andExpect(status().isBadRequest());
        for (String path : List.of("/0", "/-1", "/not-a-number", "/0/invoice", "/0/events"))
            mvc.perform(read(path)).andExpect(status().isBadRequest());
        mvc.perform(read("/9223372036854775807")).andExpect(status().isNotFound());
    }

    @Test void eventsAreAscendingApplicationScopedAndExplicitlyExhausted() throws Exception {
        long id = f.application("events", "TEACHER", Instant.now(), "Events");
        long other = f.application("other-events", "TEACHER", Instant.now(), "Other");
        for (int i = 0; i < 101; i++) jdbc.update("INSERT INTO platform_application_events(application_id,event_type,occurred_at) VALUES (?,'APPLICATION_SUBMITTED',?)", id, Timestamp.from(Instant.now()));
        var a = response(read("/" + id + "/events"));
        assertThat(a.path("items").size()).isEqualTo(50);
        long last = a.path("items").get(49).path("id").asLong();
        assertThat(a.path("nextCursor").asLong()).isEqualTo(last);
        var b = response(read("/" + id + "/events").param("size", "100").param("afterId", Long.toString(last)));
        assertThat(b.path("items").size()).isEqualTo(52);
        assertThat(b.get("nextCursor").isNull()).isTrue();
        long previous = last;
        for (JsonNode e : b.path("items")) { assertThat(e.path("id").asLong()).isGreaterThan(previous); previous = e.path("id").asLong(); assertThat(e.has("actor")).isFalse(); }
        assertThat(response(read("/" + other + "/events")).path("items").size()).isEqualTo(1);
        assertThat(response(read("/" + id + "/events").param("size", "100")).path("items").size()).isEqualTo(100);
        for (String value : List.of("0", "-1", "101", "bad", "")) mvc.perform(read("/" + id + "/events").param("size", value)).andExpect(status().isBadRequest());
        for (String value : List.of("0", "-1", "bad", "")) mvc.perform(read("/" + id + "/events").param("afterId", value)).andExpect(status().isBadRequest());
    }

    @Test void expiryUsesOneObservedInstantIncludingEqualityAndMissingInvoiceIsNotUnpaid() throws Exception {
        long id = f.application("expiry", "TEACHER", Instant.parse("2026-01-01T00:00:00Z"), "Expiry");
        Instant expiry = jdbc.queryForObject("SELECT expires_at FROM platform_application_invoices WHERE application_id=?", Timestamp.class, id).toInstant();
        var fixed = new PlatformApplicationAdminReadService(authorization, reads, plans, Clock.fixed(expiry, ZoneOffset.UTC));
        var detail = fixed.detail(UserPrincipal.from(f.admin), false, id);
        assertThat(detail.observedAt()).isEqualTo(expiry); assertThat(detail.application().invoiceExpired()).isTrue();
        assertThat(fixed.invoice(UserPrincipal.from(f.admin), false, id).expired()).isTrue();
        long missing = f.application("missing-invoice", "TEACHER", Instant.now(), "Missing");
        jdbc.update("DELETE FROM platform_application_invoices WHERE application_id=?", missing);
        try {
            mvc.perform(read("/" + missing + "/invoice")).andExpect(status().isServiceUnavailable());
            mvc.perform(read("/9223372036854775807/invoice")).andExpect(status().isNotFound());
        } finally {
            Instant at = Instant.now();
            jdbc.update("INSERT INTO platform_application_invoices(application_id,amount,currency,status,issued_at,expires_at) VALUES (?,125,'EGP','UNPAID',?,?)",
                    missing, Timestamp.from(at), Timestamp.from(at.plusSeconds(7 * 86400)));
        }
    }

    @Test void serviceAuthorizationPrecedesAnyApplicationLookup() {
        var transaction = new TransactionTemplate(transactions);
        transaction.executeWithoutResult(s -> {
            jdbc.update("UPDATE users SET role='TEACHER' WHERE id=?", f.admin.getId());
            assertThatThrownBy(() -> service.detail(UserPrincipal.from(f.admin), false, Long.MAX_VALUE))
                    .isInstanceOf(com.manarah.common.exception.ApiExceptions.ForbiddenException.class);
            s.setRollbackOnly();
        });
    }

    @Test void postgresStatementBarriersRejectAllBusinessAndAuditWritesDuringReadsAndErrors() throws Exception {
        long id = f.application("barrier", "TEACHER", Instant.now(), "Barrier");
        var tables = List.of("platform_plans", "platform_applications", "platform_application_invoices", "platform_application_events",
                "users", "tenants", "branches", "teacher_academies", "centers", "platform_subscriptions", "audit_logs");
        jdbc.execute("CREATE FUNCTION b3a_forbid_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'B3A_WRITE_FORBIDDEN'; END; $$");
        try {
            for (String table : tables) jdbc.execute("CREATE TRIGGER b3a_no_write BEFORE INSERT OR UPDATE OR DELETE OR TRUNCATE ON "
                    + table + " FOR EACH STATEMENT EXECUTE FUNCTION b3a_forbid_write()");
            for (String table : tables) {
                String column = switch (table) {
                    case "platform_plans" -> "code";
                    case "platform_application_events" -> "event_type";
                    case "teacher_academies", "centers" -> "name";
                    case "audit_logs" -> "action";
                    default -> "status";
                };
                for (String sql : List.of("UPDATE " + table + " SET " + column + "=" + column, "DELETE FROM " + table + " WHERE false",
                        "INSERT INTO " + table + " DEFAULT VALUES", "TRUNCATE " + table + " CASCADE"))
                    assertThatThrownBy(() -> jdbc.execute(sql)).hasStackTraceContaining("B3A_WRITE_FORBIDDEN");
            }
            for (String suffix : List.of("", "/" + id, "/" + id + "/invoice", "/" + id + "/events")) {
                response(read(suffix));
                mvc.perform(get(ROOT + suffix)).andExpect(status().isUnauthorized());
                mvc.perform(get(ROOT + suffix).header("Authorization", f.bearer(f.unconfigured))).andExpect(status().isForbidden());
            }
            mvc.perform(read("/" + id).header("X-Tenant-Id", "")).andExpect(status().isForbidden());
            mvc.perform(read("/" + id).header("X-Academy-Id", "")).andExpect(status().isForbidden());
            mvc.perform(read("").param("size", "0")).andExpect(status().isBadRequest());
            mvc.perform(read("/9223372036854775807")).andExpect(status().isNotFound());
        } finally {
            for (String table : tables) jdbc.execute("DROP TRIGGER IF EXISTS b3a_no_write ON " + table);
            jdbc.execute("DROP FUNCTION b3a_forbid_write()");
        }
    }

    /** Synthetic fixtures only, created directly in the explicitly disposable test database. */
    static final class Fixtures {
        final JdbcTemplate jdbc; final UserRepository users; final JwtService jwt;
        final User admin, secondAdmin, unconfigured, teacher; final long planId;
        Fixtures(JdbcTemplate jdbc, UserRepository users, JwtService jwt) {
            this.jdbc = jdbc; this.users = users; this.jwt = jwt;
            for (long id : List.of(900001L, 900002L, 900003L)) jdbc.update("INSERT INTO tenants(id,name,slug,created_at) OVERRIDING SYSTEM VALUE VALUES (?,?,?,CURRENT_TIMESTAMP::text)",
                    id, "Synthetic " + id, "b3a-synthetic-" + id);
            admin = user(900001L, Role.SUPER_ADMIN); secondAdmin = user(900002L, Role.SUPER_ADMIN);
            unconfigured = user(900003L, Role.SUPER_ADMIN); teacher = user(900001L, Role.TEACHER);
            planId = jdbc.queryForObject("INSERT INTO platform_plans(code,name,price,currency,published) VALUES (?,'Catalogue name',999,'EGP',false) RETURNING id", Long.class,
                    "B3A_" + UUID.randomUUID().toString().replace("-", ""));
        }
        User user(long tenant, Role role) {
            var u = new User(); u.setTenantId(tenant); u.setRole(role); u.setFullName("Synthetic admin");
            u.setEmail(UUID.randomUUID() + "@example.test"); u.setPasswordHash("synthetic-unusable-password");
            return users.saveAndFlush(u);
        }
        String bearer(User u) { return "Bearer " + jwt.generateAccessToken(u); }
        long application(String group, String type, Instant at, String name) {
            return application(group, type, at, name, planId);
        }
        long application(String group, String type, Instant at, String name, long selectedPlan) {
            String ref = "SUB-" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT);
            long id = jdbc.queryForObject("""
                    INSERT INTO platform_applications(public_ref,idempotency_key_hash,request_fingerprint,account_type,
                      full_name,email,phone,institution_name,expected_students,plan_id,plan_code,plan_name,plan_price,plan_currency,status,submitted_at)
                    VALUES (?,?,?,?,?,?,?,?,?,?,?,'Sale snapshot',125,'EGP','SUBMITTED',?) RETURNING id
                    """, Long.class, ref, UUID.randomUUID().toString().replace("-", "") + "0".repeat(32), "a".repeat(64),
                    type, name, group + "@example.test", phone(group), "Institution " + group, "not a number", selectedPlan, "SALE_CODE", Timestamp.from(at));
            jdbc.update("INSERT INTO platform_application_invoices(application_id,amount,currency,status,issued_at,expires_at) VALUES (?,125,'EGP','UNPAID',?,?)",
                    id, Timestamp.from(at), Timestamp.from(at.plusSeconds(7 * 86400)));
            jdbc.update("INSERT INTO platform_application_events(application_id,event_type,occurred_at) VALUES (?,'APPLICATION_SUBMITTED',?)", id, Timestamp.from(at));
            return id;
        }
        String publicRef(long id) { return jdbc.queryForObject("SELECT public_ref FROM platform_applications WHERE id=?", String.class, id); }
        static String phone(String group) { return "phone-" + group.substring(0, Math.min(30, group.length())); }
    }
}
