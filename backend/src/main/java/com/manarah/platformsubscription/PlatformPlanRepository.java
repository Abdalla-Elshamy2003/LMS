package com.manarah.platformsubscription;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PlatformPlanRepository extends JpaRepository<PlatformPlan, Long> {
    List<PlatformPlan> findByPublishedTrueOrderByIdAsc();
}
