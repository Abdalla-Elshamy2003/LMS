package com.manarah.payment;

import com.manarah.common.events.DomainEvents;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.payment.PaymentDtos.*;
import com.manarah.payment.domain.Installment;
import com.manarah.payment.domain.Invoice;
import com.manarah.payment.domain.Payment;
import com.manarah.payment.repo.InstallmentRepository;
import com.manarah.payment.repo.InvoiceRepository;
import com.manarah.payment.repo.PaymentRepository;
import com.manarah.security.UserPrincipal;
import com.manarah.student.repo.StudentRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;
import java.util.Map;

@Service
public class PaymentService {

    private final InvoiceRepository invoices;
    private final InstallmentRepository installments;
    private final PaymentRepository payments;
    private final StudentRepository students;
    private final ApplicationEventPublisher events;
    private final com.manarah.course.repo.CourseRepository courses;
    private final com.manarah.notification.repo.NotificationRuleRepository rules;
    private final com.manarah.audit.AuditService audit;
    private final jakarta.persistence.EntityManager em;

    public PaymentService(InvoiceRepository invoices, InstallmentRepository installments, PaymentRepository payments,
                          StudentRepository students, ApplicationEventPublisher events, com.manarah.course.repo.CourseRepository courses,
                          com.manarah.notification.repo.NotificationRuleRepository rules, com.manarah.audit.AuditService audit,
                          jakarta.persistence.EntityManager em) {
        this.audit = audit;
        this.em = em;
        this.courses = courses;
        this.rules = rules;
        this.invoices = invoices;
        this.installments = installments;
        this.payments = payments;
        this.students = students;
        this.events = events;
    }

    public List<InvoiceView> list() {
        Long tenantId = TenantContext.require();
        return invoices.views(tenantId);
    }

    public List<InvoiceView> byStudent(Long studentId) {
        Long tenantId = TenantContext.require();
        return invoices.findByTenantIdAndStudentId(tenantId, studentId).stream().map(this::toInvoiceView).toList();
    }

    public InvoiceDetail detail(Long invoiceId) {
        Long tenantId = TenantContext.require();
        Invoice inv = invoices.findByTenantIdAndId(tenantId, invoiceId).orElseThrow(() -> NotFoundException.of("الفاتورة", invoiceId));
        List<InstallmentView> insts = installments.findByTenantIdAndInvoiceIdOrderBySeq(tenantId, invoiceId).stream()
                .map(i -> new InstallmentView(i.getId(), i.getSeq(), i.getAmount(), i.getDueDate(), i.getStatus(), i.getPaidAt()))
                .toList();
        List<PaymentView> pays = payments.findByTenantIdAndInvoiceId(tenantId, invoiceId).stream()
                .map(p -> new PaymentView(p.getId(), p.getAmount(), p.getMethod(), p.getReference(), p.getPaidAt(), p.getVoidedAt(), p.getVoidReason()))
                .toList();
        return new InvoiceDetail(toInvoiceView(inv), insts, pays);
    }

    private static final BigDecimal MAX_AMOUNT = new BigDecimal("10000000");
    private static final java.util.Set<String> METHODS = java.util.Set.of("CASH", "CARD", "BANK_TRANSFER", "TRANSFER", "INSTAPAY",
            "VODAFONE_CASH", "WALLET", "FAWRY", "CHEQUE", "OTHER");

