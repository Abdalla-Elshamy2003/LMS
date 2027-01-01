package com.manarah.platformsubscription.billing;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.manarah.audit.AuditService;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.platformsubscription.admin.PlatformApplicationAdminAuthorization;
import com.manarah.platformsubscription.billing.BillingOwners.Owner;
import com.manarah.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

import static com.manarah.platformsubscription.billing.BillingInput.CAIRO;

/**
 * The owners' share of the money students paid into the platform's own accounts: courses bought by card, and plan
 * invoices paid to head office's wallet, InstaPay or Fawry. 70% of the net is the owner's and 30% the platform's.
 * Money a teacher takes directly (cash, their own wallet, codes) never passed through the platform and is not here.
 * Sales are read from the payments themselves; payouts and corrections are the only things stored.
 */
@Service
public class SettlementService {
    private static final BigDecimal OWNER_PERCENT = new BigDecimal(70), HUNDRED = new BigDecimal(100);

    /**
     * Every line that makes up an owner's net. A refund gives back what its sale had added, and belongs to the same
     * holding period, so a refunded sale never becomes available. Parameters: fee %, fee %, tax % (see {@link #args}).
     */
    private static final String LINES = """
            WITH sales AS (
              SELECT 'C' || o.id AS id, o.tenant_id, o.paid_at::timestamptz AS at, o.amount AS gross, round(o.amount * ?::numeric / 100, 2) AS fee,
                     CASE WHEN o.status = 'REFUNDED' THEN COALESCE(o.refunded_at, o.paid_at::timestamptz) END AS refunded_at, c.title AS description
                FROM course_purchase_orders o JOIN courses c ON c.id = o.course_id
               WHERE o.status IN ('PAID','REFUNDED') AND o.amount > 0 AND o.paid_at IS NOT NULL
                 AND COALESCE(o.payment_method, '') <> 'FREE' AND COALESCE(o.provider_reference, '') NOT LIKE 'SANDBOX-%'
              UNION ALL
              SELECT 'I' || i.id, i.tenant_id, i.paid_at, i.total, i.fee_amount, NULL, i.description
                FROM payment_invoices i WHERE i.status = 'PAID' AND i.paid_at IS NOT NULL AND i.total > 0
              UNION ALL
              SELECT 'S' || s.id, s.tenant_id, s.reviewed_at::timestamptz, s.amount, 0, NULL, 'اشتراك'
                FROM payment_submissions s WHERE s.status = 'APPROVED' AND s.invoice_id IS NULL AND s.amount > 0 AND s.reviewed_at IS NOT NULL
            ), taxed AS (SELECT *, round(gross * ?::numeric / 100, 2) AS tax FROM sales),
            lines AS (
              SELECT id, tenant_id, 'SALE' AS kind, at, gross, fee, tax, 0::numeric AS deduction, at AS held_from, description FROM taxed
              UNION ALL
              SELECT 'R' || id, tenant_id, 'REFUND', refunded_at, 0, 0, 0, gross - fee - tax, at, description FROM taxed WHERE refunded_at IS NOT NULL
              UNION ALL
              SELECT 'A' || a.id, a.tenant_id, a.kind, a.created_at, 0, 0, 0, a.amount, '-infinity'::timestamptz, a.description FROM settlement_adjustments a)
            """;
    private static final String MONTH = "to_char(l.at AT TIME ZONE 'Africa/Cairo', 'YYYY-MM')";

    private final JdbcTemplate jdbc;
    private final BillingOwners owners;
    private final PlatformApplicationAdminAuthorization admins;
    private final AuditService audit;
    private final BigDecimal cardFee, tax;
    private final int holdDays;

    public SettlementService(JdbcTemplate jdbc, BillingOwners owners, PlatformApplicationAdminAuthorization admins, AuditService audit,
                             @Value("${manarah.settlements.card-fee-percent:0}") BigDecimal cardFee,
                             @Value("${manarah.settlements.tax-percent:0}") BigDecimal tax,
                             @Value("${manarah.settlements.hold-days:14}") int holdDays) {
        if (cardFee.signum() < 0 || tax.signum() < 0 || cardFee.add(tax).compareTo(HUNDRED) >= 0 || holdDays < 0)
            throw new IllegalArgumentException("manarah.settlements: fee, tax and hold-days must be sensible");
        this.jdbc = jdbc; this.owners = owners; this.admins = admins; this.audit = audit;
        this.cardFee = cardFee; this.tax = tax; this.holdDays = holdDays;
    }

