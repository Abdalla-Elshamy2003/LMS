package com.manarah.platformsubscription.receipt;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.fasterxml.jackson.databind.SerializationFeature;
import javax.sql.DataSource;
import java.sql.*;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;

/** Explicit invocation only; owns a dedicated authority datasource, never a SCAN datasource.
 * SQL authenticates session_user and checks capability separation on every operation.
 * No Spring bean, timer, controller, intake wiring, secrets or default credentials. */
public final class PlatformReceiptConclusiveResultService {
    public record Claim(UUID requestId,UUID receiptId,UUID attemptId,UUID workerId,String workerPrincipal,
                        long generation,int attemptNumber,String scannerIdentity,byte[] originalBytes,String originalSha256) {
        public Claim {originalBytes=originalBytes.clone();}
        @Override public byte[] originalBytes(){return originalBytes.clone();}
        @Override public String toString(){return "IndependentClaim[redacted]";}
    }
    private final DataSource source;
    private final UUID instance=UUID.randomUUID();
    private final PlatformReceiptAuthorityTrustProvider trust;
    private final PlatformReceiptConclusiveAuthority authority;
    private final ObjectMapper json=new ObjectMapper().registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    public PlatformReceiptConclusiveResultService(PlatformReceiptAuthorityTrustProvider trust) {
        this.trust=Objects.requireNonNull(trust);authority=new PlatformReceiptConclusiveAuthority(trust);
        source=Objects.requireNonNull(trust.authorityDataSource());
    }
    public boolean runOnce()throws Exception {
        if(!PlatformReceiptConclusiveAuthority.classificationEstablished())
            throw new SecurityException("Conclusive service disabled pending verified R5 classification");
        Claim c=query(source,"SELECT * FROM public.s1w_authority_take(?)",r->r.next()?new Claim(
                r.getObject("request_id",UUID.class),r.getObject("receipt_id",UUID.class),r.getObject("attempt_id",UUID.class),
                r.getObject("worker_id",UUID.class),r.getString("worker_principal"),r.getLong("generation"),
                r.getInt("attempt_number"),r.getString("scanner_identity"),r.getBytes("original_image"),r.getString("original_sha256")):null,instance);
        if(c==null)return false;
        PlatformReceiptConclusiveEvidence e=authority.scan(c);
        if(e==null){call(source,"SELECT public.s1w_authority_nonconclusive(?)",c.requestId());return true;}
        String payload=json.writeValueAsString(e);
        UUID authorization=query(source,"SELECT public.s1w_authority_issue(?,?,?::jsonb,?)",r->{r.next();return r.getObject(1,UUID.class);},
                c.requestId(),UUID.randomUUID(),payload,Timestamp.from(e.timeUpper().plusSeconds(20)));
        // Separate autocommit calls; finalization revalidates lease, bindings, issuer and expiry.
        call(source,"SELECT public.s1w_authority_finalize(?)",authorization);
        return true;
    }
    public UUID recordAssessment(UUID receipt,long generation,UUID episode,String kind)throws Exception {
        if(!Set.of("STALE_FAILURE","FRESH_HEALTH").contains(kind))throw new IllegalArgumentException("Assessment kind");
        if("FRESH_HEALTH".equals(kind) && !PlatformReceiptConclusiveAuthority.classificationEstablished())
            throw new SecurityException("Fresh positive-control classification is not commissioned");
        var window=trust.trustedTime();trust.assertJvmAndDatabaseClockAssured(window);
        // The independent provider must verify archived failure / fresh paired health evidence itself.
        var evidence=trust.verifiedAssessment(receipt,generation,episode,kind);
        return query(source,"SELECT public.s1w_authority_record_assessment(?,?,?,?,?::jsonb)",r->{r.next();return r.getObject(1,UUID.class);},
                receipt,generation,episode,kind,json.writeValueAsString(evidence));
    }
}
