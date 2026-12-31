package com.manarah.platformsubscription.receipt;

import java.time.Duration;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;

public final class PlatformReceiptOutboxWorker implements AutoCloseable {
    private final PlatformReceiptOutboxRepository repository;
    private final PlatformReceiptAlertSink sink;
    private final UUID worker;
    private final BoundedCall execution;
    public PlatformReceiptOutboxWorker(PlatformReceiptOutboxRepository repository,PlatformReceiptAlertSink sink,
        UUID worker,Duration timeout,Duration heartbeat) {
        this.repository=Objects.requireNonNull(repository);this.sink=Objects.requireNonNull(sink);
        this.worker=Objects.requireNonNull(worker);execution=new BoundedCall(timeout,heartbeat);
    }
    public synchronized Run runOnce() {
        if(execution.busy())return Run.BUSY;
        repository.recover();Alert alert=repository.claim(worker);if(alert==null)return Run.IDLE;
        try {
            PlatformReceiptAlertSink.Result result;
            try {result=execution.invoke(()->sink.deliver(alert.id(),alert.payload()),()->repository.heartbeat(alert));}
            catch(OwnershipLost|PersistenceFailure e){throw e;}
            catch(InterruptedException e){Thread.currentThread().interrupt();return Run.OWNERSHIP_LOST;}
            catch(Exception ignored){result=PlatformReceiptAlertSink.Result.TRANSIENT_FAILURE;}
            if(result==null)result=PlatformReceiptAlertSink.Result.TRANSIENT_FAILURE;
            repository.heartbeat(alert);repository.finish(alert,result);return Run.COMPLETED;
        } catch(OwnershipLost e){return Run.OWNERSHIP_LOST;}
    }
    @Override public void close(){execution.close();}
}
