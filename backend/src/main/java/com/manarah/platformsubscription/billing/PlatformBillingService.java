package com.manarah.platformsubscription.billing;

import com.manarah.audit.AuditService;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.platformsubscription.PlatformPlan;
import com.manarah.platformsubscription.PlatformPlanCatalogService;
import com.manarah.platformsubscription.PlatformPlanRepository;
import com.manarah.platformsubscription.admin.PlatformApplicationAdminAuthorization;
import com.manarah.platformsubscription.billing.BillingInput.Checked;
import com.manarah.platformsubscription.billing.BillingInput.ConfirmPayment;
import com.manarah.platformsubscription.billing.BillingOwners.Owner;
import com.manarah.platformsubscription.billing.RentalSubscription.Period;
import com.manarah.security.UserPrincipal;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.manarah.platformsubscription.billing.BillingInput.CAIRO;
import static com.manarah.platformsubscription.billing.PlatformBillingDtos.*;

/**
 * The monthly platform rental: what each owner has, what they owe next, the transfers they send and what the platform's
 * administrators decide about them. A payment only ever extends a subscription when an administrator confirms it, and
 * every amount is worked out here, never taken from the request.
 */
@Service
public class PlatformBillingService {
    private static final String LATEST = """
            (SELECT DISTINCT ON (tenant_id) * FROM platform_subscriptions WHERE starts_at <= now()
              ORDER BY tenant_id, starts_at DESC, id DESC)""";

    private final JdbcTemplate jdbc;
    private final PlatformPlanRepository plans;
    private final BillingOwners owners;
    private final PlatformApplicationAdminAuthorization admins;
    private final AuditService audit;

    public PlatformBillingService(JdbcTemplate jdbc, PlatformPlanRepository plans, BillingOwners owners,
                                  PlatformApplicationAdminAuthorization admins, AuditService audit) {
        this.jdbc = jdbc; this.plans = plans; this.owners = owners; this.admins = admins; this.audit = audit;
    }

    // ---- Reading a subscription -------------------------------------------------------------------------------------

    private Map<Long, PlatformPlan> catalogue() {
        return plans.findAll().stream().collect(Collectors.toMap(PlatformPlan::getId, Function.identity()));
    }

    private static RowMapper<RentalSubscription> subscriptions(Map<Long, PlatformPlan> plans) {
        return (r, n) -> {
            PlatformPlan plan = plans.get(r.getLong("plan_id"));
            PlatformPlan next = plans.get(r.getLong("next_plan_id"));
            LocalDate from = r.getObject("next_plan_from", LocalDate.class);
            BigDecimal price = r.getBigDecimal("agreed_price"), nextPrice = r.getBigDecimal("next_agreed_price");
            if (next != null && !LocalDate.now(CAIRO).isBefore(from)) { plan = next; price = nextPrice; next = null; from = null; nextPrice = null; }
            return new RentalSubscription(r.getLong("id"), r.getLong("tenant_id"), r.getString("status"),
                    r.getTimestamp("starts_at").toInstant(), r.getTimestamp("expires_at").toInstant(), r.getObject("anchor_day", Integer.class),
                    r.getString("pause_reason"), plan, price, next, from, nextPrice,
                    plans.get(r.getLong("scheduled_plan_id")), r.getBigDecimal("scheduled_price"));
        };
    }

    /** An approved plan change that has not been paid for yet. */
    private static final String SCHEDULED = "(SELECT target_plan_id FROM platform_plan_changes c WHERE c.tenant_id = s.tenant_id AND c.state = 'SCHEDULED') AS scheduled_plan_id,"
            + " (SELECT agreed_price FROM platform_plan_changes c WHERE c.tenant_id = s.tenant_id AND c.state = 'SCHEDULED') AS scheduled_price";

    private Optional<RentalSubscription> latest(long tenantId) {
        return jdbc.query("SELECT s.*, " + SCHEDULED + " FROM platform_subscriptions s WHERE tenant_id = ? AND starts_at <= now() ORDER BY starts_at DESC, id DESC LIMIT 1",
                subscriptions(catalogue()), tenantId).stream().findFirst();
    }

    private RentalSubscription require(long tenantId) {
        return latest(tenantId).orElseThrow(() -> new ConflictException("مفيش اشتراك مسجل للحساب ده"));
    }

    /** Everything that changes one owner's billing goes one at a time. */
    public void lockOwner(Long tenantId) {
        if (jdbc.queryForList("SELECT id FROM tenants WHERE id = ? FOR UPDATE", Long.class, tenantId).isEmpty()) throw NotFoundException.of("العميل", tenantId);
    }

    public boolean courseManagementLocked(long tenantId) {
        var rows = jdbc.query("SELECT status, expires_at FROM platform_subscriptions WHERE tenant_id = ? AND starts_at <= now()"
                + " ORDER BY starts_at DESC, id DESC LIMIT 1", (r, n) -> !"ACTIVE".equals(r.getString(1)) || !r.getTimestamp(2).toInstant().isAfter(Instant.now()), tenantId);
        return !rows.isEmpty() && rows.get(0);
    }

    // ---- Usage ------------------------------------------------------------------------------------------------------

    private static Long limit(PlatformPlan plan, Function<PlatformPlanCatalogService.Terms, PlatformPlanCatalogService.Limit> which) {
        var terms = plan == null ? null : plan.getCommercialTerms();
        var limit = terms == null ? null : which.apply(terms);
        return limit == null ? null : limit.value();
    }
    private static Long seats(PlatformPlan p) { return limit(p, PlatformPlanCatalogService.Terms::teacherSeats); }
    private static Long students(PlatformPlan p) { return limit(p, PlatformPlanCatalogService.Terms::activeStudents); }

