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
            var probe=new PlatformReceiptClamdProbe(h.scanner,h.verifier);var r=probe.run(UUID.randomUUID());
            assertThat(r.recovered()).isFalse();assertThat(r.evidenceDigest()).isNull();
        }
    }
    @Test void staleLoadedDatabaseCannotRecoverOutage()throws Exception {
        try(var h=new Harness(credentials,"normal",2,f->null)) {
            var r=new PlatformReceiptClamdProbe(h.scanner,h.verifier).run(UUID.randomUUID());assertThat(r.recovered()).isFalse();
        }
    }
}
