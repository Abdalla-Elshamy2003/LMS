package com.manarah.billing;

import com.manarah.academy.BundleService;
import com.manarah.academy.LinkedStudentAccounts;
import com.manarah.academy.TeacherAcademy;
import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.identity.domain.Role;
import com.manarah.identity.repo.UserRepository;
import com.manarah.notification.NotificationDtos.NotifyCommand;
import com.manarah.notification.NotificationService;
import com.manarah.security.UserPrincipal;
import com.manarah.student.domain.Student;
import com.manarah.student.repo.StudentRepository;
import com.manarah.subscription.PlanAccess;
import com.manarah.subscription.PlanSubscription;
import com.manarah.subscription.PlanSubscriptionRepository;
import com.manarah.subscription.SubscriptionPlan;
import com.manarah.subscription.SubscriptionPlanRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * The platform takes the money. Head office sets up the ways to pay (Vodafone Cash, InstaPay, Fawry — {@link PaymentMethod})
 * and every student pays through them: they pick a method, transfer, and send the transfer's reference and a receipt
 * photo for their subscription request. Head office checks it and approves — which starts the subscription — or
 * sends it back with a reason. Teachers can still open a subscription themselves for money taken at the desk.
 */
@Service
public class BillingService {
    private static final long MAX_RECEIPT_BYTES = 3L * 1024 * 1024;
    private static final long MAX_RECEIPT_PIXELS = 20_000_000L;

    private final PaymentMethodRepository methods;
    private final PaymentSubmissionRepository submissions;
    private final PlanSubscriptionRepository subs;
    private final SubscriptionPlanRepository plans;
    private final PlanAccess access;
    private final LinkedStudentAccounts linked;
    private final StudentRepository students;
    private final UserRepository users;
    private final TeacherAcademyRepository academies;
    private final BundleService bundles;
    private final NotificationService notifications;
    private final com.manarah.audit.AuditService audit;
    private final InvoiceService invoices;
    private final PaymentNotices notices;
    private final com.manarah.billing.gateway.FawryGateway gateway;
    private final com.manarah.media.MediaContent media;
    private final PaymentQueries queries;

    public BillingService(PaymentMethodRepository methods, PaymentSubmissionRepository submissions, PlanSubscriptionRepository subs,
                          SubscriptionPlanRepository plans, PlanAccess access, LinkedStudentAccounts linked, StudentRepository students,
                          UserRepository users, TeacherAcademyRepository academies, BundleService bundles,
                          NotificationService notifications, com.manarah.audit.AuditService audit, InvoiceService invoices,
                          PaymentNotices notices, com.manarah.billing.gateway.FawryGateway gateway,
                          com.manarah.media.MediaContent media, PaymentQueries queries) {
        this.methods = methods; this.submissions = submissions; this.subs = subs; this.plans = plans; this.access = access;
        this.linked = linked; this.students = students; this.users = users; this.academies = academies; this.bundles = bundles;
        this.notifications = notifications; this.audit = audit; this.invoices = invoices; this.notices = notices; this.gateway = gateway;
        this.queries = queries;
        this.media = media;
    }

    // ---- Ways to pay -----------------------------------------------------------------------------------------------

    /** {@code gateway}: paid through the payment gateway (Fawry), so no account to transfer to; {@code ready}: on and usable. */
    public record MethodView(String code, String name, boolean enabled, String account, String accountName, String instructions,
                             BigDecimal feePercent, String whatsapp, boolean gateway, boolean ready) {}
    public record MethodInput(Boolean enabled, String account, String accountName, String instructions, BigDecimal feePercent, String whatsapp) {
        public MethodInput(Boolean enabled, String account, String accountName, String instructions) {
            this(enabled, account, accountName, instructions, null, null);
        }
    }

    /** What a student can pay with right now: on and filled in — and Fawry only once the gateway's keys are set. */
    public List<MethodView> enabledMethods() {
        return methods.findAllByOrderBySortOrderAsc().stream().filter(invoices::available).map(this::view).toList();
    }

    public List<MethodView> allMethods(UserPrincipal actor) {
        bundles.requireHeadOffice(actor);
        return methods.findAllByOrderBySortOrderAsc().stream().map(this::view).toList();
    }

