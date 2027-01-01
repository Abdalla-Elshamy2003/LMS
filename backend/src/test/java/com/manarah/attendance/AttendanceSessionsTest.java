package com.manarah.attendance;

import com.fasterxml.jackson.databind.JsonNode;
import com.manarah.PeopleTestBase;
import com.manarah.attendance.domain.ClassSession;
import com.manarah.attendance.repo.ClassSessionRepository;
import com.manarah.common.events.DomainEvents;
import com.manarah.enrollment.domain.Enrollment;
import com.manarah.enrollment.repo.EnrollmentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.*;

@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=true",
        "manarah.demo.password=manarah123"
})
@AutoConfigureMockMvc
@RecordApplicationEvents
class AttendanceSessionsTest extends PeopleTestBase {
    private static final String RUN = "attendance-test-" + UUID.randomUUID();
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry props) { com.manarah.TestDatabase.register(props, RUN); }

    @Autowired ClassSessionRepository sessions;
    @Autowired EnrollmentRepository enrollments;
    @Autowired ApplicationEvents events;

    private static final LocalDate TODAY = LocalDate.now(ClassSessionService.ZONE);

    private Map<String, Object> form(long courseId, LocalDate date, String start, String end) {
        return new HashMap<>(Map.of("courseId", courseId, "date", date.toString(), "startTime", start, "endTime", end));
    }

    private long absences(long studentId) {
        return events.stream(DomainEvents.StudentAbsent.class).filter(e -> e.studentId().equals(studentId)).count();
    }

    private static Map<String, Object> row(long studentId, String status) { return Map.of("studentId", studentId, "status", status); }

    @Test
    void aTeacherRunsSessionsOfTheirOwnCoursesOnly() throws Exception {
        String teacher = login("teacher@manarah.io"), other = login("sara@manarah.io"), student = login("student@manarah.io");
        long course = course(teacher, "حصص المدرس");
        long id = post("/api/attendance/sessions", teacher, form(course, TODAY, "10:00", "11:30")).path("id").asLong();

        assertThat(code(POST, "/api/attendance/sessions", other, form(course, TODAY, "12:00", "13:00"))).isEqualTo(403);
        assertThat(code(GET, "/api/attendance/sessions/" + id + "/roster", other, null)).isEqualTo(403);
        assertThat(code(POST, "/api/attendance/sessions/" + id + "/qr", other, null)).isEqualTo(403);
        assertThat(code(PUT, "/api/attendance/sessions/" + id + "/status", other, Map.of("status", "CLOSED"))).isEqualTo(403);
        assertThat(code(DELETE, "/api/attendance/sessions/" + id, other, null)).isEqualTo(403);
        assertThat(code(GET, "/api/attendance/sessions", student, null)).isEqualTo(403);
        assertThat(get("/api/attendance/sessions?courseId=" + course, other).path("totalElements").asInt()).isZero();

        assertThat(code(POST, "/api/attendance/sessions", teacher, form(course, TODAY, "11:30", "10:00"))).isEqualTo(400);
        assertThat(code(POST, "/api/attendance/sessions", teacher, form(course, TODAY, "10:00", "11:00"))).as("same hour twice").isEqualTo(409);

        JsonNode moved = ok(PUT, "/api/attendance/sessions/" + id, teacher, form(course, TODAY.minusDays(1), "09:00", "10:00"));
        assertThat(moved.path("title").asText()).isEqualTo("حصة حصص المدرس");
        assertThat(get("/api/attendance/sessions?courseId=" + course + "&from=" + TODAY, teacher).path("totalElements").asInt()).isZero();
        assertThat(get("/api/attendance/sessions?courseId=" + course + "&to=" + TODAY, teacher).path("totalElements").asInt()).isEqualTo(1);
        assertThat(code(DELETE, "/api/attendance/sessions/" + id, teacher, null)).isEqualTo(204);
    }

    @Test
    void todaysSlotStartsOneSessionHoweverOftenItIsTapped() throws Exception {
        String teacher = login("teacher@manarah.io"), other = login("sara@manarah.io");
        long course = course(teacher, "كورس له جدول");
        int day = TODAY.getDayOfWeek().getValue() % 7;
        long slot = post("/api/schedule", teacher, Map.of("courseId", course, "dayOfWeek", day, "startTime", "05:00", "endTime", "05:30")).path("id").asLong();
        long tomorrow = post("/api/schedule", teacher, Map.of("courseId", course, "dayOfWeek", (day + 1) % 7, "startTime", "05:00", "endTime", "05:30")).path("id").asLong();

        assertThat(code(POST, "/api/attendance/today/" + slot + "/start", other, null)).isEqualTo(403);
        assertThat(code(POST, "/api/attendance/today/" + tomorrow + "/start", teacher, null)).isEqualTo(400);
        long first = post("/api/attendance/today/" + slot + "/start", teacher, null).path("id").asLong();
        assertThat(post("/api/attendance/today/" + slot + "/start", teacher, null).path("id").asLong()).isEqualTo(first);

        JsonNode mine = null;
        for (JsonNode s : get("/api/attendance/today", teacher).path("slots")) if (s.path("slotId").asLong() == slot) mine = s;
        assertThat(mine).isNotNull();
        assertThat(mine.path("session").path("id").asLong()).isEqualTo(first);
        assertThat(mine.path("session").path("status").asText()).isEqualTo("OPEN");
    }

    @Test
    void savingTheRosterAgainChangesAndAlertsNothing() throws Exception {
        String teacher = login("teacher@manarah.io");
        long course = course(teacher, "كشف الحضور"), a = student(teacher, "طالب أول"), b = student(teacher, "طالب تاني"), outsider = student(teacher, "طالب من بره");
        for (long s : new long[]{a, b}) post("/api/enrollments", teacher, Map.of("studentId", s, "courseId", course));
        long id = post("/api/attendance/sessions", teacher, form(course, TODAY, "10:00", "11:00")).path("id").asLong();
        String mark = "/api/attendance/sessions/" + id + "/mark";

        assertThat(get("/api/attendance/sessions/" + id + "/roster", teacher)).hasSize(2);
        var both = Map.of("rows", List.of(row(a, "ABSENT"), row(b, "PRESENT")));
        assertThat(post(mark, teacher, both).path("changed").asInt()).isEqualTo(2);
        assertThat(post(mark, teacher, both).path("changed").asInt()).isZero();
        assertThat(absences(a)).isEqualTo(1);

        assertThat(code(POST, mark, teacher, Map.of("rows", List.of(row(outsider, "PRESENT"))))).isEqualTo(400);
        assertThat(code(POST, mark, teacher, Map.of("rows", List.of(row(a, "MAYBE"))))).isEqualTo(400);
        // One bad row saves nothing.
        assertThat(code(POST, mark, teacher, Map.of("rows", List.of(row(b, "ABSENT"), row(outsider, "PRESENT"))))).isEqualTo(400);
        assertThat(get("/api/attendance/sessions?courseId=" + course, teacher).path("content").get(0).path("present").asInt()).isEqualTo(1);

        assertThat(code(DELETE, "/api/attendance/sessions/" + id, teacher, null)).as("has attendance").isEqualTo(409);
        assertThat(code(DELETE, "/api/attendance/sessions/" + id + "?withRecords=true", teacher, null)).isEqualTo(204);

        long later = post("/api/attendance/sessions", teacher, form(course, TODAY.plusDays(3), "10:00", "11:00")).path("id").asLong();
        assertThat(code(POST, "/api/attendance/sessions/" + later + "/mark", teacher, both)).as("not held yet").isEqualTo(400);
    }

    @Test
    void theQrChecksInTheStudentThemselvesAndKeepsWhatIsRecorded() throws Exception {
        String teacher = login("teacher@manarah.io"), student = login("student@manarah.io"), parent = login("parent@manarah.io");
        long me = get("/api/students/me", student).path("summary").path("id").asLong();
        long course = course(teacher, "حضور بالرمز"), mate = student(teacher, "زميل");
        long id = post("/api/attendance/sessions", teacher, form(course, TODAY, "10:00", "11:00")).path("id").asLong();
        String token = post("/api/attendance/sessions/" + id + "/qr", teacher, null).path("token").asText();

        assertThat(code(POST, "/api/attendance/check-in", student, Map.of("token", token))).as("not enrolled").isEqualTo(400);
        post("/api/enrollments", teacher, Map.of("studentId", me, "courseId", course));
        post("/api/enrollments", teacher, Map.of("studentId", mate, "courseId", course));
        Enrollment mine = enrollments.findByTenantIdAndStudentIdAndCourseId(1L, me, course).orElseThrow();
        for (String closed : new String[]{"TRIAL", "INACTIVE", "EXPIRED"}) {
            mine.setStatus(closed); enrollments.saveAndFlush(mine);
            assertThat(code(POST, "/api/attendance/check-in", student, Map.of("token", token))).as(closed).isEqualTo(400);
        }
        mine.setStatus("ACTIVE"); enrollments.saveAndFlush(mine);

        // A parent cannot check anyone in; a student only ever checks in themselves, whatever id they send.
        assertThat(code(POST, "/api/attendance/check-in", parent, Map.of("token", token, "studentId", mate))).isEqualTo(403);
        assertThat(code(POST, "/api/attendance/check-in", login("sara@manarah.io"), Map.of("token", token, "studentId", mate))).isEqualTo(403);
        post("/api/attendance/sessions/" + id + "/mark", teacher, Map.of("rows", List.of(row(me, "EXCUSED"))));
        JsonNode kept = post("/api/attendance/check-in", student, Map.of("token", token, "studentId", mate));
        assertThat(kept.path("studentId").asLong()).isEqualTo(me);
        assertThat(kept.path("status").asText()).isEqualTo("EXCUSED");
        assertThat(kept.path("already").asBoolean()).isTrue();

        // Marked absent, then walks in: the code records the arrival, and a rescan later does not make them late.
        post("/api/attendance/sessions/" + id + "/mark", teacher, Map.of("rows", List.of(row(me, "ABSENT"))));
        shiftStart(id, Instant.now());
        String fresh = post("/api/attendance/sessions/" + id + "/qr", teacher, null).path("token").asText();
        assertThat(post("/api/attendance/check-in", student, Map.of("token", token)).path("status").asText()).as("the code just replaced").isEqualTo("PRESENT");
        shiftStart(id, Instant.now().minusSeconds(3600));
        assertThat(post("/api/attendance/check-in", student, Map.of("token", fresh)).path("status").asText()).isEqualTo("PRESENT");

        ok(PUT, "/api/attendance/sessions/" + id + "/status", teacher, Map.of("status", "CLOSED"));
        assertThat(code(POST, "/api/attendance/check-in", student, Map.of("token", fresh))).isEqualTo(400);
        assertThat(code(POST, "/api/attendance/sessions/" + id + "/qr", teacher, null)).as("closed").isEqualTo(409);
    }

    private void shiftStart(long id, Instant start) {
        ClassSession s = sessions.findById(id).orElseThrow();
        s.setScheduledStart(start); s.setScheduledEnd(start.plusSeconds(3600));
        sessions.saveAndFlush(s);
    }
}