    /**
     * An invoice is money owed by a student of this school: the student must be one of the tenant's own, the total above
     * zero, the discount within the total, and installments (when given) positive and adding up to what is owed.
     * Before this, a negative total, a discount larger than the total or a student of another tenant were all stored.
     */
    @Transactional
    public InvoiceDetail createInvoice(CreateInvoiceRequest req) {
        Long tenantId = TenantContext.require();
        students.findByTenantIdAndId(tenantId, req.studentId()).orElseThrow(() -> NotFoundException.of("الطالب", req.studentId()));
        if (req.courseId() != null) courses.findByTenantIdAndId(tenantId, req.courseId()).orElseThrow(() -> NotFoundException.of("الكورس", req.courseId()));
        BigDecimal total = positive(req.totalAmount(), "إجمالي الفاتورة");
        BigDecimal discount = req.discount() != null ? req.discount() : BigDecimal.ZERO;
        if (discount.signum() < 0 || discount.compareTo(total) >= 0) throw new BadRequestException("الخصم لازم يكون أقل من إجمالي الفاتورة");
        BigDecimal net = total.subtract(discount);
        if (req.installments() != null && !req.installments().isEmpty()) {
            BigDecimal sum = BigDecimal.ZERO;
            for (InstallmentInput in : req.installments()) {
                sum = sum.add(positive(in.amount(), "قيمة القسط"));
                if (in.dueDate() == null) throw new BadRequestException("اختار ميعاد كل قسط");
            }
            if (sum.compareTo(net) != 0) throw new BadRequestException("مجموع الأقساط (" + sum.toPlainString() + ") لازم يساوي المطلوب بعد الخصم (" + net.toPlainString() + ")");
        }
        Invoice inv = new Invoice();
        inv.setTenantId(tenantId);
        inv.setStudentId(req.studentId());
        inv.setCourseId(req.courseId());
        String title = req.title() == null || req.title().isBlank() ? "رسوم دراسية" : req.title().trim();
        if (title.length() > 200) throw new BadRequestException("عنوان الفاتورة أطول من اللازم");
        inv.setTitle(title);
        inv.setTotalAmount(total);
        inv.setDiscount(discount);
        inv.setDueDate(req.dueDate());
        invoices.save(inv);
        if (req.installments() != null && !req.installments().isEmpty()) {
            int seq = 1;
            for (InstallmentInput in : req.installments()) {
                Installment inst = new Installment();
                inst.setTenantId(tenantId);
                inst.setInvoiceId(inv.getId());
                inst.setSeq(seq++);
                inst.setAmount(in.amount());
                inst.setDueDate(in.dueDate());
                installments.save(inst);
            }
        }
        return detail(inv.getId());
    }

    private static BigDecimal positive(BigDecimal v, String what) {
        if (v == null || v.signum() <= 0) throw new BadRequestException(what + " لازم يكون أكبر من صفر");
        if (v.compareTo(MAX_AMOUNT) > 0) throw new BadRequestException(what + " أكبر من اللازم");
        if (v.scale() > 2 && v.stripTrailingZeros().scale() > 2) throw new BadRequestException(what + " بحد أقصى قرشين بعد العلامة");
        return v;
    }

    /**
     * A payment received against one invoice: above zero and no more than what is still owed, and an installment it
     * settles must be an unpaid one of the same invoice. Before this, negative and over-payments were added to the
     * invoice, and any installment id (even another student's) was marked paid.
     */
    @Transactional
    public InvoiceDetail recordPayment(UserPrincipal actor, RecordPaymentRequest req) {
        Long tenantId = TenantContext.require();
        Invoice inv = invoices.lock(tenantId, req.invoiceId())
                .orElseThrow(() -> NotFoundException.of("الفاتورة", req.invoiceId()));
        BigDecimal amount = positive(req.amount(), "المبلغ");
        BigDecimal remaining = inv.remaining();
        if (remaining.signum() <= 0) throw new ConflictException("الفاتورة دي متدفعة بالكامل");
        if (amount.compareTo(remaining) > 0) throw new BadRequestException("المبلغ أكبر من الباقي على الفاتورة (" + remaining.toPlainString() + ")");
        String method = req.method() == null || req.method().isBlank() ? "CASH" : req.method().trim().toUpperCase(java.util.Locale.ROOT);
        if (!METHODS.contains(method)) throw new BadRequestException("طريقة الدفع غير معروفة");
        Installment settled = null;
        if (req.installmentId() != null) {
            settled = installments.findByTenantIdAndId(tenantId, req.installmentId())
                    .filter(i -> i.getInvoiceId().equals(inv.getId()))
                    .orElseThrow(() -> new BadRequestException("القسط ده مش تبع الفاتورة دي"));
            if ("PAID".equals(settled.getStatus())) throw new ConflictException("القسط ده متدفع قبل كده");
            if (amount.compareTo(settled.getAmount().min(remaining)) < 0)
                throw new BadRequestException("المبلغ أقل من قيمة القسط (" + settled.getAmount().toPlainString() + "). سجّله من غير ما تختار قسط.");
        }
        // The invoice is held, so a request sent twice (a retry after a dropped connection) arrives here second.
        String reference = req.reference() == null ? "" : req.reference().trim();
        if (payments.findByTenantIdAndInvoiceIdAndPaidAtAfter(tenantId, inv.getId(), Instant.now().minus(SAME_PAYMENT_WITHIN)).stream()
                .anyMatch(x -> x.getVoidedAt() == null && x.getAmount().compareTo(amount) == 0 && x.getMethod().equals(method)
                        && java.util.Objects.equals(x.getRecordedBy(), actor.getId())
                        && java.util.Objects.equals(x.getInstallmentId(), req.installmentId())
                        && reference.equals(x.getReference() == null ? "" : x.getReference())))
            throw new ConflictException("نفس الدفعة اتسجلت من لحظات. لو دي دفعة تانية فعلاً، استنى دقيقة أو اكتب رقم عملية مختلف.");
        Payment p = new Payment();
        p.setTenantId(tenantId);
        p.setInvoiceId(req.invoiceId());
        p.setInstallmentId(req.installmentId());
        p.setAmount(amount);
        p.setMethod(method);
        p.setReference(req.reference() == null ? null : req.reference().trim());
        p.setRecordedBy(actor.getId());
        payments.save(p);

        if (settled != null) {
            settled.setStatus("PAID");
            settled.setPaidAt(Instant.now());
            installments.save(settled);
        }
        inv.setPaidAmount(inv.getPaidAmount().add(amount));
        inv.setStatus(resolveStatus(inv));
        invoices.save(inv);
        settleInstallments(inv);

        events.publishEvent(new DomainEvents.PaymentRecorded(tenantId, inv.getStudentId(), inv.getId(), amount));
        return detail(inv.getId());
    }

