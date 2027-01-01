package com.manarah.homework.repo;

import com.manarah.homework.domain.Submission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {
    List<Submission> findByTenantIdAndAssignmentId(Long tenantId, Long assignmentId);
    List<Submission> findByTenantIdAndStudentId(Long tenantId, Long studentId);
    Optional<Submission> findByTenantIdAndAssignmentIdAndStudentId(Long tenantId, Long assignmentId, Long studentId);
    Optional<Submission> findByTenantIdAndFileKey(Long tenantId, String fileKey);
    interface StatusCount {
        Long getAssignmentId();
        String getStatus();
        long getTotal();
        Double getAverageScore();
    }

    @org.springframework.data.jpa.repository.Query("SELECT s.assignmentId AS assignmentId, s.status AS status, COUNT(s) AS total, AVG(s.score) AS averageScore FROM Submission s WHERE s.tenantId = :tenantId AND s.assignmentId IN :ids GROUP BY s.assignmentId, s.status")
    List<StatusCount> countByStatus(@org.springframework.data.repository.query.Param("tenantId") Long tenantId,
                                    @org.springframework.data.repository.query.Param("ids") java.util.Collection<Long> ids);
    long countByTenantIdAndStudentId(Long tenantId, Long studentId);
    long countByTenantIdAndStudentIdAndStatus(Long tenantId, Long studentId, String status);
    long countByTenantIdAndStatusIn(Long tenantId, java.util.Collection<String> statuses);
}
