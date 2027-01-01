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

@Service
public class PaymentService {

    private final InvoiceRepository invoices;
    private final InstallmentRepository installments;
    private final PaymentRepository payments;
    private final StudentRepository students;
    private final ApplicationEventPublisher events;

    public PaymentService(InvoiceRepository invoices, InstallmentRepository installments, PaymentRepository payments,
                          StudentRepository students, ApplicationEventPublisher events) {
        this.invoices = invoices;
        this.installments = installments;
        this.payments = payments;
        this.students = students;
        this.events = events;
    }

    public List<InvoiceView> list() {
        Long tenantId = TenantContext.require();
        return invoices.findByTenantId(tenantId).stream().map(this::toInvoiceView).toList();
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
                .map(p -> new PaymentView(p.getId(), p.getAmount(), p.getMethod(), p.getReference(), p.getPaidAt()))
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
        BigDecimal total = positive(req.totalAmount(), "إجمالي الفاتورة");
        BigDecimal discount = req.discount() != null ? req.discount() : BigDecimal.ZERO;
        if (discount.signum() < 0 || discount.compareTo(total) > 0) throw new BadRequestException("الخصم من صفر لحد إجمالي الفاتورة");
        BigDecimal net = total.subtract(discount);
        if (req.installments() != null && !req.installments().isEmpty()) {
            BigDecimal sum = BigDecimal.ZERO;
            for (InstallmentInput in : req.installments()) sum = sum.add(positive(in.amount(), "قيمة القسط"));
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
        Invoice inv = invoices.findByTenantIdAndId(tenantId, req.invoiceId())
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
        }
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

        events.publishEvent(new DomainEvents.PaymentRecorded(tenantId, inv.getStudentId(), inv.getId(), amount));
        return detail(inv.getId());
    }

    /** Scans the tenant's pending installments; marks overdue and raises due reminders (§27). */
    @Transactional
    public int runReminders() {
        Long tenantId = TenantContext.require();
        LocalDate horizon = LocalDate.now().plusDays(7);
        int count = 0;
        for (Installment inst : installments.findByTenantIdAndStatus(tenantId, "PENDING")) {
            if (inst.getDueDate() == null) continue;
            if (inst.getDueDate().isBefore(LocalDate.now())) {
                inst.setStatus("OVERDUE");
                installments.save(inst);
            }
            if (!inst.getDueDate().isAfter(horizon)) {
                invoices.findByTenantIdAndId(tenantId, inst.getInvoiceId()).ifPresent(inv ->
                        events.publishEvent(new DomainEvents.InstallmentDue(tenantId, inv.getStudentId(),
                                inst.getId(), inst.getAmount(), inst.getDueDate().toString())));
                count++;
            }
        }
        return count;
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
