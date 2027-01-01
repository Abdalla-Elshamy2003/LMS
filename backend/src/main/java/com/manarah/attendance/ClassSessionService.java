package com.manarah.attendance;

import com.manarah.attendance.AttendanceDtos.*;
import com.manarah.attendance.domain.AttendanceRecord;
import com.manarah.attendance.domain.ClassSession;
import com.manarah.attendance.repo.AttendanceRecordRepository;
import com.manarah.attendance.repo.ClassSessionRepository;
import com.manarah.audit.AuditService;
import com.manarah.calendar.domain.ScheduleSlot;
import com.manarah.calendar.repo.ScheduleSlotRepository;
import com.manarah.common.events.DomainEvents;
import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.common.web.PageResponse;
import com.manarah.course.LearningService;
import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.domain.StudyGroup;
import com.manarah.enrollment.repo.StudyGroupRepository;
import com.manarah.identity.domain.Role;
import com.manarah.identity.domain.User;
import com.manarah.identity.repo.UserRepository;
import com.manarah.org.domain.Room;
import com.manarah.org.repo.RoomRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.*;

/**
 * The class sessions attendance is taken in: started in one tap from today's weekly schedule, or added by hand, then
 * edited, closed or removed. A teacher works on their own courses; the office and assistants on any course here.
 */
@Service
public class ClassSessionService {
    public static final ZoneId ZONE = ZoneId.of("Africa/Cairo");
    private static final int MAX_PAGE = 100;

    private final ClassSessionRepository sessions;
    private final AttendanceRecordRepository records;
    private final CourseRepository courses;
    private final StudyGroupRepository groups;
    private final RoomRepository rooms;
    private final ScheduleSlotRepository slots;
    private final UserRepository users;
    private final LearningService learning;
    private final SessionViews views;
    private final AuditService audit;
    private final ApplicationEventPublisher events;

    public ClassSessionService(ClassSessionRepository sessions, AttendanceRecordRepository records, CourseRepository courses,
                               StudyGroupRepository groups, RoomRepository rooms, ScheduleSlotRepository slots, UserRepository users,
                               LearningService learning, SessionViews views, AuditService audit, ApplicationEventPublisher events) {
        this.sessions = sessions; this.records = records; this.courses = courses; this.groups = groups; this.rooms = rooms;
        this.slots = slots; this.users = users; this.learning = learning; this.views = views; this.audit = audit; this.events = events;
    }

    // ---- who may touch what ---------------------------------------------------------------------------------

    /** Taking attendance is an assistant's everyday work, including in a school with several teachers. */
    private Course course(UserPrincipal actor, Long courseId) {
        return learning.access(actor, courseId, actor.getRole() != Role.ASSISTANT);
    }

    public ClassSession session(UserPrincipal actor, Long id) { return checked(actor, id, sessions.findByTenantIdAndId(actor.getTenantId(), id)); }

    /** Same, holding the row until the transaction ends. */
    public ClassSession lockedSession(UserPrincipal actor, Long id) { return checked(actor, id, sessions.lockByTenantIdAndId(actor.getTenantId(), id)); }

    private ClassSession checked(UserPrincipal actor, Long id, Optional<ClassSession> found) {
        ClassSession s = found.orElseThrow(() -> NotFoundException.of("الحصة", id));
        course(actor, s.getCourseId());
        return s;
    }

    private List<Course> myCourses(UserPrincipal actor) {
        Long tenantId = actor.getTenantId();
        var all = actor.getRole() == Role.TEACHER ? courses.findByTenantIdAndTeacherId(tenantId, actor.getId()) : courses.findByTenantId(tenantId);
        return all.stream().filter(c -> !Course.DELETED.equals(c.getStatus())).toList();
    }

