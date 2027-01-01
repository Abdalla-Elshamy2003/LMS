package com.manarah.billing;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

/** A payment a student sent for a subscription request, waiting for head office to check it. */
@Entity @Table(name = "payment_submissions") @Getter @Setter
public class PaymentSubmission {
    public static final String SUBMITTED = "SUBMITTED", APPROVED = "APPROVED", REJECTED = "REJECTED";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    private Long tenantId;
    private Long studentId;
    private Long planSubscriptionId;
    private String methodCode;
    private BigDecimal amount;
    private String reference = "";
    private String sender = "";
    private String receiptType;
    // The photo itself (receipt_data) is deliberately not mapped: loading a payment must never load megabytes of image.
    // PaymentSubmissionRepository#receiptData and #saveReceipt read and write it.
    private String status = SUBMITTED;
    private String note = "";
    private Long reviewedBy;
    private Instant reviewedAt;
    private Instant createdAt = Instant.now();
    /** The invoice this payment answers (every payment goes through one since V40). */
    private Long invoiceId;
}
