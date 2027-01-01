package com.manarah.billing;

import com.manarah.subscription.PlanAccess;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;

/**
 * Head office's payment lists and totals, straight from SQL: a page at a time, added up by the database, and never
 * reading the receipt photos (they are stored in the same table and weigh megabytes).
 */
@Component
class PaymentQueries {
    private static final String FROM = """
             FROM payment_submissions p
             LEFT JOIN payment_invoices i ON i.id = p.invoice_id
             LEFT JOIN plan_subscriptions s ON s.id = p.plan_subscription_id
             LEFT JOIN subscription_plans pl ON pl.id = s.plan_id
             LEFT JOIN students st ON st.id = p.student_id
             LEFT JOIN users u ON u.id = st.user_id
             LEFT JOIN users o ON o.id = COALESCE(u.primary_user_id, u.id)
             LEFT JOIN teacher_academies a ON a.tenant_id = p.tenant_id
            """;
    private static final String SELECT = """
            SELECT p.id, p.status, p.method_code, p.amount, p.reference, p.sender, p.receipt_type IS NOT NULL AS has_receipt, p.note,
                   CAST(p.created_at AS timestamptz) AS created, CAST(p.reviewed_at AS timestamptz) AS reviewed, p.plan_subscription_id,
                   p.student_id, st.full_name, o.email, st.phone, a.name AS teacher, pl.year_label, pl.subject,
                   COALESCE(NULLIF(i.months, 0), NULLIF(s.months, 0), pl.months, 0) AS months, s.status AS sub_status, i.number, i.fee_amount,
                   (SELECT COALESCE(pi.number, CAST(d.id AS text)) FROM payment_submissions d LEFT JOIN payment_invoices pi ON pi.id = d.invoice_id
                    WHERE p.reference <> '' AND d.reference = p.reference AND d.method_code = p.method_code AND d.id <> p.id
                      AND d.status <> 'REJECTED' ORDER BY d.id LIMIT 1) AS reused_on
            """;

    private final NamedParameterJdbcTemplate jdbc;

    PaymentQueries(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    record Rows(List<BillingService.SubmissionView> items, long total) {}

    Rows page(Collection<Long> tenants, String status, String search, int page, int size) {
        var args = new MapSqlParameterSource("tenants", tenants);
        StringBuilder where = new StringBuilder(" WHERE p.tenant_id IN (:tenants)");
        if (!status.isEmpty()) { where.append(" AND p.status = :status"); args.addValue("status", status); }
        if (!search.isEmpty()) {
            where.append(" AND (st.full_name ILIKE :q OR o.email ILIKE :q OR st.phone ILIKE :q OR i.number ILIKE :q OR p.reference ILIKE :q OR a.name ILIKE :q)");
            args.addValue("q", "%" + search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%");
        }
        Long total = jdbc.queryForObject("SELECT COUNT(*)" + FROM + where, args, Long.class);
        args.addValue("limit", size).addValue("offset", (long) page * size);
        return new Rows(jdbc.query(SELECT + FROM + where + " ORDER BY p.id DESC LIMIT :limit OFFSET :offset", args, PaymentQueries::row),
                total == null ? 0 : total);
    }

    BillingService.SubmissionView one(Long id) {
        return jdbc.queryForObject(SELECT + FROM + " WHERE p.id = :id", new MapSqlParameterSource("id", id), PaymentQueries::row);
    }

    long waiting(Collection<Long> tenants) {
        Long n = jdbc.queryForObject("SELECT COUNT(*) FROM payment_submissions WHERE tenant_id IN (:tenants) AND status = 'SUBMITTED'",
                new MapSqlParameterSource("tenants", tenants), Long.class);
        return n == null ? 0 : n;
    }

    /** Approved payments per teacher, biggest first. */
    List<BillingService.TeacherTotal> totals(Collection<Long> tenants, Instant monthStart) {
        var args = new MapSqlParameterSource("tenants", tenants).addValue("month", OffsetDateTime.ofInstant(monthStart, ZoneOffset.UTC));
        return jdbc.query("""
                SELECT COALESCE(MAX(a.name), '—') AS teacher, COUNT(*) AS payments, SUM(p.amount) AS total,
                       COALESCE(SUM(p.amount) FILTER (WHERE CAST(p.reviewed_at AS timestamptz) >= :month), 0) AS this_month,
                       COALESCE(SUM(i.fee_amount), 0) AS fees
                FROM payment_submissions p
                LEFT JOIN payment_invoices i ON i.id = p.invoice_id
                LEFT JOIN teacher_academies a ON a.tenant_id = p.tenant_id
                WHERE p.tenant_id IN (:tenants) AND p.status = 'APPROVED' AND p.amount IS NOT NULL
                GROUP BY p.tenant_id ORDER BY total DESC""", args, (rs, n) -> {
            BigDecimal total = rs.getBigDecimal("total"), fees = rs.getBigDecimal("fees");
            return new BillingService.TeacherTotal(rs.getString("teacher"), rs.getLong("payments"), total, rs.getBigDecimal("this_month"),
                    fees, total.subtract(fees));
        });
    }

    private static BillingService.SubmissionView row(ResultSet rs, int n) throws SQLException {
        String year = rs.getString("year_label"), subject = text(rs, "subject");
        return new BillingService.SubmissionView(rs.getLong("id"), rs.getString("status"), rs.getString("method_code"), rs.getBigDecimal("amount"),
                rs.getString("reference"), rs.getString("sender"), rs.getBoolean("has_receipt"), rs.getString("note"), at(rs, "created"),
                at(rs, "reviewed"), rs.getLong("plan_subscription_id"), rs.getLong("student_id"),
                rs.getString("full_name") == null ? "طالب" : rs.getString("full_name"), text(rs, "email"), text(rs, "phone"), text(rs, "teacher"),
                year == null ? "" : PlanAccess.label(year, subject), rs.getInt("months"), text(rs, "sub_status"), text(rs, "number"),
                rs.getBigDecimal("fee_amount"), rs.getString("reused_on"));
    }

    private static String text(ResultSet rs, String column) throws SQLException {
        String v = rs.getString(column);
        return v == null ? "" : v;
    }

    private static Instant at(ResultSet rs, String column) throws SQLException {
        Timestamp t = rs.getTimestamp(column);
        return t == null ? null : t.toInstant();
    }
}