    @Transactional
    public MethodView saveMethod(UserPrincipal actor, String code, MethodInput in) {
        bundles.requireHeadOffice(actor);
        // These numbers take every teacher's money on this installation, whichever office runs the teacher.
        academies.findFirstByManagerTenantIdIsNotNullOrderByIdAsc().filter(a -> !a.getManagerTenantId().equals(actor.getTenantId()))
                .ifPresent(a -> { throw new ForbiddenException("طرق الدفع بتظبطها الإدارة الرئيسية للمنصة بس"); });
        PaymentMethod m = methods.findByCode(code).orElseThrow(() -> new NotFoundException("طريقة الدفع غير موجودة"));
        String account = trim(in.account(), 120, "رقم الحساب"), accountName = trim(in.accountName(), 120, "اسم الحساب");
        String instructions = trim(in.instructions(), 600, "التعليمات");
        String whatsapp = in.whatsapp() == null ? m.getWhatsapp() : trim(in.whatsapp(), 40, "رقم الواتساب");
        BigDecimal fee = in.feePercent() == null ? m.getFeePercent() : in.feePercent();
        if (fee == null || fee.signum() < 0 || fee.compareTo(BigDecimal.valueOf(50)) > 0) throw new BadRequestException("رسوم الطريقة من ٠ لحد ٥٠٪");
        boolean viaGateway = InvoiceService.FAWRY.equals(m.getCode());
        boolean enabled = in.enabled() != null ? in.enabled() : m.isEnabled();
        // Fawry is paid at the gateway, so there's no account to fill in — only its keys on the server.
        if (enabled && !viaGateway && account.isBlank()) throw new BadRequestException("اكتب رقم " + m.getName() + " الأول عشان تفعّلها");
        String before = m.isEnabled() + "/" + m.getAccount() + "/" + m.getFeePercent() + "%";
        if (!viaGateway) { m.setAccount(account); m.setAccountName(accountName); }
        else if (m.getAccount().isBlank()) m.setAccount("Fawaterak");
        m.setInstructions(instructions); m.setEnabled(enabled); m.setWhatsapp(whatsapp);
        m.setFeePercent(fee.setScale(2, java.math.RoundingMode.HALF_UP));
        m.setUpdatedAt(Instant.now());
        methods.save(m);
        audit.record(actor, "PAYMENT_METHOD_SAVED", "PaymentMethod", m.getId(), before, m.isEnabled() + "/" + m.getAccount() + "/" + m.getFeePercent() + "%");
        return view(m);
    }

    private MethodView view(PaymentMethod m) {
        boolean viaGateway = InvoiceService.FAWRY.equals(m.getCode());
        return new MethodView(m.getCode(), m.getName(), m.isEnabled(), viaGateway ? "" : m.getAccount(), m.getAccountName(), m.getInstructions(),
                m.getFeePercent(), m.getWhatsapp(), viaGateway, invoices.available(m));
    }

    // ---- The student sends a payment -----------------------------------------------------------------------------

    public record SubmissionView(Long id, String status, String method, BigDecimal amount, String reference, String sender,
                                 boolean hasReceipt, String note, Instant createdAt, Instant reviewedAt, Long subscriptionId,
                                 Long studentId, String studentName, String email, String phone, String teacher, String plan,
                                 int months, String subscriptionStatus, String invoiceNumber, BigDecimal feeAmount,
                                 /* The other payment that gave the same transfer number, or null. */ String referenceUsedOn) {}

    @Transactional
    public SubmissionView submit(UserPrincipal actor, Long subscriptionId, String methodCode, String reference, String sender,
                                 MultipartFile receipt) {
        if (actor.getRole() != Role.STUDENT) throw new ForbiddenException("الدفع من حساب الطالب");
        PlanSubscription s = subs.findById(subscriptionId).orElseThrow(() -> NotFoundException.of("طلب الاشتراك", subscriptionId));
        Student seat = linked.seatIn(actor, s.getTenantId()).filter(st -> st.getId().equals(s.getStudentId()))
                .orElseThrow(() -> new ForbiddenException("طلب الاشتراك ده مش بتاعك"));
        if (!PlanSubscription.PENDING.equals(s.getStatus())) throw new ConflictException("الاشتراك ده مش مستني دفع");
        PaymentMethod m = methods.findByCode(Objects.toString(methodCode, "")).filter(invoices::available)
                .orElseThrow(() -> new BadRequestException("اختار طريقة دفع متاحة"));
        if (InvoiceService.FAWRY.equals(m.getCode())) throw new BadRequestException("الدفع بفوري من «مدفوعاتي»: هيطلعلك كود تدفع بيه");
        // This older screen goes through an invoice too, so the method's fee (Vodafone Cash +10%) applies here as well.
        SubscriptionPlan plan = plans.findById(s.getPlanId()).orElseThrow();
        SubscriptionPlan.Option option = plan.option(s.getMonths() > 0 ? s.getMonths() : null)
                .orElseGet(() -> new SubscriptionPlan.Option(s.getMonths() > 0 ? s.getMonths() : plan.getMonths(),
                        s.getPrice() != null ? s.getPrice() : plan.finalPrice()));
        if (option.price() == null) throw new BadRequestException("المدرس لسه ما حددش سعر الاشتراك ده");
        PaymentInvoice inv = invoices.open(s, plan, seat, option, m);
        invoices.sendReceipt(actor, inv.getId(), reference, sender, receipt);
        return queries.one(flushed(submissions.findFirstByInvoiceIdOrderByIdDesc(inv.getId()).orElseThrow()));
    }

