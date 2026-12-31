package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import java.net.*;
import java.nio.file.Path;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdTlsTest.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdSettings.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

class PlatformReceiptClamdVerifierTest {
    @TempDir static Path temp;
    static Credentials credentials;
    @BeforeAll static void setup()throws Exception{credentials=new Credentials(temp);}
    @Test void opaqueTranscriptBindsAllResultAndRequestFields()throws Exception {
        try(var h=new Harness(credentials,"normal",1)) {
            Request q=request(new byte[]{1,2});Result r=h.scanner.scan(q);
            assertThat(h.verifier.verify(q,r)).isTrue();
            assertThat(h.verifier.verifyAt(q,r,Instant.now().plusSeconds(301))).isFalse();
            assertThat(h.verifier.verifyAt(q,r,Instant.now().minusSeconds(301))).isFalse();
            assertThat(new PlatformReceiptClamdVerifier(h.settings).verify(q,r)).isFalse();
            assertThat(h.verifier.verify(new Request(UUID.randomUUID(),q.attemptId(),1,q.originalBytes(),q.expectedSha256()),r)).isFalse();
            assertThat(h.verifier.verify(new Request(q.receiptId(),UUID.randomUUID(),1,q.originalBytes(),q.expectedSha256()),r)).isFalse();
            assertThat(h.verifier.verify(new Request(q.receiptId(),q.attemptId(),2,q.originalBytes(),q.expectedSha256()),r)).isFalse();
            assertThat(h.verifier.verify(q,new Result(Outcome.CLEAN,r.attemptId(),r.observedSha256(),r.scannerIdentity(),r.engineVersion(),r.signatureVersion()))).isFalse();
            assertThat(h.verifier.verify(q,new Result(Outcome.INFECTED,r.attemptId(),r.observedSha256(),r.scannerIdentity(),r.engineVersion(),r.signatureVersion(),r.transcript()))).isFalse();
            assertThat(h.verifier.verify(q,new Result(Outcome.CLEAN,r.attemptId(),"0".repeat(64),r.scannerIdentity(),r.engineVersion(),r.signatureVersion(),r.transcript()))).isFalse();
            assertThat(h.verifier.verify(q,new Result(Outcome.CLEAN,r.attemptId(),r.observedSha256(),"other",r.engineVersion(),r.signatureVersion(),r.transcript()))).isFalse();
            assertThat(h.verifier.verify(q,new Result(Outcome.CLEAN,r.attemptId(),r.observedSha256(),r.scannerIdentity(),"other",r.signatureVersion(),r.transcript()))).isFalse();
            assertThat(h.verifier.verify(q,new Result(Outcome.CLEAN,r.attemptId(),r.observedSha256(),r.scannerIdentity(),r.engineVersion(),"other",r.transcript()))).isFalse();
            assertThat(r.toString()).doesNotContain(q.expectedSha256());assertThat(r.transcript().toString()).contains("not scanner-signed");
        }
    }
    @ParameterizedTest @ValueSource(strings={"stale","future-database","future-observation","old-observation","missing","unbound","bad-evidence"})
    void staleUnknownOrUnboundLoadedStateNeverAuthorizes(String mode)throws Exception {
        try(var h=new Harness(credentials,"normal",1,f->switch(mode){
            case "stale"->new Freshness(f.context(),Instant.now().minusSeconds(86401),f.observedAt(),f.evidenceSha256());
            case "future-database"->new Freshness(f.context(),Instant.now().plusSeconds(301),f.observedAt(),f.evidenceSha256());
            case "future-observation"->new Freshness(f.context(),f.databasePublishedAt(),Instant.now().plusSeconds(301),f.evidenceSha256());
            case "old-observation"->new Freshness(f.context(),f.databasePublishedAt(),Instant.now().minusSeconds(301),f.evidenceSha256());
            case "missing"->null;
            case "unbound"->new Freshness(new Context(f.context().peerPin(),"other",f.context().signatures(),f.context().sessionNonce()),f.databasePublishedAt(),f.observedAt(),f.evidenceSha256());
            default->new Freshness(f.context(),f.databasePublishedAt(),f.observedAt(),"unverified");
        })) {
            Request q=request(new byte[]{1});Result r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);assertThat(h.verifier.verify(q,r)).isFalse();
        }
    }
    @Test void exactFreshnessBoundaries()throws Exception {
        try(var h=new Harness(credentials,"normal",0)) {
            Instant now=Instant.parse("2026-12-14T00:00:00Z");Context c=new Context(credentials.serverPin,"e","s","nonce");
            assertThat(h.verifier.fresh(new Freshness(c,now.minusSeconds(86400),now,"a".repeat(64)),c,now)).isTrue();
            assertThat(h.verifier.fresh(new Freshness(c,now.minusSeconds(86400).minusNanos(1),now,"a".repeat(64)),c,now)).isFalse();
            assertThat(h.verifier.fresh(new Freshness(c,now.plusSeconds(300),now,"a".repeat(64)),c,now)).isTrue();
            assertThat(h.verifier.fresh(new Freshness(c,now.plusSeconds(300).plusNanos(1),now,"a".repeat(64)),c,now)).isFalse();
        }
    }
    @ParameterizedTest @ValueSource(strings={"MaxFileSize","MaxScanSize","MaxFiles","MaxScanTime","MaxRecursion"})
    void localRecordCannotMisclassifyKnownLimitAsInfection(String suffix)throws Exception {
        try(var h=new Harness(credentials,"normal",0)) {
            var q=request(new byte[]{1});var now=Instant.now();String nonce="local:test";
            var context=new Context(credentials.serverPin,"1.5.5","12345",nonce);
            var fresh=new Freshness(context,now.minusSeconds(1),now,"a".repeat(64));
            var replies=Map.of(1,"PONG",2,"ClamAV 1.5.5/12345/date",3,"stream: Heuristics.Limits.Exceeded."+suffix+" FOUND",4,"ClamAV 1.5.5/12345/date");
            var r=h.verifier.record(q,Outcome.INFECTED,q.expectedSha256(),1,credentials.serverPin,nonce,"1.5.5","12345",replies,fresh,fresh,now);
            assertThat(h.verifier.verifyAt(q,r,now)).isFalse();
            assertThatThrownBy(()->h.verifier.binding(q,r)).isInstanceOf(SecurityException.class);
        }
    }
    @Test void onlyLocallyObservedConnectFailureGetsBoundedRetries()throws Exception {
        try(var h=new Harness(credentials,"normal",0)) {
            h.server.close();Request q=request(new byte[]{1});Result r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(Outcome.TRANSIENT_FAILURE);assertThat(h.verifier.verify(q,r)).isTrue();
            var policy=new PlatformReceiptScanPolicy(h.verifier);Instant now=Instant.now();
            for(int attempt=1;attempt<=3;attempt++)assertThat(policy.evaluate(q,r,attempt,now,0).retryAt()).isEqualTo(now.plusSeconds(new int[]{60,300,900}[attempt-1]));
            assertThat(policy.evaluate(q,r,4,now,0).retryExhausted()).isTrue();
            Result forged=new Result(Outcome.TRANSIENT_FAILURE,q.attemptId(),null,"localhost",null,null);
            assertThat(policy.evaluate(q,forged,1,now,0).retryAt()).isNull();
        }
    }
    @Test void missingPostScanLoadedStateRejectsOtherwiseCleanReply()throws Exception {
        var calls=new java.util.concurrent.atomic.AtomicInteger();
        try(var h=new Harness(credentials,"normal",1,f->calls.incrementAndGet()==1?f:null)) {
            Request q=request(new byte[]{1});Result r=h.scanner.scan(q);
            assertThat(h.transmitted).hasSize(1);assertThat(calls).hasValue(2);
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);assertThat(r.transcript()).isNull();
        }
    }
    @Test void changedLoadedPublicationCannotAuthorizeClean()throws Exception {
        var calls=new java.util.concurrent.atomic.AtomicInteger();
        try(var h=new Harness(credentials,"normal",1,f->calls.incrementAndGet()==1?f:
                new Freshness(f.context(),f.databasePublishedAt().plusSeconds(1),f.observedAt(),f.evidenceSha256()))) {
            assertThat(h.scanner.scan(request(new byte[]{1})).outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
        }
    }
}
