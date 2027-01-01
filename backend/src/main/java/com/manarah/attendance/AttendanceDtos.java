package com.manarah.attendance;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public class AttendanceDtos {

    public record SessionView(Long id, Long courseId, String courseTitle, String subject,
                              Long teacherId, String teacherName, Long groupId, String groupName,
                              Long roomId, String roomName,
                              String title, Instant scheduledStart, Instant scheduledEnd, String status,
                              int present, int absent, int late, int excused, int total) {
    }

    /** Create or edit a session. The day and hours are the academy's (Cairo), whatever the caller's device is set to. */
    public record SessionRequest(@NotNull(message = "اختار الكورس") Long courseId, Long groupId, Long roomId,
                                 @Size(max = 150, message = "عنوان الحصة طويل، خليه 150 حرف بالكتير") String title,
                                 @NotNull(message = "اختار يوم الحصة") LocalDate date,
                                 @NotNull(message = "اكتب الحصة بتبدأ الساعة كام") LocalTime startTime,
                                 @NotNull(message = "اكتب الحصة بتخلص الساعة كام") LocalTime endTime) {
    }

    public record StatusRequest(@NotBlank String status) {
    }

    /** One of today's weekly slots, and the session already started from it, if there is one. */
    public record TodaySlot(Long slotId, Long courseId, String courseTitle, String subject, String teacherName,
                            Long groupId, String groupName, String roomName, String title,
                            LocalTime startTime, LocalTime endTime, SessionView session) {
    }

    /** {@code sessions} are today's sessions that did not come from the weekly schedule. */
    public record TodayView(LocalDate date, List<TodaySlot> slots, List<SessionView> sessions) {
    }

    /** A course the caller may take attendance for. */
    public record CourseOption(Long id, String title, String subject, Long teacherId, String teacherName) {
    }

    public record RosterRow(Long studentId, String studentName, String code, String status,
                            int lateMinutes, String reason, String method) {
    }

    public record MarkRow(@NotNull Long studentId, @NotNull String status, Integer lateMinutes,
                          @Size(max = 300, message = "السبب طويل، خليه 300 حرف بالكتير") String reason) {
    }

    public record MarkRequest(@NotEmpty(message = "مفيش تغييرات تتحفظ") List<@Valid MarkRow> rows) {
    }

    public record MarkResult(int changed) {
    }

    public record QrToken(String token, Instant expiresAt, int ttlSeconds) {
    }

    /** studentId is only honoured for staff callers checking a student in manually; a STUDENT
     *  caller always checks themselves in regardless of this field — see AttendanceController. */
    public record QrCheckInRequest(@NotBlank(message = "اكتب رمز الحضور") String token, Long studentId) {
    }

    /** {@code already}: the student had a status for this session before, and it was kept. */
    public record CheckInResult(Long studentId, String studentName, String code, String status, int lateMinutes, boolean already) {
    }

    /** A student's own attendance history row — what they see of themselves, nothing about classmates. */
    public record MyAttendanceRow(Long sessionId, String courseTitle, String sessionTitle,
                                  Instant scheduledStart, String status, int lateMinutes, String method) {
    }

    /** A session as its student sees it: {@code myStatus} is their own record, null while nothing is recorded. */
    public record MySession(Long id, String title, Instant scheduledStart, Instant scheduledEnd, String status, String myStatus) {
    }

    /** One of the student's enrolled courses with its sessions, for the self-service check-in view. */
    public record MyCourseSessions(Long courseId, String courseTitle, List<MySession> sessions) {
    }
}
