package com.manarah.platformsubscription;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PlatformApplicationEventRepository extends JpaRepository<PlatformApplicationEvent, Long> {
    List<PlatformApplicationEvent> findByApplicationIdOrderByIdAsc(Long applicationId);
}
