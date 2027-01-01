package com.manarah.attendance;

import com.manarah.attendance.AttendanceDtos.*;
import com.manarah.attendance.domain.AttendanceRecord;
import com.manarah.attendance.domain.ClassSession;
import com.manarah.attendance.repo.AttendanceRecordRepository;
import com.manarah.attendance.repo.ClassSessionRepository;
import com.manarah.common.events.DomainEvents;
import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.common.tenant.TenantContext;
import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.domain.Enrollment;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.identity.domain.Role;
import com.manarah.security.UserPrincipal;
import com.manarah.student.domain.Student;
import com.manarah.student.repo.StudentRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Who came to a class session: the staff roster, the rotating QR, and what each student sees of their own record. */
@Service
public class AttendanceService {

    private static final int QR_TTL_SECONDS = 120; // dynamic QR rotates every 2 minutes (§5)
    private static final int LATE_AFTER_MINUTES = 10;
    private static final Set<String> STATUSES = Set.of("PRESENT", "LATE", "ABSENT", "EXCUSED");
    private static final Set<String> CAME = Set.of("PRESENT", "LATE");
    private static final String UNMARKED = "UNMARKED";

    private final ClassSessionService classSessions;
    private final ClassSessionRepository sessions;
    private final AttendanceRecordRepository records;
    private final CourseRepository courses;
    private final EnrollmentRepository enrollments;
    private final StudentRepository students;
    private final ApplicationEventPublisher events;
    private final com.manarah.academy.LinkedStudentAccounts linked;

    public AttendanceService(ClassSessionService classSessions, ClassSessionRepository sessions, AttendanceRecordRepository records,
                             CourseRepository courses, EnrollmentRepository enrollments, StudentRepository students,
                             ApplicationEventPublisher events, com.manarah.academy.LinkedStudentAccounts linked) {
        this.classSessions = classSessions; this.sessions = sessions; this.records = records; this.courses = courses;
        this.enrollments = enrollments; this.students = students; this.events = events; this.linked = linked;
    }

    // ---- the roster -----------------------------------------------------------------------------------------

    /** The students studying the course (the session's group only, if it has one), plus anyone already recorded here. */
    public List<RosterRow> roster(UserPrincipal actor, Long sessionId) {
        ClassSession s = classSessions.session(actor, sessionId);
        Long tenantId = s.getTenantId();
        Map<Long, AttendanceRecord> recorded = recordsOf(s);
        Set<Long> ids = new LinkedHashSet<>(recorded.keySet());
        enrollments.findByTenantIdAndCourseId(tenantId, s.getCourseId()).stream()
                .filter(e -> EnrollmentRepository.STUDYING.contains(e.getStatus()))
                .filter(e -> s.getGroupId() == null || s.getGroupId().equals(e.getGroupId()))
                .forEach(e -> ids.add(e.getStudentId()));
        return students.findAllById(ids).stream().filter(st -> st.getTenantId().equals(tenantId))
                .sorted(Comparator.comparing(Student::getFullName))
                .map(st -> {
                    AttendanceRecord r = recorded.get(st.getId());
                    return new RosterRow(st.getId(), st.getFullName(), st.getCode(), r == null ? UNMARKED : r.getStatus(),
                            r == null ? 0 : r.getLateMinutes(), r == null ? null : r.getReason(), r == null ? null : r.getMethod());
                }).toList();
    }

