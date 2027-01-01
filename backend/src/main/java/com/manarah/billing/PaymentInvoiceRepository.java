package com.manarah.billing;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PaymentInvoiceRepository extends JpaRepository<PaymentInvoice, Long> {
    List<PaymentInvoice> findByStudentIdInOrderByIdDesc(Collection<Long> studentIds);
    List<PaymentInvoice> findByPlanSubscriptionIdOrderByIdDesc(Long planSubscriptionId);
    Optional<PaymentInvoice> findByNumber(String number);
    boolean existsByNumber(String number);

    /** Closes invoices whose Fawry code ran out. In one statement on the row's own status, so it can't undo a payment arriving now. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update PaymentInvoice i set i.status = 'EXPIRED', i.updatedAt = :now where i.studentId in :students and i.status = 'UNPAID' and i.expiresAt < :now")
    int expireDue(@Param("students") Collection<Long> students, @Param("now") Instant now);

    /** The invoice, locked until the transaction ends — so a repeated webhook and an approval can't both pay it. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from PaymentInvoice i where i.id = :id")
    Optional<PaymentInvoice> lockById(@Param("id") Long id);
}
