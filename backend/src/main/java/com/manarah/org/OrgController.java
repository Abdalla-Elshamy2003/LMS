package com.manarah.org;

import com.manarah.org.domain.Branch;
import com.manarah.org.domain.Room;
import com.manarah.security.UserPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/org")
@Tag(name = "Organisation")
public class OrgController {
    private static final String BRANCHES = "hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN')";
    private static final String ROOMS = "hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')";

    private final OrgService service;

    public OrgController(OrgService service) { this.service = service; }

    @GetMapping("/branches")
    public List<Branch> branches(@AuthenticationPrincipal UserPrincipal actor) { return service.branches(actor); }

    @PostMapping("/branches")
    @PreAuthorize(BRANCHES)
    public Branch createBranch(@AuthenticationPrincipal UserPrincipal actor, @RequestBody OrgService.BranchRequest req) {
        return service.saveBranch(actor, null, req);
    }

    @PutMapping("/branches/{id}")
    @PreAuthorize(BRANCHES)
    public Branch updateBranch(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestBody OrgService.BranchRequest req) {
        return service.saveBranch(actor, id, req);
    }

    @DeleteMapping("/branches/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(BRANCHES)
    public void deleteBranch(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) { service.deleteBranch(actor, id); }

    @GetMapping("/rooms")
    public List<Room> rooms(@AuthenticationPrincipal UserPrincipal actor) { return service.rooms(actor); }

    @PostMapping("/rooms")
    @PreAuthorize(ROOMS)
    public Room createRoom(@AuthenticationPrincipal UserPrincipal actor, @RequestBody OrgService.RoomRequest req) {
        return service.saveRoom(actor, null, req);
    }

    @PutMapping("/rooms/{id}")
    @PreAuthorize(ROOMS)
    public Room updateRoom(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestBody OrgService.RoomRequest req) {
        return service.saveRoom(actor, id, req);
    }

    @DeleteMapping("/rooms/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize(ROOMS)
    public void deleteRoom(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) { service.deleteRoom(actor, id); }
}
