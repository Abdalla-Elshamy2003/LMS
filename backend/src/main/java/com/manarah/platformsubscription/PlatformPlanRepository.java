package com.manarah.platformsubscription;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;

public interface PlatformPlanRepository extends JpaRepository<PlatformPlan, Long> {
    List<PlatformPlan> findByPublishedTrueOrderByIdAsc();
    boolean existsByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from PlatformPlan p where p.id = :id")
    Optional<PlatformPlan> findByIdForUpdate(@Param("id") Long id);
}