    /** A teacher's own space has the one teacher; a center counts its working teachers. */
    private static final String SEATS_SQL = "(CASE WHEN o.owner_type = 'TEACHER' THEN 1 ELSE (SELECT count(*) FROM center_teachers t WHERE t.tenant_id = o.tenant_id AND t.active) END)";
    /** Everyone with at least one open course, once however many courses they have; a center's students are those on its register. */
    private static final String STUDENTS_SQL = "(CASE WHEN o.owner_type = 'TEACHER' THEN (SELECT count(DISTINCT e.student_id) FROM enrollments e WHERE e.tenant_id = o.tenant_id AND e.status = 'ACTIVE')"
            + " ELSE (SELECT count(*) FROM center_students c WHERE c.tenant_id = o.tenant_id AND c.active) END)";
    private static final String STORAGE_SQL = "((SELECT COALESCE(sum(size_bytes), 0) FROM video_assets v WHERE v.tenant_id = o.tenant_id)"
            + " + (SELECT COALESCE(sum(size_bytes), 0) FROM lesson_materials m WHERE m.tenant_id = o.tenant_id)"
            + " + (SELECT COALESCE(sum(size_bytes), 0) FROM submission_files f WHERE f.tenant_id = o.tenant_id))";

    private record Counts(long seats, long students, long storage) {}

    private Counts counts(long tenantId) {
        return jdbc.queryForObject("SELECT " + SEATS_SQL + "," + STUDENTS_SQL + "," + STORAGE_SQL + " FROM " + BillingOwners.SQL + " o WHERE o.tenant_id = ?",
                (r, n) -> new Counts(r.getLong(1), r.getLong(2), r.getLong(3)), tenantId);
    }

    private static Usage usage(Counts c, PlatformPlan plan, Instant at) {
        return new Usage(new Pair(c.seats(), seats(plan)), new Pair(c.students(), students(plan)),
                new Pair(c.storage(), limit(plan, PlatformPlanCatalogService.Terms::storageBytes)), at);
    }

    /** Null for an owner with no subscription: they have no seat limit. */
    public Pair teacherSeats(long tenantId) {
        return latest(tenantId).map(s -> new Pair(counts(tenantId).seats(), seats(s.plan()))).orElse(null);
    }

    private static UpcomingInvoice quote(RentalSubscription s, long activeStudents) {
        PlatformPlan plan = s.renewalPlan();
        BigDecimal base = s.renewalPrice();
        if (base == null) return null; // sold by quote with no price agreed yet
        Long limit = students(plan);
        long extra = limit == null ? 0 : Math.max(0, activeStudents - limit);
        BigDecimal unit = plan.getCommercialTerms() == null || plan.getCommercialTerms().additionalStudentPrice() == null
                ? BigDecimal.ZERO : plan.getCommercialTerms().additionalStudentPrice();
        BigDecimal charge = unit.multiply(BigDecimal.valueOf(extra));
        Period period = s.nextPeriod(LocalDate.now(CAIRO));
        return new UpcomingInvoice(plan.getPublicKey(), period.start(), period.end(), base, activeStudents, limit, extra, unit, charge, base.add(charge));
    }

