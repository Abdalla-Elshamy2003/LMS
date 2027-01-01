package com.manarah.academy;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface BundleSubscriptionRepository extends JpaRepository<BundleSubscription, Long> {
    Optional<BundleSubscription> findByBundleIdAndUserId(Long bundleId, Long userId);
    List<BundleSubscription> findByBundleIdOrderByCreatedAtDesc(Long bundleId);
    List<BundleSubscription> findByUserIdAndStatus(Long userId, String status);
    List<BundleSubscription> findByUserIdIn(Collection<Long> userIds);
    long countByBundleIdAndStatus(Long bundleId, String status);
    long countByBundleIdInAndStatus(Collection<Long> bundleIds, String status);

    /** One student's subscription to one package, one change at a time until the transaction ends. */
    @org.springframework.data.jpa.repository.Query(value = "select cast(pg_advisory_xact_lock(hashtextextended('package:' || :bundleId || ':' || :userId, 0)) as text)", nativeQuery = true)
    String lock(@org.springframework.data.repository.query.Param("bundleId") Long bundleId, @org.springframework.data.repository.query.Param("userId") Long userId);
}
