package com.manarah.enrollment.repo;

import com.manarah.enrollment.domain.Enrollment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {
    List<Enrollment> findByTenantIdAndStudentId(Long tenantId, Long studentId);
    List<Enrollment> findByTenantIdAndCourseId(Long tenantId, Long courseId);
    Optional<Enrollment> findByTenantIdAndStudentIdAndCourseId(Long tenantId, Long studentId, Long courseId);
    boolean existsByTenantIdAndStudentIdAndCourseId(Long tenantId, Long studentId, Long courseId);
    long countByTenantIdAndCourseId(Long tenantId, Long courseId);
    long countByTenantIdAndCourseIdAndStatusIn(Long tenantId, Long courseId, java.util.Collection<String> statuses);

    /** Students actually studying a course — not the ones still waiting to pay for it. */
    java.util.Set<String> STUDYING = java.util.Set.of("ACTIVE", "COMPLETED");

    default long countStudying(Long tenantId, Long courseId) {
        return countByTenantIdAndCourseIdAndStatusIn(tenantId, courseId, STUDYING);
    }
    interface CourseCount {
        Long getCourseId();
        long getTotal();
    }

    @org.springframework.data.jpa.repository.Query("SELECT e.courseId AS courseId, COUNT(e) AS total FROM Enrollment e WHERE e.courseId IN :courseIds AND e.status IN :statuses GROUP BY e.courseId")
    List<CourseCount> countByCourse(@org.springframework.data.repository.query.Param("courseIds") java.util.Collection<Long> courseIds,
                                    @org.springframework.data.repository.query.Param("statuses") java.util.Collection<String> statuses);

    /** {@link #countStudying} for many courses in one query; a course nobody studies has no entry. */
    default java.util.Map<Long, Long> studyingByCourse(java.util.Collection<Long> courseIds) {
        java.util.Map<Long, Long> counts = new java.util.HashMap<>();
        if (!courseIds.isEmpty()) countByCourse(courseIds, STUDYING).forEach(c -> counts.put(c.getCourseId(), c.getTotal()));
        return counts;
    }
    long countByTenantId(Long tenantId);

    List<Enrollment> findByTenantIdAndStatus(Long tenantId, String status);
    long countByTenantIdAndGroupIdAndStatusIn(Long tenantId, Long groupId, java.util.Collection<String> statuses);
    boolean existsByTenantIdAndGroupId(Long tenantId, Long groupId);

    interface CourseSize {
        Long getCourseId();
        long getCount();
    }

    /** Different students studying any of the given courses: one in three courses is one student. */
    @org.springframework.data.jpa.repository.Query("""
            SELECT COUNT(DISTINCT e.studentId) FROM Enrollment e
            WHERE e.tenantId = :tenantId AND e.courseId IN :courseIds AND e.status IN ('ACTIVE', 'COMPLETED')
            """)
    long countStudentsIn(@org.springframework.data.repository.query.Param("tenantId") Long tenantId,
                         @org.springframework.data.repository.query.Param("courseIds") java.util.Collection<Long> courseIds);

    /** Students actually studying each of the given courses; a course with none is absent. */
    @org.springframework.data.jpa.repository.Query("""
            SELECT e.courseId AS courseId, COUNT(e) AS count FROM Enrollment e
            WHERE e.tenantId = :tenantId AND e.courseId IN :courseIds AND e.status IN ('ACTIVE', 'COMPLETED') GROUP BY e.courseId
            """)
    List<CourseSize> studyingByCourse(@org.springframework.data.repository.query.Param("tenantId") Long tenantId,
                                      @org.springframework.data.repository.query.Param("courseIds") java.util.Collection<Long> courseIds);
}