    /** The balance always covers everything so far; {@code ownerShare} in it is the share it is made of. */
    public record Balance(BigDecimal ownerShare, BigDecimal paid, BigDecimal available, BigDecimal held, BigDecimal outstanding, BigDecimal requested) {}
    public record Summary(String period, List<String> periods, BigDecimal grossCollections, BigDecimal paymentFees, BigDecimal taxes,
                          BigDecimal refundsAndAdjustments, BigDecimal eligibleNet, BigDecimal platformPercent, BigDecimal ownerPercent,
                          BigDecimal platformShare, BigDecimal ownerShare, long eligibleSalesCount, int holdDays, Balance balance, Instant asOf) {}
    /** One line of the net. It names the course or the plan, never the student. */
    public record Line(String id, String kind, Instant occurredAt, BigDecimal amount, String description) {}
    public record Payout(long id, String number, String period, BigDecimal amount, boolean partial, String status, String method, String reference,
                         LocalDate transferredAt, String note, Instant createdAt, Long ownerId, String ownerName) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OwnerRow(long ownerId, String ownerName, String ownerType, String payoutAccount, BigDecimal eligibleNet, Balance balance, Payout openRequest) {}
    public record AdminView(List<OwnerRow> items, BigDecimal eligibleNet, BigDecimal platformShare, BigDecimal ownerShare, BigDecimal paid,
                            BigDecimal outstanding, long openRequests, int holdDays, Instant asOf) {}
    public record RecordPayout(Long ownerId, BigDecimal amount, String method, String reference, LocalDate transferredOn, String note, String idempotencyKey) {}
    public record Transfer(String method, String reference, LocalDate transferredOn) {}
    public record Adjustment(Long ownerId, String kind, BigDecimal amount, String description, String idempotencyKey) {}

    private record Totals(BigDecimal gross, BigDecimal fees, BigDecimal tax, BigDecimal deductions, long sales) {
        BigDecimal net() { return gross.subtract(fees).subtract(tax).subtract(deductions); }
    }
    private record Money(BigDecimal net, BigDecimal matured) {}

    private static BigDecimal share(BigDecimal net) { return net.multiply(OWNER_PERCENT).divide(HUNDRED, 2, RoundingMode.HALF_UP); }

    private Object[] args(Object... more) {
        Object[] all = new Object[2 + more.length];
        all[0] = cardFee; all[1] = tax;
        System.arraycopy(more, 0, all, 2, more.length);
        return all;
    }

    // ---- The owner's pages ------------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public Summary summary(UserPrincipal actor, boolean scoped, String period) { return summary(owners.require(actor, scoped).tenantId(), period(period)); }

    private Summary summary(long tenantId, String period) {
        Totals t = jdbc.queryForObject(LINES + "SELECT COALESCE(sum(gross), 0), COALESCE(sum(fee), 0), COALESCE(sum(tax), 0), COALESCE(sum(deduction), 0), count(*) FILTER (WHERE kind = 'SALE')"
                        + " FROM lines l WHERE l.tenant_id = ? AND (?::text IS NULL OR " + MONTH + " = ?)",
                (r, n) -> new Totals(r.getBigDecimal(1), r.getBigDecimal(2), r.getBigDecimal(3), r.getBigDecimal(4), r.getLong(5)), args(tenantId, period, period));
        BigDecimal net = t.net(), owner = share(net);
        List<String> periods = jdbc.queryForList(LINES + "SELECT DISTINCT " + MONTH + " FROM lines l WHERE l.tenant_id = ? ORDER BY 1 DESC LIMIT 60", String.class, args(tenantId));
        return new Summary(period, periods, t.gross(), t.fees(), t.tax(), t.deductions(), net, HUNDRED.subtract(OWNER_PERCENT), OWNER_PERCENT,
                net.subtract(owner), owner, t.sales(), holdDays, balance(tenantId), Instant.now());
    }

