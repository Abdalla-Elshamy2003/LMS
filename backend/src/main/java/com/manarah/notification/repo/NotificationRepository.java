package com.manarah.notification.repo;

import com.manarah.notification.domain.Notification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.Optional;

/** Inbox queries name the in-app channel because rows written before V58 also recorded the outside copies here. */
public interface NotificationRepository extends JpaRepository<Notification, Long> {
    @Query("SELECT n FROM Notification n WHERE n.recipientUserId = :userId AND n.channel = 'IN_APP' ORDER BY n.createdAt DESC, n.id DESC")
    Page<Notification> inbox(@Param("userId") Long userId, Pageable pageable);

    @Query("SELECT COUNT(n) FROM Notification n WHERE n.recipientUserId = :userId AND n.channel = 'IN_APP' AND n.status = 'SENT'")
    long countUnread(@Param("userId") Long userId);

    Optional<Notification> findByIdAndRecipientUserId(Long id, Long recipientUserId);

    @Modifying
    @Query("UPDATE Notification n SET n.status = 'READ', n.readAt = :at WHERE n.recipientUserId = :userId AND n.channel = 'IN_APP' AND n.status = 'SENT'")
    void markAllRead(@Param("userId") Long userId, @Param("at") Instant at);

    /** One inbox row per active person in the audience; same people as DeliveryStore.AUDIENCE. */
    @Modifying
    @Query(nativeQuery = true, value = """
            INSERT INTO notifications (tenant_id, recipient_user_id, title, body, category, channel, status, entity_type, entity_id, created_at)
            SELECT :tenant, u.id, :title, :body, :category, 'IN_APP', 'SENT', :entityType, :entityId,
                   to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') || '+00'
            FROM users u LEFT JOIN users p ON p.id = u.primary_user_id
            WHERE\s""" + com.manarah.notification.delivery.DeliveryStore.AUDIENCE)
    int insertForAudience(@Param("tenant") Long tenantId, @Param("roles") Collection<String> roles, @Param("title") String title,
                          @Param("body") String body, @Param("category") String category, @Param("entityType") String entityType,
                          @Param("entityId") Long entityId);
}
