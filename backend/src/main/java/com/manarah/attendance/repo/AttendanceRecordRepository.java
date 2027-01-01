package com.manarah.attendance.repo;

import com.manarah.attendance.domain.AttendanceRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecord, Long> {

    List<AttendanceRecord> findByTenantIdAndSessionId(Long tenantId, Long sessionId);

    List<AttendanceRecord> findByTenantIdAndStudentId(Long tenantId, Long studentId);

    Optional<AttendanceRecord> findByTenantIdAndSessionIdAndStudentId(Long tenantId, Long sessionId, Long studentId);

    long countByTenantIdAndStudentId(Long tenantId, Long studentId);

    long countByTenantIdAndStudentIdAndStatus(Long tenantId, Long studentId, String status);

    @Query("""
            SELECT COUNT(a) FROM AttendanceRecord a
            WHERE a.tenantId = :tenantId AND a.studentId = :studentId
              AND a.status IN ('PRESENT','LATE')
            """)
    long countAttended(@Param("tenantId") Long tenantId, @Param("studentId") Long studentId);

    @Query("""
            SELECT COUNT(a) FROM AttendanceRecord a
            WHERE a.tenantId = :tenantId AND a.status IN ('PRESENT','LATE')
            """)
    long countAttendedTenant(@Param("tenantId") Long tenantId);

    long countByTenantId(Long tenantId);

    List<AttendanceRecord> findByTenantIdAndSessionIdInAndStatus(Long tenantId, Collection<Long> sessionIds, String status);

    long countByTenantIdAndSessionId(Long tenantId, Long sessionId);

    interface StatusCount {
        Long getOwnerId();
        String getStatus();
        long getCount();
    }

    /** How many records each session has per status. */
    @Query("""
            SELECT a.sessionId AS ownerId, a.status AS status, COUNT(a) AS count FROM AttendanceRecord a
            WHERE a.tenantId = :tenantId AND a.sessionId IN :sessionIds GROUP BY a.sessionId, a.status
            """)
    List<StatusCount> countBySession(@Param("tenantId") Long tenantId, @Param("sessionIds") Collection<Long> sessionIds);

    /** How many records each student has per status. */
    @Query("""
            SELECT a.studentId AS ownerId, a.status AS status, COUNT(a) AS count FROM AttendanceRecord a
            WHERE a.tenantId = :tenantId AND a.studentId IN :studentIds GROUP BY a.studentId, a.status
            """)
    List<StatusCount> countByStudent(@Param("tenantId") Long tenantId, @Param("studentIds") Collection<Long> studentIds);

    /** Per student and status, the records of sessions held inside [from, to) — of the given courses only. */
    @Query("""
            SELECT a.studentId AS ownerId, a.status AS status, COUNT(a) AS count FROM AttendanceRecord a, ClassSession s
            WHERE s.id = a.sessionId AND a.tenantId = :tenantId AND s.courseId IN :courseIds
              AND COALESCE(s.scheduledStart, a.createdAt) >= :from AND COALESCE(s.scheduledStart, a.createdAt) < :to
            GROUP BY a.studentId, a.status
            """)
    List<StatusCount> countByStudentInPeriod(@Param("tenantId") Long tenantId, @Param("courseIds") Collection<Long> courseIds,
                                             @Param("from") java.time.Instant from, @Param("to") java.time.Instant to);
}