    public List<CourseOption> courses(UserPrincipal actor) {
        List<Course> mine = myCourses(actor);
        Map<Long, String> names = new HashMap<>();
        users.findAllById(mine.stream().map(Course::getTeacherId).filter(Objects::nonNull).distinct().toList())
                .forEach((User u) -> names.put(u.getId(), u.getFullName()));
        return mine.stream().sorted(Comparator.comparing(Course::getTitle))
                .map(c -> new CourseOption(c.getId(), c.getTitle(), c.getSubject(), c.getTeacherId(), names.get(c.getTeacherId()))).toList();
    }

    // ---- lists ----------------------------------------------------------------------------------------------

    public PageResponse<SessionView> search(UserPrincipal actor, Long courseId, Long teacherId, LocalDate from, LocalDate to,
                                            String q, boolean ascending, int page, int size) {
        List<Long> ids = myCourses(actor).stream()
                .filter(c -> courseId == null || courseId.equals(c.getId()))
                .filter(c -> teacherId == null || teacherId.equals(c.getTeacherId())).map(Course::getId).toList();
        int pageSize = Math.max(1, Math.min(size, MAX_PAGE));
        if (ids.isEmpty()) return new PageResponse<>(List.of(), 0, pageSize, 0, 0);
        Sort sort = Sort.by(ascending ? Sort.Direction.ASC : Sort.Direction.DESC, "scheduledStart").and(Sort.by("id"));
        String title = "%" + (q == null ? "" : q.trim().toLowerCase(Locale.ROOT)) + "%";
        var found = sessions.search(actor.getTenantId(), ids, startOf(from == null ? LocalDate.of(2000, 1, 1) : from),
                startOf(to == null ? LocalDate.of(2200, 1, 1) : to.plusDays(1)), title, PageRequest.of(Math.max(0, page), pageSize, sort));
        return new PageResponse<>(views.of(actor.getTenantId(), found.getContent()), found.getNumber(), found.getSize(),
                found.getTotalElements(), found.getTotalPages());
    }

    /** Today's weekly slots with the session already started from each, then today's other sessions. */
    public TodayView today(UserPrincipal actor) {
        Long tenantId = actor.getTenantId();
        LocalDate today = LocalDate.now(ZONE);
        Map<Long, Course> mine = new HashMap<>();
        myCourses(actor).forEach(c -> mine.put(c.getId(), c));
        List<ClassSession> held = onDay(tenantId, today).stream().filter(s -> mine.containsKey(s.getCourseId())).toList();
        Map<Long, SessionView> viewOf = new LinkedHashMap<>();
        views.of(tenantId, held).forEach(v -> viewOf.put(v.id(), v));

        List<ScheduleSlot> due = slots.findByTenantIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(tenantId).stream()
                .filter(s -> s.getDayOfWeek() == dayOf(today) && mine.containsKey(s.getCourseId())).toList();
        Map<Long, String> teacherNames = new HashMap<>(), groupNames = new HashMap<>(), roomNames = new HashMap<>();
        users.findAllById(ids(due, ScheduleSlot::getTeacherId)).forEach(u -> teacherNames.put(u.getId(), u.getFullName()));
        groups.findAllById(ids(due, ScheduleSlot::getGroupId)).forEach((StudyGroup g) -> groupNames.put(g.getId(), g.getName()));
        rooms.findAllById(ids(due, ScheduleSlot::getRoomId)).forEach((Room r) -> roomNames.put(r.getId(), r.getName()));

        List<TodaySlot> rows = new ArrayList<>();
        for (ScheduleSlot slot : due) {
            ClassSession started = startedFrom(slot, today, held).orElse(null);
            Course c = mine.get(slot.getCourseId());
            rows.add(new TodaySlot(slot.getId(), c.getId(), c.getTitle(), c.getSubject(), teacherNames.get(slot.getTeacherId()),
                    slot.getGroupId(), groupNames.get(slot.getGroupId()), roomNames.get(slot.getRoomId()), slot.getTitle(),
                    slot.getStartTime(), slot.getEndTime(), started == null ? null : viewOf.remove(started.getId())));
        }
        return new TodayView(today, rows, List.copyOf(viewOf.values()));
    }

