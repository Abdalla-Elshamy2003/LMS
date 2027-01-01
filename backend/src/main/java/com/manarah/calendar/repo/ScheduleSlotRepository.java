package com.manarah.calendar.repo;

import com.manarah.calendar.domain.ScheduleSlot;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ScheduleSlotRepository extends JpaRepository<ScheduleSlot, Long> {
    List<ScheduleSlot> findByTenantIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(Long tenantId);
    List<ScheduleSlot> findByTenantIdAndCourseIdAndActiveTrueOrderByDayOfWeekAscStartTimeAsc(Long tenantId, Long courseId);
    Optional<ScheduleSlot> findByTenantIdAndId(Long tenantId, Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM ScheduleSlot s WHERE s.tenantId = :tenantId AND s.id = :id")
    Optional<ScheduleSlot> lockByTenantIdAndId(@Param("tenantId") Long tenantId, @Param("id") Long id);

    boolean existsByTenantIdAndRoomIdAndActiveTrue(Long tenantId, Long roomId);
    boolean existsByTenantIdAndGroupIdAndActiveTrue(Long tenantId, Long groupId);
}
