package com.manarah.communication;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.communication.domain.Announcement;
import com.manarah.communication.repo.AnnouncementRepository;
import com.manarah.notification.NotificationService;
import com.manarah.notification.delivery.DeliveryStore;
import com.manarah.security.UserPrincipal;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

/** Announcements from a space's administration to its own people (§33). */
@Service
public class BroadcastService {
    private static final String ENTITY = "ANNOUNCEMENT";
    private static final Set<String> MANAGERS = Set.of("SUPER_ADMIN", "BRANCH_ADMIN", "ACADEMIC_MANAGER", "SUPPORT");
    /** Who each audience is. A reader sees an announcement when their role is listed under its audience. */
    private static final Map<String, List<String>> AUDIENCES = Map.of(
            "ALL", List.of("STUDENT", "TEACHER", "PARENT", "ASSISTANT"),
            "STUDENTS", List.of("STUDENT"),
            "TEACHERS", List.of("TEACHER", "ASSISTANT"),
            "PARENTS", List.of("PARENT"));
    private static final List<String> OUTSIDE_CHANNELS = List.of("WHATSAPP", "SMS", "EMAIL");
    private static final int TITLE_MAX = 160, BODY_MAX = 2000;

    private final AnnouncementRepository announcements;
    private final NotificationService notifications;
    private final DeliveryStore deliveries;
    private final NamedParameterJdbcTemplate jdbc;

    public BroadcastService(AnnouncementRepository announcements, NotificationService notifications, DeliveryStore deliveries,
                            NamedParameterJdbcTemplate jdbc) {
        this.announcements = announcements; this.notifications = notifications; this.deliveries = deliveries; this.jdbc = jdbc;
    }

    public record BroadcastRequest(String title, String body, String audience, List<String> channels) {}
    public record BroadcastResult(Long announcementId, int recipients, List<String> channels) {}
    /** {@code reachable}: how many of the audience have an address for the channel. */
    public record ChannelView(String channel, boolean enabled, long reachable) {}
    public record AudienceView(String audience, long recipients, List<ChannelView> channels) {}
    /** {@code recipients} and {@code deliveries} (outside messages by outcome) are for the people who send announcements. */
    public record AnnouncementView(Long id, String title, String body, String audience, Instant createdAt,
                                   Integer recipients, Map<String, Long> deliveries) {}

    public List<AnnouncementView> list(UserPrincipal actor) {
        boolean manager = MANAGERS.contains(actor.getRole().name());
        var outcomes = manager ? deliveries.outcomes(actor.getTenantId(), ENTITY) : Map.<Long, Map<String, Long>>of();
        return announcements.findByTenantIdOrderByCreatedAtDesc(actor.getTenantId()).stream()
                .filter(a -> manager || AUDIENCES.getOrDefault(a.getAudience(), List.of()).contains(actor.getRole().name()))
                .map(a -> new AnnouncementView(a.getId(), a.getTitle(), a.getBody(), a.getAudience(), a.getCreatedAt(),
                        manager ? a.getRecipients() : null, manager ? outcomes.getOrDefault(a.getId(), Map.of()) : null))
                .toList();
    }

    /** What a broadcast would reach, shown before it is sent. */
    public AudienceView audience(UserPrincipal actor, String audience) {
        String key = audienceKey(audience);
        var params = Map.of("tenant", actor.getTenantId(), "roles", AUDIENCES.get(key));
        return jdbc.queryForObject("""
                SELECT count(*) AS people,
                       count(*) FILTER (WHERE COALESCE(NULLIF(btrim(u.phone), ''), NULLIF(btrim(p.phone), '')) IS NOT NULL) AS phones,
                       count(*) FILTER (WHERE u.email NOT LIKE '%.local' OR p.email NOT LIKE '%.local') AS emails
                FROM users u LEFT JOIN users p ON p.id = u.primary_user_id WHERE\s""" + DeliveryStore.AUDIENCE, params,
                (rs, i) -> {
                    long phones = rs.getLong("phones"), emails = rs.getLong("emails");
                    return new AudienceView(key, rs.getLong("people"), OUTSIDE_CHANNELS.stream()
                            .map(c -> new ChannelView(c, notifications.deliverable(c), "EMAIL".equals(c) ? emails : phones)).toList());
                });
    }

    @Transactional
    public BroadcastResult send(UserPrincipal actor, BroadcastRequest req) {
        String title = text(req.title(), TITLE_MAX, "اكتب عنوان الإعلان", "العنوان أطول من ١٦٠ حرف");
        String body = text(req.body(), BODY_MAX, "اكتب نص الإعلان", "نص الإعلان أطول من ٢٠٠٠ حرف");
        String audience = audienceKey(req.audience());
        Set<String> outside = new LinkedHashSet<>();
        for (String channel : req.channels() == null ? List.<String>of() : req.channels()) {
            if (NotificationService.IN_APP.equals(channel)) continue;
            if (channel == null || !OUTSIDE_CHANNELS.contains(channel)) throw new BadRequestException("قناة الإرسال غير معروفة");
            if (!notifications.deliverable(channel)) throw new BadRequestException("قناة من اللي اخترتها لسه مش مفعّلة على المنصة");
            outside.add(channel);
        }

        Announcement a = new Announcement();
        a.setTenantId(actor.getTenantId());
        a.setTitle(title);
        a.setBody(body);
        a.setAudience(audience);
        a.setCreatedBy(actor.getId());
        announcements.saveAndFlush(a);
        int people = notifications.notifyAudience(actor.getTenantId(), AUDIENCES.get(audience), title, body, ENTITY, ENTITY, a.getId(), outside);
        if (people == 0) throw new BadRequestException("مفيش حد في الجمهور ده لسه");
        a.setRecipients(people);

        List<String> channels = new ArrayList<>(List.of(NotificationService.IN_APP));
        channels.addAll(outside);
        return new BroadcastResult(a.getId(), people, channels);
    }

    private static String audienceKey(String audience) {
        String key = audience == null || audience.isBlank() ? "ALL" : audience;
        if (!AUDIENCES.containsKey(key)) throw new BadRequestException("الجمهور المختار غير معروف");
        return key;
    }

    private static String text(String raw, int max, String missing, String tooLong) {
        if (raw == null || raw.isBlank()) throw new BadRequestException(missing);
        if (raw.trim().length() > max) throw new BadRequestException(tooLong);
        return raw.trim();
    }
}
