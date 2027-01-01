package com.manarah.identity;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Who may create, edit and list staff accounts, and what signing out and a wrong teacher space answer. */
@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=true",
        "manarah.demo.password=manarah123"
}) @AutoConfigureMockMvc
class StaffAccountsTest {
    static final String RUN = "staff-accounts-" + UUID.randomUUID();
    static final String PASS = "StaffPass123";
    @DynamicPropertySource static void database(DynamicPropertyRegistry p) { com.manarah.TestDatabase.register(p, RUN); }
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;

    private ResultActions send(MockHttpServletRequestBuilder req, String token, Object body) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(req);
    }
    private JsonNode read(ResultActions r) throws Exception { return json.readTree(r.andReturn().getResponse().getContentAsString()); }
    private String login(String email, String password) throws Exception {
        return read(send(post("/api/auth/login"), null, Map.of("email", email, "password", password)).andExpect(status().isOk())).path("accessToken").asText();
    }
    private String demo(String who) throws Exception { return login(who + "@manarah.io", "manarah123"); }
    private long idOf(String email) { return jdbc.queryForObject("SELECT id FROM users WHERE email = ? ORDER BY id LIMIT 1", Long.class, email); }
    private String roleOf(long id) { return jdbc.queryForObject("SELECT role FROM users WHERE id = ?", String.class, id); }
    private int audited(String action, long id) {
        return jdbc.queryForObject("SELECT count(*) FROM audit_logs WHERE action = ? AND entity_id = ?", Integer.class, action, id);
    }
    private static Map<String, Object> person(String email, String role) {
        return Map.of("fullName", "موظف تجربة", "email", email, "password", PASS, "role", role);
    }

    @Test void onlyASuperAdminTouchesAdmins() throws Exception {
        long superAdmin = idOf("admin@manarah.io");
        for (String who : new String[]{"branch", "academic"}) {
            String token = demo(who);
            long self = idOf(who + "@manarah.io");
            String before = roleOf(self);
            for (String role : new String[]{"SUPER_ADMIN", "BRANCH_ADMIN", "ACADEMIC_MANAGER"})
                send(post("/api/users"), token, person(who + role + "@example.com", role)).andExpect(status().isForbidden());
            send(put("/api/users/" + self), token, Map.of("role", "SUPER_ADMIN")).andExpect(status().isBadRequest());
            send(put("/api/users/" + superAdmin), token, Map.of("email", "taken@example.com")).andExpect(status().isForbidden());
            send(put("/api/users/" + idOf("teacher@manarah.io")), token, Map.of("role", "SUPER_ADMIN")).andExpect(status().isForbidden());
            assertThat(roleOf(self)).isEqualTo(before);
        }
        String admin = demo("admin");
        send(put("/api/users/" + superAdmin), admin, Map.of("role", "TEACHER")).andExpect(status().isBadRequest());
        send(post("/api/users"), admin, person("new.branch.admin@example.com", "BRANCH_ADMIN")).andExpect(status().isOk());
        for (String role : new String[]{"STUDENT", "PARENT", "CENTER_ADMIN", "NOPE", ""})
            send(post("/api/users"), admin, person("x" + role + "@example.com", role)).andExpect(status().isBadRequest());
        send(put("/api/users/" + idOf("student@manarah.io")), admin, Map.of("fullName", "لا")).andExpect(status().isBadRequest());
    }

    @Test void editsAreCheckedAndAudited() throws Exception {
        String branch = demo("branch");
        long id = read(send(post("/api/users"), branch, person("accounts.one@example.com", "ACCOUNTANT")).andExpect(status().isOk())).path("id").asLong();
        assertThat(audited("USER_CREATED", id)).isOne();
        send(put("/api/users/" + id), branch, Map.of("role", "SUPPORT", "email", "support.one@example.com", "fullName", "  سارة  ", "phone", "01012345678"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.role").value("SUPPORT")).andExpect(jsonPath("$.fullName").value("سارة"));
        for (String action : new String[]{"USER_ROLE_CHANGED", "USER_EMAIL_CHANGED", "USER_UPDATED"}) assertThat(audited(action, id)).as(action).isOne();
        send(put("/api/users/" + id), branch, Map.of("email", "TEACHER@manarah.io")).andExpect(status().isConflict());
        for (var bad : new Map[]{Map.of("email", "nope"), Map.of("fullName", " "), Map.of("phone", "abc"), Map.of("photoUrl", "javascript:1"), Map.of("branchId", 999999)})
            send(put("/api/users/" + id), branch, bad).andExpect(status().isBadRequest());
        send(put("/api/users/" + id), demo("teacher"), Map.of("fullName", "لا")).andExpect(status().isForbidden());

        // Another institution's account does not exist as far as this one is concerned.
        long tenant = jdbc.queryForObject("INSERT INTO tenants(name,slug,plan,status,created_at) VALUES('أخرى','other-school','STANDARD','ACTIVE','2026-01-01 00:00:00') RETURNING id", Long.class);
        long stranger = jdbc.queryForObject("INSERT INTO users(tenant_id,full_name,email,password_hash,role,status,created_at) VALUES(?,'غريب','stranger@example.com','x','TEACHER','ACTIVE','2026-01-01 00:00:00') RETURNING id", Long.class, tenant);
        send(put("/api/users/" + stranger), demo("admin"), Map.of("fullName", "لا")).andExpect(status().isNotFound());
    }

    @Test void listsKeepContactDetailsForAdmins() throws Exception {
        send(get("/api/users/by-role/TEACHER"), demo("student"), null).andExpect(status().isForbidden());
        send(get("/api/users/by-role/STUDENT"), demo("parent"), null).andExpect(status().isForbidden());
        String teacher = demo("teacher"), admin = demo("admin");
        send(get("/api/users/by-role/TEACHER"), teacher, null).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].fullName").isNotEmpty()).andExpect(jsonPath("$[0].email").doesNotExist()).andExpect(jsonPath("$[0].phone").doesNotExist());
        send(get("/api/users/by-role/STUDENT"), teacher, null).andExpect(status().isForbidden());
        send(get("/api/users/by-role/TEACHER"), admin, null).andExpect(status().isOk()).andExpect(jsonPath("$[0].email").isNotEmpty());
        send(get("/api/users/by-role/NOPE"), admin, null).andExpect(status().isBadRequest());
        assertThat(read(send(get("/api/users"), admin, null)).findValuesAsText("role")).isNotEmpty().doesNotContain("STUDENT", "PARENT");
        send(get("/api/dashboard/teacher").param("teacherId", String.valueOf(idOf("teacher@manarah.io"))), demo("student"), null).andExpect(status().isForbidden());
    }

    @Test void signingOutEndsThatSessionOnly() throws Exception {
        String phone = demo("accountant");
        Thread.sleep(1100); // tokens made in the same second are identical
        String laptop = demo("accountant");
        send(post("/api/auth/logout"), phone, null).andExpect(status().isNoContent());
        send(get("/api/auth/me"), phone, null).andExpect(status().isUnauthorized());
        send(get("/api/auth/me"), laptop, null).andExpect(status().isOk());
    }

    @Test void aSpaceThatIsNotYoursIsForbiddenNotSignedOut() throws Exception {
        send(get("/api/courses").header("X-Academy-Id", "999999"), demo("admin"), null)
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.details.code").value("ACADEMY_UNAVAILABLE"));
    }

    @Test void publicLandingShowsOnlyWhatIsPublished() throws Exception {
        String slug = jdbc.queryForObject("SELECT slug FROM tenants WHERE id = (SELECT tenant_id FROM users WHERE email='admin@manarah.io')", String.class);
        long course = jdbc.queryForObject("SELECT min(c.id) FROM courses c JOIN tenants t ON t.id=c.tenant_id WHERE t.slug=? AND c.status='ACTIVE'", Long.class, slug);
        jdbc.update("UPDATE courses SET status='HIDDEN' WHERE id=?", course);
        JsonNode page = read(mvc.perform(get("/api/public/landing")).andExpect(status().isOk()).andExpect(jsonPath("$.tenant.slug").value(slug)));
        assertThat(page.path("courses").findValuesAsText("id")).doesNotContain(String.valueOf(course));
        String space = jdbc.queryForObject("SELECT t.slug FROM tenants t JOIN teacher_academies a ON a.tenant_id=t.id ORDER BY a.id LIMIT 1", String.class);
        jdbc.update("UPDATE teacher_academies SET published=false WHERE tenant_id=(SELECT id FROM tenants WHERE slug=?)", space);
        mvc.perform(get("/api/public/landing").param("tenant", space)).andExpect(status().isNotFound());
    }
}
