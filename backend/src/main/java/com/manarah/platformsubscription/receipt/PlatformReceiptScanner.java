package com.manarah.platformsubscription.receipt;

import java.util.Objects;
import java.util.UUID;

/** Product-independent boundary only; no production adapter is registered in S1-B1. */
public interface PlatformReceiptScanner {
    Result scan(Request request) throws Exception;

    enum Outcome { CLEAN, INFECTED, TRANSIENT_FAILURE, PERMANENT_FAILURE, UNKNOWN_FAILURE, INTEGRITY_FAILURE }

    /** Copies protect the stored evidence from mutation by an adapter or its caller. */
    record Request(UUID receiptId, UUID attemptId, long fencingGeneration, byte[] originalBytes,
                   String expectedSha256) {
        public Request {
            Objects.requireNonNull(receiptId);
            Objects.requireNonNull(attemptId);
            Objects.requireNonNull(originalBytes);
            if (fencingGeneration < 1 || originalBytes.length < 1
                    || originalBytes.length > PlatformReceiptProperties.IMAGE_BYTES)
                throw new IllegalArgumentException("Invalid scan attempt");
            if (expectedSha256 == null || !expectedSha256.matches("[a-f0-9]{64}"))
                throw new IllegalArgumentException("Invalid evidence digest");
            originalBytes = originalBytes.clone();
        }
        @Override public byte[] originalBytes() { return originalBytes.clone(); }
        @Override public String toString() { return "ReceiptScanRequest[redacted]"; }
    }

    /** Metadata is a claim, not proof of trust. Never include raw adapter errors or evidence bytes. */
    record Result(Outcome outcome, UUID attemptId, String observedSha256, String scannerIdentity,
                  String engineVersion, String signatureVersion, PlatformReceiptClamdVerifier.Transcript transcript) {
        public Result(Outcome outcome, UUID attemptId, String observedSha256, String scannerIdentity,
                      String engineVersion, String signatureVersion) {
            this(outcome, attemptId, observedSha256, scannerIdentity, engineVersion, signatureVersion, null);
        }
        public Result { Objects.requireNonNull(outcome); }
        @Override public String toString() { return "ReceiptScanResult[" + outcome + "]"; }
    }

    /** A future genuine adapter needs independently established trust; a synthetic verdict is insufficient. */
    interface ResultVerifier {
        boolean verify(Request request, Result result);
        /** Worker supplies database time; legacy verifiers retain their functional-interface contract. */
        default boolean verifyAt(Request request, Result result, java.time.Instant trustedNow) {
            return verify(request, result);
        }
    }
}