    // ---- Head office reviews -------------------------------------------------------------------------------------

    /** {@code page} counts from zero. */
    public record SubmissionPage(List<SubmissionView> items, long total, int page, int size) {}

    public SubmissionPage list(UserPrincipal actor, String status, String search, int page, int size) {
        List<Long> tenants = managedTenants(actor);
        int at = Math.max(0, page), rows = Math.min(100, Math.max(1, size));
        if (tenants.isEmpty()) return new SubmissionPage(List.of(), 0, at, rows);
        var found = queries.page(tenants, Objects.toString(status, "").trim().toUpperCase(Locale.ROOT), Objects.toString(search, "").trim(), at, rows);
        return new SubmissionPage(found.items(), found.total(), at, rows);
    }

    public record Receipt(String type, byte[] data) {}

    /** The receipt photo: head office, or the student who sent it. */
    public Receipt receipt(UserPrincipal actor, Long id) {
        PaymentSubmission p = submissions.findById(id).orElseThrow(() -> NotFoundException.of("الدفع", id));
        boolean own = actor.getRole() == Role.STUDENT && linked.seatsOf(actor).stream().anyMatch(s -> s.getId().equals(p.getStudentId()));
        if (!own) {
            if (!managedTenants(actor).contains(p.getTenantId())) throw new ForbiddenException("مش مسموح");
        }
        String data = submissions.receiptData(p.getId());
        if (data == null) throw new NotFoundException("مفيش صورة إيصال للدفع ده");
        return new Receipt(p.getReceiptType(), media.read(data));
    }

    /** Head office looks up the invoice a student names (by its number, from WhatsApp or a call). */
    public InvoiceService.InvoiceView invoiceByNumber(UserPrincipal actor, String number) {
        return invoices.byNumber(number, managedTenants(actor));
    }

    /** Head office confirms a wallet transfer it saw outside the app; the subscription starts as with an approved receipt. */
    public InvoiceService.InvoiceView confirmInvoice(UserPrincipal actor, Long id, String reference) {
        return invoices.confirm(id, actor.getId(), trim(reference, 120, "رقم العملية"), managedTenants(actor));
    }

    @Transactional
    public SubmissionView approve(UserPrincipal actor, Long id) {
        PaymentSubmission p = reviewable(actor, id);
        p.setStatus(PaymentSubmission.APPROVED); p.setReviewedBy(actor.getId()); p.setReviewedAt(Instant.now());
        submissions.save(p);
        if (p.getInvoiceId() != null) {
            // The invoice settles it, the same way the gateway does: the subscription starts for the length paid for.
            invoices.markPaid(p.getInvoiceId(), actor.getId(), "REVIEW", p.getReference());
        } else {
            PlanSubscription s = subs.findById(p.getPlanSubscriptionId()).orElseThrow();
            // Still waiting: the payment starts it. Already opened (the teacher took cash meanwhile): just record the payment.
            if (PlanSubscription.PENDING.equals(s.getStatus())) access.start(s, plans.findById(s.getPlanId()).orElseThrow(), actor.getId(), "PAYMENT");
        }
        audit.record(actor, "PAYMENT_APPROVED", "PaymentSubmission", p.getId(), PaymentSubmission.SUBMITTED, PaymentSubmission.APPROVED);
        return queries.one(flushed(p));
    }

