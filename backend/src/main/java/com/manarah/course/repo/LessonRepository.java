package com.manarah.course.repo;

import com.manarah.course.domain.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface LessonRepository extends JpaRepository<Lesson, Long> {
    List<Lesson> findByTenantIdAndModuleIdOrderByPosition(Long tenantId, Long moduleId);
    List<Lesson> findByTenantIdAndModuleIdInOrderByPosition(Long tenantId, Collection<Long> moduleIds);

    /** A lesson without its text, for lists that only count and name lessons. */
    record LessonLine(Long courseId, Long id, String title, Instant releaseAt) {}

    /** Every lesson of these courses, in the order a student meets them. */
    @Query("""
            SELECT new com.manarah.course.repo.LessonRepository$LessonLine(m.courseId, l.id, l.title, l.releaseAt)
            FROM Lesson l JOIN CourseModule m ON m.id = l.moduleId
            WHERE m.courseId IN :courseIds ORDER BY m.position, m.id, l.position, l.id
            """)
    List<LessonLine> linesOf(@Param("courseIds") Collection<Long> courseIds);

    List<Lesson> findByNewsPendingTrue();

    /** Claims a scheduled lesson's notice; 1 for the one caller that should send it. */
    @Transactional
    @Modifying
    @Query("UPDATE Lesson l SET l.newsPending = FALSE WHERE l.id = :id AND l.newsPending = TRUE")
    int claimNews(@Param("id") Long id);

    @Transactional
    @Modifying
    @Query("UPDATE Lesson l SET l.aiSummary = :summary WHERE l.id = :id")
    void saveSummary(@Param("id") Long id, @Param("summary") String summary);
}