    // ---- writes ---------------------------------------------------------------------------------------------

    /** One tap on a slot of today: opens its session, or returns the one already started. */
    @Transactional
    public SessionView startSlot(UserPrincipal actor, Long slotId) {
        Long tenantId = actor.getTenantId();
        // Locked, so two taps (or the teacher and the assistant together) start one session, not two.
        ScheduleSlot slot = slots.lockByTenantIdAndId(tenantId, slotId).filter(ScheduleSlot::isActive)
                .orElseThrow(() -> NotFoundException.of("الموعد", slotId));
        course(actor, slot.getCourseId());
        LocalDate today = LocalDate.now(ZONE);
        if (slot.getDayOfWeek() != dayOf(today)) throw new BadRequestException("الموعد ده مش النهارده — ضيف حصة جديدة باليوم اللي محتاجه");
        ClassSession s = startedFrom(slot, today, onDay(tenantId, today)).orElse(null);
        if (s != null) return views.one(s);
        s = new ClassSession();
        s.setTenantId(tenantId); s.setSlotId(slot.getId()); s.setCourseId(slot.getCourseId()); s.setGroupId(slot.getGroupId());
        s.setTeacherId(slot.getTeacherId()); s.setRoomId(slot.getRoomId()); s.setTitle(slot.getTitle());
        s.setScheduledStart(at(today, slot.getStartTime())); s.setScheduledEnd(at(today, slot.getEndTime()));
        s.setStatus("OPEN");
        sessions.save(s);
        audit.record(actor, "CREATE_SESSION", "ClassSession", s.getId(), null, s.getTitle());
        return views.one(s);
    }

    @Transactional
    public SessionView create(UserPrincipal actor, SessionRequest req) {
        ClassSession s = new ClassSession();
        s.setTenantId(actor.getTenantId());
        apply(actor, s, req);
        sessions.save(s);
        audit.record(actor, "CREATE_SESSION", "ClassSession", s.getId(), null, s.getTitle());
        return views.one(s);
    }

    @Transactional
    public SessionView update(UserPrincipal actor, Long id, SessionRequest req) {
        ClassSession s = lockedSession(actor, id);
        if (!s.getCourseId().equals(req.courseId()) && records.countByTenantIdAndSessionId(s.getTenantId(), id) > 0)
            throw new ConflictException("الحصة اتسجل فيها حضور، فمينفعش تتنقل لكورس تاني");
        String before = s.getTitle() + " " + s.getScheduledStart();
        apply(actor, s, req);
        sessions.save(s);
        audit.record(actor, "UPDATE_SESSION", "ClassSession", id, before, s.getTitle() + " " + s.getScheduledStart());
        return views.one(s);
    }

    /** OPEN lets students check in; CLOSED ends it and kills the code on screen. */
    @Transactional
    public SessionView setStatus(UserPrincipal actor, Long id, String status) {
        if (!Set.of("OPEN", "CLOSED").contains(status)) throw new BadRequestException("حالة الحصة غير معروفة");
        ClassSession s = lockedSession(actor, id);
        if (status.equals(s.getStatus())) return views.one(s);
        audit.record(actor, "SESSION_STATUS", "ClassSession", id, s.getStatus(), status);
        s.setStatus(status);
        if ("CLOSED".equals(status)) {
            s.setQrToken(null); s.setQrExpiresAt(null); s.setQrPrevToken(null); s.setQrPrevExpiresAt(null);
        }
        sessions.save(s);
        return views.one(s);
    }

