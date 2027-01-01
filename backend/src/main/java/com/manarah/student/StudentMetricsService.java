package com.manarah.student;

import com.manarah.attendance.repo.AttendanceRecordRepository;
import com.manarah.gradebook.repo.GradeItemRepository;
import com.manarah.homework.repo.SubmissionRepository;
import com.manarah.student.domain.AcademicStatus;
import com.manarah.student.domain.Student;
import com.manarah.student.repo.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/**
 * Recomputes and materialises a student's derived metrics (§2, §15, §16): attendance rate,
 * homework completion, average score and a weighted overall percentage that maps to an
 * academic standing. Materialising (rather than computing on read) is what makes the
 * "became at-risk" transition detectable by {@link com.manarah.risk.RiskService}.
 *
 * <p>A component with nothing recorded is null, not zero, and the overall percentage is weighted over the
 * components that exist: a student of a teacher who never sets homework is not marked down for it.
 */
@Service
public class StudentMetricsService {

    private static final double W_SCORE = 0.60;
    private static final double W_ATTENDANCE = 0.25;
    private static final double W_HOMEWORK = 0.15;

    private final StudentRepository students;
    private final AttendanceRecordRepository attendance;
    private final SubmissionRepository submissions;
    private final GradeItemRepository grades;

    public StudentMetricsService(StudentRepository students, AttendanceRecordRepository attendance,
                                 SubmissionRepository submissions, GradeItemRepository grades) {
        this.students = students;
        this.attendance = attendance;
        this.submissions = submissions;
        this.grades = grades;
    }

    @Transactional
    public void recompute(Long tenantId, Long studentId) {
        students.findByTenantIdAndId(tenantId, studentId).ifPresent(s -> recompute(tenantId, List.of(s)));
    }

    /** All the given students of one tenant, with three grouped reads however many there are. */
    @Transactional
    public void recompute(Long tenantId, List<Student> batch) {
        if (batch.isEmpty()) return;
        List<Long> ids = batch.stream().map(Student::getId).toList();
        Map<Long, Map<String, Long>> marks = new HashMap<>();
        attendance.countByStudent(tenantId, ids)
                .forEach(c -> marks.computeIfAbsent(c.getOwnerId(), k -> new HashMap<>()).put(c.getStatus(), c.getCount()));
        Map<Long, Double> homework = new HashMap<>(), scores = new HashMap<>();
        submissions.handIns(tenantId, ids).forEach(h -> homework.put(h.getStudentId(), (h.getTotal() - h.getMissing()) * 100.0 / h.getTotal()));
        grades.averages(tenantId, ids).forEach(g -> scores.put(g.getStudentId(), g.getAverage()));
        Instant now = Instant.now();
        for (Student s : batch) {
            Double rate = attendanceRate(marks.getOrDefault(s.getId(), Map.of()));
            Double overall = overall(scores.get(s.getId()), rate, homework.get(s.getId()));
            s.setAttendanceRate(round1(rate));
            s.setHomeworkRate(round1(homework.get(s.getId())));
            s.setAvgScore(round1(scores.get(s.getId())));
            s.setOverallPercent(round1(overall));
            s.setAcademicStatus(AcademicStatus.fromOverall(s.getOverallPercent()).name());
            s.setMetricsAt(now);
        }
        students.saveAll(batch);
    }

    /** Attended out of the sessions the student was expected at: an excused absence counts neither way. */
    public static Double attendanceRate(Map<String, Long> byStatus) {
        long attended = byStatus.getOrDefault("PRESENT", 0L) + byStatus.getOrDefault("LATE", 0L);
        long expected = attended + byStatus.getOrDefault("ABSENT", 0L);
        return expected == 0 ? null : attended * 100.0 / expected;
    }

    /** The weighted mean of whichever components exist; null when none does. */
    public static Double overall(Double score, Double attendance, Double homework) {
        double sum = 0, weight = 0;
        if (score != null) { sum += W_SCORE * score; weight += W_SCORE; }
        if (attendance != null) { sum += W_ATTENDANCE * attendance; weight += W_ATTENDANCE; }
        if (homework != null) { sum += W_HOMEWORK * homework; weight += W_HOMEWORK; }
        return weight == 0 ? null : sum / weight;
    }

    static Double round1(Double v) {
        return v == null ? null : Math.round(v * 10.0) / 10.0;
    }
}