    /**
     * Takes back a payment that was recorded by mistake (wrong student, wrong amount, entered twice). The row stays with
     * who cancelled it and why; the invoice and its installments go back to what the remaining payments cover. It moves no
     * money, and it does not close a course: that is a separate decision.
     */
    @Transactional
    public InvoiceDetail voidPayment(UserPrincipal actor, Long paymentId, VoidPaymentRequest req) {
        Long tenantId = TenantContext.require();
        String reason = req == null || req.reason() == null ? "" : req.reason().trim();
        if (reason.length() < 3) throw new BadRequestException("اكتب سبب إلغاء الدفعة");
        if (reason.length() > 300) throw new BadRequestException("السبب أطول من اللازم");
        Long invoiceId = payments.findById(paymentId).filter(p -> tenantId.equals(p.getTenantId())).map(Payment::getInvoiceId)
                .orElseThrow(() -> NotFoundException.of("الدفعة", paymentId));
        Invoice inv = invoices.lock(tenantId, invoiceId).orElseThrow(() -> NotFoundException.of("الفاتورة", invoiceId));
        List<Payment> all = payments.findByTenantIdAndInvoiceId(tenantId, invoiceId);
        all.forEach(em::refresh); // another cancellation may have finished while this one waited for the invoice
        Payment p = all.stream().filter(x -> x.getId().equals(paymentId)).findFirst().orElseThrow(() -> NotFoundException.of("الدفعة", paymentId));
        if (p.getVoidedAt() != null) throw new ConflictException("الدفعة دي ملغية قبل كده");
        p.setVoidedAt(Instant.now());
        p.setVoidedBy(actor.getId());
        p.setVoidReason(reason);
        payments.save(p);
        inv.setPaidAmount(inv.getPaidAmount().subtract(p.getAmount()).max(BigDecimal.ZERO));
        inv.setStatus(resolveStatus(inv));
        invoices.save(inv);

        // Installments are worked out again from the payments that still stand; one that stays paid keeps its date.
        var named = all.stream().filter(x -> x.getVoidedAt() == null && x.getInstallmentId() != null).map(Payment::getInstallmentId).collect(java.util.stream.Collectors.toSet());
        var paidBefore = new java.util.HashMap<Long, Instant>();
        for (Installment i : installments.findByTenantIdAndInvoiceIdOrderBySeq(tenantId, invoiceId)) {
            if (!"PAID".equals(i.getStatus()) || named.contains(i.getId())) continue;
            paidBefore.put(i.getId(), i.getPaidAt());
            i.setStatus("PENDING");
            i.setPaidAt(null);
            installments.save(i);
        }
        settleInstallments(inv);
        for (Installment i : installments.findByTenantIdAndInvoiceIdOrderBySeq(tenantId, invoiceId))
            if ("PAID".equals(i.getStatus()) && paidBefore.get(i.getId()) != null) { i.setPaidAt(paidBefore.get(i.getId())); installments.save(i); }
        audit.record(actor, "PAYMENT_VOIDED", "Payment", p.getId(), p.getAmount().toPlainString(), reason);
        return detail(invoiceId);
    }

