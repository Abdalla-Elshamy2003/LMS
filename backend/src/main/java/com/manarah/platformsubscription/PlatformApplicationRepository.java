package com.manarah.platformsubscription;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface PlatformApplicationRepository extends JpaRepository<PlatformApplication, Long> {
    Optional<PlatformApplication> findByIdempotencyKeyHash(String hash);
    boolean existsByPublicRef(String publicRef);
}
