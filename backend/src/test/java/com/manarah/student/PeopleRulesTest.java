package com.manarah.student;

import com.fasterxml.jackson.databind.JsonNode;
import com.manarah.PeopleTestBase;
import com.manarah.report.ReportService;
import com.manarah.risk.RiskService;
import com.manarah.risk.repo.RiskAssessmentRepository;
import com.manarah.student.domain.Student;
import com.manarah.student.repo.StudentRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.http.HttpMethod.*;

/** Who may see and change what about students, their marks, groups, schedule, rooms and events. */
@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=true",
        "manarah.demo.password=manarah123"
})
@AutoConfigureMockMvc
class PeopleRulesTest extends PeopleTestBase {
    private static final String RUN = "people-test-" + UUID.randomUUID();
    @DynamicPropertySource
    static void database(DynamicPropertyRegistry props) { com.manarah.TestDatabase.register(props, RUN); }

    @Autowired StudentRepository students;
    @Autowired StudentMetricsService metrics;
    @Autowired MetricsCatchUpJob catchUp;
    @Autowired RiskService risk;
    @Autowired RiskAssessmentRepository assessments;
    @Autowired ReportService reports;

    private Map<String, Object> grade(Long studentId, Long courseId, Double score) {
        Map<String, Object> m = new HashMap<>(Map.of("studentId", studentId, "title", "شفوي", "category", "ORAL", "maxScore", 10));
        m.put("courseId", courseId); m.put("score", score);
        return m;
    }

    @Test
    void staffNotesAndNationalIdStayWithStaff() throws Exception {
        String teacher = login("teacher@manarah.io"), student = login("student@manarah.io"), parent = login("parent@manarah.io");
        long me = get("/api/students/me", student).path("summary").path("id").asLong();
        String admin = login("admin@manarah.io");
        ok(PUT, "/api/students/" + me, teacher, Map.of("notes", "ملاحظة للمدرسين"));
        ok(PUT, "/api/students/" + me, admin, Map.of("nationalId", "30801010112345"));
        assertThat(get("/api/students/" + me, admin).path("nationalId").asText()).isEqualTo("30801010112345");
        // A teacher teaches without the identity number: it is neither shown nor changed from their side.
        assertThat(get("/api/students/" + me, teacher).hasNonNull("nationalId")).isFalse();
        assertThat(code(PUT, "/api/students/" + me, teacher, Map.of("nationalId", "30801010199999"))).isEqualTo(403);
        assertThat(get("/api/students/" + me, teacher).path("notes").asText()).isEqualTo("ملاحظة للمدرسين");
        for (JsonNode seen : List.of(get("/api/students/me", student), get("/api/students/" + me, student), get("/api/students/" + me, parent))) {
            assertThat(seen.hasNonNull("notes")).isFalse();
            assertThat(seen.hasNonNull("nationalId")).isFalse();
        }
    }

    @Test
    void studentRecordsAreValidated() throws Exception {
        String teacher = login("teacher@manarah.io");
        long id = student(teacher, "طالب للتعديل");
        for (Map<String, Object> bad : List.<Map<String, Object>>of(Map.of("status", "WHATEVER"), Map.of("status", "ARCHIVED"), Map.of("fullName", " "),
                Map.of("phone", "abc"), Map.of("branchId", 999999)))
            assertThat(code(PUT, "/api/students/" + id, teacher, bad)).as(bad.toString()).isEqualTo(400);
        assertThat(code(PUT, "/api/students/" + id, login("admin@manarah.io"), Map.of("nationalId", "123"))).isEqualTo(400);
        JsonNode saved = ok(PUT, "/api/students/" + id, teacher, Map.of("status", "SUSPENDED", "phone", "٠١٠١٢٣٤٥٦٧٨", "school", ""));
        assertThat(saved.path("summary").path("phone").asText()).isEqualTo("01012345678");
        assertThat(saved.path("summary").path("status").asText()).isEqualTo("SUSPENDED");
        Map<String, Object> mother = Map.of("fullName", "والدة الطالب", "phone", "01011112222", "relation", "الأم");
        post("/api/students/" + id + "/guardians", teacher, mother);
        assertThat(code(POST, "/api/students/" + id + "/guardians", teacher, mother)).isEqualTo(409);
        assertThat(get("/api/students?size=5000", teacher).path("size").asInt()).isEqualTo(100);

        // The door lets the staff decide, but never silently.
        String pass = get("/api/gate/students/" + id + "/pass", teacher).path("token").asText();
        JsonNode scan = post("/api/gate/scan", teacher, Map.of("code", pass));
        assertThat(scan.path("warning").asText()).contains("موقوف");
        JsonNode day = get("/api/gate/log?size=5", teacher);
        assertThat(day.path("rows").path("content").get(0).path("studentId").asLong()).isEqualTo(id);
        assertThat(day.path("inside").asInt()).isGreaterThanOrEqualTo(1);
    }

