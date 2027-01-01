package com.manarah.communication;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manarah.notification.NotificationDtos.NotifyCommand;
import com.manarah.notification.NotificationService;
import com.manarah.notification.channel.ExternalMessageSender;
import com.manarah.notification.channel.SmtpEmailSender;
import com.manarah.notification.channel.WhatsAppCloudApiSender;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

/** Messages out of the platform, announcements, support cases between spaces, WhatsApp, the contact form and the public pages. */
@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=true",
        "manarah.demo.password=manarah123"
}) @AutoConfigureMockMvc
class MessagingTest {
    static final String RUN = "messaging-" + UUID.randomUUID();
    static final String PASS = "TestPass123!";
    @DynamicPropertySource static void database(DynamicPropertyRegistry p) { com.manarah.TestDatabase.register(p, RUN); }
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired TransactionTemplate tx;
    @Autowired NotificationService notifications;
    @Autowired WhatsAppInboundService inbound;
    @MockitoSpyBean SmtpEmailSender mail;
    @MockitoSpyBean WhatsAppCloudApiSender whatsapp;
    String admin;

    @BeforeEach void setUp() throws Exception {
        for (ExternalMessageSender s : List.of(mail, whatsapp)) {
            doReturn(true).when(s).isDeliverable();
            doReturn(true).when(s).send(any(), any(), any());
        }
        admin = login("admin@manarah.io", "manarah123");
    }

    JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int status) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        var res = mvc.perform(req).andReturn().getResponse();
        String text = res.getContentAsString(StandardCharsets.UTF_8);
        assertThat(res.getStatus()).as(text).isEqualTo(status);
        return text.isBlank() ? null : json.readTree(text);
    }
    String login(String user, String password) throws Exception {
        return call(post("/api/auth/login"), null, Map.of("email", user, "password", password), 200).path("accessToken").asText();
    }
    /** The contact form allows a visitor only a few messages in a row. */
    static org.springframework.test.web.servlet.request.RequestPostProcessor from(String ip) {
        return r -> { r.setRemoteAddr(ip); return r; };
    }
    long userId(String email) { return jdbc.queryForObject("SELECT id FROM users WHERE email = ? OR username = ? ORDER BY id LIMIT 1", Long.class, email, email); }
    long tenantOf(long user) { return jdbc.queryForObject("SELECT tenant_id FROM users WHERE id = ?", Long.class, user); }
    /** The workers run on their own threads. */
    void settled() throws InterruptedException {
        for (int i = 0; i < 100 && jdbc.queryForObject("SELECT count(*) FROM notification_deliveries WHERE status IN ('QUEUED','SENDING') AND attempts = 0 OR status = 'SENDING'", Long.class) > 0; i++) Thread.sleep(50);
    }
    Map<String, Object> delivery(String title) {
        return jdbc.queryForMap("SELECT * FROM notification_deliveries WHERE title = ?", title);
    }
    JsonNode teacher(String slug) throws Exception {
        return call(post("/api/admin/teachers"), admin, Map.of("name", "مستر " + slug, "subject", "الرياضيات", "slug", slug, "username", slug + ".t",
                "password", PASS, "published", true, "courses", List.of(Map.of("title", "كورس " + slug, "price", 0))), 200);
    }
    String student(long academy, String slug, String username) throws Exception {
        call(post("/api/academies/" + academy + "/students"), login(slug + ".t", PASS),
                Map.of("fullName", "طالب " + username, "username", username, "password", PASS, "courseIds", List.of()), 200);
        return login(username, PASS);
    }

    @Test void outsideMessagesGoOutAfterCommitToTheRightAddress() throws Exception {
        // Before anything is queued: a send on the worker's thread while this is being set up would be taken for the setup itself.
        doReturn(false).when(mail).send(any(), eq("refused"), any());
        long user = userId("teacher@manarah.io"), tenant = tenantOf(user);
        tx.executeWithoutResult(s -> {
            notifications.notify(tenant, new NotifyCommand(user, null, "rolled back", "b", null, null, null, List.of("EMAIL")));
            s.setRollbackOnly();
        });
        notifications.notify(tenant, new NotifyCommand(user, null, "by email", "body", null, null, null, List.of("IN_APP", "EMAIL", "SMS")));
        notifications.notify(tenant, new NotifyCommand(null, null, "no address", "body", null, null, null, List.of("WHATSAPP"), null, "ولي أمر"));
        notifications.notify(tenant, new NotifyCommand(user, null, "refused", "body", null, null, null, List.of("EMAIL")));
        settled();

        verify(mail).send("teacher@manarah.io", "by email", "body");
        verify(mail, never()).send(any(), eq("rolled back"), any());
        assertThat(jdbc.queryForList("SELECT channel || ':' || status || ':' || COALESCE(reason, '') FROM notification_deliveries WHERE title = 'by email' ORDER BY channel", String.class))
                .containsExactly("EMAIL:SENT:", "SMS:SKIPPED:CHANNEL_OFF");
        assertThat(delivery("no address")).containsEntry("status", "SKIPPED").containsEntry("reason", "NO_ADDRESS");
        // A refused message waits for its next try, and one event is one inbox entry whatever the channels.
        assertThat(delivery("refused")).containsEntry("status", "QUEUED").containsEntry("reason", "REFUSED").containsEntry("attempts", 1);
        var inbox = call(get("/api/notifications?size=5000"), login("teacher@manarah.io", "manarah123"), null, 200);
        assertThat(inbox.path("size").asInt()).isEqualTo(100);
        assertThat(inbox.path("content").findValuesAsText("title").stream().filter("by email"::equals)).hasSize(1);
        assertThat(call(get("/api/notifications/deliveries?status=SKIPPED"), admin, null, 200).path("content").findValuesAsText("reason"))
                .contains("NO_ADDRESS", "CHANNEL_OFF");
        call(get("/api/notifications/deliveries"), login("student@manarah.io", "manarah123"), null, 403);
    }

    @Test void broadcastReachesItsAudienceOnly() throws Exception {
        call(post("/api/communication/broadcast"), admin, Map.of("title", " ", "body", "x"), 400);
        call(post("/api/communication/broadcast"), admin, Map.of("title", "t", "body", "x", "audience", "NOBODY"), 400);
        call(post("/api/communication/broadcast"), admin, Map.of("title", "t", "body", "x", "channels", List.of("SMS")), 400); // not set up
        var audience = call(get("/api/communication/audience?audience=TEACHERS"), admin, null, 200);
        var sent = call(post("/api/communication/broadcast"), admin,
                Map.of("title", "اجتماع المدرسين", "body", "بكرة الساعة ٥", "audience", "TEACHERS", "channels", List.of("IN_APP", "EMAIL")), 200);
        assertThat(sent.path("recipients").asLong()).isPositive().isEqualTo(audience.path("recipients").asLong());
        settled();

        assertThat(call(get("/api/communication/announcements"), login("teacher@manarah.io", "manarah123"), null, 200).findValuesAsText("title")).contains("اجتماع المدرسين");
        for (String other : List.of("student@manarah.io", "parent@manarah.io"))
            assertThat(call(get("/api/communication/announcements"), login(other, "manarah123"), null, 200).findValuesAsText("title")).doesNotContain("اجتماع المدرسين");
        var row = call(get("/api/communication/announcements"), admin, null, 200).get(0);
        assertThat(row.path("recipients").asLong()).isEqualTo(sent.path("recipients").asLong());
        assertThat(row.path("deliveries").path("SENT").asLong()).isPositive();
    }

    @Test void supportFromATeachersSpaceReachesHeadOffice() throws Exception {
        long academy = teacher("support-a").path("academyId").asLong();
        teacher("support-b");
        String student = student(academy, "support-a", "support.s1");
        long id = call(post("/api/support"), student, Map.of("destination", "ADMIN", "category", "PAYMENT", "subject", "مشكلة في الدفع", "message", "دفعت ومفيش تفعيل"), 200).path("id").asLong();

        assertThat(call(get("/api/notifications"), admin, null, 200).path("content").get(0).path("entityId").asLong()).isEqualTo(id);
        var listed = call(get("/api/support?status=OPEN"), admin, null, 200);
        assertThat(listed.path("content").get(0).path("id").asLong()).isEqualTo(id);
        assertThat(listed.path("content").get(0).path("academyName").asText()).isEqualTo("مستر support-a");
        assertThat(listed.path("content").get(0).has("messages")).isFalse();
        assertThat(listed.path("counts").path("OPEN").asLong()).isPositive();
        call(post("/api/support/" + id + "/messages"), admin, Map.of("message", "راجعنا الدفع وتم التفعيل"), 200);

        var thread = call(get("/api/support/" + id), student, null, 200);
        assertThat(thread.path("messages")).hasSize(2);
        assertThat(thread.path("messages").get(1).path("authorName").asText()).isNotEqualTo("مستخدم");
        assertThat(call(get("/api/support"), student, null, 200).path("content").get(0).path("status").asText()).isEqualTo("WAITING_REPLY");
        // It was not addressed to the teacher, and another space's people never see it.
        call(get("/api/support/" + id), login("support-a.t", PASS), null, 404);
        call(get("/api/support/" + id), login("support-b.t", PASS), null, 404);
        call(get("/api/support?status=NOPE"), admin, null, 400);
    }

    @Test void whatsappFromAGuardianWithoutAnAccountStaysOutOfTheStudentsHands() throws Exception {
        long tenant = tenantOf(userId("student@manarah.io"));
        long studentId = jdbc.queryForObject("SELECT id FROM students WHERE user_id = ?", Long.class, userId("student@manarah.io"));
        long guardian = jdbc.queryForObject("INSERT INTO guardians (tenant_id, full_name, phone, created_at) VALUES (?, 'أم الطالب', '0155 000 7788', now()::text) RETURNING id", Long.class, tenant);
        jdbc.update("INSERT INTO student_guardians (tenant_id, student_id, guardian_id) VALUES (?, ?, ?)", tenant, studentId, guardian);

        inbound.handleIncoming("wamid.1", "201550007788", "ابني مستواه عامل إيه؟");
        inbound.handleIncoming("wamid.1", "201550007788", "ابني مستواه عامل إيه؟");
        inbound.handleIncoming("wamid.2", "201550007788", "مستنية ردكم");

        var found = call(get("/api/support"), admin, null, 200).path("content").get(0);
        assertThat(found.path("createdByName").asText()).isEqualTo("أم الطالب");
        long id = found.path("id").asLong();
        assertThat(call(get("/api/support/" + id), admin, null, 200).path("messages")).hasSize(2);
        call(get("/api/support/" + id), login("student@manarah.io", "manarah123"), null, 404);
        call(post("/api/support/" + id + "/messages"), admin, Map.of("message", "مستواه ممتاز"), 200);
        call(put("/api/support/" + id + "/status"), admin, Map.of("status", "RESOLVED"), 200);
        settled();
        verify(whatsapp).send("201550007788", null, "مستواه ممتاز");
    }

    @Test void contactFormChecksItsFieldsAndTellsHeadOffice() throws Exception {
        call(post("/api/public/contact").with(from("10.0.0.1")), null, Map.of("fullName", "سالي", "email", "not-an-email"), 400);
        call(post("/api/public/contact").with(from("10.0.0.2")), null, Map.of("fullName", "سالي", "email", "sally@example.com", "phone", "abc"), 400);
        call(post("/api/public/contact").with(from("10.0.0.3")), null, Map.of("fullName", "سالي", "email", "sally@example.com", "message", "x".repeat(2001)), 400);
        call(post("/api/public/contact").with(from("10.0.0.4")), null, Map.of("fullName", "سالي", "email", "Sally@Example.com", "phone", "01000000000"), 200);
        assertThat(call(get("/api/leads"), admin, null, 200).get(0).path("email").asText()).isEqualTo("sally@example.com");
        assertThat(call(get("/api/notifications"), admin, null, 200).path("content").findValuesAsText("category")).contains("LEAD");
    }

    @Test void publicPagesHideWhatIsNotPublished() throws Exception {
        long academy = teacher("public-a").path("academyId").asLong();
        long tenant = jdbc.queryForObject("SELECT tenant_id FROM teacher_academies WHERE id = ?", Long.class, academy);
        String slug = jdbc.queryForObject("SELECT slug FROM tenants WHERE id = ?", String.class, tenant);
        var profile = call(get("/api/public/academies/public-a"), null, null, 200).path("profile");
        assertThat(profile.path("name").asText()).isEqualTo("مستر public-a");
        for (String hidden : List.of("id", "tenantId", "managerTenantId", "teacherId", "ownerUserId", "published", "defaultHome"))
            assertThat(profile.has(hidden)).as(hidden).isFalse();
        assertThat(call(get("/api/public/landing?tenant=" + slug), null, null, 200).path("courses")).hasSize(1);
        jdbc.update("UPDATE courses SET status = 'DRAFT' WHERE tenant_id = ?", tenant);
        assertThat(call(get("/api/public/landing?tenant=" + slug), null, null, 200).path("courses")).isEmpty();
        assertThat(call(get("/api/public/home"), null, null, 200).path("teachers").findValuesAsText("slug")).contains("public-a");

        var preview = mvc.perform(get("/api/public/preview/t/public-a")).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(preview).contains("<meta property=\"og:title\" content=\"مستر public-a | دروس\">", "/brand/og-image.png");
        jdbc.update("UPDATE teacher_academies SET name = '\"><script>' WHERE id = ?", academy);
        assertThat(mvc.perform(get("/api/public/preview/t/public-a")).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8)).doesNotContain("<script>");

        call(put("/api/admin/teachers/" + academy + "/block"), admin, Map.of("reason", "مخالفة"), 200);
        call(get("/api/public/landing?tenant=" + slug), null, null, 404);
        call(get("/api/public/academies/public-a"), null, null, 404);
        assertThat(call(get("/api/public/home"), null, null, 200).path("teachers").findValuesAsText("slug")).doesNotContain("public-a");
        assertThat(mvc.perform(get("/api/public/preview/t/public-a")).andReturn().getResponse().getStatus()).isEqualTo(404);
    }
}
