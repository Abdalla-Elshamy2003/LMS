package com.manarah.exam.repo;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import java.util.Collection;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import com.manarah.exam.domain.StudentExam;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentExamRepository extends JpaRepository<StudentExam, Long> {
    List<StudentExam> findByStatus(String status);

    /** Everything that ends or marks an attempt takes this lock first, so a submit, the clock, a closing exam and two
     *  graders can never finish the same attempt twice. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM StudentExam a WHERE a.tenantId = :tenantId AND a.id = :id")
    Optional<StudentExam> findForUpdate(@Param("tenantId") Long tenantId, @Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT a FROM StudentExam a WHERE a.tenantId = :tenantId AND a.examId = :examId AND a.status = 'IN_PROGRESS' ORDER BY a.id")
    List<StudentExam> findRunningForUpdate(@Param("tenantId") Long tenantId, @Param("examId") Long examId);

    interface ExamCounts {
        Long getExamId();
        long getAttempts();
        long getPendingManual();
        long getRunning();
    }

    @Query("""
            SELECT a.examId AS examId, COUNT(a) AS attempts,
                   SUM(CASE WHEN a.needsManualGrade = TRUE THEN 1 ELSE 0 END) AS pendingManual,
                   SUM(CASE WHEN a.status = 'IN_PROGRESS' THEN 1 ELSE 0 END) AS running
            FROM StudentExam a WHERE a.tenantId = :tenantId AND a.examId IN :examIds GROUP BY a.examId
            """)
    List<ExamCounts> countsByExam(@Param("tenantId") Long tenantId, @Param("examIds") Collection<Long> examIds);
    Optional<StudentExam> findByTenantIdAndExamIdAndStudentId(Long tenantId, Long examId, Long studentId);
    Optional<StudentExam> findByTenantIdAndId(Long tenantId, Long id);
    List<StudentExam> findByTenantIdAndExamId(Long tenantId, Long examId);
    List<StudentExam> findByTenantIdAndStudentId(Long tenantId, Long studentId);
    long countByTenantIdAndExamId(Long tenantId, Long examId);
    long countByTenantIdAndStatus(Long tenantId, String status);
}
