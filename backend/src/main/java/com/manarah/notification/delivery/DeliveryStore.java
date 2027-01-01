package com.manarah.notification.delivery;

import com.manarah.common.web.PageResponse;
import com.manarah.notification.NotificationDtos.NotifyCommand;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The queue of messages leaving the platform ({@code notification_deliveries}). A row that can never arrive (channel
 * off, or nobody's address) is filed as SKIPPED with its reason instead of waiting forever.
 */
@Repository
public class DeliveryStore {
    static final int MAX_ATTEMPTS = 3;

    /** Who a message goes to: a student's seat with a teacher borrows the address of the account they sign in with. */
    private static final String FROM_USERS = """
            SELECT u.id, u.full_name AS name,
                   COALESCE(CAST(:phone AS text), NULLIF(btrim(u.phone), ''), NULLIF(btrim(p.phone), '')) AS phone,
                   COALESCE(CAST(:email AS text), CASE WHEN u.email NOT LIKE '%.local' THEN u.email WHEN p.email NOT LIKE '%.local' THEN p.email END) AS email
            FROM users u LEFT JOIN users p ON p.id = u.primary_user_id
            WHERE\s""";
    private static final String FROM_CONTACT =
            "SELECT CAST(NULL AS bigint) AS id, CAST(:name AS text) AS name, CAST(:phone AS text) AS phone, CAST(:email AS text) AS email";
    private static final String QUEUE = """
            INSERT INTO notification_deliveries (tenant_id, recipient_user_id, recipient_name, channel, address, title, body,
                                                 category, entity_type, entity_id, status, reason)
            SELECT :tenant, r.id, r.name, :channel, a.address, :title, :body, :category, :entityType, CAST(:entityId AS bigint),
                   CASE WHEN :deliverable AND a.address IS NOT NULL THEN 'QUEUED' ELSE 'SKIPPED' END,
                   CASE WHEN NOT :deliverable THEN 'CHANNEL_OFF' WHEN a.address IS NULL THEN 'NO_ADDRESS' END
            FROM (%s) r CROSS JOIN LATERAL (SELECT CASE
                WHEN :channel = 'EMAIL' THEN CASE WHEN r.email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' THEN r.email END
                WHEN length(regexp_replace(r.phone, '[^0-9]', '', 'g')) >= 7 THEN r.phone END AS address) a
            """;
    /** The people a broadcast reaches, as a condition on {@code users u} (and the account behind a seat, {@code p}). */
    public static final String AUDIENCE =
            "u.tenant_id = :tenant AND u.role IN (:roles) AND u.status = 'ACTIVE' AND u.blocked_at IS NULL AND p.blocked_at IS NULL";

    public record Job(long id, String address, String title, String body, int attempts) {}
    public record DeliveryView(Long id, String recipientName, String channel, String title, String status, String reason,
                               int attempts, Instant createdAt) {}

    private final NamedParameterJdbcTemplate jdbc;

    public DeliveryStore(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Queues one message. The contact in the command wins over what the account holds. */
    public void queue(Long tenantId, NotifyCommand cmd, String channel, boolean deliverable) {
        var params = message(tenantId, channel, deliverable, cmd.title(), cmd.body(), cmd.category(), cmd.entityType(), cmd.entityId())
                .addValue("phone", blankToNull(cmd.recipientContact())).addValue("email", blankToNull(cmd.recipientEmail()))
                .addValue("name", cmd.recipientName()).addValue("user", cmd.recipientUserId());
        jdbc.update(QUEUE.formatted(cmd.recipientUserId() == null ? FROM_CONTACT : FROM_USERS + "u.id = :user"), params);
    }

    /** Queues one message for everybody in an audience with a single statement. */
    public void queueForAudience(Long tenantId, Collection<String> roles, String channel, boolean deliverable,
                                 String title, String body, String category, String entityType, Long entityId) {
        jdbc.update(QUEUE.formatted(FROM_USERS + AUDIENCE),
                message(tenantId, channel, deliverable, title, body, category, entityType, entityId)
                        .addValue("roles", roles).addValue("phone", null).addValue("email", null));
    }

    private static MapSqlParameterSource message(Long tenantId, String channel, boolean deliverable, String title, String body,
                                                 String category, String entityType, Long entityId) {
        return new MapSqlParameterSource("tenant", tenantId).addValue("channel", channel).addValue("deliverable", deliverable)
                .addValue("title", title).addValue("body", body).addValue("category", category == null ? "GENERAL" : category)
                .addValue("entityType", entityType).addValue("entityId", entityId);
    }

    /** Takes the next due message of a channel; single alerts go before announcements, and no two workers get the same one. */
    Optional<Job> claim(String channel) {
        return jdbc.query("""
                UPDATE notification_deliveries SET status = 'SENDING', attempts = attempts + 1, updated_at = now()
                WHERE id = (SELECT id FROM notification_deliveries
                            WHERE status = 'QUEUED' AND channel = :channel AND next_attempt_at <= now()
                            ORDER BY (category = 'ANNOUNCEMENT'), next_attempt_at, id
                            FOR UPDATE SKIP LOCKED LIMIT 1)
                RETURNING id, address, title, body, attempts""", Map.of("channel", channel),
                (rs, i) -> new Job(rs.getLong("id"), rs.getString("address"), rs.getString("title"), rs.getString("body"), rs.getInt("attempts")))
                .stream().findFirst();
    }

    void sent(Job job) {
        jdbc.update("UPDATE notification_deliveries SET status = 'SENT', reason = NULL, updated_at = now() WHERE id = :id", Map.of("id", job.id()));
    }

    /** Another try after one minute, then five, then the message is given up on. */
    void refused(Job job) {
        boolean last = job.attempts() >= MAX_ATTEMPTS;
        long wait = job.attempts() <= 1 ? 60 : 300;
        jdbc.update("""
                UPDATE notification_deliveries SET status = :status, reason = 'REFUSED', updated_at = now(),
                       next_attempt_at = now() + make_interval(secs => :wait) WHERE id = :id""",
                Map.of("status", last ? "FAILED" : "QUEUED", "wait", last ? 0 : wait, "id", job.id()));
    }

    /** A server that stopped mid-send leaves SENDING behind. It may have gone out, so it is not sent a second time. */
    void failInterrupted() {
        jdbc.update("""
                UPDATE notification_deliveries SET status = 'FAILED', reason = 'INTERRUPTED', updated_at = now()
                WHERE status = 'SENDING' AND updated_at < now() - make_interval(secs => :age)""",
                Map.of("age", Duration.ofMinutes(10).toSeconds()));
    }

    public PageResponse<DeliveryView> list(Long tenantId, String status, int page, int size) {
        var params = new MapSqlParameterSource("tenant", tenantId).addValue("status", status).addValue("size", size).addValue("offset", (long) page * size);
        String where = " FROM notification_deliveries WHERE tenant_id = :tenant" + (status == null ? "" : " AND status = :status");
        long total = jdbc.queryForObject("SELECT count(*)" + where, params, Long.class);
        var rows = jdbc.query("SELECT id, recipient_name, channel, title, status, reason, attempts, created_at" + where
                        + " ORDER BY id DESC LIMIT :size OFFSET :offset", params,
                (rs, i) -> new DeliveryView(rs.getLong("id"), rs.getString("recipient_name"), rs.getString("channel"), rs.getString("title"),
                        rs.getString("status"), rs.getString("reason"), rs.getInt("attempts"), rs.getTimestamp("created_at").toInstant()));
        return new PageResponse<>(rows, page, size, total, (int) Math.ceil((double) total / size));
    }

    /** How the outside messages of each entity ended: entity id → status → count. */
    public Map<Long, Map<String, Long>> outcomes(Long tenantId, String entityType) {
        Map<Long, Map<String, Long>> out = new java.util.HashMap<>();
        jdbc.query("""
                SELECT entity_id, CASE status WHEN 'SENDING' THEN 'QUEUED' ELSE status END AS outcome, count(*) AS n
                FROM notification_deliveries WHERE tenant_id = :tenant AND entity_type = :type AND entity_id IS NOT NULL GROUP BY 1, 2""",
                Map.of("tenant", tenantId, "type", entityType), rs -> {
                    out.computeIfAbsent(rs.getLong("entity_id"), k -> new java.util.HashMap<>()).put(rs.getString("outcome"), rs.getLong("n"));
                });
        return out;
    }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
