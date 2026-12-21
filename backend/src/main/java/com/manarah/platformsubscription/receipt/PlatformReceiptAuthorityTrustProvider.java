package com.manarah.platformsubscription.receipt;

import javax.sql.DataSource;
import java.time.*;
import java.util.*;

/** Deployment SPI for the SEPARATE process. No implementation or service registration is supplied.
 * Implementations must own independent credentials, authentic loaded-state attestation and bounded
 * UTC, and continuously assure JVM/JSSE AND database clocks. Worker-provided assertions are forbidden.
 * All operations must be bounded/cancellable; no transaction may span scanner/network operations. */
public interface PlatformReceiptAuthorityTrustProvider {
    boolean independentlyCommissioned();
    DataSource authorityDataSource();
    PlatformReceiptClamdSettings scannerSettings();
    TimeWindow trustedTime();
    String verifiedDefinitionsSha256(PlatformReceiptClamdVerifier.Binding binding);
    void assertJvmAndDatabaseClockAssured(TimeWindow window);
    /** Independently verify archived stale-failure or fresh paired-control evidence. Missing evidence
     * MUST throw. A worker reason string, bare hash, or current rescan is not historical proof. */
    Map<String,Object> verifiedAssessment(UUID receipt,long generation,UUID episode,String kind);
    record TimeWindow(Instant lower,Instant upper) {
        public TimeWindow {
            Objects.requireNonNull(lower);Objects.requireNonNull(upper);
            if(upper.isBefore(lower) || Duration.between(lower,upper).compareTo(Duration.ofSeconds(5))>0)
                throw new SecurityException("UTC uncertainty exceeds five seconds");
        }
    }
}
