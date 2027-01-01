package com.manarah.payment.repo;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import com.manarah.payment.domain.CourseAccessCode;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CourseAccessCodeRepository extends JpaRepository<CourseAccessCode, Long> {

    List<CourseAccessCode> findByTenantIdAndCourseIdOrderByCreatedAtDesc(Long tenantId, Long courseId);

    Optional<CourseAccessCode> findByCodeIgnoreCase(String code);

    Optional<CourseAccessCode> findByTenantIdAndId(Long tenantId, Long id);

    boolean existsByCode(String code);
    boolean existsByUsedByStudentIdAndCourseIdAndStatus(Long studentId, Long courseId, String status);
    /** Uses the code, once: whoever changes the row from UNUSED wins, anyone else at the same moment gets 0. */
    @Modifying(flushAutomatically = true)
    @Query("update CourseAccessCode c set c.status = 'USED', c.usedByStudentId = :by, c.usedAt = :at where c.id = :id and c.status = 'UNUSED'")
    int claim(@Param("id") Long id, @Param("by") Long by, @Param("at") Instant at);

    @Modifying(flushAutomatically = true)
    @Query("update CourseAccessCode c set c.status = 'REVOKED' where c.id = :id and c.status = 'UNUSED'")
    int revoke(@Param("id") Long id);

}
