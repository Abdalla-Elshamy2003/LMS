package com.manarah.platformsubscription.billing;

import com.manarah.platformsubscription.PlatformPlan;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;

/**
 * An owner's latest subscription and the rules that follow from its dates. The state is worked out from the dates each
 * time it is asked for, so nothing has to run on time for a period to end; only a pause is stored.
 */
record RentalSubscription(long id, long tenantId, String storedStatus, Instant startsAt, Instant expiresAt, Integer anchorDay,
                          String pauseReason, PlatformPlan plan, BigDecimal agreedPrice,
                          PlatformPlan nextPlan, LocalDate nextPlanFrom, BigDecimal nextAgreedPrice,
                          PlatformPlan scheduledPlan, BigDecimal scheduledPrice) {
    static final int GRACE_DAYS = 7, BONUS_DAYS = 14, SOON_DAYS = 7;

    record Period(LocalDate start, LocalDate end, int anchorDay) {}

    LocalDate startDate() { return LocalDate.ofInstant(startsAt, BillingInput.CAIRO); }
    LocalDate endDate() { return LocalDate.ofInstant(expiresAt, BillingInput.CAIRO); }
    Instant graceEndsAt() { return expiresAt.plus(GRACE_DAYS, ChronoUnit.DAYS); }

    String status(Instant now) {
        if (!"ACTIVE".equals(storedStatus)) return storedStatus;
        if (now.isBefore(expiresAt)) return now.plus(SOON_DAYS, ChronoUnit.DAYS).isBefore(expiresAt) ? "ACTIVE" : "EXPIRING_SOON";
        return now.isBefore(graceEndsAt()) ? "GRACE" : "EXPIRED";
    }

    /** Course management is read-only once the paid period has ended, or while an administrator has paused it. */
    static boolean locked(String status) { return "GRACE".equals(status) || "EXPIRED".equals(status) || "SUSPENDED".equals(status); }

    /** The plan the next invoice is for: an approved change first, then one already paid for, then today's. */
    PlatformPlan renewalPlan() { return scheduledPlan != null ? scheduledPlan : nextPlan != null ? nextPlan : plan; }
    BigDecimal renewalPrice() { return price(renewalPlan(), scheduledPlan != null ? scheduledPrice : nextPlan != null ? nextAgreedPrice : agreedPrice); }
    BigDecimal monthlyFee() { return price(plan, agreedPrice); }
    private static BigDecimal price(PlatformPlan p, BigDecimal agreed) { return agreed != null ? agreed : p.getPrice(); }

    /**
     * The month a payment confirmed today buys. Paid on time or within the grace days, it follows the last period with no
     * gap and no free days; after them the owner had nothing, so it begins today.
     */
    Period nextPeriod(LocalDate today) {
        LocalDate end = endDate();
        if (!today.isBefore(end.plusDays(GRACE_DAYS))) return new Period(today, monthAfter(today, today.getDayOfMonth()), today.getDayOfMonth());
        int anchor = anchorDay == null ? end.getDayOfMonth() : anchorDay;
        return new Period(end, monthAfter(end, anchor), anchor);
    }

    /** The same day next month; the 29th to 31st fall on a shorter month's last day and come back after it. */
    static LocalDate monthAfter(LocalDate from, int anchorDay) {
        YearMonth next = YearMonth.from(from).plusMonths(1);
        return next.atDay(Math.min(anchorDay, next.lengthOfMonth()));
    }

    /** An owner's first payment: a calendar month, and the gift days once. */
    static Period firstPeriod(LocalDate confirmedOn, boolean bonus) {
        LocalDate end = monthAfter(confirmedOn, confirmedOn.getDayOfMonth()).plusDays(bonus ? BONUS_DAYS : 0);
        return new Period(confirmedOn, end, end.getDayOfMonth());
    }
}
