package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import java.time.Duration;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;

class PlatformReceiptOutboxWorkerTest {
    final PlatformReceiptOutboxRepository repo=mock(PlatformReceiptOutboxRepository.class);
    final Alert alert=new Alert(UUID.randomUUID(),UUID.randomUUID(),2,"{\"synthetic\":true}");
    PlatformReceiptOutboxWorker worker(PlatformReceiptAlertSink sink){
        when(repo.claim(any())).thenReturn(alert);
        return new PlatformReceiptOutboxWorker(repo,sink,alert.workerId(),Duration.ofMillis(100),Duration.ofMillis(10));
    }
    @ParameterizedTest @EnumSource(PlatformReceiptAlertSink.Result.class)
    void preservesEventIdentityAndRecordsOutcome(PlatformReceiptAlertSink.Result result){
        try(var worker=worker((id,payload)->{assertThat(id).isEqualTo(alert.id());assertThat(payload).isEqualTo(alert.payload());return result;})){
            assertThat(worker.runOnce()).isEqualTo(Run.COMPLETED);verify(repo).finish(alert,result);verify(repo).recover();
        }
    }
    @Test void unknownProviderFailureSchedulesDurableRetry(){
        try(var worker=worker((id,payload)->{throw new Exception("sensitive provider response");})){
            worker.runOnce();verify(repo).finish(alert,PlatformReceiptAlertSink.Result.TRANSIENT_FAILURE);
        }
    }
    @Test void lostHeartbeatNeverAcknowledgesDelivery(){
        try(var worker=worker((id,payload)->{Thread.sleep(50);return PlatformReceiptAlertSink.Result.DELIVERED;})){
            doThrow(new OwnershipLost()).when(repo).heartbeat(alert);
            assertThat(worker.runOnce()).isEqualTo(Run.OWNERSHIP_LOST);verify(repo,never()).finish(any(),any());
        }
    }
    @Test void timeoutRetainsObligation(){
        try(var worker=worker((id,payload)->{Thread.sleep(10_000);return PlatformReceiptAlertSink.Result.DELIVERED;})){
            worker.runOnce();verify(repo).finish(alert,PlatformReceiptAlertSink.Result.TRANSIENT_FAILURE);
        }
    }
}