    @Test
    void manualMarksNeedTheCoursesTeacherAndARealScore() throws Exception {
        String teacher = login("teacher@manarah.io"), other = login("sara@manarah.io");
        long course = course(teacher, "درجات"), id = student(teacher, "طالب الدرجات");
        assertThat(code(POST, "/api/gradebook/grades", teacher, grade(id, course, 8.0))).as("not enrolled").isEqualTo(400);
        post("/api/enrollments", teacher, Map.of("studentId", id, "courseId", course));
        assertThat(get("/api/students/" + id, teacher).path("summary").hasNonNull("overallPercent")).as("no data yet").isFalse();
        assertThat(code(POST, "/api/gradebook/grades", teacher, grade(id, course, null))).isEqualTo(400);
        assertThat(code(POST, "/api/gradebook/grades", teacher, grade(id, course, 11.0))).isEqualTo(400);
        assertThat(code(POST, "/api/gradebook/grades", teacher, grade(999999L, null, 5.0))).isEqualTo(404);
        assertThat(code(POST, "/api/gradebook/grades", other, grade(id, course, 8.0))).isEqualTo(403);

        long mark = post("/api/gradebook/grades", teacher, grade(id, course, 10.0)).path("id").asLong();
        assertThat(get("/api/students/" + id, teacher).path("summary").path("overallPercent").asDouble()).as("only marks exist").isEqualTo(100.0);
        assertThat(code(DELETE, "/api/gradebook/grades/" + mark, other, null)).isEqualTo(403);
        ok(DELETE, "/api/gradebook/grades/" + mark, teacher, null);
        assertThat(get("/api/students/" + id, teacher).path("summary").path("academicStatus").asText()).isEqualTo("NO_DATA");

        long loose = post("/api/gradebook/grades", teacher, grade(id, null, 10.0)).path("id").asLong();
        assertThat(code(DELETE, "/api/gradebook/grades/" + loose, other, null)).as("typed by someone else").isEqualTo(403);
    }

    @Test
    void allZeroStudentsAreAtRiskAndStaySo() throws Exception {
        String teacher = login("teacher@manarah.io");
        long course = course(teacher, "خطر"), id = student(teacher, "طالب متعثر");
        post("/api/enrollments", teacher, Map.of("studentId", id, "courseId", course));
        for (int i = 0; i < 3; i++) post("/api/gradebook/grades", teacher, grade(id, course, 0.0));
        Student s = students.findById(id).orElseThrow();
        assertThat(s.getOverallPercent()).isZero();
        assertThat(assessments.findFirstByTenantIdAndStudentIdOrderByAssessedAtDesc(s.getTenantId(), id).orElseThrow().getLevel()).isNotEqualTo("NONE");
        long history = assessments.count();
        risk.assess(s.getTenantId(), id);
        assertThat(assessments.count()).as("nothing new, nothing stored").isEqualTo(history);

        // The catch-up job fills in rows that were never computed.
        s = students.findById(id).orElseThrow();
        s.setMetricsAt(null); s.setOverallPercent(77.0); students.saveAndFlush(s);
        catchUp.run();
        s = students.findById(id).orElseThrow();
        assertThat(s.getMetricsAt()).isNotNull();
        assertThat(s.getOverallPercent()).isZero();
    }

