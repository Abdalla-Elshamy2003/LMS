package com.manarah.platformsubscription;

import com.manarah.identity.domain.Role;
import com.manarah.security.UserPrincipal;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static com.manarah.platformsubscription.PlatformSubscriptionDtos.*;

class PlatformSubscriptionControllerTest {
    @Test
    void delegatesAuthenticatedPrincipalAndHeaderToService() {
        PlatformSubscriptionService service = mock(PlatformSubscriptionService.class);
        PlatformSubscriptionController controller = new PlatformSubscriptionController(service);
        UserPrincipal actor = new UserPrincipal(7L, 11L, null, "Owner", "owner@example.test", Role.SUPER_ADMIN);
        when(service.plans(actor, null)).thenReturn(List.of());
        when(service.mine(actor, null)).thenReturn(new MineView(11L, "STANDARD", null));

        assertThat(controller.plans(actor, null)).isEmpty();
        assertThat(controller.mine(actor, null).subscription()).isNull();
        verify(service).plans(actor, null);
        verify(service).mine(actor, null);
    }

    @Test
    void forwardsAcademyHeaderForFailClosedServiceCheck() {
        PlatformSubscriptionService service = mock(PlatformSubscriptionService.class);
        PlatformSubscriptionController controller = new PlatformSubscriptionController(service);
        UserPrincipal actor = new UserPrincipal(7L, 11L, null, "Owner", "owner@example.test", Role.SUPER_ADMIN);
        controller.plans(actor, "17");
        verify(service).plans(actor, "17");
    }
}
