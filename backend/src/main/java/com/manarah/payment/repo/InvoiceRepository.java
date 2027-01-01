package com.manarah.payment.repo;

import com.manarah.payment.domain.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    List<Invoice> findByTenantId(Long tenantId);

    List<Invoice> findByTenantIdAndStudentId(Long tenantId, Long studentId);

    Optional<Invoice> findByTenantIdAndId(Long tenantId, Long id);

    /** Every invoice with its student's name, newest first, in one query. */
    @Query("""
            SELECT new com.manarah.payment.PaymentDtos$InvoiceView(i.id, i.studentId, COALESCE(s.fullName, '—'), i.courseId, i.title,
                   i.totalAmount, i.discount, i.paidAmount, i.totalAmount - i.discount - i.paidAmount, i.status, i.dueDate)
            FROM Invoice i LEFT JOIN Student s ON s.id = i.studentId AND s.tenantId = i.tenantId
            WHERE i.tenantId = :tenantId ORDER BY i.id DESC""")
    List<com.manarah.payment.PaymentDtos.InvoiceView> views(@Param("tenantId") Long tenantId);

    /** The invoice, locked while a payment is added to it, so two desks can't both take the last of what is owed. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Invoice i WHERE i.tenantId = :tenantId AND i.id = :id")
    Optional<Invoice> lock(@Param("tenantId") Long tenantId, @Param("id") Long id);

    List<Invoice> findByTenantIdAndStatusIn(Long tenantId, List<String> statuses);

    @Query("SELECT COALESCE(SUM(i.paidAmount), 0) FROM Invoice i WHERE i.tenantId = :tenantId")
    BigDecimal totalCollected(@Param("tenantId") Long tenantId);

    @Query("SELECT COALESCE(SUM(i.totalAmount - i.discount - i.paidAmount), 0) FROM Invoice i WHERE i.tenantId = :tenantId AND i.status <> 'PAID'")
    BigDecimal totalOutstanding(@Param("tenantId") Long tenantId);
}
