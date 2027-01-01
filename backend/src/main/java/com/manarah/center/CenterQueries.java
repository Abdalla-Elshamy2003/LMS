package com.manarah.center;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The center's totals, added up by the database: a busy center has tens of thousands of attendance rows. */
@Component
class CenterQueries {
    private final JdbcTemplate jdbc;

    CenterQueries(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    /** One teacher's sessions in a period that were held at the same center percentage. */
    record Held(Long teacherId, int centerPercent, long sessions, long attendances, BigDecimal due, BigDecimal collected) {}

    List<Held> held(Long tenantId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                SELECT s.teacher_id, s.center_percent, COUNT(DISTINCT s.id) AS sessions, COUNT(a.id) AS attendances,
                       COALESCE(SUM(a.amount), 0) AS due, COALESCE(SUM(a.amount) FILTER (WHERE a.paid), 0) AS collected
                FROM center_sessions s LEFT JOIN center_attendance a ON a.session_id = s.id
                WHERE s.tenant_id = ? AND s.session_date BETWEEN ? AND ?
                GROUP BY s.teacher_id, s.center_percent ORDER BY s.teacher_id, s.center_percent""",
                (rs, n) -> new Held(rs.getLong("teacher_id"), rs.getInt("center_percent"), rs.getLong("sessions"), rs.getLong("attendances"),
                        rs.getBigDecimal("due"), rs.getBigDecimal("collected")), tenantId, from.toString(), to.toString());
    }

    List<CenterAccountsService.Unpaid> unpaid(Long tenantId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                SELECT a.id, a.student_id, st.name, st.code, g.name AS group_name, t.name AS teacher_name, s.session_date, a.amount
                FROM center_attendance a
                JOIN center_sessions s ON s.id = a.session_id
                JOIN center_students st ON st.id = a.student_id
                JOIN center_groups g ON g.id = s.group_id
                JOIN center_teachers t ON t.id = s.teacher_id
                WHERE s.tenant_id = ? AND s.session_date BETWEEN ? AND ? AND NOT a.paid AND a.amount > 0
                ORDER BY s.session_date DESC, st.name""",
                (rs, n) -> new CenterAccountsService.Unpaid(rs.getLong("id"), rs.getLong("student_id"), rs.getString("name"), rs.getString("code"),
                        rs.getString("group_name"), rs.getString("teacher_name"), LocalDate.parse(rs.getString("session_date")),
                        rs.getBigDecimal("amount")), tenantId, from.toString(), to.toString());
    }

    /** What one day's sessions took in, by group. */
    record Day(Long groupId, long present, BigDecimal collected, BigDecimal outstanding) {}

    Map<Long, Day> day(Long tenantId, LocalDate date) {
        Map<Long, Day> out = new HashMap<>();
        jdbc.query("""
                SELECT s.group_id, COUNT(a.id) AS present, COALESCE(SUM(a.amount) FILTER (WHERE a.paid), 0) AS collected,
                       COALESCE(SUM(a.amount) FILTER (WHERE NOT a.paid), 0) AS outstanding
                FROM center_sessions s LEFT JOIN center_attendance a ON a.session_id = s.id
                WHERE s.tenant_id = ? AND s.session_date = ? GROUP BY s.group_id""",
                rs -> { out.put(rs.getLong("group_id"), new Day(rs.getLong("group_id"), rs.getLong("present"), rs.getBigDecimal("collected"),
                        rs.getBigDecimal("outstanding"))); }, tenantId, date.toString());
        return out;
    }

    Map<Long, Long> activeStudentsPerGroup(Long tenantId) {
        Map<Long, Long> out = new HashMap<>();
        jdbc.query("SELECT group_id, COUNT(*) AS n FROM center_students WHERE tenant_id = ? AND active GROUP BY group_id",
                rs -> { out.put(rs.getLong("group_id"), rs.getLong("n")); }, tenantId);
        return out;
    }

    /** Copies of a book spoken for. */
    record Copies(long reserved, long delivered) {
        static final Copies NONE = new Copies(0, 0);
    }

    Map<Long, Copies> copies(Long tenantId) {
        Map<Long, Copies> out = new HashMap<>();
        jdbc.query("""
                SELECT book_id, COUNT(*) FILTER (WHERE status = 'RESERVED') AS reserved, COUNT(*) FILTER (WHERE status = 'DELIVERED') AS delivered
                FROM center_book_reservations WHERE tenant_id = ? GROUP BY book_id""",
                rs -> { out.put(rs.getLong("book_id"), new Copies(rs.getLong("reserved"), rs.getLong("delivered"))); }, tenantId);
        return out;
    }

    /** Books handed over in a period (Cairo days): how many and for how much, by the book's teacher (null: the center's own books). */
    record Delivered(Long teacherId, long books, BigDecimal income) {}

    List<Delivered> delivered(Long tenantId, LocalDate from, LocalDate to) {
        return jdbc.query("""
                SELECT b.teacher_id, COUNT(*) AS books, COALESCE(SUM(r.price), 0) AS income
                FROM center_book_reservations r JOIN center_books b ON b.id = r.book_id
                WHERE r.tenant_id = ? AND r.status = 'DELIVERED'
                  AND CAST(timezone('Africa/Cairo', CAST(r.delivered_at AS timestamptz)) AS date) BETWEEN CAST(? AS date) AND CAST(? AS date)
                GROUP BY b.teacher_id""",
                (rs, n) -> new Delivered(rs.getObject("teacher_id", Long.class), rs.getLong("books"), rs.getBigDecimal("income")),
                tenantId, from.toString(), to.toString());
    }
}
