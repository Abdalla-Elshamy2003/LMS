package com.manarah.platformsubscription.receipt;

import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

/** Construct only in the independently controlled process, never in an ordinary worker.
 * A class boundary alone provides no independence; the deployment SPI is a mandatory trust boundary. */
public final class PlatformReceiptConclusiveAuthority {
    // Retained evidence contains no verified pinned-engine limit names. No guessed exclusions.
    // A separately authorized R5 correction must establish the shared classifier before enabling this.
    public static boolean classificationEstablished(){return false;}
    private final PlatformReceiptAuthorityTrustProvider trust;
    public PlatformReceiptConclusiveAuthority(PlatformReceiptAuthorityTrustProvider trust) {
        this.trust=Objects.requireNonNull(trust);
        if(!trust.independentlyCommissioned())throw new SecurityException("Independent trust provider unavailable");
    }
    public PlatformReceiptConclusiveEvidence scan(PlatformReceiptConclusiveResultService.Claim c)throws Exception {
        if(!classificationEstablished())throw new SecurityException("Pinned limit-detection family remains unverified");
        var before=trust.trustedTime();trust.assertJvmAndDatabaseClockAssured(before);
        if(!PlatformReceiptFingerprint.hash(c.originalBytes()).equals(c.originalSha256()))
            throw new SecurityException("Original evidence changed");
        var settings=trust.scannerSettings();
        if(!settings.serverName().equals(c.scannerIdentity()))throw new SecurityException("Scanner identity mismatch");
        var verifier=new PlatformReceiptClamdVerifier(settings);var scanner=new PlatformReceiptClamdScanner(settings,verifier);
        var request=new Request(c.receiptId(),c.attemptId(),c.generation(),c.originalBytes(),c.originalSha256());
        Result result=scanner.scan(request);
        if(result.outcome()!=Outcome.CLEAN && result.outcome()!=Outcome.INFECTED)return null;
        var binding=verifier.binding(request,result);
        var after=trust.trustedTime();trust.assertJvmAndDatabaseClockAssured(after);
        return new PlatformReceiptConclusiveEvidence(c.receiptId(),c.attemptId(),c.generation(),c.attemptNumber(),
                c.workerId(),c.workerPrincipal(),c.originalSha256(),c.scannerIdentity(),result.outcome().name(),
                result.engineVersion(),result.signatureVersion(),binding.before().databasePublishedAt(),
                trust.verifiedDefinitionsSha256(binding),binding.peer(),
                binding.localSession().substring(binding.localSession().lastIndexOf(':')+1),
                binding.before().evidenceSha256(),binding.after().evidenceSha256(),binding.transcriptDigest(),
                binding.completedAt(),after.lower(),after.upper());
    }
}
