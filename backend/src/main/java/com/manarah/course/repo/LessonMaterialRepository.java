package com.manarah.course.repo;

import com.manarah.course.domain.LessonMaterial;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LessonMaterialRepository extends JpaRepository<LessonMaterial, Long> {
    List<LessonMaterial> findByTenantIdAndLessonId(Long tenantId, Long lessonId);
    List<LessonMaterial> findByTenantIdAndType(Long tenantId, String type);
    List<LessonMaterial> findByTenantIdAndLessonIdIn(Long tenantId, java.util.Collection<Long> lessonIds);
    /** One uploaded file may be attached to several lessons. */
    List<LessonMaterial> findByTenantIdAndFileKey(Long tenantId, String fileKey);

    interface MaterialCount {
        Long getLessonId();
        long getVideos();
        long getTotal();
    }

    @org.springframework.data.jpa.repository.Query("""
            SELECT mat.lessonId AS lessonId, SUM(CASE WHEN mat.type = 'VIDEO' THEN 1 ELSE 0 END) AS videos, COUNT(mat) AS total
            FROM LessonMaterial mat JOIN Lesson l ON l.id = mat.lessonId JOIN CourseModule m ON m.id = l.moduleId
            WHERE m.courseId IN :courseIds GROUP BY mat.lessonId
            """)
    List<MaterialCount> countByLesson(@org.springframework.data.repository.query.Param("courseIds") java.util.Collection<Long> courseIds);
    void deleteByTenantIdAndLessonId(Long tenantId, Long lessonId);
    List<LessonMaterial> findByVideoAssetId(Long videoAssetId);
}
