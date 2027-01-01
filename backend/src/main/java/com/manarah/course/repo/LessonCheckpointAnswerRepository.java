package com.manarah.course.repo;

import com.manarah.course.domain.LessonCheckpointAnswer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface LessonCheckpointAnswerRepository extends JpaRepository<LessonCheckpointAnswer, Long> {

    Optional<LessonCheckpointAnswer> findByTenantIdAndCheckpointIdAndStudentId(Long tenantId, Long checkpointId, Long studentId);

    /** Two quick taps wait for each other here, so the second one updates the first one's row. */
    @Query(value = "SELECT id FROM students WHERE id = :studentId FOR UPDATE", nativeQuery = true)
    Long lockStudent(@Param("studentId") Long studentId);

    List<LessonCheckpointAnswer> findByTenantIdAndCheckpointIdIn(Long tenantId, List<Long> checkpointIds);

    List<LessonCheckpointAnswer> findByTenantIdAndStudentId(Long tenantId, Long studentId);

    void deleteByTenantIdAndCheckpointIdIn(Long tenantId, List<Long> checkpointIds);
}
