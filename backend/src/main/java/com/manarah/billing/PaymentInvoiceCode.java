package com.manarah.billing;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/**
 * One Fawry code issued for an invoice. Renewing an expired invoice issues another, and the student may still pay the
 * older one, so every code is kept and the gateway's webhook is matched against all of them.
 */
@Entity @Table(name = "payment_invoice_codes") @Getter @Setter
public class PaymentInvoiceCode {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private Long invoiceId;
    private String gatewayInvoiceId;
    private String gatewayInvoiceKey;
    private String fawryCode;
    private Instant issuedAt = Instant.now();
    /** When the gateway reported this code paid. */
    private Instant paidAt;
}