    /** Money not tied to an installment covers them in order: each one is paid once the payments reach it. */
    private void settleInstallments(Invoice inv) {
        List<Installment> all = installments.findByTenantIdAndInvoiceIdOrderBySeq(inv.getTenantId(), inv.getId());
        boolean settledInFull = "PAID".equals(inv.getStatus());
        BigDecimal spare = all.stream().filter(i -> "PAID".equals(i.getStatus())).map(Installment::getAmount)
                .reduce(inv.getPaidAmount(), BigDecimal::subtract);
        for (Installment i : all) {
            if ("PAID".equals(i.getStatus())) continue;
            if (!settledInFull && spare.compareTo(i.getAmount()) < 0) return;
            spare = spare.subtract(i.getAmount());
            i.setStatus("PAID");
            i.setPaidAt(Instant.now());
            installments.save(i);
        }
    }

    private static final java.time.Duration SAME_PAYMENT_WITHIN = java.time.Duration.ofMinutes(1);
    private static final java.time.Duration REMIND_AGAIN_AFTER = java.time.Duration.ofDays(3);

    /**
     * Reminds families of unpaid installments that are late or due within a week (§27), each at most once every few days
     * however often this is pressed. Late ones keep being reminded until they are paid.
     */
    @Transactional
    public ReminderRun runReminders() {
        Long tenantId = TenantContext.require();
        LocalDate today = LocalDate.now(java.time.ZoneId.of("Africa/Cairo"));
        Instant now = Instant.now();
        boolean ruleActive = !rules.findByTenantIdAndTriggerTypeAndActiveTrue(tenantId, "INSTALLMENT_DUE").isEmpty();
        List<Installment> due = installments.findByTenantIdAndStatusInAndDueDateLessThanEqual(tenantId, List.of("PENDING", "OVERDUE"), today.plusDays(7));
        Map<Long, Invoice> invoiceOf = invoices.findAllById(due.stream().map(Installment::getInvoiceId).distinct().toList()).stream()
                .collect(Collectors.toMap(Invoice::getId, i -> i));
        int sent = 0, skipped = 0;
        for (Installment inst : due) {
            Invoice inv = invoiceOf.get(inst.getInvoiceId());
            if (inv == null || "PAID".equals(inv.getStatus()) || "REFUNDED".equals(inv.getStatus())) continue;
            if (inst.getDueDate().isBefore(today)) inst.setStatus("OVERDUE");
            if (!ruleActive) continue;
            if (inst.getLastRemindedAt() != null && inst.getLastRemindedAt().plus(REMIND_AGAIN_AFTER).isAfter(now)) { skipped++; continue; }
            inst.setLastRemindedAt(now);
            events.publishEvent(new DomainEvents.InstallmentDue(tenantId, inv.getStudentId(), inst.getId(), inst.getAmount(), inst.getDueDate().toString()));
            sent++;
        }
        installments.saveAll(due);
        return new ReminderRun(sent, skipped, ruleActive);
    }

    private String resolveStatus(Invoice inv) {
        BigDecimal net = inv.netAmount();
        if (inv.getPaidAmount().compareTo(net) >= 0) return "PAID";
        if (inv.getPaidAmount().compareTo(BigDecimal.ZERO) > 0) return "PARTIAL";
        return "PENDING";
    }

    private InvoiceView toInvoiceView(Invoice inv) {
        String name = students.findByTenantIdAndId(inv.getTenantId(), inv.getStudentId()).map(s -> s.getFullName()).orElse("—");
        return new InvoiceView(inv.getId(), inv.getStudentId(), name, inv.getCourseId(), inv.getTitle(),
                inv.getTotalAmount(), inv.getDiscount(), inv.getPaidAmount(), inv.remaining(), inv.getStatus(), inv.getDueDate());
    }
}
