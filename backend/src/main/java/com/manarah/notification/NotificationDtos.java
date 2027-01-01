package com.manarah.notification;

import java.time.Instant;

public class NotificationDtos {

    public record NotificationView(
            Long id,
            String title,
            String body,
            String category,
            String channel,
            String status,
            String entityType,
            Long entityId,
            Instant readAt,
            Instant createdAt) {
    }

    /**
     * Raises a notification for one recipient on one or more channels. {@code recipientContact} (a phone),
     * {@code recipientEmail} and {@code recipientName} are for people without an account, or to override what it holds.
     */
    public record NotifyCommand(
            Long recipientUserId,
            String recipientContact,
            String title,
            String body,
            String category,
            String entityType,
            Long entityId,
            java.util.List<String> channels,
            String recipientEmail,
            String recipientName) {
        public NotifyCommand(Long recipientUserId, String recipientContact, String title, String body, String category,
                             String entityType, Long entityId, java.util.List<String> channels) {
            this(recipientUserId, recipientContact, title, body, category, entityType, entityId, channels, null, null);
        }
    }
}
