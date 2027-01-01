package com.manarah.payment.repo;

import com.manarah.payment.domain.Installment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface InstallmentRepository extends JpaRepository<Installment, Long> {
    List<Installment> findByTenantIdAndInvoiceIdOrderBySeq(Long tenantId, Long invoiceId);
    Optional<Installment> findByTenantIdAndId(Long tenantId, Long id);
    List<Installment> findByTenantIdAndStatusAndDueDateBefore(Long tenantId, String status, LocalDate date);
    /** Held until the transaction ends: the caller writes these rows back, and a payment must not settle one meanwhile. */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    List<Installment> findByTenantIdAndStatusInAndDueDateLessThanEqual(Long tenantId, Collection<String> statuses, LocalDate date);
}
