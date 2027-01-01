package com.manarah.center;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.security.UserPrincipal;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The center's money for a period, teacher by teacher: sessions held, what the students owed and what was collected,
 * the center's cut and what is left for the teacher, plus the books handed over. Also the list of fees still
 * uncollected, so the desk knows who to ask. Each session counts for the teacher who held it, at the percentage agreed
 * that day ({@link CenterSession}), so settled months don't move when either changes.
 */
@Service
public class CenterAccountsService {
    private final CenterScope scope;
    private final CenterTeacherRepository teachers;
    private final CenterQueries queries;

    public CenterAccountsService(CenterScope scope, CenterTeacherRepository teachers, CenterQueries queries) {
        this.scope = scope; this.teachers = teachers; this.queries = queries;
    }

    /** {@code percents}: every percentage the period's sessions were held at; {@code centerPercent}: the teacher's today. */
    public record Line(Long teacherId, String teacherName, String subject, int centerPercent, List<Integer> percents, long sessions,
                       long attendances, BigDecimal due, BigDecimal collected, BigDecimal outstanding, BigDecimal centerShare,
                       BigDecimal teacherShare, long booksDelivered, BigDecimal booksIncome) {}
    public record Unpaid(Long attendanceId, Long studentId, String studentName, String code, String groupName, String teacherName,
                         LocalDate date, BigDecimal amount) {}
    public record Accounts(LocalDate from, LocalDate to, List<Line> teachers, Line generalBooks, Line totals, List<Unpaid> unpaid) {}

    public Accounts accounts(UserPrincipal actor, String fromRaw, String toRaw) {
        Long tenantId = scope.require(actor).getTenantId();
        LocalDate today = CenterDays.today();
        LocalDate from = parse(fromRaw, today.withDayOfMonth(1)), to = parse(toRaw, today);
        if (to.isBefore(from)) throw new BadRequestException("تاريخ البداية لازم يبقى قبل تاريخ النهاية");
        if (from.plusYears(2).isBefore(to)) throw new BadRequestException("اختار فترة أقصاها سنتين");

        Map<Long, List<CenterQueries.Held>> held = queries.held(tenantId, from, to).stream().collect(Collectors.groupingBy(CenterQueries.Held::teacherId));
        List<CenterQueries.Delivered> delivered = queries.delivered(tenantId, from, to);
        List<Line> lines = new ArrayList<>();
        for (CenterTeacher t : teachers.findByTenantIdOrderByName(tenantId)) {
            List<CenterQueries.Held> own = held.getOrDefault(t.getId(), List.of());
            CenterQueries.Delivered books = booksOf(delivered, t.getId());
            if (own.isEmpty() && books.books() == 0 && !t.isActive()) continue;
            lines.add(line(t.getId(), t.getName(), t.getSubject(), t.getCenterPercent(), own, books));
        }
        Line general = line(null, "كتب السنتر العامة", "", 0, List.of(), booksOf(delivered, null));
        return new Accounts(from, to, lines, general, totals(lines, general), queries.unpaid(tenantId, from, to));
    }

    private static CenterQueries.Delivered booksOf(List<CenterQueries.Delivered> all, Long teacherId) {
        return all.stream().filter(d -> Objects.equals(d.teacherId(), teacherId)).findFirst()
                .orElse(new CenterQueries.Delivered(teacherId, 0, BigDecimal.ZERO));
    }

    private static Line line(Long id, String name, String subject, int percent, List<CenterQueries.Held> held, CenterQueries.Delivered books) {
        BigDecimal due = sum(held, CenterQueries.Held::due), collected = sum(held, CenterQueries.Held::collected);
        BigDecimal centerShare = sum(held, h -> h.collected().multiply(BigDecimal.valueOf(h.centerPercent()))
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));
        return new Line(id, name, subject, percent, held.stream().map(CenterQueries.Held::centerPercent).toList(),
                held.stream().mapToLong(CenterQueries.Held::sessions).sum(), held.stream().mapToLong(CenterQueries.Held::attendances).sum(),
                due, collected, due.subtract(collected), centerShare, collected.subtract(centerShare), books.books(), books.income());
    }

    private static Line totals(List<Line> lines, Line general) {
        return new Line(null, "الإجمالي", "", 0, List.of(), lines.stream().mapToLong(Line::sessions).sum(),
                lines.stream().mapToLong(Line::attendances).sum(), sum(lines, Line::due), sum(lines, Line::collected),
                sum(lines, Line::outstanding), sum(lines, Line::centerShare), sum(lines, Line::teacherShare),
                lines.stream().mapToLong(Line::booksDelivered).sum() + general.booksDelivered(),
                sum(lines, Line::booksIncome).add(general.booksIncome()));
    }

    private static <T> BigDecimal sum(List<T> list, Function<T, BigDecimal> amount) {
        return list.stream().map(amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static LocalDate parse(String raw, LocalDate fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        try { return LocalDate.parse(raw.trim()); }
        catch (DateTimeParseException e) { throw new BadRequestException("التاريخ لازم يبقى بالشكل 2026-09-26"); }
    }
}
