package com.manarah.community.repo;

import com.manarah.community.domain.ForumLike;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ForumLikeRepository extends JpaRepository<ForumLike, Long> {
    Optional<ForumLike> findByTenantIdAndTopicIdAndUserId(Long tenantId, Long topicId, Long userId);
    java.util.List<ForumLike> findByTenantIdAndUserIdAndTopicIdIn(Long tenantId, Long userId, java.util.Collection<Long> topicIds);
    long countByTenantIdAndTopicId(Long tenantId, Long topicId);
    java.util.List<com.manarah.community.domain.ForumLike> findByTenantIdAndTopicId(Long tenantId, Long topicId);
}