    private Balance balance(long tenantId) {
        Money m = jdbc.queryForObject(LINES + "SELECT COALESCE(sum(gross - fee - tax - deduction), 0),"
                        + " COALESCE(sum(gross - fee - tax - deduction) FILTER (WHERE held_from <= now() - make_interval(days => ?)), 0) FROM lines WHERE tenant_id = ?",
                (r, n) -> new Money(r.getBigDecimal(1), r.getBigDecimal(2)), args(holdDays, tenantId));
        return jdbc.queryForObject("SELECT COALESCE(sum(amount) FILTER (WHERE status IN ('TRANSFERRED','RECONCILED')), 0), COALESCE(sum(amount) FILTER (WHERE status IN ('REQUESTED','DISPUTED')), 0)"
                + " FROM settlement_payouts WHERE tenant_id = ?", (r, n) -> balance(m, r.getBigDecimal(1), r.getBigDecimal(2)), tenantId);
    }

    /** Held = still inside the refund window, or already asked for. What was paid and given back since leaves the balance below zero until new sales cover it. */
    private static Balance balance(Money m, BigDecimal paid, BigDecimal requested) {
        BigDecimal all = share(m.net()), available = share(m.matured()).subtract(paid).subtract(requested);
        BigDecimal outstanding = all.subtract(paid);
        return new Balance(all, paid, available, outstanding.subtract(available), outstanding, requested);
    }

    @Transactional(readOnly = true)
    public List<Line> lines(UserPrincipal actor, boolean scoped, String period, boolean adjustmentsOnly) {
        String month = period(period);
        return jdbc.query(LINES + "SELECT id, kind, at, CASE WHEN kind = 'SALE' THEN gross ELSE deduction END AS amount, description FROM lines l WHERE l.tenant_id = ?"
                        + " AND (?::text IS NULL OR " + MONTH + " = ?) AND (? = FALSE OR kind <> 'SALE') ORDER BY at DESC, id DESC LIMIT 200",
                (r, n) -> new Line(r.getString(1), r.getString(2), r.getTimestamp(3).toInstant(), r.getBigDecimal(4), r.getString(5)),
                args(owners.require(actor, scoped).tenantId(), month, month, adjustmentsOnly));
    }

    private static String period(String raw) {
        if (raw == null || raw.isBlank()) return null;
        if (!raw.matches("\\d{4}-(0[1-9]|1[0-2])")) throw new BadRequestException("الفترة غير صحيحة");
        return raw;
    }

    private static final String PAYOUTS = "SELECT p.*, o.owner_name FROM settlement_payouts p LEFT JOIN " + BillingOwners.SQL + " o ON o.tenant_id = p.tenant_id ";
    private static final RowMapper<Payout> PAYOUT = (r, n) -> new Payout(r.getLong("id"), r.getString("number"), r.getString("period"), r.getBigDecimal("amount"),
            r.getBoolean("partial"), r.getString("status"), r.getString("method"), r.getString("reference"), r.getObject("transferred_on", LocalDate.class),
            r.getString("note"), r.getTimestamp("created_at").toInstant(), r.getLong("tenant_id"), r.getString("owner_name"));

    @Transactional(readOnly = true)
    public List<Payout> payouts(UserPrincipal actor, boolean scoped) {
        return jdbc.query(PAYOUTS + "WHERE p.tenant_id = ? ORDER BY p.id DESC LIMIT 200", PAYOUT, owners.require(actor, scoped).tenantId());
    }

    /** Asks for everything available now. The platform's administrators make the transfer. */
    @Transactional
    public Payout request(UserPrincipal actor, boolean scoped) {
        Owner owner = owners.require(actor, scoped);
        lock(owner.tenantId());
        if (jdbc.queryForObject("SELECT count(*) FROM settlement_payouts WHERE tenant_id = ? AND status = 'REQUESTED'", Long.class, owner.tenantId()) > 0)
            throw new ConflictException("عندك طلب تسوية مفتوح. استنى تحويله الأول.");
        BigDecimal available = balance(owner.tenantId()).available();
        if (available.signum() <= 0) throw new ConflictException("مفيش رصيد متاح للسحب دلوقتي");
        long id = insert(owner, available, false, "REQUESTED", null, null, null, null, null, actor);
        audit.record(actor, "SETTLEMENT_REQUESTED", "SettlementPayout", id, null, available.toPlainString());
        owners.tellPlatform(owner, "طلب تسوية جديد", owner.name() + " طالب تحويل " + available.toPlainString() + " ج.م من مبيعاته.", "SettlementPayout", id);
        return payout(id);
    }

