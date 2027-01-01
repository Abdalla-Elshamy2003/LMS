package com.manarah.video;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface VideoAssetRepository extends JpaRepository<VideoAsset, Long> {
    Optional<VideoAsset> findFirstByStatusOrderByIdAsc(String status);

    /** Held until the transaction ends, so two "done" calls for one upload cannot both add it to the lesson. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM VideoAsset a WHERE a.id = :id")
    Optional<VideoAsset> findForUpdate(@Param("id") Long id);

    List<VideoAsset> findByStatus(String status);
}
