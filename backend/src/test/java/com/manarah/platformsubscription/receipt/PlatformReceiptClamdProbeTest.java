package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import java.nio.file.Path;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdTlsTest.*;

class PlatformReceiptClamdProbeTest {
    @TempDir static Path temp;
    static Credentials credentials;
    @BeforeAll static void setup()throws Exception{credentials=new Credentials(temp);}
    @Test void pairedControlsProduceEpisodeBoundSingleUseRecoveryEvidence()throws Exception {
        try(var h=new Harness(credentials,"normal",2)) {
            var probe=new PlatformReceiptClamdProbe(h.scanner,h.verifier);UUID episode=UUID.randomUUID();
            var report=probe.run(episode);assertThat(report.recovered()).isTrue();
            byte[] digest=HexFormat.of().parseHex(report.evidenceDigest());var verify=probe.recoveryVerifier();
            assertThat(verify.verify("localhost",true,UUID.randomUUID(),digest)).isFalse();
            assertThat(verify.verify("other",true,episode,digest)).isFalse();
            assertThat(verify.verify("localhost",false,episode,digest)).isFalse();
            assertThat(verify.verify("localhost",true,episode,new byte[32])).isFalse();
            assertThat(verify.verify("localhost",true,episode,digest)).isTrue();
            assertThat(verify.verify("localhost",true,episode,digest)).isFalse();
            assertThat(new PlatformReceiptProperties().isEnabled()).isFalse();
        }
    }
    @Test void alwaysCleanCannotPassPositiveControl()throws Exception {
        try(var h=new Harness(credentials,"always-clean",2)) {
            var probe=new PlatformReceiptClamdProbe(h.scanner,h.verifier);var episode=UUID.randomUUID();var r=probe.run(episode);
            assertThat(r.recovered()).isFalse();assertThat(r.evidenceDigest()).matches("[a-f0-9]{64}");
            var verifier=probe.observationVerifier();var digest=HexFormat.of().parseHex(r.evidenceDigest());
            assertThat(verifier.verify("localhost",true,null,digest)).isFalse();
            assertThat(verifier.verify("other",false,episode,digest)).isFalse();
            assertThat(verifier.verify("localhost",false,UUID.randomUUID(),digest)).isFalse();
            assertThat(verifier.verify("localhost",false,episode,digest)).isTrue();
            assertThat(verifier.verify("localhost",false,episode,digest)).isFalse();
        }
    }
    @Test void staleLoadedDatabaseCannotRecoverOutage()throws Exception {
        try(var h=new Harness(credentials,"normal",2,f->null)) {
            var r=new PlatformReceiptClamdProbe(h.scanner,h.verifier).run(UUID.randomUUID());assertThat(r.recovered()).isFalse();
        }
    }
    @Test void pairedFailuresCanOpenOutageButNeverRecoverIt()throws Exception {
        try(var h=new Harness(credentials,"normal",0)) {
            h.server.close();var probe=new PlatformReceiptClamdProbe(h.scanner,h.verifier);
            var report=probe.run(null);assertThat(report.recovered()).isFalse();
            byte[] digest=HexFormat.of().parseHex(report.evidenceDigest());
            assertThat(probe.recoveryVerifier().verify("localhost",true,null,digest)).isFalse();
            var observations=probe.observationVerifier();
            assertThat(observations.verify("localhost",false,null,digest)).isTrue();
            assertThat(observations.verify("localhost",false,null,digest)).isFalse();
        }
    }
    @Test void expiredFailureObservationIsRejected()throws Exception {
        var time=new java.util.concurrent.atomic.AtomicReference<>(java.time.Instant.now());
        try(var h=new Harness(credentials,"normal",0,f->f,time::get)) {
            h.server.close();var probe=new PlatformReceiptClamdProbe(h.scanner,h.verifier);var report=probe.run(null);
            time.set(time.get().plusSeconds(301));
            assertThat(probe.observationVerifier().verify("localhost",false,null,HexFormat.of().parseHex(report.evidenceDigest()))).isFalse();
        }
    }
}
