package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.Test;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;
import static org.assertj.core.api.Assertions.*;

class PlatformReceiptWorkerActivationTest {
    @Test void noAutomaticRegistrationOrScheduling(){
        for(Class<?> type:new Class<?>[]{PlatformReceiptScanWorker.class,PlatformReceiptOutboxWorker.class,
            PlatformReceiptMonitor.class,PlatformReceiptScanRepository.class,PlatformReceiptOutboxRepository.class,
            PlatformReceiptClamdSettings.class,PlatformReceiptClamdScanner.class,PlatformReceiptClamdVerifier.class,PlatformReceiptClamdProbe.class}){
            assertThat(AnnotatedElementUtils.hasAnnotation(type,Component.class)).isFalse();
            for(var method:type.getDeclaredMethods())assertThat(AnnotatedElementUtils.hasAnnotation(method,Scheduled.class)).isFalse();
        }
        assertThat(new PlatformReceiptProperties().isEnabled()).isFalse();
    }
    @Test void sensitiveDtosAreRedactedAndEvidenceCopied(){
        byte[] bytes={1};var evidence=new PlatformReceiptWorkerDtos.Evidence(bytes,"hash");bytes[0]=2;
        evidence.bytes()[0]=3;assertThat(evidence.bytes()).containsExactly((byte)1);
        assertThat(evidence.toString()).isEqualTo("Evidence[redacted]");
        assertThat(new PlatformReceiptWorkerDtos.Alert(null,null,0,"secret").toString()).doesNotContain("secret");
    }
}
