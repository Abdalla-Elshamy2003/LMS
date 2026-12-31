package com.manarah.platformsubscription;

import com.manarah.security.UserPrincipal;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.HttpStatus;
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

    @PostMapping("/admin/plans")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminPlanView createPlan(@AuthenticationPrincipal UserPrincipal actor,
                                    @RequestHeader(value = "X-Academy-Id", required = false) String academyScope,
                                    @RequestBody CreatePlanRequest request) {
        return service.createPlan(actor, academyScope, request);
    }

    @GetMapping("/admin/plans") @PreAuthorize("hasRole('SUPER_ADMIN')")
    public List<AdminPlanView> adminPlans(@AuthenticationPrincipal UserPrincipal actor,
            @RequestHeader(value="X-Academy-Id",required=false) String scope) {
        return service.adminPlans(actor,scope);
    }
    @GetMapping("/admin/plans/{id}") @PreAuthorize("hasRole('SUPER_ADMIN')")
    public AdminPlanView adminPlan(@AuthenticationPrincipal UserPrincipal actor,
            @RequestHeader(value="X-Academy-Id",required=false) String scope,@PathVariable Long id) {
        return service.adminPlan(actor,scope,id);
    }

    @PostMapping("/admin/plans/{id}/publish")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public AdminPlanView publishPlan(@AuthenticationPrincipal UserPrincipal actor,
                                     @RequestHeader(value = "X-Academy-Id", required = false) String academyScope,
                                     @PathVariable Long id) {
        return service.publishPlan(actor, academyScope, id);
    }
}
