package com.manarah.exam.repo;

import java.util.Collection;
import com.manarah.exam.domain.QuestionOption;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface QuestionOptionRepository extends JpaRepository<QuestionOption, Long> {
    List<QuestionOption> findByTenantIdAndQuestionIdOrderByPosition(Long tenantId, Long questionId);
    List<QuestionOption> findByTenantIdAndQuestionIdInOrderByPosition(Long tenantId, Collection<Long> questionIds);
    void deleteByQuestionId(Long questionId);
}
