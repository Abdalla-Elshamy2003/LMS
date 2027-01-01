package com.manarah.platformsubscription.receipt;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class PlatformApplicationTrackingDtos {
    private PlatformApplicationTrackingDtos() {}
    public record PlanSnapshot(String code, String name) {}
    public record ApplicationView(String publicRef, String applicationStatus, Instant submittedAt,
            PlanSnapshot plan, String administrativeApprovalStatus, String rejectionReason, String rejectionMessage, boolean receiptIntakeEnabled, Instant observedAt) {}
    public record InitialInvoiceView(String publicRef, Long invoiceId, BigDecimal amount, String currency,
            String invoiceStatus, Instant issuedAt, Instant expiresAt, boolean expired,
            String financialConfirmationStatus, Instant observedAt) {}
    public record PaymentInstructionsView(String publicRef, Long invoiceId, String availability, String reasonCode,
            List<PaymentInstruction> instructions, boolean receiptIntakeEnabled, Instant observedAt) {}
    public record PaymentInstruction(String method, String text) {}
}
