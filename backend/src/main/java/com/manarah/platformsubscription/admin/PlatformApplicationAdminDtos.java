package com.manarah.platformsubscription.admin;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.manarah.platformsubscription.PlatformPlanCatalogService.Terms;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Nullable fields are emitted explicitly, including exhausted pagination cursors. */
public final class PlatformApplicationAdminDtos {
    private PlatformApplicationAdminDtos() {}
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record PlanSnapshot(String code, String name, BigDecimal price, String currency) {}
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Item(long id, String publicRef, Instant submittedAt, String applicationStatus,
            String applicantName, String email, String phone, String institutionName, String institutionType,
            String accountType, String expectedStudents, String expectedTeachers, PlanSnapshot plan,
            String invoiceStatus, Instant invoiceExpiresAt, boolean invoiceExpired) {}
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Applications(List<Item> items, String nextCursor, Instant observedAt) {}
    /** What was decided, by whom and when; every field is null until that step happens. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Review(BigDecimal receivedAmount, String paymentMethod, String paymentReference, LocalDate receivedOn, String paymentNotes,
            String paymentConfirmedBy, Instant paymentConfirmedAt, String rejectReason, String rejectMessage, String decidedBy,
            Instant decidedAt, Long ownerId, String username) {}
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Detail(@JsonUnwrapped Item application, String message, long planId, Terms planTerms,
            String availability, String administrativeApprovalStatus, String financialConfirmationStatus,
            String provisioningAvailability, String subscriptionStatus, String receiptEvidence,
            boolean receiptIntakeEnabled, Review review, Instant observedAt) {}
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Invoice(long invoiceId, BigDecimal amount, String currency, String invoiceStatus,
            Instant issuedAt, Instant expiresAt, boolean expired, String financialConfirmationStatus,
            Instant observedAt) {}
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Event(long id, String eventType, Instant occurredAt) {}
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Events(List<Event> items, Long nextCursor, Instant observedAt) {}
}