    /**
     * Saves what changed on the roster. A row equal to what is stored is left exactly as it was — its time, its method
     * and who recorded it — and a parent hears about an absence only when the student actually becomes absent.
     */
    @Transactional
    public MarkResult mark(UserPrincipal actor, Long sessionId, MarkRequest req) {
        ClassSession s = classSessions.lockedSession(actor, sessionId);
        requireStarted(s);
        Long tenantId = s.getTenantId();
        Map<Long, AttendanceRecord> recorded = recordsOf(s);
        Set<Long> studying = enrollments.findByTenantIdAndCourseId(tenantId, s.getCourseId()).stream()
                .filter(e -> EnrollmentRepository.STUDYING.contains(e.getStatus())).map(Enrollment::getStudentId).collect(Collectors.toSet());
        String courseTitle = titleOf(s);
        int changed = 0;
        for (MarkRow row : req.rows()) {
            AttendanceRecord rec = recorded.get(row.studentId());
            if (rec == null && !studying.contains(row.studentId())) throw new BadRequestException("فيه طالب مش مشترك في الكورس ده");
            if (UNMARKED.equals(row.status())) {
                if (rec == null) continue;
                records.delete(rec);
                events.publishEvent(new DomainEvents.StudentMetricsDirty(tenantId, row.studentId()));
                changed++;
                continue;
            }
            if (!STATUSES.contains(row.status())) throw new BadRequestException("حالة الحضور غير معروفة");
            int late = "LATE".equals(row.status()) && row.lateMinutes() != null ? row.lateMinutes() : 0;
            if (late < 0 || late > 600) throw new BadRequestException("دقايق التأخير لازم تبقى بين 0 و600");
            String reason = row.reason() == null || row.reason().isBlank() ? null : row.reason().trim();
            if (rec != null && rec.getStatus().equals(row.status()) && rec.getLateMinutes() == late && Objects.equals(rec.getReason(), reason)) continue;
            if (rec == null) recorded.put(row.studentId(), rec = blank(s, row.studentId()));
            String before = rec.getStatus();
            rec.setStatus(row.status());
            rec.setLateMinutes(late);
            rec.setReason(reason);
            rec.setMethod("MANUAL");
            rec.setRecordedBy(actor.getId());
            if (!CAME.contains(row.status())) rec.setArrivalTime(null);
            else if (!CAME.contains(before == null ? "" : before)) rec.setArrivalTime(underWay(s) ? Instant.now() : null);
            records.save(rec);
            changed++;
            announce(s, row.studentId(), before, row.status(), late, courseTitle);
        }
        return new MarkResult(changed);
    }

    // ---- the QR ---------------------------------------------------------------------------------------------

    /** A fresh code for the screen, opening the session if it was not open yet. The code it replaces lives out its two minutes. */
    @Transactional
    public QrToken rotateQr(UserPrincipal actor, Long sessionId) {
        ClassSession s = classSessions.lockedSession(actor, sessionId);
        if ("CLOSED".equals(s.getStatus())) throw new ConflictException("الحصة مقفولة. افتحها تاني الأول عشان الطلاب يسجلوا");
        requireStarted(s);
        String token = sessionId + "." + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        Instant expires = Instant.now().plusSeconds(QR_TTL_SECONDS);
        s.setQrPrevToken(s.getQrToken());
        s.setQrPrevExpiresAt(s.getQrExpiresAt());
        s.setQrToken(token);
        s.setQrExpiresAt(expires);
        s.setStatus("OPEN");
        sessions.save(s);
        return new QrToken(token, expires, QR_TTL_SECONDS);
    }

    /** Staff checking in a student who has no phone, with the code on the screen. */
    @Transactional
    public CheckInResult checkInByStaff(UserPrincipal actor, Long studentId, String token) {
        ClassSession s = byToken(token);
        if (!s.getTenantId().equals(actor.getTenantId())) throw new BadRequestException("رمز QR غير صالح");
        classSessions.session(actor, s.getId());
        return checkIn(s, studentId, token, actor.getId());
    }

    /**
     * A student checking themselves in by scanning the class QR. A student with several teachers may be looking at
     * one teacher while sitting in another's class: the attendance is recorded with the teacher whose session it
     * is, on the student's seat there — never with the teacher they happened to have open.
     */
    @Transactional
    public CheckInResult checkInSelf(UserPrincipal actor, String token) {
        ClassSession s = byToken(token);
        Student me = s.getTenantId().equals(actor.getTenantId())
                ? students.findByTenantIdAndUserId(actor.getTenantId(), actor.getId()).orElseThrow(() -> new BadRequestException("لا يوجد ملف طالب مرتبط بحسابك"))
                : linked.seatIn(actor, s.getTenantId()).orElseThrow(() -> new BadRequestException("الحصة دي لمدرس إنت مش مشترك معاه"));
        return checkIn(s, me.getId(), token, null);
    }

