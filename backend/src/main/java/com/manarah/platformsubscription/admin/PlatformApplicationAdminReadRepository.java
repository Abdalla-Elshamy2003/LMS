package com.manarah.platformsubscription.admin;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import static com.manarah.platformsubscription.admin.PlatformApplicationAdminDtos.*;

/** SELECT-only projections. No receipt tables or entity write APIs are used. */
@Repository
public class PlatformApplicationAdminReadRepository {
    private final JdbcTemplate jdbc;
    public PlatformApplicationAdminReadRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public record Position(Instant submittedAt, long id) {}
    public record Row(long id, String publicRef, Instant submittedAt, String status, String name,
            String email, String phone, String institutionName, String institutionType, String accountType,
            String students, String teachers, String message, long planId, PlanSnapshot plan,
            Long invoiceId, BigDecimal amount, String currency, String invoiceStatus,
            Instant issuedAt, Instant expiresAt, Review review) {}

    private static final String SELECT = """
            SELECT a.id, a.public_ref, a.submitted_at, a.status, a.full_name, a.email, a.phone,
              a.institution_name, a.institution_type, a.account_type, a.expected_students,
              a.expected_teachers, a.message, a.plan_id, a.plan_code, a.plan_name,
              a.plan_price, a.plan_currency, i.id AS invoice_id, i.amount, i.currency,
              i.status AS invoice_status, i.issued_at, i.expires_at,
              a.received_amount, a.payment_method, a.payment_reference, a.payment_received_on, a.payment_notes,
              a.payment_confirmed_at, pu.full_name AS payment_confirmed_by_name, a.reject_reason, a.reject_message,
              a.decided_at, du.full_name AS decided_by_name, a.provisioned_tenant_id,
              (SELECT u.username FROM users u WHERE u.id = COALESCE(
                 (SELECT t.teacher_id FROM teacher_academies t WHERE t.tenant_id = a.provisioned_tenant_id),
                 (SELECT c.owner_user_id FROM centers c WHERE c.tenant_id = a.provisioned_tenant_id))) AS owner_username
            FROM platform_applications a
            LEFT JOIN users pu ON pu.id = a.payment_confirmed_by
            LEFT JOIN users du ON du.id = a.decided_by
            LEFT JOIN platform_application_invoices i ON i.application_id=a.id
            """;
    private static final RowMapper<Row> MAPPER = (r, n) -> new Row(r.getLong("id"), r.getString("public_ref"),
            r.getTimestamp("submitted_at").toInstant(), r.getString("status"), r.getString("full_name"),
            r.getString("email"), r.getString("phone"), r.getString("institution_name"), r.getString("institution_type"),
            r.getString("account_type"), r.getString("expected_students"), r.getString("expected_teachers"),
            r.getString("message"), r.getLong("plan_id"),
            new PlanSnapshot(r.getString("plan_code"), r.getString("plan_name"), r.getBigDecimal("plan_price"), r.getString("plan_currency")),
            r.getObject("invoice_id", Long.class), r.getBigDecimal("amount"), r.getString("currency"),
            r.getString("invoice_status"), instant(r.getTimestamp("issued_at")), instant(r.getTimestamp("expires_at")),
            new Review(r.getBigDecimal("received_amount"), r.getString("payment_method"), r.getString("payment_reference"),
                    r.getObject("payment_received_on", LocalDate.class), r.getString("payment_notes"), r.getString("payment_confirmed_by_name"),
                    instant(r.getTimestamp("payment_confirmed_at")), r.getString("reject_reason"), r.getString("reject_message"),
                    r.getString("decided_by_name"), instant(r.getTimestamp("decided_at")), r.getObject("provisioned_tenant_id", Long.class),
                    r.getString("owner_username")));
    private static Instant instant(Timestamp value) { return value == null ? null : value.toInstant(); }

    public Optional<Row> find(long id) {
        return jdbc.query(SELECT + " WHERE a.id=?", MAPPER, id).stream().findFirst();
    }

    public List<Row> list(String status, String accountType, String query, Position after, int limit) {
        StringBuilder sql = new StringBuilder(SELECT).append(" WHERE TRUE");
        List<Object> args = new ArrayList<>();
        if (status != null) { sql.append(" AND a.status=?"); args.add(status); }
        if (accountType != null) { sql.append(" AND a.account_type=?"); args.add(accountType); }
        if (query != null) {
            String pattern = "%" + query.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
            sql.append(" AND (a.full_name ILIKE ? ESCAPE '!' OR a.email ILIKE ? ESCAPE '!'"
                    + " OR a.phone ILIKE ? ESCAPE '!' OR a.institution_name ILIKE ? ESCAPE '!'"
                    + " OR a.public_ref ILIKE ? ESCAPE '!')");
            for (int i = 0; i < 5; i++) args.add(pattern);
        }
        if (after != null) {
            sql.append(" AND (a.submitted_at, a.id) < (?, ?)");
            args.add(Timestamp.from(after.submittedAt())); args.add(after.id());
        }
        sql.append(" ORDER BY a.submitted_at DESC, a.id DESC LIMIT ?"); args.add(limit);
        return jdbc.query(sql.toString(), MAPPER, args.toArray());
    }

    public List<Event> events(long applicationId, Long afterId, int limit) {
        return jdbc.query("SELECT id,event_type,occurred_at FROM platform_application_events"
                        + " WHERE application_id=? AND id>? ORDER BY id ASC LIMIT ?",
                (r, n) -> new Event(r.getLong("id"), r.getString("event_type"), r.getTimestamp("occurred_at").toInstant()),
                applicationId, afterId == null ? 0L : afterId, limit);
    }
}
