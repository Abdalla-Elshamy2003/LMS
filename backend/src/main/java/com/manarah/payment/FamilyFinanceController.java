package com.manarah.payment;

import com.manarah.payment.PaymentDtos.InvoiceView;
import com.manarah.security.UserPrincipal;
import com.manarah.student.StudentService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/family")
@PreAuthorize("hasRole('PARENT')")
public class FamilyFinanceController {
    private final StudentService students;
    private final PaymentService payments;

    public FamilyFinanceController(StudentService students, PaymentService payments) {
        this.students = students; this.payments = payments;
    }

    public record ChildFinance(Long studentId, String studentName, BigDecimal total, BigDecimal paid,
                               BigDecimal remaining, List<InvoiceView> invoices) {}

    @GetMapping("/finance")
    public List<ChildFinance> finance(@AuthenticationPrincipal UserPrincipal actor) {
        return students.children(actor).stream().map(child -> {
            List<InvoiceView> invoices = payments.byStudent(child.id());
            // What the family owes is each live invoice after its discount: counting the pre-discount amount (or a
            // cancelled invoice) made "total" disagree with paid + remaining.
            List<InvoiceView> live = invoices.stream().filter(i -> !"CANCELLED".equals(i.status())).toList();
            BigDecimal total = live.stream().map(i -> nz(i.totalAmount()).subtract(nz(i.discount()))).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal paid = live.stream().map(i -> nz(i.paidAmount())).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal remaining = live.stream().map(i -> nz(i.remaining())).reduce(BigDecimal.ZERO, BigDecimal::add);
            return new ChildFinance(child.id(), child.fullName(), total, paid, remaining, invoices);
        }).toList();
    }

    private static BigDecimal nz(BigDecimal v) { return v == null ? BigDecimal.ZERO : v; }
}
