package com.manarah.communication;

import com.manarah.communication.WhatsAppSenders.Sender;
import com.manarah.communication.domain.SupportCase;
import com.manarah.communication.domain.SupportMessage;
import com.manarah.communication.repo.SupportCaseRepository;
import com.manarah.communication.repo.SupportMessageRepository;
import com.manarah.notification.NotificationDtos.NotifyCommand;
import com.manarah.notification.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Objects;

/**
 * Turns an incoming WhatsApp message (see {@link WhatsAppWebhookController}) into a message on a support case, and
 * queues a short acknowledgment. The platform has one WhatsApp number for every space, so the space is known only once
 * the sender is recognised: an open conversation from that number continues, otherwise the best match opens a new one.
 */
@Service
public class WhatsAppInboundService {
    private static final Logger log = LoggerFactory.getLogger(WhatsAppInboundService.class);
    private static final String ACK_ACCOUNT = "تم استلام رسالتك، وسيتواصل معك فريق الدعم في أقرب وقت. يمكنك متابعة الرد من مركز التواصل داخل منصة دروس.";
    private static final String ACK_CONTACT = "تم استلام رسالتك، وهنرد عليك هنا على واتساب في أقرب وقت.";
    private static final int BODY_MAX = 4000;

    private final WhatsAppSenders senders;
    private final SupportCaseRepository cases;
    private final SupportMessageRepository messages;
    private final SupportService support;
    private final NotificationService notifications;

    public WhatsAppInboundService(WhatsAppSenders senders, SupportCaseRepository cases, SupportMessageRepository messages,
                                  SupportService support, NotificationService notifications) {
        this.senders = senders; this.cases = cases; this.messages = messages;
        this.support = support; this.notifications = notifications;
    }

    /** {@code externalId} is Meta's message id: the same webhook can arrive more than once. */
    @Transactional
    public void handleIncoming(String externalId, String fromPhone, String text) {
        if (fromPhone == null || fromPhone.isBlank() || text == null || text.isBlank()) return;
        if (externalId != null && messages.existsByExternalId(externalId)) return;
        List<Sender> candidates = senders.matching(fromPhone);
        if (candidates.isEmpty()) {
            log.info("[WHATSAPP INBOUND] no account matches the sender; message dropped");
            return;
        }
        String phone = fromPhone.replaceAll("[^0-9]", "");
        List<Long> userIds = candidates.stream().map(Sender::userId).filter(Objects::nonNull).toList();
        SupportCase c = cases.openFrom(userIds.isEmpty() ? List.of(-1L) : userIds, phone).stream().findFirst()
                .map(this::reopened).orElseGet(() -> opened(candidates.get(0), phone, text));

        SupportMessage m = new SupportMessage();
        m.setTenantId(c.getTenantId());
        m.setCaseId(c.getId());
        m.setAuthorUserId(c.getCreatedByUserId());
        m.setBody(text.trim().length() <= BODY_MAX ? text.trim() : text.trim().substring(0, BODY_MAX));
        m.setExternalId(externalId);
        messages.saveAndFlush(m);

        String name = candidates.stream().filter(s -> Objects.equals(s.userId(), c.getCreatedByUserId())).map(Sender::name)
                .findFirst().orElse(c.getContactName());
        support.notifyHandlers(c, "رسالة واتساب واردة من " + name, "وصلت رسالة عبر واتساب، تابعها من مركز التواصل");
        notifications.notify(c.getTenantId(), new NotifyCommand(null, fromPhone, null,
                c.getCreatedByUserId() == null ? ACK_CONTACT : ACK_ACCOUNT, "SUPPORT", "SupportCase", c.getId(), List.of("WHATSAPP"), null, name));
    }

    private SupportCase reopened(SupportCase c) {
        Instant now = Instant.now();
        c.setLastMessageAt(now);
        c.setUpdatedAt(now);
        c.setStatus("OPEN");
        return cases.save(c);
    }

    private SupportCase opened(Sender sender, String phone, String text) {
        SupportCase c = new SupportCase();
        c.setTenantId(sender.tenantId());
        c.setCreatedByUserId(sender.userId());
        if (sender.userId() == null) {
            c.setContactName(sender.name());
            c.setContactPhone(phone);
        }
        c.setCategory("GENERAL");
        c.setSubject(shortSubject(text));
        return cases.save(c);
    }

    private static String shortSubject(String text) {
        String line = text.trim().replaceAll("\\s+", " ");
        return line.length() <= 80 ? line : line.substring(0, 77) + "...";
    }
}
