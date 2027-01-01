package com.manarah.platformsubscription.billing;

import com.manarah.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

import static com.manarah.platformsubscription.billing.PlatformBillingDtos.*;

/** What an owner sees and sends about their own subscription and sales share. The owner always comes from the session. */
@RestController
@RequestMapping("/api/me")
@PreAuthorize("hasAnyRole('TEACHER','CENTER_ADMIN')")
public class OwnerBillingController {
    private final PlatformBillingService billing;
    private final SettlementService settlements;

    public OwnerBillingController(PlatformBillingService billing, SettlementService settlements) { this.billing = billing; this.settlements = settlements; }

    static boolean scoped(HttpServletRequest r) { return r.getHeader("X-Academy-Id") != null || r.getHeader("X-Tenant-Id") != null; }

    @GetMapping("/platform-subscription")
    public OwnerSubscription mine(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.mine(a, scoped(r)); }
    @GetMapping("/platform-subscription/usage")
    public Usage usage(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.myUsage(a, scoped(r)); }
    @GetMapping("/platform-subscription/invoices")
    public List<Invoice> invoices(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.myInvoices(a, scoped(r)); }
    @GetMapping("/platform-subscription/invoices/{id}")
    public Invoice invoice(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id) { return billing.myInvoice(a, scoped(r), id); }
    @PostMapping("/platform-subscription/renewals") @ResponseStatus(HttpStatus.CREATED)
    public Invoice renew(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestBody RenewalRequest body) { return billing.requestRenewal(a, scoped(r), body); }
    @GetMapping("/platform-subscription/plan-change-requests")
    public List<PlanChange> changes(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.myPlanChanges(a, scoped(r)); }
    @PostMapping("/platform-subscription/plan-change-requests") @ResponseStatus(HttpStatus.CREATED)
    public PlanChange change(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestBody PlanChangeRequest body) { return billing.requestPlanChange(a, scoped(r), body); }
    @DeleteMapping("/platform-subscription/plan-change-requests/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id) { billing.cancelPlanChange(a, scoped(r), id); }

    @GetMapping("/settlements/summary")
    public SettlementService.Summary summary(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestParam(required = false) String period) { return settlements.summary(a, scoped(r), period); }
    @GetMapping("/settlements/lines")
    public List<SettlementService.Line> lines(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestParam(required = false) String period,
                                              @RequestParam(defaultValue = "false") boolean adjustmentsOnly) { return settlements.lines(a, scoped(r), period, adjustmentsOnly); }
    @GetMapping("/settlements/payouts")
    public List<SettlementService.Payout> payouts(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return settlements.payouts(a, scoped(r)); }
    @PostMapping("/settlements/requests") @ResponseStatus(HttpStatus.CREATED)
    public SettlementService.Payout request(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return settlements.request(a, scoped(r)); }
}
