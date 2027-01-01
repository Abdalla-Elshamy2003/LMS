package com.manarah.platformsubscription.admin;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import static com.manarah.platformsubscription.admin.PlatformApplicationAdminDtos.*;

@RestController
@RequestMapping("/api/platform/admin/applications")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class PlatformApplicationAdminController {
    private final PlatformApplicationAdminReadService service;
    private final PlatformApplicationReviewService review;
    public PlatformApplicationAdminController(PlatformApplicationAdminReadService service, PlatformApplicationReviewService review) {
        this.service = service; this.review = review;
    }
    @PostMapping("/{id}/confirm-payment")
    public Detail confirmPayment(@AuthenticationPrincipal UserPrincipal actor, HttpServletRequest r, @PathVariable long id,
            @RequestBody com.manarah.platformsubscription.billing.BillingInput.ConfirmPayment body) {
        return review.confirmPayment(actor, scoped(r), id, body);
    }
    @PostMapping("/{id}/approve")
    public Detail approve(@AuthenticationPrincipal UserPrincipal actor, HttpServletRequest r, @PathVariable long id,
            @RequestBody PlatformApplicationReviewService.Approve body) {
        return review.approve(actor, scoped(r), id, body);
    }
    @PostMapping("/{id}/reject")
    public Detail reject(@AuthenticationPrincipal UserPrincipal actor, HttpServletRequest r, @PathVariable long id,
            @RequestBody PlatformApplicationReviewService.Reject body) {
        return review.reject(actor, scoped(r), id, body);
    }
    @GetMapping
    public Applications list(@AuthenticationPrincipal UserPrincipal actor, HttpServletRequest r) {
        return service.list(actor, scoped(r), value(r, "status"), value(r, "accountType"), value(r, "q"),
                integer(r, "size"), value(r, "cursor"));
    }
    @GetMapping("/{id}")
    public Detail detail(@AuthenticationPrincipal UserPrincipal actor, HttpServletRequest r, @PathVariable long id) {
        return service.detail(actor, scoped(r), id);
    }
    @GetMapping("/{id}/invoice")
    public Invoice invoice(@AuthenticationPrincipal UserPrincipal actor, HttpServletRequest r, @PathVariable long id) {
        return service.invoice(actor, scoped(r), id);
    }
    @GetMapping("/{id}/events")
    public Events events(@AuthenticationPrincipal UserPrincipal actor, HttpServletRequest r, @PathVariable long id) {
        return service.events(actor, scoped(r), id, number(r, "afterId"), integer(r, "size"));
    }
    private static boolean scoped(HttpServletRequest r) {
        return r.getHeader("X-Academy-Id") != null || r.getHeader("X-Tenant-Id") != null;
    }
    private static String value(HttpServletRequest r, String name) {
        String[] values = r.getParameterValues(name);
        if (values == null) return null;
        if (values.length != 1) throw invalid();
        return values[0];
    }
    private static Long number(HttpServletRequest r, String name) {
        String v = value(r, name);
        if (v == null) return null;
        try { if (!v.matches("[0-9]+")) throw invalid(); return Long.valueOf(v); }
        catch (NumberFormatException e) { throw invalid(); }
    }
    private static Integer integer(HttpServletRequest r, String name) {
        Long v = number(r, name);
        if (v == null) return null;
        if (v > Integer.MAX_VALUE) throw invalid();
        return v.intValue();
    }
    private static BadRequestException invalid() { return new BadRequestException("INVALID_ADMIN_APPLICATION_QUERY"); }
}
