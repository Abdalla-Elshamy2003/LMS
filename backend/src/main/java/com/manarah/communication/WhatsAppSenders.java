package com.manarah.communication;

import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Map;

/**
 * Who a WhatsApp number may belong to. Numbers are compared by their last 9 digits, which hides the difference between
 * what was typed (01xxxxxxxxx) and what Meta reports (201xxxxxxxxx); V59 indexes the same expression.
 */
@Repository
class WhatsAppSenders {
    private static final String TAIL = "right(regexp_replace(%s.phone, '[^0-9]', '', 'g'), 9) = :tail AND %<s.phone IS NOT NULL";

    /** {@code userId} is null for a guardian without an account. */
    record Sender(Long tenantId, Long userId, String name) {}

    private final NamedParameterJdbcTemplate jdbc;

    WhatsAppSenders(NamedParameterJdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** Best guess first: a guardian, then a student, then anyone else; within a kind, whoever signed in last. */
    List<Sender> matching(String phone) {
        String digits = phone.replaceAll("[^0-9]", "");
        if (digits.length() < 9) return List.of();
        return jdbc.query("""
                SELECT tenant_id, user_id, name FROM (
                    SELECT 1 AS kind, g.id AS row_id, g.tenant_id, u.id AS user_id, COALESCE(u.full_name, g.full_name) AS name, u.last_login_at
                    FROM guardians g LEFT JOIN users u ON u.id = g.user_id WHERE\s""" + TAIL.formatted("g") + """

                    UNION ALL
                    SELECT 2, s.id, s.tenant_id, u.id, s.full_name, u.last_login_at
                    FROM students s JOIN users u ON u.id = s.user_id WHERE\s""" + TAIL.formatted("s") + """

                    UNION ALL
                    SELECT 3, u.id, u.tenant_id, u.id, u.full_name, u.last_login_at
                    FROM users u WHERE\s""" + TAIL.formatted("u") + """
                ) m ORDER BY kind, user_id IS NULL, last_login_at DESC NULLS LAST, row_id""",
                Map.of("tail", digits.substring(digits.length() - 9)),
                (rs, i) -> new Sender(rs.getLong("tenant_id"), rs.getObject("user_id", Long.class), rs.getString("name")));
    }
}
