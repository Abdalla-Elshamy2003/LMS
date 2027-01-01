package com.manarah.billing;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PaymentSubmissionRepository extends JpaRepository<PaymentSubmission, Long> {
    List<PaymentSubmission> findByPlanSubscriptionId(Long planSubscriptionId);
    List<PaymentSubmission> findByPlanSubscriptionIdInOrderByIdDesc(Collection<Long> planSubscriptionIds);
    Optional<PaymentSubmission> findFirstByPlanSubscriptionIdOrderByIdDesc(Long planSubscriptionId);
    Optional<PaymentSubmission> findFirstByInvoiceIdOrderByIdDesc(Long invoiceId);

    /** The photo: legacy Base64 or an object-storage reference. Only head office and the sender may see it. */
    @Query(value = "select receipt_data from payment_submissions where id = :id", nativeQuery = true)
    String receiptData(@Param("id") Long id);

    @Modifying(flushAutomatically = true)
    @Query(value = "update payment_submissions set receipt_data = :data where id = :id", nativeQuery = true)
    void saveReceipt(@Param("id") Long id, @Param("data") String data);
}
