package com.manarah.platformsubscription;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.Instant;
import java.util.List;

public interface PlatformSubscriptionRepository extends JpaRepository<PlatformSubscription, Long> {
    List<PlatformSubscription> findByTenantIdAndStartsAtLessThanEqualOrderByStartsAtDescIdDesc(
            Long tenantId, Instant now);
}