    // ---- The owner's own pages --------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public OwnerSubscription mine(UserPrincipal actor, boolean scoped) {
        Owner owner = owners.require(actor, scoped);
        var found = latest(owner.tenantId());
        if (found.isEmpty()) return new OwnerSubscription(null, null, null, "LEGACY", null, null, null, null, null, null, null, null, false, null, null, null);
        RentalSubscription s = found.get();
        String status = s.status(Instant.now());
        boolean ended = !Instant.now().isBefore(s.expiresAt());
        var paid = invoices("i.tenant_id = ? AND i.payment_state = 'VERIFIED'", "ORDER BY i.period_start DESC, i.id DESC", owner.tenantId());
        LocalDate today = LocalDate.now(CAIRO);
        LocalDate periodStart = paid.stream().map(Invoice::periodStart).filter(d -> !d.isAfter(today)).findFirst().orElse(s.startDate());
        LocalDate bonusAt = paid.stream().filter(i -> i.bonusDays() > 0).map(Invoice::periodStart).findFirst().orElse(null);
        Instant lastPaid = paid.stream().map(Invoice::verifiedAt).filter(Objects::nonNull).max(Instant::compareTo).orElse(null);
        return new OwnerSubscription(s.id(), s.plan().getCode(), s.plan().getPublicKey(), status, s.monthlyFee(), s.startDate(), periodStart,
                s.endDate(), s.endDate(), ended ? s.endDate().plusDays(RentalSubscription.GRACE_DAYS) : null, bonusAt, lastPaid,
                RentalSubscription.locked(status), s.pauseReason(), openChange(s), quote(s, counts(owner.tenantId()).students()));
    }

    @Transactional(readOnly = true)
    public Usage myUsage(UserPrincipal actor, boolean scoped) {
        Owner owner = owners.require(actor, scoped);
        return usage(counts(owner.tenantId()), latest(owner.tenantId()).map(RentalSubscription::plan).orElse(null), Instant.now());
    }

    @Transactional(readOnly = true)
    public List<Invoice> myInvoices(UserPrincipal actor, boolean scoped) {
        return invoices("i.tenant_id = ?", "ORDER BY i.id DESC LIMIT 200", owners.require(actor, scoped).tenantId()).stream().map(PlatformBillingService::forOwner).toList();
    }

    @Transactional(readOnly = true)
    public Invoice myInvoice(UserPrincipal actor, boolean scoped, long id) {
        return invoices("i.tenant_id = ? AND i.id = ?", "", owners.require(actor, scoped).tenantId(), id).stream().findFirst()
                .map(PlatformBillingService::forOwner).orElseThrow(() -> NotFoundException.of("الفاتورة", id));
    }

    /** The owner says they transferred the money. Nothing changes until an administrator finds it on the statement. */
    @Transactional
    public Invoice requestRenewal(UserPrincipal actor, boolean scoped, RenewalRequest in) {
        Owner owner = owners.require(actor, scoped);
        if (in == null) throw new BadRequestException("اكتب بيانات التحويل");
        String reference = BillingInput.reference(in.reference()), method = BillingInput.method(in.method());
        BigDecimal claimed = BillingInput.money(in.amount(), "المبلغ المحوّل");
        lockOwner(owner.tenantId());
        RentalSubscription s = require(owner.tenantId());
        if (pendingInvoice(owner.tenantId()) != null) throw new ConflictException("عندك دفعة تحت المراجعة. استنى ردّ فريق دروس عليها.");
        refuseUsedReference(reference, null);
        UpcomingInvoice due = due(s);
        if (claimed.compareTo(due.total()) < 0)
            throw new BadRequestException("المطلوب " + due.total().toPlainString() + " ج.م. حوّل الباقي واكتب المبلغ كله.");
        long id = insertInvoice(s, due, "RENEWAL", null, 0, method, "PENDING_REVIEW", reference, claimed, actor.getId());
        audit.record(actor, "PLATFORM_RENEWAL_SUBMITTED", "PlatformInvoice", id, null, due.total().toPlainString());
        owners.tellPlatform(owner, "دفعة تجديد محتاجة مراجعة", owner.name() + " بعت تحويل " + claimed.toPlainString() + " ج.م لتجديد اشتراك المنصة.", "PlatformInvoice", id);
        return myInvoice(actor, scoped, id);
    }

    private UpcomingInvoice due(RentalSubscription s) {
        UpcomingInvoice due = quote(s, counts(s.tenantId()).students());
        if (due == null) throw new ConflictException("سعر الخطة دي بالاتفاق ولسه ماتحددش. كلّم فريق دروس.");
        return due;
    }

    // ---- Plan changes -----------------------------------------------------------------------------------------------

    private record Change(long id, long tenantId, long fromPlanId, long targetPlanId, BigDecimal agreedPrice, String note, String state,
                          String reason, Instant requestedAt) {}
    private static final RowMapper<Change> CHANGE = (r, n) -> new Change(r.getLong("id"), r.getLong("tenant_id"), r.getLong("from_plan_id"),
            r.getLong("target_plan_id"), r.getBigDecimal("agreed_price"), r.getString("note"), r.getString("state"), r.getString("decision_reason"),
            r.getTimestamp("requested_at").toInstant());

    private Optional<Change> openRow(long tenantId) {
        return jdbc.query("SELECT * FROM platform_plan_changes WHERE tenant_id = ? AND state IN ('PENDING','SCHEDULED')", CHANGE, tenantId).stream().findFirst();
    }
    private PlanChange openChange(RentalSubscription s) { return openRow(s.tenantId()).map(c -> view(c, s, null, catalogue())).orElse(null); }

    private PlanChange view(Change c, RentalSubscription s, Owner owner, Map<Long, PlatformPlan> all) {
        PlatformPlan target = all.get(c.targetPlanId());
        boolean open = "PENDING".equals(c.state()) || "SCHEDULED".equals(c.state());
        BigDecimal price = c.agreedPrice() != null ? c.agreedPrice() : target.getPrice();
        // Nothing is paid on its own for a change: the next renewal invoice is simply for the new plan.
        LocalDate from = !open || s == null ? null : s.nextPeriod(LocalDate.now(CAIRO)).start();
        return new PlanChange(c.id(), owner == null ? null : owner.name(), owner == null ? null : owner.type(), s == null ? null : s.id(),
                all.get(c.fromPlanId()).getPublicKey(), target.getPublicKey(), c.state(), from, open ? price : null, c.note(), c.reason(), c.requestedAt());
    }

    @Transactional(readOnly = true)
    public List<PlanChange> myPlanChanges(UserPrincipal actor, boolean scoped) {
        Owner owner = owners.require(actor, scoped);
        var s = latest(owner.tenantId()).orElse(null);
        var all = catalogue();
        return jdbc.query("SELECT * FROM platform_plan_changes WHERE tenant_id = ? ORDER BY id DESC LIMIT 50", CHANGE, owner.tenantId())
                .stream().map(c -> view(c, s, null, all)).toList();
    }

    @Transactional
    public PlanChange requestPlanChange(UserPrincipal actor, boolean scoped, PlanChangeRequest in) {
        Owner owner = owners.require(actor, scoped);
        PlatformPlan target = target(in == null ? null : in.targetPlanKey(), owner);
        String note = BillingInput.optional(in.note(), 1000, "الملاحظة");
        lockOwner(owner.tenantId());
        RentalSubscription s = require(owner.tenantId());
        if (target.getId().equals(s.renewalPlan().getId())) throw new ConflictException("دي خطتك الحالية");
        if (openRow(owner.tenantId()).isPresent()) throw new ConflictException("عندك طلب تغيير خطة مفتوح. استنى الرد أو الغيه الأول.");
        requireRoom(owner, target);
        Long id = jdbc.queryForObject("INSERT INTO platform_plan_changes (tenant_id, from_plan_id, target_plan_id, note, state, requested_by, requested_at)"
                + " VALUES (?,?,?,?,'PENDING',?,now()) RETURNING id", Long.class, owner.tenantId(), s.plan().getId(), target.getId(), note, actor.getId());
        audit.record(actor, "PLATFORM_PLAN_CHANGE_REQUESTED", "PlatformPlanChange", id, s.plan().getCode(), target.getCode());
        owners.tellPlatform(owner, "طلب تغيير خطة", owner.name() + " طالب ينقل من " + s.plan().getName() + " لـ " + target.getName() + ".", "PlatformPlanChange", id);
        return openChange(s);
    }

    /** No money is tied to a request, so the owner can take it back until the new plan has been paid for. */
    @Transactional
    public void cancelPlanChange(UserPrincipal actor, boolean scoped, long id) {
        Owner owner = owners.require(actor, scoped);
        lockOwner(owner.tenantId());
        Change c = openRow(owner.tenantId()).filter(x -> x.id() == id).orElseThrow(() -> NotFoundException.of("الطلب", id));
        refuseIfPaymentWaits(c);
        decide(c, "CANCELLED", null, null, actor);
        audit.record(actor, "PLATFORM_PLAN_CHANGE_CANCELLED", "PlatformPlanChange", id, c.state(), "CANCELLED");
    }

    /** A renewal already sent was priced on the plan as it stood; the plan cannot move under it. */
    private void refuseIfPaymentWaits(Change c) {
        if ("SCHEDULED".equals(c.state()) && pendingInvoice(c.tenantId()) != null)
            throw new ConflictException("فيه دفعة تحت المراجعة على الخطة الجديدة. استنى قرارها الأول.");
    }

    private void decide(Change c, String state, BigDecimal price, String reason, UserPrincipal actor) {
        jdbc.update("UPDATE platform_plan_changes SET state = ?, agreed_price = COALESCE(?, agreed_price), decision_reason = ?, decided_by = ?, decided_at = now() WHERE id = ?",
                state, price, reason, actor.getId(), c.id());
    }

    private PlatformPlan target(String key, Owner owner) {
        PlatformPlan p = plans.findAll().stream().filter(x -> x.isPublished() && x.getPublicKey() != null && x.getPublicKey().equals(key)).findFirst()
                .orElseThrow(() -> new BadRequestException("اختار خطة من الخطط المتاحة"));
        var terms = p.getCommercialTerms();
        if (terms == null || terms.effectiveAt().isAfter(Instant.now())) throw new ConflictException("الخطة دي لسه مش متاحة");
        if (!terms.eligibleAccountTypes().contains(owner.accountType())) throw new ConflictException("الخطة دي مش لنوع الحساب ده");
        return p;
    }

    private void requireRoom(Owner owner, PlatformPlan target) {
        Long limit = seats(target);
        long used = counts(owner.tenantId()).seats();
        if (limit != null && used > limit)
            throw new ConflictException("خطة " + target.getName() + " لـ " + limit + " مدرس بس، وفيه " + used + " شغالين. وقّف الزيادة الأول.");
    }

    private static BigDecimal agreed(PlatformPlan plan, BigDecimal price) {
        if ("QUOTE".equals(plan.getPricingMode())) return BillingInput.money(price, "السعر الشهري المتفق عليه");
        if (price != null) throw new BadRequestException("سعر الخطة دي ثابت، ماينفعش يتغيّر لعميل واحد");
        return null;
    }

    // ---- Administration: reading ------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<AdminRow> list(UserPrincipal actor, boolean scoped) { admins.require(actor, scoped); return rows(null); }

    @Transactional(readOnly = true)
    public AdminRow one(UserPrincipal actor, boolean scoped, long id) { admins.require(actor, scoped); return row(id); }

    private AdminRow row(long id) { return rows(id).stream().findFirst().orElseThrow(() -> NotFoundException.of("الاشتراك", id)); }

    private List<AdminRow> rows(Long id) {
        var all = catalogue();
        var mapper = subscriptions(all);
        Instant now = Instant.now();
        Map<Long, Change> changes = new HashMap<>();
        jdbc.query("SELECT * FROM platform_plan_changes WHERE state IN ('PENDING','SCHEDULED')", CHANGE).forEach(c -> changes.put(c.tenantId(), c));
        return jdbc.query("SELECT s.*, " + SCHEDULED + ", o.owner_name, o.owner_type, " + SEATS_SQL + " AS seats, " + STUDENTS_SQL + " AS students, "
                        + STORAGE_SQL + " AS storage, (SELECT i.payment_state FROM platform_invoices i WHERE i.tenant_id = s.tenant_id ORDER BY i.id DESC LIMIT 1) AS payment_state,"
                        + " (SELECT i.id FROM platform_invoices i WHERE i.tenant_id = s.tenant_id AND i.payment_state = 'PENDING_REVIEW') AS pending_invoice"
                        + " FROM " + LATEST + " s JOIN " + BillingOwners.SQL + " o ON o.tenant_id = s.tenant_id"
                        + (id == null ? "" : " WHERE s.id = " + id) + " ORDER BY s.expires_at, s.id",
                (r, n) -> {
                    RentalSubscription s = mapper.mapRow(r, n);
                    Counts c = new Counts(r.getLong("seats"), r.getLong("students"), r.getLong("storage"));
                    Owner o = new Owner(s.tenantId(), r.getString("owner_type"), r.getString("owner_name"), null, null);
                    Change change = changes.get(s.tenantId());
                    return new AdminRow(s.id(), s.tenantId(), o.name(), o.type(), s.plan().getPublicKey(), s.status(now), s.monthlyFee(), s.startDate(),
                            s.endDate(), s.endDate(), now.isBefore(s.expiresAt()) ? null : s.endDate().plusDays(RentalSubscription.GRACE_DAYS), s.pauseReason(),
                            usage(c, s.plan(), now), r.getString("payment_state"), r.getObject("pending_invoice", Long.class),
                            change == null ? null : view(change, s, o, all), quote(s, c.students()));
                });
    }

    @Transactional(readOnly = true)
    public AdminSummary summary(UserPrincipal actor, boolean scoped) {
        admins.require(actor, scoped);
        List<AdminRow> rows = rows(null);
        List<AdminRow> paying = rows.stream().filter(r -> !List.of("EXPIRED", "SUSPENDED").contains(r.status())).toList();
        Map<String, Long> perPlan = new LinkedHashMap<>();
        plans.findByPublishedTrueOrderByIdAsc().stream().filter(p -> p.getPublicKey() != null).forEach(p -> perPlan.put(p.getPublicKey(), 0L));
        rows.forEach(r -> perPlan.merge(Objects.toString(r.planKey(), ""), 1L, Long::sum));
        perPlan.remove("");
        Long waiting = jdbc.queryForObject("SELECT (SELECT count(*) FROM platform_applications WHERE status IN ('SUBMITTED','PAYMENT_CONFIRMED'))"
                + " + (SELECT count(*) FROM platform_invoices WHERE payment_state = 'PENDING_REVIEW') + (SELECT count(*) FROM platform_plan_changes WHERE state = 'PENDING')", Long.class);
        return new AdminSummary(rows.stream().filter(r -> List.of("ACTIVE", "EXPIRING_SOON").contains(r.status())).count(), waiting == null ? 0 : waiting,
                rows.stream().filter(r -> "EXPIRING_SOON".equals(r.status())).count(),
                paying.stream().map(AdminRow::monthlyFee).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add), perPlan,
                rows.stream().filter(r -> BillingOwners.TEACHER.equals(r.ownerType())).count(),
                rows.stream().filter(r -> BillingOwners.CENTER.equals(r.ownerType())).count(), owners.withoutSubscription().size());
    }

    @Transactional(readOnly = true)
    public List<LegacyOwner> legacyOwners(UserPrincipal actor, boolean scoped) {
        admins.require(actor, scoped);
        return owners.withoutSubscription().stream().map(o -> new LegacyOwner(o.tenantId(), o.name(), o.type())).toList();
    }

    @Transactional(readOnly = true)
    public List<PlanChange> planChanges(UserPrincipal actor, boolean scoped, String state) {
        admins.require(actor, scoped);
        if (state != null && !List.of("PENDING", "SCHEDULED", "APPROVED", "REJECTED", "CANCELLED").contains(state)) throw new BadRequestException("حالة غير معروفة");
        var all = catalogue();
        return jdbc.query("SELECT * FROM platform_plan_changes WHERE (?::text IS NULL OR state = ?) ORDER BY id DESC LIMIT 200", CHANGE, state, state).stream()
                .map(c -> view(c, latest(c.tenantId()).orElse(null), owners.find(c.tenantId()).orElse(null), all)).toList();
    }

    @Transactional(readOnly = true)
    public InvoicePage invoices(UserPrincipal actor, boolean scoped, Long subscriptionId, String state, String period, String q, Integer page, Integer size) {
        admins.require(actor, scoped);
        int p = page == null ? 0 : Math.max(0, page), count = size == null ? 25 : Math.min(100, Math.max(1, size));
        StringBuilder where = new StringBuilder("TRUE");
        List<Object> args = new ArrayList<>();
        if (subscriptionId != null) { where.append(" AND i.subscription_id = ?"); args.add(subscriptionId); }
        if (state != null && !state.isBlank()) { where.append(" AND i.payment_state = ?"); args.add(state); }
        if (period != null && !period.isBlank()) {
            if (!period.matches("\\d{4}-\\d{2}")) throw new BadRequestException("الفترة غير صحيحة");
            where.append(" AND to_char(i.period_start, 'YYYY-MM') = ?"); args.add(period);
        }
        if (q != null && !q.isBlank()) {
            String like = "%" + q.trim().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
            where.append(" AND (i.number ILIKE ? ESCAPE '!' OR i.reference ILIKE ? ESCAPE '!' OR o.owner_name ILIKE ? ESCAPE '!')");
            for (int i = 0; i < 3; i++) args.add(like);
        }
        Long total = jdbc.queryForObject("SELECT count(*) " + INVOICE_FROM + " WHERE " + where, Long.class, args.toArray());
        List<Object> paged = new ArrayList<>(args); paged.add(count); paged.add((long) p * count);
        return new InvoicePage(invoices(where.toString(), "ORDER BY (i.payment_state = 'PENDING_REVIEW') DESC, i.id DESC LIMIT ? OFFSET ?", paged.toArray()),
                total == null ? 0 : total, p, count,
                jdbc.queryForList("SELECT DISTINCT to_char(period_start, 'YYYY-MM') FROM platform_invoices ORDER BY 1 DESC LIMIT 60", String.class));
    }

    @Transactional(readOnly = true)
    public InvoiceSummary invoiceSummary(UserPrincipal actor, boolean scoped) {
        admins.require(actor, scoped);
        Timestamp month = Timestamp.from(LocalDate.now(CAIRO).withDayOfMonth(1).atStartOfDay(CAIRO).toInstant());
        return jdbc.queryForObject("""
                SELECT COALESCE(sum(total) FILTER (WHERE payment_state = 'VERIFIED' AND verified_at >= ?), 0),
                       COALESCE(sum(total) FILTER (WHERE payment_state = 'PENDING_REVIEW'), 0), count(*) FILTER (WHERE payment_state = 'PENDING_REVIEW'),
                       COALESCE(sum(total) FILTER (WHERE payment_state = 'REJECTED'), 0), count(*) FILTER (WHERE payment_state = 'REJECTED'), count(*)
                FROM platform_invoices""", (r, n) -> new InvoiceSummary(r.getBigDecimal(1), r.getBigDecimal(2), r.getLong(3), r.getBigDecimal(4),
                r.getLong(5), r.getLong(6), Instant.now()), month);
    }

    // ---- Administration: deciding -----------------------------------------------------------------------------------

    /** The transfer was found on the statement: the invoice is paid and the subscription moves on by its month. */
    @Transactional
    public Invoice confirmInvoice(UserPrincipal actor, boolean scoped, long id, ConfirmPayment in) {
        admins.require(actor, scoped);
        Invoice invoice = pending(id);
        Checked paid = BillingInput.confirmation(in, invoice.total());
        refuseUsedReference(paid.reference(), id);
        settle(actor, invoice, paid);
        return invoice(id);
    }

    /** A renewal the owner paid without sending it from their page. */
    @Transactional
    public Invoice recordRenewal(UserPrincipal actor, boolean scoped, long subscriptionId, ConfirmPayment in) {
        admins.require(actor, scoped);
        long tenantId = row(subscriptionId).ownerId();
        lockOwner(tenantId);
        RentalSubscription s = require(tenantId);
        if (pendingInvoice(tenantId) != null) throw new ConflictException("فيه دفعة بعتها العميل تحت المراجعة. أكّدها أو ارفضها الأول.");
        UpcomingInvoice due = due(s);
        Checked paid = BillingInput.confirmation(in, due.total());
        refuseUsedReference(paid.reference(), null);
        long id = insertInvoice(s, due, "RENEWAL", null, 0, paid.method(), "PENDING_REVIEW", paid.reference(), paid.amount(), actor.getId());
        settle(actor, invoice(id), paid);
        return invoice(id);
    }

    private void settle(UserPrincipal actor, Invoice invoice, Checked paid) {
        long tenantId = invoice.owner().id();
        RentalSubscription s = require(tenantId);
        // The period is fixed now: an owner who paid late, or whose grace ran out while this waited, still gets a whole month.
        Period period = s.nextPeriod(LocalDate.now(CAIRO));
        jdbc.update("UPDATE platform_invoices SET payment_state = 'VERIFIED', payment_method = ?, reference = ?, received_amount = ?, received_on = ?, notes = ?,"
                        + " decided_by = ?, verified_at = now(), period_start = ?, period_end = ? WHERE id = ?",
                paid.method(), paid.reference(), paid.amount(), Date.valueOf(paid.receivedOn()), paid.notes(), actor.getId(),
                Date.valueOf(period.start()), Date.valueOf(period.end()), invoice.id());
        boolean runsNow = !period.start().isAfter(LocalDate.now(CAIRO));
        Change change = openRow(tenantId).filter(c -> "SCHEDULED".equals(c.state())
                && Objects.equals(catalogue().get(c.targetPlanId()).getPublicKey(), invoice.planKey())).orElse(null);
        long planId = s.plan().getId(); BigDecimal price = s.agreedPrice();
        Long nextId = s.nextPlan() == null ? null : s.nextPlan().getId(); LocalDate nextFrom = s.nextPlanFrom(); BigDecimal nextPrice = s.nextAgreedPrice();
        if (change != null) {
            if (runsNow) { planId = change.targetPlanId(); price = change.agreedPrice(); nextId = null; nextFrom = null; nextPrice = null; }
            else { nextId = change.targetPlanId(); nextFrom = period.start(); nextPrice = change.agreedPrice(); }
            jdbc.update("UPDATE platform_plan_changes SET state = 'APPROVED', applied_at = now() WHERE id = ?", change.id());
        }
        jdbc.update("UPDATE platform_subscriptions SET expires_at = ?, anchor_day = ?, plan_id = ?, agreed_price = ?, next_plan_id = ?, next_plan_from = ?, next_agreed_price = ?,"
                        + " grace_ends_at = ?, last_notice = NULL WHERE id = ?",
                at(period.end()), period.anchorDay(), planId, price, nextId, nextFrom == null ? null : Date.valueOf(nextFrom), nextPrice,
                at(period.end().plusDays(RentalSubscription.GRACE_DAYS)), s.id());
        audit.record(actor, "PLATFORM_INVOICE_CONFIRMED", "PlatformInvoice", invoice.id(), "PENDING_REVIEW", paid.amount().toPlainString() + "/" + period.end());
        owners.find(tenantId).ifPresent(o -> owners.tell(o, "دفعتك اتأكدت", "اشتراك المنصة اتجدد لحد " + period.end() + ".", "PlatformInvoice", invoice.id()));
    }

    @Transactional
    public Invoice rejectInvoice(UserPrincipal actor, boolean scoped, long id, Reason in) {
        admins.require(actor, scoped);
        String reason = BillingInput.required(in == null ? null : in.reason(), 500, "سبب الرفض");
        Invoice invoice = pending(id);
        jdbc.update("UPDATE platform_invoices SET payment_state = 'REJECTED', rejection_reason = ?, decided_by = ?, rejected_at = now() WHERE id = ?", reason, actor.getId(), id);
        audit.record(actor, "PLATFORM_INVOICE_REJECTED", "PlatformInvoice", id, "PENDING_REVIEW", reason);
        owners.find(invoice.owner().id()).ifPresent(o -> owners.tell(o, "دفعة التجديد اترفضت", "السبب: " + reason + ". صلّحها وابعتها تاني من «اشتراكي».", "PlatformInvoice", id));
        return invoice(id);
    }

    private Invoice pending(long id) {
        Invoice seen = invoice(id);
        lockOwner(seen.owner().id());
        Invoice now = invoice(id);
        if (!"PENDING_REVIEW".equals(now.paymentState())) throw new ConflictException("الدفعة دي اتراجعت قبل كده");
        return now;
    }

    /** An immediate change decided by the platform. It moves no dates and takes no money; the next invoice uses the new plan. */
    @Transactional
    public AdminRow changePlan(UserPrincipal actor, boolean scoped, long id, ChangePlan in) {
        admins.require(actor, scoped);
        Owner owner = owners.get(row(id).ownerId());
        PlatformPlan target = target(in == null ? null : in.planKey(), owner);
        BigDecimal price = agreed(target, in.monthlyPrice());
        lockOwner(owner.tenantId());
        RentalSubscription s = require(owner.tenantId());
        if (target.getId().equals(s.plan().getId()) && s.nextPlan() == null && same(price, s.agreedPrice())) throw new ConflictException("العميل على الخطة دي بالفعل");
        if (pendingInvoice(owner.tenantId()) != null) throw new ConflictException("فيه دفعة تجديد تحت المراجعة. راجعها الأول عشان حسابها على الخطة الحالية.");
        requireRoom(owner, target);
        openRow(owner.tenantId()).ifPresent(c -> decide(c, "CANCELLED", null, "الإدارة غيّرت الخطة", actor));
        jdbc.update("UPDATE platform_subscriptions SET plan_id = ?, agreed_price = ?, next_plan_id = NULL, next_plan_from = NULL, next_agreed_price = NULL WHERE id = ?",
                target.getId(), price, s.id());
        audit.record(actor, "PLATFORM_SUBSCRIPTION_PLAN_CHANGED", "PlatformSubscription", s.id(), s.plan().getCode(), target.getCode() + (price == null ? "" : "/" + price.toPlainString()));
        owners.tell(owner, "خطتك اتغيّرت", "حسابك دلوقتي على خطة " + target.getName() + ".", "PlatformSubscription", s.id());
        return row(s.id());
    }

    private static boolean same(BigDecimal a, BigDecimal b) { return a == null ? b == null : b != null && a.compareTo(b) == 0; }

    @Transactional
    public AdminRow pause(UserPrincipal actor, boolean scoped, long id, Reason in) {
        admins.require(actor, scoped);
        String reason = BillingInput.required(in == null ? null : in.reason(), 500, "سبب الإيقاف");
        Owner owner = owners.get(row(id).ownerId());
        lockOwner(owner.tenantId());
        if (jdbc.update("UPDATE platform_subscriptions SET status = 'SUSPENDED', pause_reason = ? WHERE id = ? AND status = 'ACTIVE'", reason, id) == 0)
            throw new ConflictException("الاشتراك ده موقوف بالفعل");
        audit.record(actor, "PLATFORM_SUBSCRIPTION_PAUSED", "PlatformSubscription", id, "ACTIVE", reason);
        owners.tell(owner, "اشتراك المنصة اتوقف مؤقتاً", "السبب: " + reason + ". طلابك شغالين عادي، وتعديل الكورسات مقفول لحد ما يرجع.", "PlatformSubscription", id);
        return row(id);
    }

    @Transactional
    public AdminRow resume(UserPrincipal actor, boolean scoped, long id) {
        admins.require(actor, scoped);
        Owner owner = owners.get(row(id).ownerId());
        lockOwner(owner.tenantId());
        if (jdbc.update("UPDATE platform_subscriptions SET status = 'ACTIVE', pause_reason = NULL WHERE id = ? AND status = 'SUSPENDED'", id) == 0)
            throw new ConflictException("الاشتراك ده مش موقوف");
        audit.record(actor, "PLATFORM_SUBSCRIPTION_RESUMED", "PlatformSubscription", id, "SUSPENDED", "ACTIVE");
        owners.tell(owner, "اشتراك المنصة رجع", "تقدر تعدّل كورساتك تاني، حسب مدة اشتراكك.", "PlatformSubscription", id);
        return row(id);
    }

    @Transactional
    public PlanChange approvePlanChange(UserPrincipal actor, boolean scoped, long id, PlanDecision in) {
        admins.require(actor, scoped);
        Change c = openForReview(id);
        Owner owner = owners.get(c.tenantId());
        PlatformPlan target = catalogue().get(c.targetPlanId());
        BigDecimal price = agreed(target, in == null ? null : in.monthlyPrice());
        requireRoom(owner, target);
        decide(c, "SCHEDULED", price, null, actor);
        // From here the next invoice asks for the new plan; it takes effect when that invoice is paid and its period begins.
        RentalSubscription s = require(c.tenantId());
        LocalDate from = s.nextPeriod(LocalDate.now(CAIRO)).start();
        audit.record(actor, "PLATFORM_PLAN_CHANGE_APPROVED", "PlatformPlanChange", id, "PENDING", target.getCode() + "/" + from);
        owners.tell(owner, "طلب تغيير الخطة اتقبل", "خطة " + target.getName() + " هتبدأ مع التجديد الجاي " + from + ".", "PlatformPlanChange", id);
        return change(id);
    }

    @Transactional
    public PlanChange rejectPlanChange(UserPrincipal actor, boolean scoped, long id, Reason in) {
        admins.require(actor, scoped);
        String reason = BillingInput.required(in == null ? null : in.reason(), 500, "سبب الرفض");
        Change c = openForReview(id);
        decide(c, "REJECTED", null, reason, actor);
        audit.record(actor, "PLATFORM_PLAN_CHANGE_REJECTED", "PlatformPlanChange", id, "PENDING", reason);
        owners.find(c.tenantId()).ifPresent(o -> owners.tell(o, "طلب تغيير الخطة اترفض", "السبب: " + reason, "PlatformPlanChange", id));
        return change(id);
    }

    private Change openForReview(long id) {
        Change seen = changeRow(id);
        lockOwner(seen.tenantId());
        Change c = changeRow(id);
        if (!"PENDING".equals(c.state())) throw new ConflictException("الطلب ده اتراجع قبل كده");
        return c;
    }
    private Change changeRow(long id) {
        return jdbc.query("SELECT * FROM platform_plan_changes WHERE id = ?", CHANGE, id).stream().findFirst().orElseThrow(() -> NotFoundException.of("الطلب", id));
    }
    private PlanChange change(long id) {
        Change c = changeRow(id);
        return view(c, latest(c.tenantId()).orElse(null), owners.find(c.tenantId()).orElse(null), catalogue());
    }

    // ---- First payments ---------------------------------------------------------------------------------------------

    /** Puts an owner from before the plans on one, once their first transfer is confirmed. */
    @Transactional
    public AdminRow start(UserPrincipal actor, boolean scoped, StartSubscription in) {
        admins.require(actor, scoped);
        if (in == null || in.ownerId() == null) throw new BadRequestException("اختار العميل");
        Owner owner = owners.get(in.ownerId());
        PlatformPlan plan = target(in.planKey(), owner);
        BigDecimal price = agreed(plan, in.monthlyPrice());
        lockOwner(owner.tenantId());
        if (jdbc.queryForObject("SELECT count(*) FROM platform_subscriptions WHERE tenant_id = ?", Long.class, owner.tenantId()) > 0)
            throw new ConflictException("العميل ده عنده اشتراك بالفعل");
        requireRoom(owner, plan);
        BigDecimal total = price != null ? price : plan.getPrice();
        Checked paid = BillingInput.confirmation(in.payment(), total);
        refuseUsedReference(paid.reference(), null);
        long id = activate(actor, owner.tenantId(), plan, price, total, paid,
                jdbc.queryForObject("SELECT now()", Timestamp.class).toInstant(), null); // the clock every read here compares with
        owners.tell(owner, "اشتراكك في المنصة بدأ", "حسابك دلوقتي على خطة " + plan.getName() + ".", "PlatformSubscription", id);
        return row(id);
    }

    /**
     * Opens the subscription a first confirmed payment bought: a calendar month from the day it was confirmed, plus the 14
     * gift days. The caller has checked who is asking and holds the owner or the application.
     */
    public long activate(UserPrincipal actor, long tenantId, PlatformPlan plan, BigDecimal agreedPrice, BigDecimal total, Checked paid,
                         Instant confirmedAt, Long applicationId) {
        Period period = RentalSubscription.firstPeriod(LocalDate.ofInstant(confirmedAt, CAIRO), true);
        Long id = jdbc.queryForObject("INSERT INTO platform_subscriptions (tenant_id, plan_id, status, starts_at, expires_at, grace_ends_at, anchor_day, agreed_price)"
                        + " VALUES (?,?,'ACTIVE',?,?,?,?,?) RETURNING id", Long.class, tenantId, plan.getId(), Timestamp.from(confirmedAt), at(period.end()),
                at(period.end().plusDays(RentalSubscription.GRACE_DAYS)), period.anchorDay(), agreedPrice);
        RentalSubscription s = new RentalSubscription(id, tenantId, "ACTIVE", confirmedAt, at(period.end()).toInstant(), period.anchorDay(), null, plan, agreedPrice, null, null, null, null, null);
        UpcomingInvoice due = new UpcomingInvoice(plan.getPublicKey(), period.start(), period.end(), total, 0, null, 0, BigDecimal.ZERO, BigDecimal.ZERO, total);
        long invoice = insertInvoice(s, due, "FIRST_PAYMENT", applicationId, RentalSubscription.BONUS_DAYS, paid.method(), "VERIFIED", paid.reference(), paid.amount(), actor.getId());
        jdbc.update("UPDATE platform_invoices SET received_amount = ?, received_on = ?, notes = ?, decided_by = ?, submitted_at = ?, verified_at = ? WHERE id = ?", paid.amount(),
                Date.valueOf(paid.receivedOn()), paid.notes(), actor.getId(), Timestamp.from(confirmedAt), Timestamp.from(confirmedAt), invoice);
        audit.record(actor, "PLATFORM_SUBSCRIPTION_STARTED", "PlatformSubscription", id, null, plan.getCode() + "/" + period.end());
        return id;
    }

    /** One transfer pays for one thing: an application, or one invoice. */
    public void refuseUsedReference(String reference, Long exceptInvoice) {
        Long used = jdbc.queryForObject("SELECT (SELECT count(*) FROM platform_invoices WHERE lower(reference) = lower(?) AND payment_state <> 'REJECTED' AND id <> ?)"
                + " + (SELECT count(*) FROM platform_applications WHERE lower(payment_reference) = lower(?) AND status IN ('PAYMENT_CONFIRMED'))", Long.class,
                reference, exceptInvoice == null ? -1L : exceptInvoice, reference);
        if (used != null && used > 0) throw new ConflictException("رقم العملية ده متسجل قبل كده على دفعة تانية");
    }

    // ---- Notices ----------------------------------------------------------------------------------------------------

    /** Tells each owner once when a period is about to end, when the grace days begin and when they are over; applies plans whose day has come. */
    @Transactional
    public int sendNotices() {
        jdbc.update("UPDATE platform_subscriptions SET plan_id = next_plan_id, agreed_price = next_agreed_price, next_plan_id = NULL, next_plan_from = NULL, next_agreed_price = NULL"
                + " WHERE next_plan_from <= ?", Date.valueOf(LocalDate.now(CAIRO)));
        int sent = 0;
        for (AdminRow r : rows(null)) {
            if (!List.of("EXPIRING_SOON", "GRACE", "EXPIRED").contains(r.status())) continue;
            String mark = r.status() + ":" + r.currentPeriodEnd();
            if (jdbc.update("UPDATE platform_subscriptions SET last_notice = ? WHERE id = ? AND last_notice IS DISTINCT FROM ?", mark, r.id(), mark) == 0) continue;
            String body = switch (r.status()) {
                case "EXPIRING_SOON" -> "اشتراك المنصة هينتهي يوم " + r.currentPeriodEnd() + ". جدّد من «اشتراكي» عشان تعديل الكورسات يفضل مفتوح.";
                case "GRACE" -> "اشتراكك انتهى، ومعاك لحد " + r.graceEndsAt() + " تجدّد من غير ما تخسر أيام. تعديل الكورسات مقفول، وطلابك شغالين عادي.";
                default -> "فترة السماح انتهت. طلابك وكورساتك موجودين زي ما هم، وتعديل الكورسات هيرجع أول ما تجدّد.";
            };
            owners.find(r.ownerId()).ifPresent(o -> owners.tell(o, "اشتراك المنصة", body, "PlatformSubscription", r.id()));
            sent++;
        }
        return sent;
    }

    // ---- Invoices ---------------------------------------------------------------------------------------------------

    private static Timestamp at(LocalDate day) { return Timestamp.from(day.atStartOfDay(CAIRO).toInstant()); }

    private Long pendingInvoice(long tenantId) {
        return jdbc.queryForList("SELECT id FROM platform_invoices WHERE tenant_id = ? AND payment_state = 'PENDING_REVIEW'", Long.class, tenantId).stream().findFirst().orElse(null);
    }

    private long insertInvoice(RentalSubscription s, UpcomingInvoice due, String kind, Long applicationId, int bonusDays, String method, String state,
                               String reference, BigDecimal claimed, Long actorId) {
        PlatformPlan plan = "FIRST_PAYMENT".equals(kind) ? s.plan() : s.renewalPlan();
        try {
            return jdbc.queryForObject("INSERT INTO platform_invoices (number, tenant_id, subscription_id, application_id, kind, plan_id, period_start, period_end, base_amount, active_students,"
                            + " extra_students, extra_student_price, extra_students_charge, total, bonus_days, payment_method, payment_state, reference, claimed_amount, submitted_by, submitted_at)"
                            + " VALUES ('INV-' || ? || '-' || lpad(nextval('platform_invoice_number_seq')::text, 4, '0'),?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,now()) RETURNING id", Long.class,
                    String.valueOf(LocalDate.now(CAIRO).getYear()), s.tenantId(), s.id(), applicationId, kind, plan.getId(), Date.valueOf(due.periodStart()), Date.valueOf(due.periodEnd()),
                    due.baseAmount(), due.activeStudents(), due.extraStudents(), due.extraStudentPrice(), due.extraStudentsCharge(), due.total(), bonusDays, method, state, reference, claimed, actorId);
        } catch (DuplicateKeyException e) {
            throw new ConflictException("الدفعة دي متسجلة قبل كده");
        }
    }

    private static final String INVOICE_FROM = "FROM platform_invoices i JOIN platform_plans p ON p.id = i.plan_id LEFT JOIN " + BillingOwners.SQL + " o ON o.tenant_id = i.tenant_id";

    private Invoice invoice(long id) { return invoices("i.id = ?", "", id).stream().findFirst().orElseThrow(() -> NotFoundException.of("الفاتورة", id)); }

    private List<Invoice> invoices(String where, String tail, Object... args) {
        return jdbc.query("SELECT i.*, p.public_key, o.owner_name, o.owner_type " + INVOICE_FROM + " WHERE " + where + " " + tail, (r, n) -> new Invoice(
                r.getLong("id"), r.getString("number"), r.getString("kind"), r.getObject("period_start", LocalDate.class), r.getObject("period_end", LocalDate.class),
                r.getString("public_key"), r.getBigDecimal("base_amount"), r.getInt("extra_students"), r.getBigDecimal("extra_student_price"),
                r.getBigDecimal("extra_students_charge"), r.getBigDecimal("total"), r.getInt("bonus_days"), r.getString("payment_method"), r.getString("payment_state"),
                r.getString("reference"), r.getBigDecimal("claimed_amount"), r.getBigDecimal("received_amount"), r.getObject("received_on", LocalDate.class),
                r.getTimestamp("submitted_at").toInstant(), r.getTimestamp("verified_at") == null ? null : r.getTimestamp("verified_at").toInstant(), r.getString("rejection_reason"),
                r.getLong("subscription_id"), new InvoiceOwner(r.getLong("tenant_id"), r.getString("owner_name"), r.getString("owner_type"))), args);
    }

    private static Invoice forOwner(Invoice i) {
        return new Invoice(i.id(), i.number(), i.kind(), i.periodStart(), i.periodEnd(), i.planKey(), i.baseAmount(), i.extraStudents(), i.extraStudentPrice(), i.extraStudentsCharge(),
                i.total(), i.bonusDays(), i.paymentMethod(), i.paymentState(), i.reference(), i.claimedAmount(), null, null, i.submittedAt(), i.verifiedAt(), i.rejectionReason(), null, null);
    }
}
