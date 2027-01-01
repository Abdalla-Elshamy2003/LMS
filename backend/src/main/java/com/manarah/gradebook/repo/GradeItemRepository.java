package com.manarah.gradebook.repo;

import com.manarah.gradebook.domain.GradeItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface GradeItemRepository extends JpaRepository<GradeItem, Long> {

    List<GradeItem> findByTenantIdAndStudentId(Long tenantId, Long studentId);

    /** Newest first. */
    List<GradeItem> findByTenantIdAndStudentIdOrderByIdDesc(Long tenantId, Long studentId);

    List<GradeItem> findByTenantIdAndStudentIdAndCourseId(Long tenantId, Long studentId, Long courseId);

    Optional<GradeItem> findByTenantIdAndId(Long tenantId, Long id);

    Optional<GradeItem> findByTenantIdAndSourceTypeAndSourceIdAndStudentId(
            Long tenantId, String sourceType, Long sourceId, Long studentId);

    interface StudentAverage {
        Long getStudentId();
        Double getAverage();
        long getCount();
    }

    /** The average of each student who has at least one mark that counts; the others are absent from the list. */
    @Query("""
            SELECT g.studentId AS studentId, AVG(g.score / g.maxScore * 100) AS average, COUNT(g) AS count
            FROM GradeItem g WHERE g.tenantId = :tenantId AND g.studentId IN :studentIds AND g.maxScore > 0
            GROUP BY g.studentId
            """)
    List<StudentAverage> averages(@Param("tenantId") Long tenantId, @Param("studentIds") Collection<Long> studentIds);

    /** Averages over the marks recorded inside [from, to), optionally of one set of courses only. */
    @Query("""
            SELECT g.studentId AS studentId, AVG(g.score / g.maxScore * 100) AS average, COUNT(g) AS count
            FROM GradeItem g WHERE g.tenantId = :tenantId AND g.recordedAt >= :from AND g.recordedAt < :to AND g.maxScore > 0
              AND (:allCourses = TRUE OR g.courseId IN :courseIds)
            GROUP BY g.studentId
            """)
    List<StudentAverage> averagesInPeriod(@Param("tenantId") Long tenantId, @Param("from") java.time.Instant from, @Param("to") java.time.Instant to,
                                          @Param("allCourses") boolean allCourses, @Param("courseIds") Collection<Long> courseIds);
}
