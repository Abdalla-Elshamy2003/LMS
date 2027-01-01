package com.manarah.academy;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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

    /** One page of a package's codes, newest first, by status and by the code or the name of who used it. */
    @Query(value = """
            select c as code, u.fullName as usedBy from BundleAccessCode c left join User u on u.id = c.usedByUserId
            where c.bundleId = :bundleId and (:status = '' or c.status = :status)
              and (:like = '' or lower(c.code) like :like escape '!' or lower(u.fullName) like :like escape '!')
            order by c.createdAt desc, c.id desc""",
           countQuery = """
            select count(c) from BundleAccessCode c left join User u on u.id = c.usedByUserId
            where c.bundleId = :bundleId and (:status = '' or c.status = :status)
              and (:like = '' or lower(c.code) like :like escape '!' or lower(u.fullName) like :like escape '!')""")
    Page<CodeRow> search(@Param("bundleId") Long bundleId, @Param("status") String status, @Param("like") String like, Pageable page);
    interface CodeRow { BundleAccessCode getCode(); String getUsedBy(); }

    @Query("select c.status as status, count(c) as total from BundleAccessCode c where c.bundleId = :bundleId group by c.status")
    List<StatusCount> countByStatus(@Param("bundleId") Long bundleId);
    interface StatusCount { String getStatus(); long getTotal(); }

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
