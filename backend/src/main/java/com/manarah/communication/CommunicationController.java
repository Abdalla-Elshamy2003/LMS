package com.manarah.communication;

import com.manarah.security.UserPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/communication")
@Tag(name = "Communication")
public class CommunicationController {
    private static final String SENDERS = "hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER','SUPPORT')";

    private final BroadcastService broadcasts;

    public CommunicationController(BroadcastService broadcasts) { this.broadcasts = broadcasts; }

    /** Only the announcements addressed to the reader; the people who send them see all of them. */
    @GetMapping("/announcements")
    public List<BroadcastService.AnnouncementView> announcements(@AuthenticationPrincipal UserPrincipal actor) {
        return broadcasts.list(actor);
    }

    @GetMapping("/audience")
    @PreAuthorize(SENDERS)
    public BroadcastService.AudienceView audience(@AuthenticationPrincipal UserPrincipal actor,
                                                  @RequestParam(defaultValue = "ALL") String audience) {
        return broadcasts.audience(actor, audience);
    }

    @PostMapping("/broadcast")
    @PreAuthorize(SENDERS)
    public BroadcastService.BroadcastResult broadcast(@AuthenticationPrincipal UserPrincipal actor,
                                                      @RequestBody BroadcastService.BroadcastRequest req) {
        return broadcasts.send(actor, req);
    }
}
