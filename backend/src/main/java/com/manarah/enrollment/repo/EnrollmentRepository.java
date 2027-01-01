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
}
