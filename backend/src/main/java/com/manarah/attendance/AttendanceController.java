package com.manarah.attendance;

import com.manarah.attendance.AttendanceDtos.*;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.web.PageResponse;
import com.manarah.identity.domain.Role;
import com.manarah.security.UserPrincipal;
import com.manarah.student.StudentService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/attendance")
@Tag(name = "Attendance")
public class AttendanceController {

    private static final String STAFF = "hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER','TEACHER','ASSISTANT')";
    private static final Set<Role> MAY_CHECK_IN = Set.of(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.ACADEMIC_MANAGER, Role.TEACHER, Role.ASSISTANT);

    private final AttendanceService service;
    private final ClassSessionService sessions;
    private final StudentService studentService;

    public AttendanceController(AttendanceService service, ClassSessionService sessions, StudentService studentService) {
        this.service = service;
        this.sessions = sessions;
        this.studentService = studentService;
    }

    /** Sessions of the caller's courses, newest first; {@code from}/{@code to} are whole days, both included. */
    @GetMapping("/sessions")
    @PreAuthorize(STAFF)
    public PageResponse<SessionView> sessions(@AuthenticationPrincipal UserPrincipal actor,
                                              @RequestParam(required = false) Long courseId,
                                              @RequestParam(required = false) Long teacherId,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                              @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                              @RequestParam(required = false) String q,
                                              @RequestParam(defaultValue = "false") boolean ascending,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "25") int size) {
        return sessions.search(actor, courseId, teacherId, from, to, q, ascending, page, size);
    }

    @GetMapping("/today")
    @PreAuthorize(STAFF)
    public TodayView today(@AuthenticationPrincipal UserPrincipal actor) {
        return sessions.today(actor);
    }

    /** The courses the caller may take attendance for. */
    @GetMapping("/courses")
    @PreAuthorize(STAFF)
    public List<CourseOption> courses(@AuthenticationPrincipal UserPrincipal actor) {
        return sessions.courses(actor);
    }

    @PostMapping("/today/{slotId}/start")
    @PreAuthorize(STAFF)
    public SessionView start(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long slotId) {
        return sessions.startSlot(actor, slotId);
    }

    @PostMapping("/sessions")
    @PreAuthorize(STAFF)
    public SessionView create(@AuthenticationPrincipal UserPrincipal actor, @Valid @RequestBody SessionRequest req) {
        return sessions.create(actor, req);
    }

    @PutMapping("/sessions/{id}")
    @PreAuthorize(STAFF)
    public SessionView update(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @Valid @RequestBody SessionRequest req) {
        return sessions.update(actor, id, req);
    }

    @PutMapping("/sessions/{id}/status")
    @PreAuthorize(STAFF)
    public SessionView setStatus(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @Valid @RequestBody StatusRequest req) {
        return sessions.setStatus(actor, id, req.status());
    }

    @DeleteMapping("/sessions/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(STAFF)
    public void delete(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id,
                       @RequestParam(defaultValue = "false") boolean withRecords) {
        sessions.delete(actor, id, withRecords);
    }

    @GetMapping("/sessions/{id}/roster")
    @PreAuthorize(STAFF)
    public List<RosterRow> roster(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) {
        return service.roster(actor, id);
    }

    @PostMapping("/sessions/{id}/mark")
    @PreAuthorize(STAFF)
    public MarkResult mark(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @Valid @RequestBody MarkRequest req) {
        return service.mark(actor, id, req);
    }

    @PostMapping("/sessions/{id}/qr")
    @PreAuthorize(STAFF)
    public QrToken rotateQr(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) {
        return service.rotateQr(actor, id);
    }

    /** A STUDENT caller always checks themselves in — the body's studentId is never trusted for
     *  them, so one student cannot mark another present. Staff of the course may check a student in
     *  (e.g. a phone-less student reading the code aloud) by supplying studentId explicitly. */
    @PostMapping("/check-in")
    public CheckInResult checkIn(@AuthenticationPrincipal UserPrincipal actor, @Valid @RequestBody QrCheckInRequest req) {
        if (actor.getRole() == Role.STUDENT) return service.checkInSelf(actor, req.token());
        if (!MAY_CHECK_IN.contains(actor.getRole())) throw new ForbiddenException("تسجيل الحضور بالرمز للطالب نفسه. ادخل بحساب الطالب");
        if (req.studentId() == null) throw new BadRequestException("الرمز ده للطلاب. سجّل حضور الطالب من كشف الحصة");
        return service.checkInByStaff(actor, req.studentId(), req.token());
    }

    /** The logged-in student's own attendance history. */
    @GetMapping("/my")
    public List<MyAttendanceRow> myAttendance(@AuthenticationPrincipal UserPrincipal actor) {
        return service.myAttendance(requireOwnStudentId(actor));
    }

    /** The logged-in student's enrolled courses with sessions — pick a course, then check in. */
    @GetMapping("/my-courses")
    public List<MyCourseSessions> myCourseSessions(@AuthenticationPrincipal UserPrincipal actor) {
        return service.myCourseSessions(requireOwnStudentId(actor));
    }

    private Long requireOwnStudentId(UserPrincipal actor) {
        Long id = studentService.myStudentId(actor);
        if (id == null) {
            throw new BadRequestException("لا يوجد ملف طالب مرتبط بحسابك");
        }
        return id;
    }
}