    /** The code starts with its session's id, so no lookup by code is needed. */
    private ClassSession byToken(String raw) {
        String token = raw == null ? "" : raw.trim();
        int dot = token.indexOf('.');
        if (dot < 1 || dot > 18 || !token.substring(0, dot).chars().allMatch(c -> c >= '0' && c <= '9')) throw new BadRequestException("رمز QR غير صالح");
        return sessions.findById(Long.parseLong(token.substring(0, dot)))
                .filter(s -> token.equals(s.getQrToken()) || token.equals(s.getQrPrevToken()))
                .orElseThrow(() -> new BadRequestException("الرمز ده قديم أو مش صحيح. امسح الرمز اللي على الشاشة دلوقتي"));
    }

    private CheckInResult checkIn(ClassSession s, Long studentId, String rawToken, Long recordedBy) {
        Long tenantId = s.getTenantId();
        Instant now = Instant.now();
        Instant expires = rawToken.trim().equals(s.getQrToken()) ? s.getQrExpiresAt() : s.getQrPrevExpiresAt();
        if ("CLOSED".equals(s.getStatus())) throw new BadRequestException("الحصة اتقفلت. كلّم المدرس يسجّلك");
        if (expires == null || expires.isBefore(now)) throw new BadRequestException("انتهت صلاحية الرمز. امسح الرمز اللي على الشاشة دلوقتي");
        Student student = students.findByTenantIdAndId(tenantId, studentId).orElseThrow(() -> NotFoundException.of("الطالب", studentId));
        enrollments.findByTenantIdAndStudentIdAndCourseId(tenantId, studentId, s.getCourseId())
                .filter(e -> EnrollmentRepository.STUDYING.contains(e.getStatus()))
                .orElseThrow(() -> new BadRequestException("مفيش اشتراك شغّال في الكورس ده"));
        // Hold the session row so a double tap, or the teacher saving the roster, cannot write the same record twice.
        sessions.lockByTenantIdAndId(tenantId, s.getId());
        AttendanceRecord rec = records.findByTenantIdAndSessionIdAndStudentId(tenantId, s.getId(), studentId).orElse(null);
        if (rec != null && !"ABSENT".equals(rec.getStatus()))
            return new CheckInResult(studentId, student.getFullName(), student.getCode(), rec.getStatus(), rec.getLateMinutes(), true);

        long minutes = s.getScheduledStart() == null ? 0 : ChronoUnit.MINUTES.between(s.getScheduledStart(), now);
        boolean late = minutes > LATE_AFTER_MINUTES;
        if (rec == null) rec = blank(s, studentId);
        String before = rec.getStatus();
        rec.setStatus(late ? "LATE" : "PRESENT");
        rec.setLateMinutes(late ? (int) Math.min(minutes, 600) : 0);
        rec.setReason(null);
        rec.setMethod("QR");
        rec.setRecordedBy(recordedBy);
        rec.setArrivalTime(now);
        records.save(rec);
        announce(s, studentId, before, rec.getStatus(), rec.getLateMinutes(), titleOf(s));
        return new CheckInResult(studentId, student.getFullName(), student.getCode(), rec.getStatus(), rec.getLateMinutes(), false);
    }

    // ---- the student's own view -----------------------------------------------------------------------------

    /** The logged-in student's own attendance history, newest first — no classmates' records. */
    public List<MyAttendanceRow> myAttendance(Long studentId) {
        Long tenantId = TenantContext.require();
        List<AttendanceRecord> mine = records.findByTenantIdAndStudentId(tenantId, studentId);
        Map<Long, ClassSession> byId = index(sessions.findAllById(mine.stream().map(AttendanceRecord::getSessionId).toList()), ClassSession::getId);
        Map<Long, Course> courseById = index(courses.findAllById(byId.values().stream().map(ClassSession::getCourseId).distinct().toList()), Course::getId);
        return mine.stream().filter(r -> byId.containsKey(r.getSessionId())).map(r -> {
            ClassSession s = byId.get(r.getSessionId());
            Course c = courseById.get(s.getCourseId());
            return new MyAttendanceRow(r.getSessionId(), c == null ? "—" : c.getTitle(), s.getTitle(),
                    s.getScheduledStart(), r.getStatus(), r.getLateMinutes(), r.getMethod());
        }).sorted(Comparator.comparing(MyAttendanceRow::scheduledStart, Comparator.nullsLast(Comparator.reverseOrder()))).toList();
    }

