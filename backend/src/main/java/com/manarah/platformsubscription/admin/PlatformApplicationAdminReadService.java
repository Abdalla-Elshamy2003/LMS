package com.manarah.platformsubscription.admin;

import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.platformsubscription.PlatformPlanRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import static com.manarah.platformsubscription.admin.PlatformApplicationAdminDtos.*;
import static com.manarah.platformsubscription.admin.PlatformApplicationAdminReadRepository.*;

@Service
@Transactional(readOnly = true)
public class PlatformApplicationAdminReadService {
    private static final List<String> STATUSES = List.of("SUBMITTED", "PAYMENT_CONFIRMED", "APPROVED", "REJECTED");
    private final PlatformApplicationAdminAuthorization authorization;
    private final PlatformApplicationAdminReadRepository reads;
    private final PlatformPlanRepository plans;
    private final Clock clock;
    @org.springframework.beans.factory.annotation.Autowired
    public PlatformApplicationAdminReadService(PlatformApplicationAdminAuthorization authorization,
            PlatformApplicationAdminReadRepository reads, PlatformPlanRepository plans) {
        this(authorization, reads, plans, Clock.systemUTC());
    }
    PlatformApplicationAdminReadService(PlatformApplicationAdminAuthorization authorization,
            PlatformApplicationAdminReadRepository reads, PlatformPlanRepository plans, Clock clock) {
        this.authorization = authorization; this.reads = reads; this.plans = plans; this.clock = clock;
    }

    public Applications list(UserPrincipal actor, boolean scoped, String status, String accountType,
            String q, Integer size, String cursor) {
        authorization.require(actor, scoped);
        int count = size(size, 20, 50);
        if (status != null && !STATUSES.contains(status)) throw invalid();
        if (accountType != null && !List.of("TEACHER", "CENTER").contains(accountType)) throw invalid();
        if (q != null && q.indexOf('\0') >= 0) throw invalid();
        String query = q == null ? null : q.trim();
        if (query != null && (query.length() < 2 || query.length() > 100)) throw invalid();
        String filterKey = encode(part(status) + part(accountType) + part(query));
        Position after = cursor == null ? null : decode(cursor, filterKey);
        Instant now = clock.instant();
        var found = reads.list(status, accountType, query, after, count + 1);
        var page = found.subList(0, Math.min(count, found.size()));
        String next = found.size() > count ? cursor(page.getLast(), filterKey) : null;
        return new Applications(page.stream().map(row -> item(row, now)).toList(), next, now);
    }

    public Detail detail(UserPrincipal actor, boolean scoped, long id) {
        authorization.require(actor, scoped); positive(id);
        Instant now = clock.instant();
        var row = required(id);
        var plan = plans.findById(row.planId()).orElseThrow(() -> unavailable("APPLICATION_PLAN_UNAVAILABLE"));
        // Catalogue terms are contextual metadata; the sale snapshot always comes from the application.
        String availability = plan.getPricingMode() == null || plan.getCommercialTerms() == null
                ? "LEGACY_INCOMPLETE" : !plan.isPublished() ? "DRAFT"
                : plan.getCommercialTerms().effectiveAt().isAfter(now) ? "NOT_EFFECTIVE" : "PUBLISHED";
        return new Detail(item(row, now), row.message(), row.planId(), plan.getCommercialTerms(), availability,
                approval(row.status()), financial(row.invoiceStatus()), "AVAILABLE",
                row.status().equals("APPROVED") ? "STARTED" : "NOT_STARTED", "NOT_AVAILABLE", false, row.review(), now);
    }

    public Invoice invoice(UserPrincipal actor, boolean scoped, long id) {
        authorization.require(actor, scoped); positive(id);
        Instant now = clock.instant(); var row = required(id); invoiceRequired(row);
        return new Invoice(row.invoiceId(), row.amount(), row.currency(), row.invoiceStatus(), row.issuedAt(),
                row.expiresAt(), !now.isBefore(row.expiresAt()), financial(row.invoiceStatus()), now);
    }

