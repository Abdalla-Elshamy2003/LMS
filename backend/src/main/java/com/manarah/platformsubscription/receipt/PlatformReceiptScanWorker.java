package com.manarah.platformsubscription.receipt;

import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

/** Inert until explicitly constructed and invoked; verifier defaults to fail closed in policy. */
public final class PlatformReceiptScanWorker implements AutoCloseable {
    private final PlatformReceiptScanRepository repository;
    private final PlatformReceiptScanner scanner;
    private final PlatformReceiptScanPolicy policy;
    private final String identity;
    private final UUID worker;
    private final BoundedCall execution;
    public PlatformReceiptScanWorker(PlatformReceiptScanRepository repository,PlatformReceiptScanner scanner,
        PlatformReceiptScanPolicy policy,String identity,UUID worker,Duration timeout,Duration heartbeat) {
        this.repository=Objects.requireNonNull(repository);this.scanner=Objects.requireNonNull(scanner);
        this.policy=Objects.requireNonNull(policy);this.worker=Objects.requireNonNull(worker);
        if(identity==null || identity.isBlank() || identity.length()>200)throw new IllegalArgumentException("Scanner identity required");
        this.identity=identity;execution=new BoundedCall(timeout,heartbeat);
    }
    public synchronized Run runOnce(){return runOnce(null);}
    public synchronized Run runOnce(UUID relatedOutage) {
        if(execution.busy())return Run.BUSY;
        repository.recover();
        ScanClaim claim=repository.claim(worker,identity);if(claim==null)return Run.IDLE;
        try {
            Evidence evidence=repository.evidence(claim);
            UUID attempt=UUID.nameUUIDFromBytes((claim.receiptId()+":"+claim.generation()).getBytes(StandardCharsets.UTF_8));
            Request request=new Request(claim.receiptId(),attempt,claim.generation(),evidence.bytes(),evidence.sha256());
            Result result=null;
            try {result=execution.invoke(()->scanner.scan(request),()->repository.heartbeat(claim));}
            catch(OwnershipLost|PersistenceFailure e){throw e;}
            catch(InterruptedException e){Thread.currentThread().interrupt();return Run.OWNERSHIP_LOST;}
            catch(Exception ignored){/* Unknown result is classified locally; raw adapter errors are discarded. */}
            if(result!=null && !identity.equals(result.scannerIdentity()))result=null;
            var decision=policy.evaluate(request,result,claim.attempt(),repository.databaseNow(),0);
            // A legacy classifier cannot create authenticated scanner audit evidence.
            if(decision.verifiedVerdict() && result.transcript()==null)
                decision=new PlatformReceiptScanPolicy.Decision(Outcome.UNKNOWN_FAILURE,false,null,false);
            // Mandatory last renewal/check also covers adapters returning just after lease loss.
            repository.heartbeat(claim);
            // Audit digest binds the locally verified decision to evidence and attempt. It is
            // NOT a substitute for the independently supplied ResultVerifier or product trust.
            String audit="LOCAL_FAILURE_V1:"+attempt+":"+claim.generation()+":"+evidence.sha256()+":"+decision.outcome();
            boolean verdict=decision.verifiedVerdict();
            byte[] digest=HexFormat.of().parseHex(verdict?result.transcript().digest():PlatformReceiptFingerprint.hash(audit.getBytes(StandardCharsets.UTF_8)));
            repository.finish(claim,decision.outcome(),digest,verdict?result.observedSha256():null,
                verdict?result.engineVersion():null,verdict?result.signatureVersion():null,
                decision.outcome()==Outcome.CLEAN?null:relatedOutage);
            return Run.COMPLETED;
        } catch(OwnershipLost e){return Run.OWNERSHIP_LOST;}
    }
    @Override public void close(){execution.close();}
}
