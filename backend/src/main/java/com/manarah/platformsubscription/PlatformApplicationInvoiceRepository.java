package com.manarah.platformsubscription;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface PlatformApplicationInvoiceRepository extends JpaRepository<PlatformApplicationInvoice, Long> {
    Optional<PlatformApplicationInvoice> findByApplicationId(Long applicationId);
}
