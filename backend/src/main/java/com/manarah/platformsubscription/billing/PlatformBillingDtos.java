package com.manarah.platformsubscription.billing;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class PlatformBillingDtos {
    private PlatformBillingDtos() {}

    /** {@code limit} null = no limit in the plan. */
    @JsonInclude(JsonInclude.Include.ALWAYS)
    public record Pair(long used, Long limit) {}
    public record Usage(Pair teacherSeats, Pair activeStudents, Pair storageBytes, Instant measuredAt) {}

    public record PlanChange(Long id, String ownerName, String ownerType, Long subscriptionId, String currentPlanKey, String targetPlanKey, String state,
                             LocalDate effectiveDate, BigDecimal amountDue, String note, String decisionReason, Instant requestedAt) {}
    public record UpcomingInvoice(String planKey, LocalDate periodStart, LocalDate periodEnd, BigDecimal baseAmount, long activeStudents,
                                  Long studentLimit, long extraStudents, BigDecimal extraStudentPrice, BigDecimal extraStudentsCharge,
                                  BigDecimal total) {}
    /** The owner's own view. {@code status} LEGACY = on the platform with no subscription recorded; never restricted. */
    public record OwnerSubscription(Long id, String planCode, String planKey, String status, BigDecimal monthlyFee, LocalDate startedAt,
                                    LocalDate currentPeriodStart, LocalDate currentPeriodEnd, LocalDate nextRenewalDate, LocalDate graceEndsAt,
                                    LocalDate bonusAppliedAt, Instant lastConfirmedPaymentAt, boolean courseManagementLocked, String pauseReason,
                                    PlanChange pendingPlanChange, UpcomingInvoice upcomingInvoice) {}

    public record InvoiceOwner(long id, String name, String type) {}
    public record Invoice(long id, String number, String kind, LocalDate periodStart, LocalDate periodEnd, String planKey, BigDecimal baseAmount,
                          int extraStudents, BigDecimal extraStudentPrice, BigDecimal extraStudentsCharge, BigDecimal total, int bonusDays,
                          String paymentMethod, String paymentState, String reference, BigDecimal claimedAmount, BigDecimal receivedAmount,
                          LocalDate receivedOn, Instant submittedAt, Instant verifiedAt, String rejectionReason, Long subscriptionId, InvoiceOwner owner) {}
    public record InvoicePage(List<Invoice> items, long total, int page, int size, List<String> periods) {}
    public record InvoiceSummary(BigDecimal confirmedThisMonthAmount, BigDecimal pendingAmount, long pendingCount, BigDecimal rejectedAmount,
                                 long rejectedCount, long totalCount, Instant asOf) {}

    public record AdminRow(long id, long ownerId, String ownerName, String ownerType, String planKey, String status, BigDecimal monthlyFee,
                           LocalDate startedAt, LocalDate currentPeriodEnd, LocalDate nextRenewalDate, LocalDate graceEndsAt, String pauseReason,
                           Usage usage, String paymentState, Long pendingInvoiceId, PlanChange planChange, UpcomingInvoice upcomingInvoice) {}
    public record AdminSummary(long active, long pendingReview, long expiringWithin7Days, BigDecimal monthlyRentalRevenue,
                               Map<String, Long> planCounts, long teacherAccounts, long centerAccounts, long legacyOwners) {}
    public record LegacyOwner(long id, String name, String type) {}

    public record RenewalRequest(String reference, BigDecimal amount, String method) {}
    public record PlanChangeRequest(String targetPlanKey, String note) {}
    public record PlanDecision(BigDecimal monthlyPrice, String reason) {}
    public record ChangePlan(String planKey, BigDecimal monthlyPrice) {}
    public record Reason(String reason) {}
    public record StartSubscription(Long ownerId, String planKey, BigDecimal monthlyPrice, BillingInput.ConfirmPayment payment) {}
}