    // ---- Administration ---------------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    public AdminView overview(UserPrincipal actor, boolean scoped) {
        admins.require(actor, scoped);
        var requests = new java.util.HashMap<Long, Payout>();
        jdbc.query(PAYOUTS + "WHERE p.status = 'REQUESTED'", PAYOUT).forEach(p -> requests.put(p.ownerId(), p));
        List<OwnerRow> rows = jdbc.query(LINES + """
                , net AS (SELECT tenant_id, sum(gross - fee - tax - deduction) AS net,
                                 COALESCE(sum(gross - fee - tax - deduction) FILTER (WHERE held_from <= now() - make_interval(days => ?)), 0) AS matured FROM lines GROUP BY tenant_id),
                  out AS (SELECT tenant_id, COALESCE(sum(amount) FILTER (WHERE status IN ('TRANSFERRED','RECONCILED')), 0) AS paid,
                                 COALESCE(sum(amount) FILTER (WHERE status IN ('REQUESTED','DISPUTED')), 0) AS requested FROM settlement_payouts GROUP BY tenant_id)
                SELECT o.*, COALESCE(n.net, 0) AS net, COALESCE(n.matured, 0) AS matured, COALESCE(x.paid, 0) AS paid, COALESCE(x.requested, 0) AS requested
                FROM """ + " " + BillingOwners.SQL + " o LEFT JOIN net n ON n.tenant_id = o.tenant_id LEFT JOIN out x ON x.tenant_id = o.tenant_id"
                + " WHERE n.tenant_id IS NOT NULL OR x.tenant_id IS NOT NULL", (r, n) -> new OwnerRow(r.getLong("tenant_id"), r.getString("owner_name"), r.getString("owner_type"),
                r.getString("payout_account") == null || r.getString("payout_account").isBlank() ? null : r.getString("payout_account"), r.getBigDecimal("net"),
                balance(new Money(r.getBigDecimal("net"), r.getBigDecimal("matured")), r.getBigDecimal("paid"), r.getBigDecimal("requested")), requests.get(r.getLong("tenant_id"))), args(holdDays));
        rows = rows.stream().sorted(java.util.Comparator.comparing((OwnerRow r) -> r.openRequest() == null).thenComparing(r -> r.balance().available().negate())).toList();
        BigDecimal net = total(rows, OwnerRow::eligibleNet), owner = total(rows, r -> r.balance().ownerShare());
        return new AdminView(rows, net, net.subtract(owner), owner, total(rows, r -> r.balance().paid()), total(rows, r -> r.balance().outstanding()), requests.size(), holdDays, Instant.now());
    }

    private static BigDecimal total(List<OwnerRow> rows, java.util.function.Function<OwnerRow, BigDecimal> f) { return rows.stream().map(f).reduce(BigDecimal.ZERO, BigDecimal::add); }

    @Transactional(readOnly = true)
    public List<Payout> payoutsAdmin(UserPrincipal actor, boolean scoped, Long ownerId, String status) {
        admins.require(actor, scoped);
        return jdbc.query(PAYOUTS + "WHERE (?::bigint IS NULL OR p.tenant_id = ?) AND (?::text IS NULL OR p.status = ?) ORDER BY (p.status = 'REQUESTED') DESC, p.id DESC LIMIT 300",
                PAYOUT, ownerId, ownerId, status, status);
    }

    @Transactional(readOnly = true)
    public Summary ownerSummary(UserPrincipal actor, boolean scoped, long ownerId, String period) {
        admins.require(actor, scoped);
        return summary(owners.get(ownerId).tenantId(), period(period));
    }

    /** A transfer made without a request. The same key sent twice returns the first payout instead of a second one. */
    @Transactional
    public Payout record(UserPrincipal actor, boolean scoped, RecordPayout in) {
        admins.require(actor, scoped);
        if (in == null || in.ownerId() == null) throw new BadRequestException("اختار العميل");
        String key = key(in.idempotencyKey());
        Owner owner = owners.get(in.ownerId());
        BigDecimal amount = BillingInput.money(in.amount(), "المبلغ");
        Transfer t = transfer(new Transfer(in.method(), in.reference(), in.transferredOn()));
        String note = BillingInput.optional(in.note(), 500, "الملاحظة");
        lock(owner.tenantId());
        Optional<Payout> before = jdbc.query(PAYOUTS + "WHERE p.idempotency_key = ?", PAYOUT, key).stream().findFirst();
        if (before.isPresent()) {
            if (!before.get().ownerId().equals(owner.tenantId()) || before.get().amount().compareTo(amount) != 0) throw new ConflictException("التسوية دي اتسجلت ببيانات مختلفة");
            return before.get();
        }
        if (jdbc.queryForObject("SELECT count(*) FROM settlement_payouts WHERE tenant_id = ? AND status = 'REQUESTED'", Long.class, owner.tenantId()) > 0)
            throw new ConflictException("العميل ده عنده طلب تسوية مفتوح. سجّل التحويل على الطلب نفسه.");
        BigDecimal available = balance(owner.tenantId()).available();
        if (amount.compareTo(available) > 0) throw new BadRequestException("المتاح للعميل ده " + available.max(BigDecimal.ZERO).toPlainString() + " ج.م بس");
        long id = insert(owner, amount, amount.compareTo(available) < 0, "TRANSFERRED", t.method(), t.reference(), t.transferredOn(), note, key, actor);
        audit.record(actor, "SETTLEMENT_TRANSFERRED", "SettlementPayout", id, null, amount.toPlainString());
        tellTransferred(owner, amount, id);
        return payout(id);
    }

    @Transactional
    public Payout transferred(UserPrincipal actor, boolean scoped, long id, Transfer in) {
        admins.require(actor, scoped);
        Transfer t = transfer(in);
        Payout p = held(id);
        if (!"REQUESTED".equals(p.status())) throw new ConflictException("التحويل ده متسجل قبل كده");
        move(actor, p, "TRANSFERRED", null, t);
        owners.find(p.ownerId()).ifPresent(o -> tellTransferred(o, p.amount(), id));
        return payout(id);
    }

    @Transactional
    public Payout reconcile(UserPrincipal actor, boolean scoped, long id) {
        admins.require(actor, scoped);
        Payout p = held(id);
        if (p.reference() == null || !List.of("TRANSFERRED", "DISPUTED").contains(p.status())) throw new ConflictException("المطابقة بتكون بعد تسجيل التحويل");
        move(actor, p, "RECONCILED", null, null);
        return payout(id);
    }

    @Transactional
    public Payout dispute(UserPrincipal actor, boolean scoped, long id, PlatformBillingDtos.Reason in) {
        admins.require(actor, scoped);
        String reason = BillingInput.required(in == null ? null : in.reason(), 500, "سبب المراجعة");
        Payout p = held(id);
        if (!List.of("TRANSFERRED", "RECONCILED").contains(p.status())) throw new ConflictException("المراجعة بتتفتح على تحويل متسجل بس");
        move(actor, p, "DISPUTED", reason, null);
        return payout(id);
    }

    /** Nothing reached the owner: the amount goes back to what they can ask for. */
    @Transactional
    public Payout cancel(UserPrincipal actor, boolean scoped, long id, PlatformBillingDtos.Reason in) {
        admins.require(actor, scoped);
        String reason = BillingInput.required(in == null ? null : in.reason(), 500, "سبب الإلغاء");
        Payout p = held(id);
        if (!List.of("REQUESTED", "DISPUTED").contains(p.status())) throw new ConflictException("افتح مراجعة على التحويل الأول قبل ما تلغيه");
        move(actor, p, "CANCELLED", reason, null);
        owners.find(p.ownerId()).ifPresent(o -> owners.tell(o, "طلب التسوية اتلغى", "السبب: " + reason + ". المبلغ رجع لرصيدك المتاح.", "SettlementPayout", id));
        return payout(id);
    }

    /** A correction to an owner's net: above zero is taken off it, below zero is added to it. */
    @Transactional
    public Summary adjust(UserPrincipal actor, boolean scoped, Adjustment in) {
        admins.require(actor, scoped);
        if (in == null || in.ownerId() == null) throw new BadRequestException("اختار العميل");
        Owner owner = owners.get(in.ownerId());
        String kind = in.kind() == null ? "ADJUSTMENT" : in.kind();
        if (!List.of("ADJUSTMENT", "CHARGEBACK").contains(kind)) throw new BadRequestException("نوع التسوية غير معروف");
        BigDecimal amount = BillingInput.signed(in.amount(), "المبلغ");
        if ("CHARGEBACK".equals(kind) && amount.signum() < 0) throw new BadRequestException("اعتراض الدفع بيتخصم، اكتبه رقم موجب");
        String description = BillingInput.required(in.description(), 300, "سبب التسوية"), key = key(in.idempotencyKey());
        lock(owner.tenantId());
        if (jdbc.queryForObject("SELECT count(*) FROM settlement_adjustments WHERE idempotency_key = ?", Long.class, key) == 0) {
            Long id = jdbc.queryForObject("INSERT INTO settlement_adjustments (tenant_id, kind, amount, description, idempotency_key, created_by, created_at) VALUES (?,?,?,?,?,?,now()) RETURNING id",
                    Long.class, owner.tenantId(), kind, amount, description, key, actor.getId());
            audit.record(actor, "SETTLEMENT_ADJUSTED", "SettlementAdjustment", id, null, amount.toPlainString() + "/" + description);
        }
        return summary(owner.tenantId(), null);
    }

    private void tellTransferred(Owner owner, BigDecimal amount, long id) {
        owners.tell(owner, "تسوية اتحولتلك", "اتحولك " + amount.toPlainString() + " ج.م من مبيعاتك. التفاصيل في «التسويات والأرباح».", "SettlementPayout", id);
    }
    private static Transfer transfer(Transfer in) {
        if (in == null) throw new BadRequestException("اكتب بيانات التحويل");
        return new Transfer(BillingInput.method(in.method()), BillingInput.reference(in.reference()), BillingInput.day(in.transferredOn()));
    }
    private static String key(String raw) {
        if (raw == null || !raw.matches("[A-Za-z0-9._:-]{16,64}")) throw new BadRequestException("حدّث الصفحة وجرّب تاني");
        return raw;
    }
    private void lock(long tenantId) { jdbc.queryForList("SELECT id FROM tenants WHERE id = ? FOR UPDATE", Long.class, tenantId); }
    private Payout payout(long id) {
        return jdbc.query(PAYOUTS + "WHERE p.id = ?", PAYOUT, id).stream().findFirst().orElseThrow(() -> NotFoundException.of("التسوية", id));
    }
    private Payout held(long id) { lock(payout(id).ownerId()); return payout(id); }

    private void move(UserPrincipal actor, Payout p, String status, String note, Transfer t) {
        try {
            jdbc.update("UPDATE settlement_payouts SET status = ?, note = COALESCE(?, note), method = COALESCE(?, method), reference = COALESCE(?, reference),"
                            + " transferred_on = COALESCE(?, transferred_on), updated_by = ?, updated_at = now() WHERE id = ?", status, note, t == null ? null : t.method(),
                    t == null ? null : t.reference(), t == null ? null : Date.valueOf(t.transferredOn()), actor.getId(), p.id());
        } catch (DuplicateKeyException e) { throw usedReference(); }
        audit.record(actor, "SETTLEMENT_" + status, "SettlementPayout", p.id(), p.status(), note == null ? status : note);
    }

    private long insert(Owner owner, BigDecimal amount, boolean partial, String status, String method, String reference, LocalDate on, String note, String key, UserPrincipal actor) {
        try {
            return jdbc.queryForObject("INSERT INTO settlement_payouts (number, tenant_id, period, amount, partial, status, method, reference, transferred_on, note, idempotency_key,"
                            + " created_by, created_at, updated_by, updated_at) VALUES ('SET-' || ? || '-' || lpad(nextval('settlement_payout_number_seq')::text, 4, '0'),?,?,?,?,?,?,?,?,?,?,?,now(),?,now()) RETURNING id",
                    Long.class, String.valueOf(LocalDate.now(CAIRO).getYear()), owner.tenantId(), YearMonth.now(CAIRO).toString(), amount, partial, status, method, reference,
                    on == null ? null : Date.valueOf(on), note, key, actor.getId(), actor.getId());
        } catch (DuplicateKeyException e) { throw usedReference(); }
    }
    private static ConflictException usedReference() { return new ConflictException("رقم العملية ده متسجل على تسوية تانية"); }
}