    /** The courses the student is studying, each with the sessions meant for them: the whole course's and their group's. */
    public List<MyCourseSessions> myCourseSessions(Long studentId) {
        Long tenantId = TenantContext.require();
        Map<Long, Enrollment> byCourse = index(enrollments.findByTenantIdAndStudentId(tenantId, studentId).stream()
                .filter(e -> EnrollmentRepository.STUDYING.contains(e.getStatus())).toList(), Enrollment::getCourseId);
        if (byCourse.isEmpty()) return List.of();
        Map<Long, String> myStatus = new HashMap<>();
        records.findByTenantIdAndStudentId(tenantId, studentId).forEach(r -> myStatus.put(r.getSessionId(), r.getStatus()));
        Map<Long, List<MySession>> rows = new HashMap<>();
        for (ClassSession s : sessions.findByTenantIdAndCourseIdInOrderByScheduledStartDesc(tenantId, byCourse.keySet())) {
            String status = myStatus.get(s.getId());
            if (status == null && s.getGroupId() != null && !s.getGroupId().equals(byCourse.get(s.getCourseId()).getGroupId())) continue;
            rows.computeIfAbsent(s.getCourseId(), k -> new ArrayList<>())
                    .add(new MySession(s.getId(), s.getTitle(), s.getScheduledStart(), s.getScheduledEnd(), s.getStatus(), status));
        }
        return courses.findAllById(byCourse.keySet()).stream().filter(c -> !Course.DELETED.equals(c.getStatus()))
                .sorted(Comparator.comparing(Course::getTitle))
                .map(c -> new MyCourseSessions(c.getId(), c.getTitle(), rows.getOrDefault(c.getId(), List.of()))).toList();
    }

    // ---- helpers --------------------------------------------------------------------------------------------

    private static AttendanceRecord blank(ClassSession s, Long studentId) {
        AttendanceRecord r = new AttendanceRecord();
        r.setTenantId(s.getTenantId());
        r.setSessionId(s.getId());
        r.setStudentId(studentId);
        return r;
    }

    private Map<Long, AttendanceRecord> recordsOf(ClassSession s) {
        return index(records.findByTenantIdAndSessionId(s.getTenantId(), s.getId()), AttendanceRecord::getStudentId);
    }

    /** No attendance before the day itself: a slip on next week's session would tell parents their child was absent. */
    private static void requireStarted(ClassSession s) {
        if (s.getScheduledStart() != null && LocalDate.ofInstant(s.getScheduledStart(), ClassSessionService.ZONE).isAfter(LocalDate.now(ClassSessionService.ZONE)))
            throw new BadRequestException("الحصة دي لسه ميعادها ما جاش");
    }

    /** The roster of an old session is often filled in later; "now" is an arrival time only while the class is on. */
    private static boolean underWay(ClassSession s) {
        if (s.getScheduledStart() == null) return true;
        Instant now = Instant.now(), end = s.getScheduledEnd() == null ? s.getScheduledStart().plus(3, ChronoUnit.HOURS) : s.getScheduledEnd();
        return now.isAfter(s.getScheduledStart().minus(1, ChronoUnit.HOURS)) && now.isBefore(end);
    }

    private String titleOf(ClassSession s) {
        return courses.findByTenantIdAndId(s.getTenantId(), s.getCourseId()).map(Course::getTitle).orElse("");
    }

    private void announce(ClassSession s, Long studentId, String before, String after, int lateMinutes, String courseTitle) {
        Instant now = Instant.now();
        if (!after.equals(before)) {
            if ("ABSENT".equals(after)) events.publishEvent(new DomainEvents.StudentAbsent(s.getTenantId(), studentId, s.getId(), courseTitle, now));
            else if ("LATE".equals(after)) events.publishEvent(new DomainEvents.StudentLate(s.getTenantId(), studentId, s.getId(), courseTitle, lateMinutes, now));
        }
        events.publishEvent(new DomainEvents.StudentMetricsDirty(s.getTenantId(), studentId));
    }

    private static <T> Map<Long, T> index(List<T> rows, Function<T, Long> key) {
        Map<Long, T> out = new HashMap<>();
        rows.forEach(r -> out.put(key.apply(r), r));
        return out;
    }
}
