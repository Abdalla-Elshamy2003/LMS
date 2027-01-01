package com.manarah.enrollment;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.events.DomainEvents;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.domain.Enrollment;
import com.manarah.enrollment.domain.StudyGroup;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.enrollment.repo.StudyGroupRepository;
import com.manarah.student.repo.StudentRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import com.manarah.security.UserPrincipal;

@Service
public class EnrollmentService {

    private final EnrollmentRepository enrollments;
    private final StudyGroupRepository groups;
    private final CourseRepository courses;
    private final StudentRepository students;
    private final ApplicationEventPublisher events;
    private final com.manarah.academy.AcademyAccess academyAccess;
    private final com.manarah.course.LearningService learning;
    private final com.manarah.identity.repo.UserRepository users;
    private final com.manarah.academy.LinkedStudentAccounts linked;
    private final com.manarah.audit.AuditService audit;
    private final com.manarah.notification.NotificationService notifications;
    private final com.manarah.academy.TeacherScope teacherScope;
    private final com.manarah.calendar.repo.ScheduleSlotRepository slots;
    private final com.manarah.org.repo.RoomRepository rooms;

    public EnrollmentService(EnrollmentRepository enrollments, StudyGroupRepository groups, CourseRepository courses,
                             StudentRepository students, ApplicationEventPublisher events, com.manarah.academy.AcademyAccess academyAccess,
                             com.manarah.course.LearningService learning, com.manarah.identity.repo.UserRepository users,
                             com.manarah.academy.LinkedStudentAccounts linked, com.manarah.audit.AuditService audit,
                             com.manarah.notification.NotificationService notifications, com.manarah.academy.TeacherScope teacherScope,
                             com.manarah.calendar.repo.ScheduleSlotRepository slots, com.manarah.org.repo.RoomRepository rooms) {
        this.teacherScope = teacherScope; this.slots = slots; this.rooms = rooms;
        this.users = users;
        this.linked = linked;
        this.audit = audit;
        this.notifications = notifications;
        this.academyAccess = academyAccess;
        this.enrollments = enrollments;
        this.groups = groups;
        this.courses = courses;
        this.students = students;
        this.events = events;
        this.learning = learning;
    }

    /** A student enrolling themselves for free — refuses paid courses outright, directing them
     *  to checkout instead, so a course price can never be bypassed by calling this endpoint
     *  directly. Staff enrolling a student manually (the plain {@link #enroll} below) is exempt:
     *  that's an administrative action which implies payment was already collected some other way. */
    @Transactional
    public Enrollment selfEnroll(Long studentId, Long courseId) {
        Long tenantId = TenantContext.require();
        academyAccess.rejectManagedAcademySelfService(tenantId);
        Course course = courses.findByTenantIdAndId(tenantId, courseId)
                .orElseThrow(() -> NotFoundException.of("الكورس", courseId));
        // A hidden or draft course isn't on offer to anyone, free or not.
        if (!"ACTIVE".equals(course.getStatus())) throw NotFoundException.of("الكورس", courseId);
        if (!CourseRequests.isFree(course)) {
            throw new ForbiddenException("هذا الكورس مدفوع — أكمل عملية الدفع أولاً للالتحاق به");
        }
        return enrollInternal(studentId, courseId, null);
    }

    @Transactional
    public Enrollment enroll(UserPrincipal actor, Long studentId, Long courseId, Long groupId) {
        assertCanManageCourse(actor, courseId);
        return enrollInternal(studentId, courseId, groupId);
    }

    private Enrollment enrollInternal(Long studentId, Long courseId, Long groupId) {
        Long tenantId = TenantContext.require();
        var course = courses.findByTenantIdAndId(tenantId, courseId)
                .orElseThrow(() -> NotFoundException.of("الكورس", courseId));
        students.findByTenantIdAndId(tenantId, studentId).orElseThrow(() -> NotFoundException.of("الطالب", studentId));
        if (enrollments.existsByTenantIdAndStudentIdAndCourseId(tenantId, studentId, courseId)) {
            throw new ConflictException("الطالب مسجل بالفعل في هذا الكورس");
        }
        if (groupId != null) takeSeat(tenantId, courseId, groupId);
        Enrollment e = new Enrollment();
        e.setTenantId(tenantId);
        e.setStudentId(studentId);
        e.setCourseId(courseId);
        e.setGroupId(groupId);
        enrollments.save(e);
        events.publishEvent(new DomainEvents.EnrollmentCreated(tenantId, studentId, courseId, course.getTitle()));
        return e;
    }