    @Transactional
    public SubmissionView reject(UserPrincipal actor, Long id, String reason) {
        PaymentSubmission p = reviewable(actor, id);
        String why = trim(reason, 300, "السبب");
        if (why.isBlank()) throw new BadRequestException("اكتب سبب الرفض عشان الطالب يعرف يصلّح إيه");
        p.setStatus(PaymentSubmission.REJECTED); p.setNote(why); p.setReviewedBy(actor.getId()); p.setReviewedAt(Instant.now());
        submissions.save(p);
        if (p.getInvoiceId() != null) invoices.receiptRejected(p.getInvoiceId(), why);
        students.findById(p.getStudentId()).filter(st -> st.getUserId() != null).ifPresent(st ->
                notifications.notify(p.getTenantId(), new NotifyCommand(st.getUserId(), null, "الدفع ما اتأكدش",
                        why + " — راجع البيانات وابعته تاني من «مدفوعاتي».", "PAYMENT", "PaymentSubmission", p.getId(), List.of("IN_APP"))));
        audit.record(actor, "PAYMENT_REJECTED", "PaymentSubmission", p.getId(), PaymentSubmission.SUBMITTED, why);
        return queries.one(flushed(p));
    }

    /** {@code fees} are the transfer fees students paid on top (the platform's); {@code teacherShare} is what is the teacher's. */
    public record TeacherTotal(String teacher, long payments, BigDecimal total, BigDecimal thisMonth, BigDecimal fees, BigDecimal teacherShare) {}
    public record Summary(long waiting, BigDecimal total, BigDecimal thisMonth, List<TeacherTotal> teachers) {}

    /** What the platform collected, per teacher: approved payments, all time and this month (Cairo time). */
    public Summary summary(UserPrincipal actor) {
        List<Long> tenants = managedTenants(actor);
        if (tenants.isEmpty()) return new Summary(0, BigDecimal.ZERO, BigDecimal.ZERO, List.of());
        Instant monthStart = ZonedDateTime.now(PlanAccess.CAIRO).withDayOfMonth(1).toLocalDate().atStartOfDay(PlanAccess.CAIRO).toInstant();
        List<TeacherTotal> teachers = queries.totals(tenants, monthStart);
        return new Summary(queries.waiting(tenants), sum(teachers, TeacherTotal::total), sum(teachers, TeacherTotal::thisMonth), teachers);
    }

    private static BigDecimal sum(List<TeacherTotal> list, java.util.function.Function<TeacherTotal, BigDecimal> amount) {
        return list.stream().map(amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    // ---- Helpers ---------------------------------------------------------------------------------------------------

    private PaymentSubmission reviewable(UserPrincipal actor, Long id) {
        PaymentSubmission p = submissions.findById(id).orElseThrow(() -> NotFoundException.of("الدفع", id));
        if (!managedTenants(actor).contains(p.getTenantId())) throw new ForbiddenException("الدفع ده تابع لإدارة تانية");
        // Two people reviewing the same receipt: the second sees what the first decided.
        subs.findById(p.getPlanSubscriptionId()).ifPresent(access::lock);
        if (!PaymentSubmission.SUBMITTED.equals(p.getStatus())) throw new ConflictException("الدفع ده اتراجع قبل كده");
        return p;
    }

    /** The teacher spaces head office runs — payments to any of them are head office's to review. */
    private List<Long> managedTenants(UserPrincipal actor) {
        bundles.requireHeadOffice(actor);
        return academies.findByManagerTenantId(actor.getTenantId()).stream().map(TeacherAcademy::getTenantId).toList();
    }

    /** Its id, once what was just changed is in the database for {@link PaymentQueries} to read. */
    private Long flushed(PaymentSubmission p) {
        return submissions.saveAndFlush(p).getId();
    }

    static String trim(String v, int max, String what) {
        String s = v == null ? "" : v.trim();
        if (s.length() > max) throw new BadRequestException(what + " طويل جداً");
        return s;
    }

    /** Only a real PNG/JPG under 3 MB is kept: the bytes are decoded, not trusted by name. */
    static String imageType(MultipartFile file) {
        if (file.getSize() > MAX_RECEIPT_BYTES) throw new BadRequestException("صورة الإيصال لازم تكون أصغر من ٣ ميجا");
        try (var input = ImageIO.createImageInputStream(file.getInputStream())) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new BadRequestException("صورة الإيصال مش صورة صالحة");
            var reader = readers.next();
            try {
                reader.setInput(input);
                if ((long) reader.getWidth(0) * reader.getHeight(0) > MAX_RECEIPT_PIXELS) throw new BadRequestException("أبعاد الصورة كبيرة جداً");
                String format = reader.getFormatName().toLowerCase(Locale.ROOT);
                if (!Set.of("png", "jpeg", "jpg").contains(format)) throw new BadRequestException("الصورة لازم تكون PNG أو JPG");
                return format.equals("png") ? "image/png" : "image/jpeg";
            } finally {
                reader.dispose();
            }
        } catch (java.io.IOException e) {
            throw new BadRequestException("تعذّر قراءة صورة الإيصال");
        }
    }
}
