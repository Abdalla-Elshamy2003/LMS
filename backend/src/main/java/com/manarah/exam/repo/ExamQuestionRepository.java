package com.manarah.exam.repo;

import java.util.Collection;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import com.manarah.exam.domain.ExamQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExamQuestionRepository extends JpaRepository<ExamQuestion, Long> {
    List<ExamQuestion> findByTenantIdAndExamIdOrderByPosition(Long tenantId, Long examId);
    boolean existsByTenantIdAndExamIdAndQuestionId(Long tenantId, Long examId, Long questionId);
    long countByTenantIdAndExamId(Long tenantId, Long examId);
    List<ExamQuestion> findByTenantIdAndQuestionId(Long tenantId, Long questionId);

    interface Count {
        Long getId();
        long getTotal();
    }

    @Query("SELECT eq.examId AS id, COUNT(eq) AS total FROM ExamQuestion eq WHERE eq.tenantId = :tenantId AND eq.examId IN :ids GROUP BY eq.examId")
    List<Count> countByExam(@Param("tenantId") Long tenantId, @Param("ids") Collection<Long> ids);

    @Query("SELECT eq.questionId AS id, COUNT(eq) AS total FROM ExamQuestion eq WHERE eq.tenantId = :tenantId AND eq.questionId IN :ids GROUP BY eq.questionId")
    List<Count> countByQuestion(@Param("tenantId") Long tenantId, @Param("ids") Collection<Long> ids);
    java.util.Optional<ExamQuestion> findByTenantIdAndExamIdAndQuestionId(Long tenantId, Long examId, Long questionId);
}