    public void assertCanManageCourse(UserPrincipal actor, Long courseId) {
        learning.access(actor, courseId, true);
    }

    /** The group, when it belongs to the course and still has room. Locked, so the last seat is given once. */
    private void takeSeat(Long tenantId, Long courseId, Long groupId) {
        StudyGroup g = groups.lockByTenantIdAndId(tenantId, groupId).filter(x -> x.getCourseId().equals(courseId))
                .orElseThrow(() -> new BadRequestException("المجموعة دي مش تبع الكورس"));
        if (enrollments.countByTenantIdAndGroupIdAndStatusIn(tenantId, groupId, EnrollmentRepository.STUDYING) >= g.getCapacity())
            throw new ConflictException("مجموعة «" + g.getName() + "» كاملة (" + g.getCapacity() + " طالب). زوّد عددها أو اختار مجموعة تانية");
    }

    public record CourseStudent(Long enrollmentId, Long studentId, String studentName, String code, String status, Long groupId) {}

    public List<CourseStudent> byCourse(Long courseId) {
        Long tenantId = TenantContext.require();
        List<Enrollment> rows = enrollments.findByTenantIdAndCourseId(tenantId, courseId);
        Map<Long, com.manarah.student.domain.Student> byId = new java.util.HashMap<>();
        students.findByTenantIdAndIdIn(tenantId, rows.stream().map(Enrollment::getStudentId).toList()).forEach(s -> byId.put(s.getId(), s));
        return rows.stream().map(e -> {
            var s = byId.get(e.getStudentId());
            return new CourseStudent(e.getId(), e.getStudentId(), s == null ? "—" : s.getFullName(), s == null ? "" : s.getCode(),
                    e.getStatus(), e.getGroupId());
        }).sorted(java.util.Comparator.comparing(CourseStudent::studentName)).toList();
    }

    /** Puts a student of the course in one of its groups, or in none ({@code groupId} null). */
    @Transactional
    public void setGroup(UserPrincipal actor, Long enrollmentId, Long groupId) {
        Long tenantId = actor.getTenantId();
        Enrollment e = enrollments.findById(enrollmentId).filter(x -> tenantId.equals(x.getTenantId()))
                .orElseThrow(() -> NotFoundException.of("الاشتراك", enrollmentId));
        assertCanManageCourse(actor, e.getCourseId());
        if (java.util.Objects.equals(groupId, e.getGroupId())) return;
        if (groupId != null) takeSeat(tenantId, e.getCourseId(), groupId);
        e.setGroupId(groupId);
        enrollments.save(e);
    }

    // ---- Courses students picked and haven't paid for yet (see CourseRequests) ----------------------------------

    public record PendingRequest(Long enrollmentId, Long courseId, String courseTitle, String year, BigDecimal price,
                                 Long studentId, String studentName, String studentCode, String email, String phone,
                                 String grade, java.time.Instant requestedAt) {}

    /** Every course request waiting for payment on the courses this person teaches (or manages), newest first. */
    public List<PendingRequest> pending(UserPrincipal actor) {
        Long tenantId = TenantContext.require();
        Map<Long, Course> mine = new java.util.HashMap<>();
        courses.findByTenantId(tenantId).stream().filter(c -> canManage(actor, c)).forEach(c -> mine.put(c.getId(), c));
        List<Enrollment> waiting = enrollments.findByTenantIdAndStatus(tenantId, CourseRequests.WAITING).stream()
                .filter(e -> mine.containsKey(e.getCourseId())).toList();
        Map<Long, com.manarah.student.domain.Student> byId = new java.util.HashMap<>();
        students.findByTenantIdAndIdIn(tenantId, waiting.stream().map(Enrollment::getStudentId).distinct().toList()).forEach(s -> byId.put(s.getId(), s));
        List<PendingRequest> out = new java.util.ArrayList<>();
        for (Enrollment e : waiting) {
            var s = byId.get(e.getStudentId());
            if (s == null) continue;
            Course c = mine.get(e.getCourseId());
            // A student who joined from another teacher signs in with their own account: show that email.
            String email = s.getUserId() == null ? "" : users.findById(s.getUserId())
                    .map(u -> java.util.Objects.toString(linked.owner(u).getEmail(), "")).orElse("");
            out.add(new PendingRequest(e.getId(), c.getId(), c.getTitle(), java.util.Objects.toString(c.getGrade(), ""),
                    c.getFinalPrice(), s.getId(), s.getFullName(), s.getCode(), email, java.util.Objects.toString(s.getPhone(), ""),
                    java.util.Objects.toString(s.getGrade(), ""), e.getEnrolledAt()));
        }
        out.sort(java.util.Comparator.comparing(PendingRequest::requestedAt, java.util.Comparator.nullsLast(java.util.Comparator.reverseOrder())));
        return out;
    }

