package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import java.time.Duration;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

class PlatformReceiptScanWorkerTest {
    @TempDir static java.nio.file.Path tlsTemp;
    static PlatformReceiptClamdTlsTest.Credentials credentials;
    @BeforeAll static void tlsCredentials()throws Exception{credentials=new PlatformReceiptClamdTlsTest.Credentials(tlsTemp);}
    final PlatformReceiptScanRepository repo=mock(PlatformReceiptScanRepository.class);
    final ScanClaim claim=new ScanClaim(UUID.randomUUID(),UUID.randomUUID(),4,4);
    final String hash=PlatformReceiptFingerprint.hash(new byte[]{1});
    PlatformReceiptScanWorker worker(PlatformReceiptScanner scanner,boolean trusted) {
        when(repo.claim(any(),eq("test"))).thenReturn(claim);
        when(repo.evidence(claim)).thenReturn(new Evidence(new byte[]{1},hash));
        when(repo.databaseNow()).thenReturn(java.time.Instant.parse("2026-12-14T00:00:00Z"));
        return new PlatformReceiptScanWorker(repo,scanner,new PlatformReceiptScanPolicy((q,r)->trusted),"test",
            claim.workerId(),Duration.ofMillis(150),Duration.ofMillis(20));
    }
    Result result(Request request,Outcome outcome){return new Result(outcome,request.attemptId(),hash,"test","engine","signature");}
    @ParameterizedTest @EnumSource(Outcome.class)
    void classifiedResultsUseFencedCompletion(Outcome outcome) {
        try(var worker=worker(q->result(q,outcome),true)) {
            assertThat(worker.runOnce()).isEqualTo(Run.COMPLETED);
            var persisted=(outcome==Outcome.CLEAN || outcome==Outcome.INFECTED)?Outcome.UNKNOWN_FAILURE:outcome;
            verify(repo).finish(eq(claim),eq(persisted),any(),any(),any(),any(),isNull());
            verify(repo).recover();verify(repo).heartbeat(claim);
        }
    }
    @Test void untrustedCleanIsUnknown(){
        try(var worker=worker(q->result(q,Outcome.CLEAN),false)){
            worker.runOnce();verify(repo).finish(eq(claim),eq(Outcome.UNKNOWN_FAILURE),any(),isNull(),isNull(),isNull(),isNull());
        }
    }
    @Test void wrongScannerIdentityIsUnknown(){
        try(var worker=worker(q->new Result(Outcome.CLEAN,q.attemptId(),hash,"other","e","s"),true)){
            worker.runOnce();verify(repo).finish(eq(claim),eq(Outcome.UNKNOWN_FAILURE),any(),isNull(),isNull(),isNull(),isNull());
        }
    }
    @Test void heartbeatLossNeverCompletes(){
        try(var worker=worker(q->{Thread.sleep(80);return result(q,Outcome.CLEAN);},true)){
            doThrow(new OwnershipLost()).when(repo).heartbeat(claim);
            assertThat(worker.runOnce()).isEqualTo(Run.OWNERSHIP_LOST);
            verify(repo,never()).finish(any(),any(),any(),any(),any(),any(),any());
        }
    }
    @Test void timeoutIsUnknownAndBounded(){
        try(var worker=worker(q->{Thread.sleep(10_000);return result(q,Outcome.CLEAN);},true)){
            assertThat(worker.runOnce()).isEqualTo(Run.COMPLETED);
            verify(repo).finish(eq(claim),eq(Outcome.UNKNOWN_FAILURE),any(),isNull(),isNull(),isNull(),isNull());
        }
    }
    @Test void fourthAttemptCrashRecoveryDoesNotInventAnotherClaim(){
        try(var worker=worker(q->{throw new AssertionError("No scanner invocation permitted");},true)){
            when(repo.claim(any(),any())).thenReturn(null);
            assertThat(worker.runOnce()).isEqualTo(Run.IDLE);verify(repo).recover();verify(repo,never()).evidence(any());
        }
    }
    @Test void staleCompletionIsTyped(){
        try(var worker=worker(q->result(q,Outcome.CLEAN),true)){
            doThrow(new OwnershipLost()).when(repo).finish(any(),any(),any(),any(),any(),any(),any());
            assertThat(worker.runOnce()).isEqualTo(Run.OWNERSHIP_LOST);
        }
    }
    @Test void verifiedTranscriptDigestIsPersistedExactly()throws Exception {
        try(var h=new PlatformReceiptClamdTlsTest.Harness(credentials,"normal",1)) {
            var captured=new java.util.concurrent.atomic.AtomicReference<Result>();
            configureClamdClaim();
            try(var worker=new PlatformReceiptScanWorker(repo,q->{Result r=h.scanner.scan(q);captured.set(r);return r;},
                    new PlatformReceiptScanPolicy(h.verifier),"localhost",claim.workerId(),Duration.ofSeconds(3),Duration.ofMillis(50))) {
                assertThat(worker.runOnce()).isEqualTo(Run.COMPLETED);
                var audit=org.mockito.ArgumentCaptor.forClass(byte[].class);
                verify(repo).finish(eq(claim),eq(Outcome.CLEAN),audit.capture(),eq(hash),eq("1.4.0"),eq("12345"),isNull());
                assertThat(HexFormat.of().formatHex(audit.getValue())).isEqualTo(captured.get().transcript().digest());
                verify(repo).databaseNow();
            }
        }
    }
    @Test void finalOwnershipLossRejectsEvenAuthenticatedVerdict()throws Exception {
        try(var h=new PlatformReceiptClamdTlsTest.Harness(credentials,"normal",1)) {
            var returned=new java.util.concurrent.atomic.AtomicBoolean();configureClamdClaim();
            doAnswer(invocation->{if(returned.get())throw new OwnershipLost();return null;}).when(repo).heartbeat(claim);
            try(var worker=new PlatformReceiptScanWorker(repo,q->{Result r=h.scanner.scan(q);returned.set(true);return r;},
                    new PlatformReceiptScanPolicy(h.verifier),"localhost",claim.workerId(),Duration.ofSeconds(3),Duration.ofMillis(50))) {
                assertThat(worker.runOnce()).isEqualTo(Run.OWNERSHIP_LOST);
                verify(repo,never()).finish(any(),any(),any(),any(),any(),any(),any());
            }
        }
    }
    @Test void leaseLossCancelsRealAdapterExchange()throws Exception {
        try(var h=new PlatformReceiptClamdTlsTest.Harness(credentials,"read-stall",1)) {
            configureClamdClaim();doThrow(new OwnershipLost()).when(repo).heartbeat(claim);
            try(var worker=new PlatformReceiptScanWorker(repo,h.scanner,new PlatformReceiptScanPolicy(h.verifier),
                    "localhost",claim.workerId(),Duration.ofSeconds(3),Duration.ofMillis(50))) {
                assertThat(worker.runOnce()).isEqualTo(Run.OWNERSHIP_LOST);
                verify(repo,never()).finish(any(),any(),any(),any(),any(),any(),any());
            }
        }
    }
    private void configureClamdClaim(){
        when(repo.claim(any(),eq("localhost"))).thenReturn(claim);
        when(repo.evidence(claim)).thenReturn(new Evidence(new byte[]{1},hash));
        when(repo.databaseNow()).thenAnswer(invocation->java.time.Instant.now());
    }
    @Test void databaseTimeRevalidatesFreshnessBeforePersistence()throws Exception {
        try(var h=new PlatformReceiptClamdTlsTest.Harness(credentials,"normal",1)) {
            configureClamdClaim();when(repo.databaseNow()).thenAnswer(invocation->java.time.Instant.now().plusSeconds(301));
            try(var worker=new PlatformReceiptScanWorker(repo,h.scanner,new PlatformReceiptScanPolicy(h.verifier),
                    "localhost",claim.workerId(),Duration.ofSeconds(3),Duration.ofMillis(50))) {
                assertThat(worker.runOnce()).isEqualTo(Run.COMPLETED);
                verify(repo).finish(eq(claim),eq(Outcome.UNKNOWN_FAILURE),any(),isNull(),isNull(),isNull(),isNull());
            }
        }
    }
}
