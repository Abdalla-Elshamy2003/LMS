package com.manarah.platformsubscription.receipt;

import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Objects;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.Outcome;

/** Stateless policy only. Callers must supply committed attempt counts and persisted episode clocks.
 * No scheduler, database transition, scanner bean, or external delivery is enabled here. */
public final class PlatformReceiptScanPolicy {
    public static final int MAX_ATTEMPTS = 4;
    private static final long[] RETRY_SECONDS = {60, 300, 900};
    private final PlatformReceiptScanner.ResultVerifier verifier;

    /** Fail closed until a genuine trust verifier is separately implemented and commissioned. */
    public PlatformReceiptScanPolicy() { this((request, result) -> false); }
    public PlatformReceiptScanPolicy(PlatformReceiptScanner.ResultVerifier verifier) {
        this.verifier = Objects.requireNonNull(verifier);
    }

    /** A verified result is only a candidate for a future fenced DB transition, never access permission. */
    public record Decision(Outcome outcome, boolean verifiedVerdict, Instant retryAt, boolean retryExhausted) {}
    public enum AlertStage { SUSTAINED_FAILURE, ESCALATED_FAILURE, INFECTION, RETRY_EXHAUSTED }

    /** jitterFraction is supplied by the caller in [-0.1, 0.1]; the chosen due time must be persisted once. */
    public Decision evaluate(PlatformReceiptScanner.Request request, PlatformReceiptScanner.Result result,
                             int completedAttempts, Instant now, double jitterFraction) {
        Objects.requireNonNull(request);
        Objects.requireNonNull(now);
        if (completedAttempts < 1 || completedAttempts > MAX_ATTEMPTS
                || !Double.isFinite(jitterFraction) || Math.abs(jitterFraction) > 0.1)
            throw new IllegalArgumentException("Invalid retry inputs");
        if (!PlatformReceiptFingerprint.hash(request.originalBytes()).equals(request.expectedSha256()))
            return halt(Outcome.INTEGRITY_FAILURE);
        if (result == null || !request.attemptId().equals(result.attemptId())) return halt(Outcome.UNKNOWN_FAILURE);
        Outcome outcome = result.outcome();
        // An untrusted failure classification must not trigger an automatic retry either.
        try {
            if (!verifier.verifyAt(request, result, now)) return halt(Outcome.UNKNOWN_FAILURE);
        } catch (RuntimeException untrusted) { return halt(Outcome.UNKNOWN_FAILURE); }
        if (outcome == Outcome.CLEAN || outcome == Outcome.INFECTED) {
            if (!request.expectedSha256().equals(result.observedSha256())) return halt(Outcome.INTEGRITY_FAILURE);
            if (blank(result.scannerIdentity()) || blank(result.engineVersion()) || blank(result.signatureVersion()))
                return halt(Outcome.UNKNOWN_FAILURE);
            return new Decision(outcome, true, null, false);
        }
        if (outcome != Outcome.TRANSIENT_FAILURE) return halt(outcome);
        if (completedAttempts == MAX_ATTEMPTS) return new Decision(outcome, false, null, true);
        long millis = Math.round(RETRY_SECONDS[completedAttempts - 1] * 1000 * (1 + jitterFraction));
        return new Decision(outcome, false, now.plusMillis(millis), false);
    }

    /** Receipt and scanner-wide episodes invoke this separately with their own durable start times.
     * Delivery, acknowledgement, retries, and restart times must never replace failureStartedAt. */
    public EnumSet<AlertStage> dueAlerts(Instant failureStartedAt, Instant now,
                                        boolean verifiedInfection, boolean retryExhausted) {
        Objects.requireNonNull(now);
        var stages = EnumSet.noneOf(AlertStage.class);
        if (verifiedInfection) stages.add(AlertStage.INFECTION);
        if (retryExhausted) stages.add(AlertStage.RETRY_EXHAUSTED);
        if (failureStartedAt != null) {
            if (failureStartedAt.isAfter(now)) throw new IllegalArgumentException("Failure clock is in the future");
            Duration elapsed = Duration.between(failureStartedAt, now);
            if (elapsed.compareTo(Duration.ofHours(1)) > 0) stages.add(AlertStage.SUSTAINED_FAILURE);
            if (elapsed.compareTo(Duration.ofHours(24)) >= 0) stages.add(AlertStage.ESCALATED_FAILURE);
        }
        return stages;
    }
    private static Decision halt(Outcome outcome) { return new Decision(outcome, false, null, false); }
    private static boolean blank(String value) { return value == null || value.isBlank(); }
}