    /** The teacher got the money: open the course for the student. */
    @Transactional
    public void activate(UserPrincipal actor, Long enrollmentId) {
        Enrollment e = waiting(actor, enrollmentId);
        e.setStatus("ACTIVE");
        enrollments.save(e);
        // Same as a completed checkout: a paying student is an active student, not a trial one.
        students.findByTenantIdAndId(e.getTenantId(), e.getStudentId())
                .filter(s -> java.util.Set.of("TRIAL", "PENDING_PAYMENT").contains(s.getStatus()))
                .ifPresent(s -> { s.setStatus("ACTIVE"); students.save(s); });
        Course c = courses.findByTenantIdAndId(e.getTenantId(), e.getCourseId()).orElseThrow();
        audit.record(actor, "COURSE_REQUEST_ACTIVATED", "Enrollment", e.getId(), CourseRequests.WAITING, "ACTIVE");
        events.publishEvent(new DomainEvents.EnrollmentCreated(e.getTenantId(), e.getStudentId(), c.getId(), c.getTitle()));
        tellStudent(e, "اتفتحلك كورس «" + c.getTitle() + "»", "المدرس أكّد اشتراكك. تقدر تبدأ المذاكرة دلوقتي من «كورساتي».");
    }

    /** The request was a mistake or never paid: drop it. The student can ask again later. */
    @Transactional
    public void reject(UserPrincipal actor, Long enrollmentId) {
        Enrollment e = waiting(actor, enrollmentId);
        Course c = courses.findByTenantIdAndId(e.getTenantId(), e.getCourseId()).orElseThrow();
        enrollments.delete(e);
        audit.record(actor, "COURSE_REQUEST_REJECTED", "Enrollment", e.getId(), CourseRequests.WAITING, null);
        tellStudent(e, "طلب اشتراكك في «" + c.getTitle() + "» اتلغى", "لو دفعت أو لسه عايز الكورس، تواصل مع المدرس.");
    }

    private Enrollment waiting(UserPrincipal actor, Long enrollmentId) {
        Long tenantId = TenantContext.require();
        Enrollment e = enrollments.findById(enrollmentId).filter(x -> tenantId.equals(x.getTenantId()))
                .orElseThrow(() -> NotFoundException.of("طلب الاشتراك", enrollmentId));
        assertCanManageCourse(actor, e.getCourseId());
        if (!CourseRequests.WAITING.equals(e.getStatus())) throw new ConflictException("الطلب ده اتعامل معاه قبل كده");
        return e;
    }

    private void tellStudent(Enrollment e, String title, String body) {
        students.findByTenantIdAndId(e.getTenantId(), e.getStudentId()).filter(s -> s.getUserId() != null).ifPresent(s ->
                notifications.notify(e.getTenantId(), new com.manarah.notification.NotificationDtos.NotifyCommand(
                        s.getUserId(), null, title, body, "ENROLLMENT", "Course", e.getCourseId(), List.of("IN_APP"))));
    }

    /** The rule of {@link com.manarah.course.LearningService#access} for writing, asked once per course without re-reading it. */
    private boolean canManage(UserPrincipal actor, Course c) {
        return actor.isAdmin() || teacherScope.actsForTeacher(actor)
                && (actor.getRole() == com.manarah.identity.domain.Role.ASSISTANT || actor.getId().equals(c.getTeacherId()));
    }

    // ---- Study groups ---------------------------------------------------------------------------------------------

    public record GroupView(Long id, Long courseId, String name, String scheduleText, Long roomId, int capacity, long students) {}

    public record GroupRequest(String name, String schedule, Long roomId, Integer capacity) {}

    public List<GroupView> groupsForCourse(Long courseId) {
        Long tenantId = TenantContext.require();
        Map<Long, Long> sizes = new java.util.HashMap<>();
        enrollments.findByTenantIdAndCourseId(tenantId, courseId).stream()
                .filter(e -> e.getGroupId() != null && EnrollmentRepository.STUDYING.contains(e.getStatus()))
                .forEach(e -> sizes.merge(e.getGroupId(), 1L, Long::sum));
        return groups.findByTenantIdAndCourseId(tenantId, courseId).stream().sorted(java.util.Comparator.comparing(StudyGroup::getName))
                .map(g -> view(g, sizes.getOrDefault(g.getId(), 0L))).toList();
    }

