package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdTlsTest.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

class PlatformReceiptClamdProtocolTest {
    @TempDir static Path temp;
    static Credentials credentials;
    @BeforeAll static void setup()throws Exception{credentials=new Credentials(temp);}
    @ParameterizedTest @ValueSource(strings={"normal","infected"})
    void reorderedRepliesAndChunkedImmutableBytes(String mode)throws Exception {
        try(var h=new Harness(credentials,mode,1)) {
            byte[] bytes=new byte[24577];new Random(17).nextBytes(bytes);
            Request q=request(bytes);Arrays.fill(bytes,(byte)0);q.originalBytes()[0]++;
            Result r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(mode.equals("normal")?Outcome.CLEAN:Outcome.INFECTED);
            assertThat(h.verifier.verify(q,r)).isTrue();assertThat(h.transmitted.getFirst()).isEqualTo(q.originalBytes());
            assertThat(r.transcript().digest()).matches("[a-f0-9]{64}");
            assertThat(new PlatformReceiptScanPolicy().evaluate(q,r,1,Instant.now(),0).verifiedVerdict()).isFalse();
        }
    }
    @ParameterizedTest @ValueSource(strings={"bad-id","duplicate","truncated","malformed","missing","unsolicited","bad-pong","reload","error","trailing","read-stall","missing-verdict","truncated-verdict","duplicate-version"})
    void hostileExchangesNeverAuthorizeOrRetry(String mode)throws Exception {
        try(var h=new Harness(credentials,mode,1)) {
            Request q=request(new byte[]{1});Result r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
            var decision=new PlatformReceiptScanPolicy(h.verifier).evaluate(q,r,1,Instant.now(),0);
            assertThat(decision.verifiedVerdict()).isFalse();assertThat(decision.retryAt()).isNull();
        }
    }
    @Test void integrityMismatchDoesNotSendBytes()throws Exception {
        try(var h=new Harness(credentials,"normal",0)) {
            Request q=new Request(UUID.randomUUID(),UUID.randomUUID(),1,new byte[]{1},"0".repeat(64));
            assertThat(h.scanner.scan(q).outcome()).isEqualTo(Outcome.INTEGRITY_FAILURE);assertThat(h.transmitted).isEmpty();
        }
    }
    @ParameterizedTest @ValueSource(strings={"1: PONG", "1: PONG\n\0", "1: \u0080\0"})
    void strictFraming(String value) {
        assertThatThrownBy(()->PlatformReceiptClamdScanner.frame(new ByteArrayInputStream(value.getBytes(StandardCharsets.UTF_8))))
                .isInstanceOf(IOException.class);
    }
    @Test void oversizedFrameIsRejected(){assertThatThrownBy(()->PlatformReceiptClamdScanner.frame(new ByteArrayInputStream("x".repeat(1025).getBytes(StandardCharsets.US_ASCII)))).isInstanceOf(IOException.class);}
    @Test void commandFramingIsNulTerminated()throws Exception {
        var bytes=new ByteArrayOutputStream();PlatformReceiptClamdScanner.command(bytes,"INSTREAM");
        assertThat(bytes.toByteArray()).containsExactly("zINSTREAM\0".getBytes(StandardCharsets.US_ASCII));
    }
    @ParameterizedTest @ValueSource(strings={"MaxFileSize","MaxScanSize","MaxFiles","MaxScanTime","MaxRecursion"})
    void pinnedEngineLimitAlertsNeverAuthorizeInfection(String suffix)throws Exception {
        try(var h=new Harness(credentials,"found:Heuristics.Limits.Exceeded."+suffix,1)) {
            var q=request(new byte[]{1});var r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
            assertThat(r.transcript()).isNull();
            var decision=new PlatformReceiptScanPolicy(h.verifier).evaluate(q,r,1,Instant.now(),0);
            assertThat(decision.verifiedVerdict()).isFalse();assertThat(decision.retryAt()).isNull();
        }
    }
    @ParameterizedTest @ValueSource(strings={"Win.Test.Eicar_HDB-1","Heuristics.Encrypted.Zip","Heuristics.Limits.Exceeded.MaxFiles.Other"})
    void infectionAndOtherHeuristicsAreNotExcluded(String name)throws Exception {
        try(var h=new Harness(credentials,"found:"+name,1)) {
            var q=request(new byte[]{1});var r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(Outcome.INFECTED);assertThat(h.verifier.verify(q,r)).isTrue();
        }
    }
    @Test void cancellationClosesAnOutstandingExchange()throws Exception {
        try(var h=new Harness(credentials,"read-stall",1);var executor=Executors.newSingleThreadExecutor()) {
            var call=executor.submit(()->h.scanner.scan(request(new byte[]{1})));
            long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(2);
            while(h.transmitted.isEmpty() && System.nanoTime()<end)Thread.sleep(5);
            assertThat(h.transmitted).hasSize(1);call.cancel(true);executor.shutdown();
            assertThat(executor.awaitTermination(1,TimeUnit.SECONDS)).isTrue();
        }
    }
    @Test void writeStallIsBoundedAndNeverRetryable()throws Exception {
        try(var h=new Harness(credentials,"write-stall",1)) {
            long start=System.nanoTime();Result r=h.scanner.scan(request(new byte[PlatformReceiptProperties.IMAGE_BYTES]));
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
            assertThat(java.time.Duration.ofNanos(System.nanoTime()-start)).isLessThan(java.time.Duration.ofSeconds(4));
        }
    }
    @Test void totalDeadlineBoundsTrustedEvidenceLookup()throws Exception {
        try(var h=new Harness(credentials,"normal",1,f->{try{Thread.sleep(10000);}catch(InterruptedException cancelled){Thread.currentThread().interrupt();}return f;})) {
            long start=System.nanoTime();Result r=h.scanner.scan(request(new byte[]{1}));
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
            assertThat(java.time.Duration.ofNanos(System.nanoTime()-start)).isLessThan(java.time.Duration.ofSeconds(4));
        }
    }
    @Test void totalDeadlineAlsoBoundsTrustedDatabaseClockLookup()throws Exception {
        try(var h=new Harness(credentials,"normal",1,f->f,()->{
            try{Thread.sleep(10000);}catch(InterruptedException cancelled){Thread.currentThread().interrupt();}return Instant.now();
        })) {
            long start=System.nanoTime();Result r=h.scanner.scan(request(new byte[]{1}));
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);
            assertThat(java.time.Duration.ofNanos(System.nanoTime()-start)).isLessThan(java.time.Duration.ofSeconds(4));
        }
    }
}
