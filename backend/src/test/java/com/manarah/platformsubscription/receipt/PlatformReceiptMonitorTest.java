package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.Test;
import javax.sql.DataSource;
import java.time.Instant;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanPolicy.AlertStage.*;

class PlatformReceiptMonitorTest {
    @Test void exactD22Boundaries(){
        var policy=new PlatformReceiptScanPolicy();var start=Instant.parse("2026-01-01T00:00:00Z");
        assertThat(policy.dueAlerts(start,start.plusSeconds(3600),false,false)).isEmpty();
        assertThat(policy.dueAlerts(start,start.plusSeconds(3600).plusNanos(1),false,false)).containsExactly(SUSTAINED_FAILURE);
        assertThat(policy.dueAlerts(start,start.plusSeconds(86400),false,false)).containsExactly(SUSTAINED_FAILURE,ESCALATED_FAILURE);
        assertThat(policy.dueAlerts(start,start,true,true)).containsExactly(INFECTION,RETRY_EXHAUSTED);
    }
    @Test void observationsFailClosedBeforeDatabaseAccess(){
        var source=mock(DataSource.class);var monitor=new PlatformReceiptMonitor(source,UUID.randomUUID());
        assertThatThrownBy(()->monitor.observe("test",true,UUID.randomUUID(),new byte[32])).isInstanceOf(SecurityException.class);
        verifyNoInteractions(source);
    }
}
