package com.manarah.platformsubscription;

import com.manarah.security.UserPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import static com.manarah.platformsubscription.PlatformSubscriptionDtos.*;

@RestController
@RequestMapping("/api/platform")
@PreAuthorize("hasAnyRole('SUPER_ADMIN','CENTER_ADMIN','TEACHER')")
public class PlatformSubscriptionController {
    private final PlatformSubscriptionService service;

    public PlatformSubscriptionController(PlatformSubscriptionService service) {
        this.service = service;
    }

    @GetMapping("/plans")
    public List<PlanView> plans(@AuthenticationPrincipal UserPrincipal actor,
                                @RequestHeader(value = "X-Academy-Id", required = false) String academyScope) {
        return service.plans(actor, academyScope);
    }

    @GetMapping("/subscriptions/me")
    public MineView mine(@AuthenticationPrincipal UserPrincipal actor,
                         @RequestHeader(value = "X-Academy-Id", required = false) String academyScope) {
        return service.mine(actor, academyScope);
    }
}
