package com.manarah.community.repo;

import com.manarah.community.domain.ForumTopic;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ForumTopicRepository extends JpaRepository<ForumTopic, Long> {
    List<ForumTopic> findByTenantIdOrderByPinnedDescLastActivityAtDesc(Long tenantId);
    List<ForumTopic> findByTenantIdAndCourseIdOrderByPinnedDescLastActivityAtDesc(Long tenantId, Long courseId);

    /** {@code needle} is a ready lower-case LIKE pattern, or null for everything. */
    @org.springframework.data.jpa.repository.Query("""
            SELECT t FROM ForumTopic t
            WHERE t.tenantId = :tenantId AND (t.courseId IN :courseIds OR (:general = TRUE AND t.courseId IS NULL))
              AND (CAST(:needle AS string) IS NULL OR LOWER(t.title) LIKE CAST(:needle AS string) ESCAPE '\\'
                   OR LOWER(t.body) LIKE CAST(:needle AS string) ESCAPE '\\')
            ORDER BY t.pinned DESC, t.lastActivityAt DESC, t.id DESC
            """)
    org.springframework.data.domain.Page<ForumTopic> search(
            @org.springframework.data.repository.query.Param("tenantId") Long tenantId,
            @org.springframework.data.repository.query.Param("courseIds") java.util.Collection<Long> courseIds,
            @org.springframework.data.repository.query.Param("general") boolean general,
            @org.springframework.data.repository.query.Param("needle") String needle,
            org.springframework.data.domain.Pageable pageable);

    Optional<ForumTopic> findByTenantIdAndId(Long tenantId, Long id);
}
