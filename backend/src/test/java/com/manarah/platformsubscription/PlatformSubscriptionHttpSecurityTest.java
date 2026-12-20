package com.manarah.platformsubscription;

import com.manarah.academy.TeacherAcademy;
import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.audit.repo.AuditLogRepository;
import com.manarah.center.Center;
import com.manarah.center.CenterRepository;
import com.manarah.identity.domain.Role;
import com.manarah.identity.domain.User;
import com.manarah.identity.repo.UserRepository;
import com.manarah.org.domain.Tenant;
import com.manarah.org.repo.TenantRepository;
import com.manarah.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=")
@AutoConfigureMockMvc
@Transactional
class PlatformSubscriptionHttpSecurityTest {
    private static final String RUN = "platform-http-" + UUID.randomUUID();

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry props) {
        if (System.getenv("MANARAH_TEST_PG_URL") == null || System.getenv("MANARAH_TEST_PG_URL").isBlank()) {
            throw new IllegalStateException("Set MANARAH_TEST_PG_URL to an explicitly disposable PostgreSQL instance");
        }
        com.manarah.TestDatabase.register(props, RUN);
        props.add("manarah.demo.seed-enabled", () -> "false");
    }

    @Autowired MockMvc mvc;
    @Autowired TenantRepository tenants;
    @Autowired UserRepository users;
    @Autowired TeacherAcademyRepository academies;
    @Autowired CenterRepository centers;
    @Autowired PlatformPlanRepository plans;
    @Autowired PlatformSubscriptionRepository subscriptions;
    @Autowired AuditLogRepository auditLogs;
    @Autowired JwtService jwt;

    private Tenant root;
    private Tenant teacherTenant;
    private Tenant centerTenant;
    private User admin;
    private User teacher;
    private User otherTeacher;
    private User centerOwner;
    private User otherCenterAdmin;
    private User student;
    private TeacherAcademy academy;

    @BeforeEach
    void fixture() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        root = tenant("root-" + suffix);
        teacherTenant = tenant("teacher-" + suffix);
        centerTenant = tenant("center-" + suffix);
        admin = user(root, Role.SUPER_ADMIN, "admin-" + suffix);
        teacher = user(teacherTenant, Role.TEACHER, "teacher-" + suffix);
        otherTeacher = user(teacherTenant, Role.TEACHER, "other-teacher-" + suffix);
        centerOwner = user(centerTenant, Role.CENTER_ADMIN, "center-owner-" + suffix);
        otherCenterAdmin = user(centerTenant, Role.CENTER_ADMIN, "other-center-" + suffix);
        student = user(teacherTenant, Role.STUDENT, "student-" + suffix);

        academy = new TeacherAcademy();
        academy.setTenantId(teacherTenant.getId());
        academy.setManagerTenantId(root.getId());
        academy.setTeacherId(teacher.getId());
        academy.setSlug("academy-" + suffix);
        academy.setName("Test academy");
        academy = academies.saveAndFlush(academy);

        Center center = new Center();
        center.setTenantId(centerTenant.getId());
        center.setManagerTenantId(root.getId());
        center.setOwnerUserId(centerOwner.getId());
        center.setSlug("center-" + suffix);
        center.setName("Test center");
        centers.saveAndFlush(center);
    }

    private Tenant tenant(String slug) {
        Tenant t = new Tenant();
        t.setName(slug);
        t.setSlug(slug);
        return tenants.saveAndFlush(t);
    }

    private User user(Tenant tenant, Role role, String localPart) {
        User u = new User();
        u.setTenantId(tenant.getId());
        u.setFullName(localPart);
        u.setEmail(localPart + "@example.test");
        u.setPasswordHash("isolated-test-password-hash");
        u.setRole(role);
        return users.saveAndFlush(u);
    }

    private String bearer(User user) {
        return "Bearer " + jwt.generateAccessToken(user);
    }

    @Test void draftReadsAreSuperAdminOnlyAndRejectScopeOverrides()throws Exception {
        PlatformPlan p=new PlatformPlan();p.setCode("DRAFT_"+UUID.randomUUID().toString().substring(0,8).toUpperCase());
        p.setName("Synthetic");p.setCurrency("EGP");p.setPrice(BigDecimal.ONE);p=plans.saveAndFlush(p);
        for(String path:new String[]{"/api/platform/admin/plans","/api/platform/admin/plans/"+p.getId()}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
            mvc.perform(get(path).header("Authorization",bearer(teacher))).andExpect(status().isForbidden());
            mvc.perform(get(path).header("Authorization",bearer(admin)).header("X-Academy-Id",academy.getId())).andExpect(status().isForbidden());
            mvc.perform(get(path).header("Authorization",bearer(admin))).andExpect(status().isOk());
        }
        mvc.perform(get("/api/platform/admin/plans/{id}",p.getId()).header("Authorization",bearer(admin)))
            .andExpect(jsonPath("$.catalogue.availability").value("DRAFT"))
            .andExpect(jsonPath("$.catalogue.purchasable").value(false));
        mvc.perform(post("/api/platform/admin/plans/{id}/publish",p.getId()).header("Authorization",bearer(admin)))
            .andExpect(status().isConflict());
    }

    @Test
    void anonymousAndInvalidTokensAreUnauthorized() throws Exception {
        for (String path : new String[]{"/api/platform/plans", "/api/platform/subscriptions/me"}) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.status").value(401))
                    .andExpect(jsonPath("$.error").value("Unauthorized"));
            mvc.perform(get(path).header("Authorization", "Bearer invalid"))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void rolesAndOwnershipAreEnforcedByHttpPipeline() throws Exception {
        for (String path : new String[]{"/api/platform/plans", "/api/platform/subscriptions/me"}) {
            mvc.perform(get(path).header("Authorization", bearer(student)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.status").value(403))
                    .andExpect(jsonPath("$.error").value("Forbidden"));
            mvc.perform(get(path).header("Authorization", bearer(otherTeacher)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.status").value(403));
            mvc.perform(get(path).header("Authorization", bearer(otherCenterAdmin)))
                    .andExpect(status().isForbidden());
            mvc.perform(get(path).header("Authorization", bearer(teacher))).andExpect(status().isOk());
            mvc.perform(get(path).header("Authorization", bearer(centerOwner))).andExpect(status().isOk());
            mvc.perform(get(path).header("Authorization", bearer(admin))).andExpect(status().isOk());
        }
    }

    @Test
    void emptyCatalogAndMissingSubscriptionKeepLegacyTenantMetadata() throws Exception {
        mvc.perform(get("/api/platform/plans").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk()).andExpect(content().json("[]"));
        mvc.perform(get("/api/platform/subscriptions/me").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tenantId").value(teacherTenant.getId()))
                .andExpect(jsonPath("$.legacyPlan").value("STANDARD"))
                .andExpect(jsonPath("$.subscription").doesNotExist());
    }

    @Test
    void subscriptionLookupNeverCrossesTenant() throws Exception {
        PlatformPlan plan = new PlatformPlan();
        plan.setCode("TEST-HIDDEN");
        plan.setName("Test fixture only");
        plan.setPrice(BigDecimal.ZERO);
        plan.setCurrency("EGP");
        plan.setPublished(false);
        plan = plans.saveAndFlush(plan);

        PlatformSubscription row = new PlatformSubscription();
        row.setTenantId(centerTenant.getId());
        row.setPlanId(plan.getId());
        row.setStatus("ACTIVE");
        row.setStartsAt(Instant.now().minusSeconds(60));
        row.setExpiresAt(Instant.now().plusSeconds(3600));
        subscriptions.saveAndFlush(row);

        mvc.perform(get("/api/platform/subscriptions/me").header("Authorization", bearer(centerOwner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tenantId").value(centerTenant.getId()))
                .andExpect(jsonPath("$.subscription.planCode").value("TEST-HIDDEN"));
        mvc.perform(get("/api/platform/subscriptions/me").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tenantId").value(teacherTenant.getId()))
                .andExpect(jsonPath("$.subscription").doesNotExist());
        mvc.perform(get("/api/platform/subscriptions/me").header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.tenantId").value(root.getId()))
                .andExpect(jsonPath("$.subscription").doesNotExist());
    }

    @Test
    void academyHeaderCannotSelectOrGrantAnotherTenant() throws Exception {
        for (String path : new String[]{"/api/platform/plans", "/api/platform/subscriptions/me"}) {
            mvc.perform(get(path).header("Authorization", bearer(admin))
                    .header("X-Academy-Id", academy.getId()))
                    .andExpect(status().isForbidden()).andExpect(jsonPath("$.status").value(403));
            mvc.perform(get(path).header("Authorization", bearer(centerOwner))
                    .header("X-Academy-Id", academy.getId()))
                    .andExpect(status().isForbidden());
            mvc.perform(get(path).header("Authorization", bearer(teacher))
                    .header("X-Academy-Id", "malformed"))
                    .andExpect(status().isUnauthorized());
        }
    }

    private String planJson(String code) {
        return "{\"code\":\"" + code + "\",\"name\":\"Basic\",\"price\":120.00,\"currency\":\"EGP\"}";
    }

    @Test
    void adminCreatesDraftThenPublishesWithOneAuditEventPerTransition() throws Exception {
        String code = "BASIC_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        mvc.perform(post("/api/platform/admin/plans").header("Authorization", bearer(admin))
                        .contentType("application/json").content(new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules().writeValueAsString(new PlatformSubscriptionDtos.CreatePlanRequest(code,"Basic",new BigDecimal("120.00"),"EGP",code.toLowerCase(java.util.Locale.ROOT),"FIXED",PlatformPlanCatalogContractTest.terms()))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value(code))
                .andExpect(jsonPath("$.price").value(120.00))
                .andExpect(jsonPath("$.published").value(false));
        PlatformPlan plan = plans.findAll().stream().filter(p -> code.equals(p.getCode())).findFirst().orElseThrow();
        mvc.perform(get("/api/platform/plans").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.code=='" + code + "')]").isEmpty());
        mvc.perform(post("/api/platform/admin/plans/{id}/publish", plan.getId())
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.published").value(true));
        mvc.perform(get("/api/platform/plans").header("Authorization", bearer(teacher)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[?(@.code=='" + code + "')]").isNotEmpty());
        mvc.perform(post("/api/platform/admin/plans/{id}/publish", plan.getId())
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isConflict());
        var events = auditLogs.findByTenantIdOrderByCreatedAtDesc(root.getId(), PageRequest.of(0, 20)).getContent();
        org.assertj.core.api.Assertions.assertThat(events).extracting(e -> e.getAction())
                .containsExactlyInAnyOrder("PLATFORM_PLAN_CREATED", "PLATFORM_PLAN_PUBLISHED");
    }

    @Test
    void planWritesRequireSuperAdminAndRejectAcademyScope() throws Exception {
        for (String path : new String[]{"/api/platform/admin/plans", "/api/platform/admin/plans/42/publish"}) {
            var anonymous = post(path);
            if (path.endsWith("plans")) anonymous.contentType("application/json").content(planJson("BASIC"));
            mvc.perform(anonymous).andExpect(status().isUnauthorized());
            var teacherRequest = post(path).header("Authorization", bearer(teacher));
            if (path.endsWith("plans")) teacherRequest.contentType("application/json").content(planJson("BASIC"));
            mvc.perform(teacherRequest).andExpect(status().isForbidden());
            var scoped = post(path).header("Authorization", bearer(admin)).header("X-Academy-Id", academy.getId());
            if (path.endsWith("plans")) scoped.contentType("application/json").content(planJson("BASIC"));
            mvc.perform(scoped).andExpect(status().isForbidden());
        }
    }

    @Test
    void invalidAndDuplicatePlansUseApiErrorStatuses() throws Exception {
        String[] invalid = {
                "{\"code\":\"bad code\",\"name\":\"Basic\",\"price\":1,\"currency\":\"EGP\"}",
                "{\"code\":\"BASIC\",\"name\":\" \",\"price\":1,\"currency\":\"EGP\"}",
                "{\"code\":\"BASIC\",\"name\":\"Basic\",\"price\":-1,\"currency\":\"EGP\"}",
                "{\"code\":\"BASIC\",\"name\":\"Basic\",\"price\":1,\"currency\":\"egp\"}"
        };
        for (String body : invalid) {
            mvc.perform(post("/api/platform/admin/plans").header("Authorization", bearer(admin))
                            .contentType("application/json").content(body))
                    .andExpect(status().isBadRequest());
        }
        String code = "UNIQUE_" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        mvc.perform(post("/api/platform/admin/plans").header("Authorization", bearer(admin))
                .contentType("application/json").content(new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules().writeValueAsString(new PlatformSubscriptionDtos.CreatePlanRequest(code,"Basic",new BigDecimal("120.00"),"EGP",code.toLowerCase(java.util.Locale.ROOT),"FIXED",PlatformPlanCatalogContractTest.terms())))).andExpect(status().isCreated());
        mvc.perform(post("/api/platform/admin/plans").header("Authorization", bearer(admin))
                .contentType("application/json").content(new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules().writeValueAsString(new PlatformSubscriptionDtos.CreatePlanRequest(code,"Basic",new BigDecimal("120.00"),"EGP",code.toLowerCase(java.util.Locale.ROOT),"FIXED",PlatformPlanCatalogContractTest.terms())))).andExpect(status().isConflict());
        mvc.perform(post("/api/platform/admin/plans/{id}/publish", Long.MAX_VALUE)
                .header("Authorization", bearer(admin))).andExpect(status().isNotFound());
    }
}
