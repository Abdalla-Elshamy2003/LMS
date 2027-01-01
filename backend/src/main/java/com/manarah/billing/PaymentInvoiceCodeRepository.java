package com.manarah.billing;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface PaymentInvoiceCodeRepository extends JpaRepository<PaymentInvoiceCode, Long> {
    Optional<PaymentInvoiceCode> findFirstByGatewayInvoiceIdAndGatewayInvoiceKey(String gatewayInvoiceId, String gatewayInvoiceKey);
    Optional<PaymentInvoiceCode> findFirstByGatewayInvoiceKeyOrGatewayInvoiceId(String gatewayInvoiceKey, String gatewayInvoiceId);
    List<PaymentInvoiceCode> findByInvoiceIdOrderByIdDesc(Long invoiceId);
}
