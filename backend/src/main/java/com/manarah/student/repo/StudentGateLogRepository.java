package com.manarah.student.repo;

import com.manarah.student.domain.StudentGateLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface StudentGateLogRepository extends JpaRepository<StudentGateLog, Long> {

    List<StudentGateLog> findByTenantIdAndAtBetweenOrderByAtDesc(Long tenantId, Instant from, Instant to);

    /** Movements inside [from, to) of students whose name or code is like {@code q} (lower case, with its wildcards). */
    @Query("""
            SELECT l FROM StudentGateLog l, Student s
            WHERE s.id = l.studentId AND l.tenantId IN :tenantIds AND l.at >= :from AND l.at < :to
              AND (LOWER(s.fullName) LIKE :q OR LOWER(s.code) LIKE :q)
            ORDER BY l.at DESC, l.id DESC
            """)
    Page<StudentGateLog> search(@Param("tenantIds") List<Long> tenantIds, @Param("from") Instant from, @Param("to") Instant to,
                                @Param("q") String q, Pageable pageable);

    long countByTenantIdInAndAtGreaterThanEqualAndAtLessThan(List<Long> tenantIds, Instant from, Instant to);
    long countByTenantIdInAndDirectionAndAtGreaterThanEqualAndAtLessThan(List<Long> tenantIds, String direction, Instant from, Instant to);

    /** Students whose last movement of the day was an arrival: who is inside. */
    @Query("""
            SELECT COUNT(l) FROM StudentGateLog l
            WHERE l.tenantId IN :tenantIds AND l.direction = 'IN' AND l.at >= :from AND l.at < :to AND NOT EXISTS (
                SELECT 1 FROM StudentGateLog later WHERE later.tenantId = l.tenantId AND later.studentId = l.studentId
                  AND later.at > l.at AND later.at < :to)
            """)
    long countInside(@Param("tenantIds") List<Long> tenantIds, @Param("from") Instant from, @Param("to") Instant to);

    List<StudentGateLog> findByTenantIdAndStudentIdOrderByAtDesc(Long tenantId, Long studentId);

    /** The student's most recent scan, which decides whether the next one is an arrival or a departure. */
    Optional<StudentGateLog> findFirstByTenantIdAndStudentIdOrderByAtDesc(Long tenantId, Long studentId);
}