    @Transactional
    public GroupView createGroup(UserPrincipal actor, Long courseId, GroupRequest req) {
        assertCanManageCourse(actor, courseId);
        StudyGroup g = new StudyGroup();
        g.setTenantId(actor.getTenantId());
        g.setCourseId(courseId);
        g.setTeacherId(courses.findByTenantIdAndId(actor.getTenantId(), courseId).map(Course::getTeacherId).orElse(null));
        apply(g, req);
        groups.save(g);
        audit.record(actor, "CREATE_GROUP", "StudyGroup", g.getId(), null, g.getName());
        return view(g, 0);
    }

    @Transactional
    public GroupView updateGroup(UserPrincipal actor, Long id, GroupRequest req) {
        StudyGroup g = group(actor, id);
        String before = g.getName() + " (" + g.getCapacity() + ")";
        long size = enrollments.countByTenantIdAndGroupIdAndStatusIn(g.getTenantId(), id, EnrollmentRepository.STUDYING);
        apply(g, req);
        if (g.getCapacity() < size) throw new ConflictException("المجموعة فيها " + size + " طالب، فمينفعش العدد يبقى أقل من كده");
        groups.save(g);
        audit.record(actor, "UPDATE_GROUP", "StudyGroup", id, before, g.getName() + " (" + g.getCapacity() + ")");
        return view(g, size);
    }

    /** Only an empty group nothing refers to can go; otherwise the schedule and past sessions would lose what they were. */
    @Transactional
    public void deleteGroup(UserPrincipal actor, Long id) {
        StudyGroup g = group(actor, id);
        if (enrollments.existsByTenantIdAndGroupId(g.getTenantId(), id)) throw new ConflictException("فيه طلاب في المجموعة. انقلهم لمجموعة تانية الأول");
        if (slots.existsByTenantIdAndGroupIdAndActiveTrue(g.getTenantId(), id)) throw new ConflictException("المجموعة ليها مواعيد في الجدول. امسح مواعيدها الأول");
        try { groups.delete(g); groups.flush(); }
        catch (org.springframework.dao.DataIntegrityViolationException e) {
            throw new ConflictException("المجموعة اتعملها حصص قبل كده، فمش هتتمسح. تقدر تغيّر اسمها");
        }
        audit.record(actor, "DELETE_GROUP", "StudyGroup", id, g.getName(), null);
    }

    private StudyGroup group(UserPrincipal actor, Long id) {
        StudyGroup g = groups.lockByTenantIdAndId(actor.getTenantId(), id).orElseThrow(() -> NotFoundException.of("المجموعة", id));
        assertCanManageCourse(actor, g.getCourseId());
        return g;
    }

    private void apply(StudyGroup g, GroupRequest req) {
        String name = req.name() == null ? "" : req.name().trim();
        if (name.isEmpty() || name.length() > 80) throw new BadRequestException("اكتب اسم المجموعة (لحد 80 حرف)");
        int capacity = req.capacity() == null ? 30 : req.capacity();
        if (capacity < 1 || capacity > 5000) throw new BadRequestException("عدد المجموعة من 1 لـ5000 طالب");
        if (groups.findByTenantIdAndCourseId(g.getTenantId(), g.getCourseId()).stream()
                .anyMatch(x -> !x.getId().equals(g.getId()) && name.equalsIgnoreCase(x.getName())))
            throw new ConflictException("فيه مجموعة بنفس الاسم في الكورس");
        if (req.roomId() != null && rooms.findByTenantIdAndId(g.getTenantId(), req.roomId()).isEmpty()) throw new BadRequestException("القاعة غير موجودة");
        String schedule = req.schedule() == null || req.schedule().isBlank() ? null : req.schedule().trim();
        if (schedule != null && schedule.length() > 200) throw new BadRequestException("المواعيد طويلة، خليها 200 حرف بالكتير");
        g.setName(name); g.setCapacity(capacity); g.setRoomId(req.roomId()); g.setScheduleText(schedule);
    }

    private static GroupView view(StudyGroup g, long size) {
        return new GroupView(g.getId(), g.getCourseId(), g.getName(), g.getScheduleText(), g.getRoomId(), g.getCapacity(), size);
    }
}
