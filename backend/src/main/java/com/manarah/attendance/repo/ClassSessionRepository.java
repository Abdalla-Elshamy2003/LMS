package com.manarah.attendance.repo;

import com.manarah.attendance.domain.ClassSession;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ClassSessionRepository extends JpaRepository<ClassSession, Long> {
    List<ClassSession> findByTenantIdOrderByScheduledStartDesc(Long tenantId);
    List<ClassSession> findByTenantIdAndTeacherIdOrderByScheduledStartDesc(Long tenantId, Long teacherId);
    List<ClassSession> findByTenantIdAndCourseIdOrderByScheduledStartDesc(Long tenantId, Long courseId);
    Optional<ClassSession> findByTenantIdAndId(Long tenantId, Long id);

    /** The session row, locked until the transaction ends: marking, checking in and closing happen one after the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM ClassSession s WHERE s.tenantId = :tenantId AND s.id = :id")
    Optional<ClassSession> lockByTenantIdAndId(@Param("tenantId") Long tenantId, @Param("id") Long id);

    /** Sessions of the given courses inside [from, to). A session saved without a time counts on the day it was created. */
    @Query("""
            SELECT s FROM ClassSession s
            WHERE s.tenantId = :tenantId AND s.courseId IN :courseIds
              AND COALESCE(s.scheduledStart, s.createdAt) >= :from AND COALESCE(s.scheduledStart, s.createdAt) < :to
              AND LOWER(s.title) LIKE :title
            """)
    Page<ClassSession> search(@Param("tenantId") Long tenantId, @Param("courseIds") Collection<Long> courseIds,
                              @Param("from") Instant from, @Param("to") Instant to, @Param("title") String title, Pageable page);

    List<ClassSession> findByTenantIdAndCourseIdInOrderByScheduledStartDesc(Long tenantId, Collection<Long> courseIds);
    List<ClassSession> findByTenantIdAndScheduledStartBetweenOrderByScheduledStart(Long tenantId, Instant from, Instant to);
    boolean existsByTenantIdAndRoomId(Long tenantId, Long roomId);
    boolean existsByTenantIdAndGroupId(Long tenantId, Long groupId);
}
