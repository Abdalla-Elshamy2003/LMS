package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanPolicy.AlertStage.*;

class PlatformReceiptScanPolicyTest {
    private static final Instant NOW = Instant.parse("2026-12-13T12:00:00Z");
    private Request request() {
        byte[] bytes = {1,2,3};
        return new Request(UUID.randomUUID(), UUID.randomUUID(), 1, bytes, PlatformReceiptFingerprint.hash(bytes));
    }
    private Result result(Request request, Outcome outcome) {
        return new Result(outcome,request.attemptId(),request.expectedSha256(),"synthetic-test-only","test-engine","test-signatures");
    }
    @Test void evidenceIsDefensivelyCopiedAndNeverPrinted() {
        byte[] bytes = {1,2,3};
        var r = new Request(UUID.randomUUID(),UUID.randomUUID(),1,bytes,PlatformReceiptFingerprint.hash(bytes));
        bytes[0]=9; r.originalBytes()[1]=9;
        assertThat(r.originalBytes()).containsExactly((byte)1,(byte)2,(byte)3);
        assertThat(r.toString()).isEqualTo("ReceiptScanRequest[redacted]");
    }
    @Test void defaultTrustRejectsSyntheticCleanAndInfectedVerdicts() {
        var r=request(); var policy=new PlatformReceiptScanPolicy();
        for(var outcome:new Outcome[]{Outcome.CLEAN,Outcome.INFECTED,Outcome.TRANSIENT_FAILURE}) {
            var decision=policy.evaluate(r,result(r,outcome),1,NOW,0);
            assertThat(decision.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
            assertThat(decision.verifiedVerdict()).isFalse(); assertThat(decision.retryAt()).isNull();
        }
    }
    @Test void explicitlyIsolatedVerifierProducesCandidateOnlyAndRequiresMetadata() {
        var r=request(); var policy=new PlatformReceiptScanPolicy((input, verdict)->true);
        assertThat(policy.evaluate(r,result(r,Outcome.CLEAN),1,NOW,0).verifiedVerdict()).isTrue();
        var missing=new Result(Outcome.CLEAN,r.attemptId(),r.expectedSha256(),"test",null,"test");
        assertThat(policy.evaluate(r,missing,1,NOW,0).verifiedVerdict()).isFalse();
        var broken=new PlatformReceiptScanPolicy((input,verdict)->{throw new IllegalStateException("synthetic");});
        assertThat(broken.evaluate(r,result(r,Outcome.CLEAN),1,NOW,0).verifiedVerdict()).isFalse();
    }
    @Test void digestAndCorrelationMismatchCannotBeReleasedOrRetried() {
        var r=request(); var policy=new PlatformReceiptScanPolicy((input,verdict)->true);
        var wrongDigest=new Result(Outcome.CLEAN,r.attemptId(),"0".repeat(64),"test","test","test");
        assertThat(policy.evaluate(r,wrongDigest,1,NOW,0).outcome()).isEqualTo(Outcome.INTEGRITY_FAILURE);
        var wrongInput=new Request(r.receiptId(),r.attemptId(),1,r.originalBytes(),"0".repeat(64));
        assertThat(policy.evaluate(wrongInput,result(r,Outcome.CLEAN),1,NOW,0).outcome()).isEqualTo(Outcome.INTEGRITY_FAILURE);
        var wrongAttempt=new Result(Outcome.CLEAN,UUID.randomUUID(),r.expectedSha256(),"test","test","test");
        assertThat(policy.evaluate(r,wrongAttempt,1,NOW,0).outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
        assertThat(policy.evaluate(r,null,1,NOW,0).retryAt()).isNull();
    }
    @Test void onlyTransientFailureGetsThreeBoundedRetries() {
        var r=request(); var policy=new PlatformReceiptScanPolicy((input,verdict)->true); var transientResult=result(r,Outcome.TRANSIENT_FAILURE);
        long[] delays={60,300,900};
        for(int n=1;n<=3;n++) {
            assertThat(policy.evaluate(r,transientResult,n,NOW,0).retryAt()).isEqualTo(NOW.plusSeconds(delays[n-1]));
            assertThat(policy.evaluate(r,transientResult,n,NOW,-0.1).retryAt()).isEqualTo(NOW.plusMillis(delays[n-1]*900));
            assertThat(policy.evaluate(r,transientResult,n,NOW,0.1).retryAt()).isEqualTo(NOW.plusMillis(delays[n-1]*1100));
        }
        var exhausted=policy.evaluate(r,transientResult,4,NOW,0);
        assertThat(exhausted.retryExhausted()).isTrue(); assertThat(exhausted.retryAt()).isNull();
        for(var outcome:new Outcome[]{Outcome.PERMANENT_FAILURE,Outcome.UNKNOWN_FAILURE,Outcome.INTEGRITY_FAILURE})
            assertThat(policy.evaluate(r,result(r,outcome),1,NOW,0).retryAt()).isNull();
        assertThatThrownBy(()->policy.evaluate(r,transientResult,5,NOW,0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(()->policy.evaluate(r,transientResult,1,NOW,0.11)).isInstanceOf(IllegalArgumentException.class);
    }
    @Test void alertsUseIndependentFailureEpisodeClocksAndExactThresholds() {
        var policy=new PlatformReceiptScanPolicy();
        assertThat(policy.dueAlerts(NOW.minusSeconds(3600),NOW,false,false)).isEmpty();
        assertThat(policy.dueAlerts(NOW.minusSeconds(3601),NOW,false,false)).containsExactly(SUSTAINED_FAILURE);
        assertThat(policy.dueAlerts(NOW.minusSeconds(86400),NOW,false,false)).containsExactly(SUSTAINED_FAILURE,ESCALATED_FAILURE);
        assertThat(policy.dueAlerts(null,NOW,true,true)).containsExactly(INFECTION,RETRY_EXHAUSTED);
        assertThat(policy.dueAlerts(NOW.minusSeconds(120),NOW,false,false)).isEmpty();
        assertThat(policy.dueAlerts(NOW.minusSeconds(3601),NOW,false,false)).containsExactly(SUSTAINED_FAILURE);
        assertThatThrownBy(()->policy.dueAlerts(NOW.plusSeconds(1),NOW,false,false)).isInstanceOf(IllegalArgumentException.class);
    }
}
