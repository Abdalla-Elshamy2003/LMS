package com.manarah.attendance;

import com.manarah.attendance.AttendanceDtos.SessionView;
import com.manarah.attendance.domain.ClassSession;
import com.manarah.attendance.repo.AttendanceRecordRepository;
import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.domain.StudyGroup;
import com.manarah.enrollment.repo.StudyGroupRepository;
import com.manarah.identity.domain.User;
import com.manarah.identity.repo.UserRepository;
import com.manarah.org.domain.Room;
import com.manarah.org.repo.RoomRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.function.Function;

/** Builds session rows for display: names and counts are read once for the whole list, never per row. */
@Component
public class SessionViews {
    private final AttendanceRecordRepository records;
    private final CourseRepository courses;
    private final UserRepository users;
    private final StudyGroupRepository groups;
    private final RoomRepository rooms;

    public SessionViews(AttendanceRecordRepository records, CourseRepository courses, UserRepository users,
                        StudyGroupRepository groups, RoomRepository rooms) {
        this.records = records; this.courses = courses; this.users = users; this.groups = groups; this.rooms = rooms;
    }

    public SessionView one(ClassSession s) { return of(s.getTenantId(), List.of(s)).get(0); }

    public List<SessionView> of(Long tenantId, List<ClassSession> sessions) {
        if (sessions.isEmpty()) return List.of();
        Map<Long, Map<String, Integer>> counts = new HashMap<>();
        records.countBySession(tenantId, sessions.stream().map(ClassSession::getId).toList())
                .forEach(c -> counts.computeIfAbsent(c.getOwnerId(), k -> new HashMap<>()).put(c.getStatus(), (int) c.getCount()));
        Map<Long, Course> courseById = byId(courses, sessions, ClassSession::getCourseId, Course::getId);
        Map<Long, User> teacherById = byId(users, sessions, ClassSession::getTeacherId, User::getId);
        Map<Long, StudyGroup> groupById = byId(groups, sessions, ClassSession::getGroupId, StudyGroup::getId);
        Map<Long, Room> roomById = byId(rooms, sessions, ClassSession::getRoomId, Room::getId);
        return sessions.stream().map(s -> {
            Course c = courseById.get(s.getCourseId());
            User teacher = teacherById.get(s.getTeacherId());
            StudyGroup group = groupById.get(s.getGroupId());
            Room room = roomById.get(s.getRoomId());
            Map<String, Integer> n = counts.getOrDefault(s.getId(), Map.of());
            return new SessionView(s.getId(), s.getCourseId(), c == null ? "—" : c.getTitle(), c == null ? null : c.getSubject(),
                    s.getTeacherId(), teacher == null ? null : teacher.getFullName(),
                    s.getGroupId(), group == null ? null : group.getName(), s.getRoomId(), room == null ? null : room.getName(),
                    s.getTitle(), s.getScheduledStart(), s.getScheduledEnd(), s.getStatus(),
                    n.getOrDefault("PRESENT", 0), n.getOrDefault("ABSENT", 0), n.getOrDefault("LATE", 0), n.getOrDefault("EXCUSED", 0),
                    n.values().stream().mapToInt(Integer::intValue).sum());
        }).toList();
    }

    /** The rows a list of sessions points at, keyed by id. Ids come from sessions of one tenant, which were checked when saved. */
    private static <T> Map<Long, T> byId(JpaRepository<T, Long> repo, List<ClassSession> sessions,
                                         Function<ClassSession, Long> ref, Function<T, Long> id) {
        Map<Long, T> out = new HashMap<>();
        List<Long> ids = sessions.stream().map(ref).filter(Objects::nonNull).distinct().toList();
        if (!ids.isEmpty()) repo.findAllById(ids).forEach(x -> out.put(id.apply(x), x));
        return out;
    }
}