    public Events events(UserPrincipal actor, boolean scoped, long id, Long afterId, Integer size) {
        authorization.require(actor, scoped); positive(id);
        if (afterId != null) positive(afterId);
        int count = size(size, 50, 100);
        Instant now = clock.instant(); required(id);
        var found = reads.events(id, afterId, count + 1);
        var page = found.subList(0, Math.min(count, found.size()));
        return new Events(List.copyOf(page), found.size() > count ? page.getLast().id() : null, now);
    }

    public static String approval(String status) {
        return status.equals("APPROVED") || status.equals("REJECTED") ? status : "PENDING";
    }
    public static String financial(String invoiceStatus) { return "PAID".equals(invoiceStatus) ? "FULLY_CONFIRMED" : "NOT_CONFIRMED"; }

    private Row required(long id) { return reads.find(id).orElseThrow(() -> NotFoundException.of("PlatformApplication", id)); }
    private static void invoiceRequired(Row row) {
        if (row.invoiceId() == null || row.expiresAt() == null || row.issuedAt() == null
                || row.amount() == null || row.currency() == null || row.invoiceStatus() == null)
            throw unavailable("APPLICATION_INVOICE_UNAVAILABLE");
    }
    private static Item item(Row row, Instant now) {
        invoiceRequired(row);
        return new Item(row.id(), row.publicRef(), row.submittedAt(), row.status(), row.name(), row.email(), row.phone(),
                row.institutionName(), row.institutionType(), row.accountType(), row.students(), row.teachers(), row.plan(),
                row.invoiceStatus(), row.expiresAt(), !now.isBefore(row.expiresAt()));
    }
    private static int size(Integer value, int fallback, int maximum) {
        int result = value == null ? fallback : value;
        if (result < 1 || result > maximum) throw invalid();
        return result;
    }
    private static void positive(long id) { if (id <= 0) throw invalid(); }
    private static BadRequestException invalid() { return new BadRequestException("INVALID_ADMIN_APPLICATION_QUERY"); }
    private static ApiException unavailable(String code) { return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, code); }
    private static String part(String value) { return value == null ? "-:" : value.length() + ":" + value; }
    private static String encode(String value) { return Base64.getUrlEncoder().withoutPadding().encodeToString(value.getBytes(StandardCharsets.UTF_8)); }
    private static String cursor(Row row, String filterKey) {
        return encode("1," + row.submittedAt().getEpochSecond() + "," + row.submittedAt().getNano() + "," + row.id() + "," + filterKey);
    }
    private static Position decode(String value, String filterKey) {
        try {
            if (value.length() > 4096) throw invalid();
            String text = new String(Base64.getUrlDecoder().decode(value), StandardCharsets.UTF_8);
            String[] fields = text.split(",", -1);
            if (fields.length != 5 || !fields[0].equals("1") || !fields[4].equals(filterKey) || !encode(text).equals(value)) throw invalid();
            long seconds = Long.parseLong(fields[1]); int nanos = Integer.parseInt(fields[2]); long id = Long.parseLong(fields[3]);
            positive(id);
            if (nanos < 0 || nanos > 999999999 || !fields[1].equals(Long.toString(seconds))
                    || !fields[2].equals(Integer.toString(nanos)) || !fields[3].equals(Long.toString(id))) throw invalid();
            Instant at = Instant.ofEpochSecond(seconds, nanos);
            // Reject positions outside PostgreSQL's timestamp range before executing a query.
            if (at.isBefore(Instant.parse("-4712-01-01T00:00:00Z"))
                    || at.isAfter(Instant.parse("+294276-12-31T23:59:59Z"))) throw invalid();
            return new Position(at, id);
        } catch (IllegalArgumentException | java.time.DateTimeException e) { throw invalid(); }
    }
}
