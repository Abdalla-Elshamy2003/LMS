package com.manarah.academy;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.Instant;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BundleAccessCodeRepository extends JpaRepository<BundleAccessCode, Long> {
    Optional<BundleAccessCode> findByCodeIgnoreCase(String code);
    boolean existsByCode(String code);
    List<BundleAccessCode> findByBundleIdOrderByCreatedAtDesc(Long bundleId);
    long countByBundleIdAndStatus(Long bundleId, String status);
    /** Uses the code, once: whoever changes the row from UNUSED wins, anyone else at the same moment gets 0. */
    @Modifying(flushAutomatically = true)
    @Query("update BundleAccessCode c set c.status = 'USED', c.usedByUserId = :by, c.usedAt = :at where c.id = :id and c.status = 'UNUSED'")
    int claim(@Param("id") Long id, @Param("by") Long by, @Param("at") Instant at);

    @Modifying(flushAutomatically = true)
    @Query("update BundleAccessCode c set c.status = 'REVOKED' where c.id = :id and c.status = 'UNUSED'")
    int revoke(@Param("id") Long id);

    @Modifying(flushAutomatically = true)
    @Query("update BundleAccessCode c set c.status = 'REVOKED' where c.bundleId = :bundleId and c.status = 'UNUSED'")
    int revokeUnused(@Param("bundleId") Long bundleId);

}
