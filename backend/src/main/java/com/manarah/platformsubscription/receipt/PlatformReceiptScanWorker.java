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
    private final boolean independent;
    public PlatformReceiptScanWorker(PlatformReceiptScanRepository repository,PlatformReceiptScanner scanner,
        PlatformReceiptScanPolicy policy,String identity,UUID worker,Duration timeout,Duration heartbeat) {
        this.repository=Objects.requireNonNull(repository);this.scanner=Objects.requireNonNull(scanner);
        this.policy=Objects.requireNonNull(policy);this.worker=Objects.requireNonNull(worker);
        if(identity==null || identity.isBlank() || identity.length()>200)throw new IllegalArgumentException("Scanner identity required");
        this.identity=identity;execution=new BoundedCall(timeout,heartbeat);
        independent=false;
    }
    /** Dispatch-only worker. No authority datasource, scanner client key, or trust provider. */
    public PlatformReceiptScanWorker(PlatformReceiptScanRepository repository,String identity,UUID worker,
            Duration timeout,Duration heartbeat) {
        this.repository=Objects.requireNonNull(repository);this.worker=Objects.requireNonNull(worker);
        if(identity==null || identity.isBlank() || identity.length()>200)throw new IllegalArgumentException("Scanner identity required");
        this.identity=identity;scanner=null;policy=new PlatformReceiptScanPolicy();independent=true;
        execution=new BoundedCall(timeout,heartbeat);
    }
    public synchronized Run runOnce(){return runOnce(null);}
    public synchronized Run runOnce(UUID relatedOutage) {
        if(execution.busy())return Run.BUSY;
        repository.recover();
        ScanClaim claim=repository.claim(worker,identity);if(claim==null)return Run.IDLE;
        UUID authorityRequest=null;
        try {
            Evidence evidence=repository.evidence(claim);
            UUID attempt=UUID.nameUUIDFromBytes((claim.receiptId()+":"+claim.generation()).getBytes(StandardCharsets.UTF_8));
            Request request=new Request(claim.receiptId(),attempt,claim.generation(),evidence.bytes(),evidence.sha256());
            Result result=null;
            try {
                if(independent) {
                    authorityRequest=repository.requestAuthority(claim);UUID dispatch=authorityRequest;
                    if(execution.invoke(()->repository.awaitAuthority(dispatch,claim),()->repository.heartbeat(claim)))
                        return Run.COMPLETED;
                } else result=execution.invoke(()->scanner.scan(request),()->repository.heartbeat(claim));
            }
            catch(OwnershipLost|PersistenceFailure e){throw e;}
            catch(InterruptedException e){Thread.currentThread().interrupt();return Run.OWNERSHIP_LOST;}
            catch(Exception ignored){/* Unknown result is classified locally; raw adapter errors are discarded. */}
            if(result!=null && !identity.equals(result.scannerIdentity()))result=null;
            var decision=policy.evaluate(request,result,claim.attempt(),repository.databaseNow(),0);
            // A legacy classifier cannot create authenticated scanner audit evidence.
            // Even a genuine local result cannot confer the independent database capability.
            if(decision.verifiedVerdict() || decision.outcome()==Outcome.CLEAN || decision.outcome()==Outcome.INFECTED)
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
        } catch(OwnershipLost e){
            // Authority commit may win the race with the worker's last heartbeat.
            try {
                if(authorityRequest!=null && "COMPLETED".equals(repository.authorityStatus(authorityRequest,claim)))return Run.COMPLETED;
            } catch(OwnershipLost stillLost){/* The current owner/lease really was lost. */}
            return Run.OWNERSHIP_LOST;
        }
    }
    @Override public void close(){execution.close();}
}
