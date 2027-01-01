package com.manarah.enrollment.repo;

import com.manarah.enrollment.domain.StudyGroup;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StudyGroupRepository extends JpaRepository<StudyGroup, Long> {
    List<StudyGroup> findByTenantId(Long tenantId);
    List<StudyGroup> findByTenantIdAndCourseId(Long tenantId, Long courseId);
    Optional<StudyGroup> findByTenantIdAndId(Long tenantId, Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT g FROM StudyGroup g WHERE g.tenantId = :tenantId AND g.id = :id")
    Optional<StudyGroup> lockByTenantIdAndId(@Param("tenantId") Long tenantId, @Param("id") Long id);
}
