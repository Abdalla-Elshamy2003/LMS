package com.manarah.subscription;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PlanAccessCodeRepository extends JpaRepository<PlanAccessCode, Long> {
    Optional<PlanAccessCode> findByCodeIgnoreCase(String code);
    List<PlanAccessCode> findByPlanIdOrderByIdDesc(Long planId);
    boolean existsByCode(String code);
    /** Uses the code, once: whoever changes the row from UNUSED wins, anyone else at the same moment gets 0. */
    @Modifying(flushAutomatically = true)
    @Query("update PlanAccessCode c set c.status = 'USED', c.usedByStudentId = :by, c.usedAt = :at where c.id = :id and c.status = 'UNUSED'")
    int claim(@Param("id") Long id, @Param("by") Long by, @Param("at") Instant at);

    @Modifying(flushAutomatically = true)
    @Query("update PlanAccessCode c set c.status = 'REVOKED' where c.id = :id and c.status = 'UNUSED'")
    int revoke(@Param("id") Long id);

}
