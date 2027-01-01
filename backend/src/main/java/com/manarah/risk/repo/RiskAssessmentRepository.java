package com.manarah.risk.repo;

import com.manarah.risk.domain.RiskAssessment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface RiskAssessmentRepository extends JpaRepository<RiskAssessment, Long> {
    Optional<RiskAssessment> findFirstByTenantIdAndStudentIdOrderByAssessedAtDesc(Long tenantId, Long studentId);
    List<RiskAssessment> findByTenantIdAndStudentIdOrderByAssessedAtDesc(Long tenantId, Long studentId);

    @Query("""
            SELECT r FROM RiskAssessment r WHERE r.id IN (
                SELECT MAX(x.id) FROM RiskAssessment x WHERE x.tenantId = :tenantId AND x.studentId IN :studentIds GROUP BY x.studentId)
            """)
    List<RiskAssessment> latestOf(@Param("tenantId") Long tenantId, @Param("studentIds") java.util.Collection<Long> studentIds);
}