    @Test
    void groupsHaveRoomAndBelongToTheirCourse() throws Exception {
        String teacher = login("teacher@manarah.io"), other = login("sara@manarah.io");
        long course = course(teacher, "مجموعات"), second = course(teacher, "كورس تاني");
        long group = post("/api/enrollments/groups", teacher, Map.of("courseId", course, "name", "السبت", "capacity", 1)).path("id").asLong();
        assertThat(code(POST, "/api/enrollments/groups", teacher, Map.of("courseId", course, "name", " السبت "))).isEqualTo(409);
        assertThat(code(PUT, "/api/enrollments/groups/" + group, other, Map.of("name", "لي"))).isEqualTo(403);
        long a = student(teacher, "في المجموعة"), b = student(teacher, "بره المجموعة");
        assertThat(code(POST, "/api/enrollments", teacher, Map.of("studentId", a, "courseId", second, "groupId", group))).isEqualTo(400);
        post("/api/enrollments", teacher, Map.of("studentId", a, "courseId", course, "groupId", group));
        assertThat(code(POST, "/api/enrollments", teacher, Map.of("studentId", b, "courseId", course, "groupId", group))).as("full").isEqualTo(409);
        assertThat(code(DELETE, "/api/enrollments/groups/" + group, teacher, null)).isEqualTo(409);
        long seat = get("/api/enrollments/course/" + course, teacher).get(0).path("enrollmentId").asLong();
        assertThat(code(PUT, "/api/enrollments/" + seat + "/group", teacher, new HashMap<>())).isEqualTo(204);
        assertThat(code(DELETE, "/api/enrollments/groups/" + group, teacher, null)).isEqualTo(204);
    }

    @Test
    void aTeacherCannotTakeAnothersSlotDashboardOrEvent() throws Exception {
        String teacher = login("teacher@manarah.io"), other = login("sara@manarah.io"), admin = login("admin@manarah.io");
        long mine = course(teacher, "بتاعي"), theirs = course(other, "بتاعها");
        long slot = post("/api/schedule", other, Map.of("courseId", theirs, "dayOfWeek", 2, "startTime", "04:00", "endTime", "04:30")).path("id").asLong();
        assertThat(code(PUT, "/api/schedule/" + slot, teacher, Map.of("courseId", mine, "dayOfWeek", 2, "startTime", "04:00", "endTime", "04:30"))).isEqualTo(403);
        long otherId = get("/api/auth/me", other).path("id").asLong();
        assertThat(code(GET, "/api/dashboard/teacher?teacherId=" + otherId, teacher, null)).isEqualTo(403);
        assertThat(code(GET, "/api/dashboard/teacher", login("student@manarah.io"), null)).isEqualTo(403);
        assertThat(code(GET, "/api/reports/academy?courseId=" + theirs, teacher, null)).isEqualTo(403);

        String at = java.time.Instant.now().plusSeconds(86400).toString();
        long event = post("/api/calendar", other, Map.of("type", "MEETING", "title", "اجتماع", "startAt", at)).path("id").asLong();
        assertThat(code(POST, "/api/calendar", other, Map.of("type", "PARTY", "title", "حفلة", "startAt", at))).isEqualTo(400);
        assertThat(code(DELETE, "/api/calendar/" + event, teacher, null)).isEqualTo(403);
        assertThat(code(DELETE, "/api/calendar/" + event, admin, null)).isEqualTo(204);

        long branch = post("/api/org/branches", admin, Map.of("name", "فرع جديد")).path("id").asLong();
        long room = post("/api/org/rooms", admin, Map.of("name", "قاعة 9", "branchId", branch, "capacity", 20)).path("id").asLong();
        assertThat(code(POST, "/api/org/rooms", admin, Map.of("name", "من غير فرع"))).isEqualTo(400);
        assertThat(code(DELETE, "/api/org/branches/" + branch, admin, null)).as("has a room").isEqualTo(409);
        assertThat(code(DELETE, "/api/org/rooms/" + room, admin, null)).isEqualTo(204);
        assertThat(code(DELETE, "/api/org/branches/" + branch, admin, null)).isEqualTo(204);
    }

    @Test
    void theFirstTermIsTheOneThatAlreadyStarted() {
        var period = reports.resolvePeriod(null, "T1", null, null);
        assertThat(period.from()).isBeforeOrEqualTo(java.time.LocalDate.now(java.time.ZoneId.of("Africa/Cairo")));
        assertThat(period.to()).isEqualTo(java.time.LocalDate.of(period.from().getYear() + 1, 1, 31));
    }
}
