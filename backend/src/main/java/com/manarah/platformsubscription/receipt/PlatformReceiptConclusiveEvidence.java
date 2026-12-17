package com.manarah.platformsubscription.receipt;

import java.time.*;
import java.util.*;

/** Public metadata, never a bearer capability or a worker-minted authorization. */
public record PlatformReceiptConclusiveEvidence(UUID receiptId,UUID attemptId,long generation,
        int attemptNumber,UUID workerId,String workerPrincipal,String originalSha256,String scannerIdentity,
        String verdict,String engine,String signatures,Instant publishedAt,String definitionsSha256,
        String peerSha256,String sessionSha256,String loadedBeforeSha256,String loadedAfterSha256,
        String transcriptSha256,Instant observedAt,Instant timeLower,Instant timeUpper) {
    public PlatformReceiptConclusiveEvidence {
        Objects.requireNonNull(receiptId);Objects.requireNonNull(attemptId);Objects.requireNonNull(workerId);
        if(generation<1 || attemptNumber<1 || attemptNumber>4 || !Set.of("CLEAN","INFECTED").contains(verdict))
            throw new IllegalArgumentException("Invalid conclusive identity");
        for(String value:List.of(originalSha256,definitionsSha256,peerSha256,sessionSha256,
                loadedBeforeSha256,loadedAfterSha256,transcriptSha256))
            if(!value.matches("[a-f0-9]{64}"))throw new IllegalArgumentException("Invalid evidence digest");
        for(String value:List.of(workerPrincipal,scannerIdentity,engine,signatures))
            if(value.isBlank() || value.length()>200)throw new IllegalArgumentException("Invalid provenance");
        Objects.requireNonNull(publishedAt);Objects.requireNonNull(observedAt);
        Objects.requireNonNull(timeLower);Objects.requireNonNull(timeUpper);
        if(timeUpper.isBefore(timeLower) || Duration.between(timeLower,timeUpper).compareTo(Duration.ofSeconds(5))>0
                || observedAt.isBefore(timeLower.minusSeconds(300)) || observedAt.isAfter(timeUpper)
                || publishedAt.isBefore(timeUpper.minusSeconds(86400)) || publishedAt.isAfter(timeLower.plusSeconds(300)))
            throw new SecurityException("Unbounded or stale conclusive evidence");
    }
    @Override public String toString(){return "IndependentConclusiveEvidence[redacted]";}
}
