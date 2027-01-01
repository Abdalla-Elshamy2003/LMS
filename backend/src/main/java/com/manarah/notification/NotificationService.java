package com.manarah.notification;

import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.web.PageResponse;
import com.manarah.notification.channel.ExternalMessageSender;
import com.manarah.notification.delivery.DeliveryStore;
import com.manarah.notification.delivery.DeliveryWorker;
import com.manarah.notification.domain.Notification;
import com.manarah.notification.repo.NotificationRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Raises notifications. The in-app copy is a row in the person's inbox; every other channel is queued with the same
 * transaction and sent after it commits (see {@link DeliveryWorker}), so nothing here waits for a provider.
 */
@Service
public class NotificationService {
    public static final String IN_APP = "IN_APP";
    private static final int MAX_PAGE = 100;

    private final NotificationRepository notifications;
    private final DeliveryStore deliveries;
    private final ApplicationEventPublisher events;
    private final Map<String, ExternalMessageSender> senders;

    public NotificationService(NotificationRepository notifications, DeliveryStore deliveries, ApplicationEventPublisher events,
                               List<ExternalMessageSender> senderList) {
        this.notifications = notifications;
        this.deliveries = deliveries;
        this.events = events;
        this.senders = senderList.stream().collect(Collectors.toMap(ExternalMessageSender::channel, Function.identity()));
    }

    /**
     * Raises one notification on the requested channels. A recipient without a login is supported on purpose: most
     * guardians are only a name and a phone number, so they get the outside message and no inbox copy.
     */
    @Transactional
    public void notify(Long tenantId, NotificationDtos.NotifyCommand cmd) {
        Collection<String> channels = cmd.channels() == null || cmd.channels().isEmpty()
                ? List.of(IN_APP) : new LinkedHashSet<>(cmd.channels());
        boolean queued = false;
        for (String channel : channels) {
            if (IN_APP.equals(channel)) {
                if (cmd.recipientUserId() != null) notifications.save(inboxRow(tenantId, cmd));
            } else if (senders.containsKey(channel)) {
                deliveries.queue(tenantId, cmd, channel, deliverable(channel));
                queued = true;
            }
        }
        if (queued) events.publishEvent(new DeliveryWorker.Queued());
    }

    /** The same announcement for a whole audience, written with one statement per channel. Returns how many people it reaches. */
    @Transactional
    public int notifyAudience(Long tenantId, Collection<String> roles, String title, String body, String category,
                              String entityType, Long entityId, Set<String> outsideChannels) {
        int people = notifications.insertForAudience(tenantId, roles, title, body, category, entityType, entityId);
        for (String channel : outsideChannels)
            deliveries.queueForAudience(tenantId, roles, channel, deliverable(channel), title, body, category, entityType, entityId);
        if (!outsideChannels.isEmpty()) events.publishEvent(new DeliveryWorker.Queued());
        return people;
    }

    /** Whether a channel is switched on and set up on this server. */
    public boolean deliverable(String channel) {
        if (IN_APP.equals(channel)) return true;
        var sender = senders.get(channel);
        return sender != null && sender.isDeliverable();
    }

    private static Notification inboxRow(Long tenantId, NotificationDtos.NotifyCommand cmd) {
        Notification n = new Notification();
        n.setTenantId(tenantId);
        n.setRecipientUserId(cmd.recipientUserId());
        n.setTitle(cmd.title());
        n.setBody(cmd.body());
        n.setCategory(cmd.category() == null ? "GENERAL" : cmd.category());
        n.setChannel(IN_APP);
        n.setEntityType(cmd.entityType());
        n.setEntityId(cmd.entityId());
        return n;
    }

    // The inbox belongs to the person, not to the space they are looking at: a head-office admin working inside a
    // teacher's space keeps seeing their own.

    public PageResponse<NotificationDtos.NotificationView> inbox(Long userId, int page, int size) {
        var request = PageRequest.of(Math.max(0, page), Math.min(Math.max(1, size), MAX_PAGE));
        return PageResponse.of(notifications.inbox(userId, request), this::toView);
    }

    public long unreadCount(Long userId) { return notifications.countUnread(userId); }

    @Transactional
    public void markRead(Long userId, Long id) {
        Notification n = notifications.findByIdAndRecipientUserId(id, userId).orElseThrow(() -> NotFoundException.of("الإشعار", id));
        if ("READ".equals(n.getStatus())) return;
        n.setStatus("READ");
        n.setReadAt(Instant.now());
        notifications.save(n);
    }

    @Transactional
    public void markAllRead(Long userId) { notifications.markAllRead(userId, Instant.now()); }

    private NotificationDtos.NotificationView toView(Notification n) {
        return new NotificationDtos.NotificationView(n.getId(), n.getTitle(), n.getBody(), n.getCategory(),
                n.getChannel(), n.getStatus(), n.getEntityType(), n.getEntityId(), n.getReadAt(), n.getCreatedAt());
    }
}