    /** Removes a session added by mistake. One with attendance goes only when the caller said so, records included. */
    @Transactional
    public void delete(UserPrincipal actor, Long id, boolean withRecords) {
        ClassSession s = lockedSession(actor, id);
        List<AttendanceRecord> marked = records.findByTenantIdAndSessionId(s.getTenantId(), id);
        if (!marked.isEmpty() && !withRecords)
            throw new ConflictException("الحصة دي متسجل فيها حضور " + marked.size() + " طالب. أكّد المسح لو عايز تمسح الحضور معاها");
        records.deleteAllInBatch(marked);
        sessions.delete(s);
        audit.record(actor, "DELETE_SESSION", "ClassSession", id, s.getTitle() + " (" + marked.size() + ")", null);
        marked.forEach(r -> events.publishEvent(new DomainEvents.StudentMetricsDirty(s.getTenantId(), r.getStudentId())));
    }

    private void apply(UserPrincipal actor, ClassSession s, SessionRequest req) {
        Long tenantId = actor.getTenantId();
        Course c = course(actor, req.courseId());
        if (!req.endTime().isAfter(req.startTime())) throw new BadRequestException("الحصة لازم تخلص بعد ما تبدأ");
        LocalDate today = LocalDate.now(ZONE);
        if (req.date().isBefore(today.minusYears(1)) || req.date().isAfter(today.plusYears(1))) throw new BadRequestException("راجع تاريخ الحصة");
        if (req.groupId() != null && groups.findByTenantIdAndId(tenantId, req.groupId()).filter(g -> g.getCourseId().equals(c.getId())).isEmpty())
            throw new BadRequestException("المجموعة دي مش تبع الكورس");
        if (req.roomId() != null && rooms.findByTenantIdAndId(tenantId, req.roomId()).isEmpty())
            throw new BadRequestException("القاعة غير موجودة");
        Instant start = at(req.date(), req.startTime());
        boolean twin = onDay(tenantId, req.date()).stream().anyMatch(x -> !Objects.equals(x.getId(), s.getId())
                && x.getCourseId().equals(c.getId()) && start.equals(x.getScheduledStart()) && Objects.equals(x.getGroupId(), req.groupId()));
        if (twin) throw new ConflictException("فيه حصة لنفس الكورس في نفس الميعاد");
        s.setCourseId(c.getId()); s.setGroupId(req.groupId()); s.setRoomId(req.roomId()); s.setTeacherId(c.getTeacherId());
        s.setTitle(req.title() == null || req.title().isBlank() ? "حصة " + c.getTitle() : req.title().trim());
        s.setScheduledStart(start); s.setScheduledEnd(at(req.date(), req.endTime()));
    }

    // ---- helpers --------------------------------------------------------------------------------------------

    /** The session of this slot on that day: started from it, or added by hand for the same course, group and hour. */
    private static Optional<ClassSession> startedFrom(ScheduleSlot slot, LocalDate day, List<ClassSession> held) {
        Instant start = at(day, slot.getStartTime());
        return held.stream().filter(s -> slot.getId().equals(s.getSlotId())).findFirst()
                .or(() -> held.stream().filter(s -> s.getSlotId() == null && s.getCourseId().equals(slot.getCourseId())
                        && Objects.equals(s.getGroupId(), slot.getGroupId()) && start.equals(s.getScheduledStart())).findFirst());
    }

    private List<ClassSession> onDay(Long tenantId, LocalDate day) {
        Instant next = startOf(day.plusDays(1));
        return sessions.findByTenantIdAndScheduledStartBetweenOrderByScheduledStart(tenantId, startOf(day), next).stream()
                .filter(s -> s.getScheduledStart().isBefore(next)).toList();
    }

    private static List<Long> ids(List<ScheduleSlot> slots, java.util.function.Function<ScheduleSlot, Long> ref) {
        return slots.stream().map(ref).filter(Objects::nonNull).distinct().toList();
    }

    static Instant at(LocalDate day, LocalTime time) { return day.atTime(time).atZone(ZONE).toInstant(); }
    static Instant startOf(LocalDate day) { return day.atStartOfDay(ZONE).toInstant(); }
    /** 0 = Sunday … 6 = Saturday, like schedule_slots. */
    private static int dayOf(LocalDate day) { return day.getDayOfWeek().getValue() % 7; }
}
