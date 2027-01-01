package com.manarah.platformsubscription.billing;

import com.manarah.platformsubscription.billing.BillingInput.ConfirmPayment;
import com.manarah.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

import static com.manarah.platformsubscription.billing.OwnerBillingController.scoped;
import static com.manarah.platformsubscription.billing.PlatformBillingDtos.*;

/** The platform administrators' side: subscriptions, rental invoices, plan changes and settlements. Each call is checked again in the service. */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class AdminBillingController {
    private final PlatformBillingService billing;
    private final SettlementService settlements;

    public AdminBillingController(PlatformBillingService billing, SettlementService settlements) { this.billing = billing; this.settlements = settlements; }

    @GetMapping("/platform-subscriptions")
    public List<AdminRow> list(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.list(a, scoped(r)); }
    @GetMapping("/platform-subscriptions/summary")
    public AdminSummary summary(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.summary(a, scoped(r)); }
    @GetMapping("/platform-subscriptions/unsubscribed-owners")
    public List<LegacyOwner> legacy(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.legacyOwners(a, scoped(r)); }
    @PostMapping("/platform-subscriptions") @ResponseStatus(HttpStatus.CREATED)
    public AdminRow start(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestBody StartSubscription body) { return billing.start(a, scoped(r), body); }
    @GetMapping("/platform-subscriptions/{id}")
    public AdminRow one(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id) { return billing.one(a, scoped(r), id); }
    @GetMapping("/platform-subscriptions/{id}/invoices")
    public List<Invoice> invoicesOf(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id) {
        return billing.invoices(a, scoped(r), id, null, null, null, 0, 100).items();
    }
    @PostMapping("/platform-subscriptions/{id}/renewal-payments") @ResponseStatus(HttpStatus.CREATED)
    public Invoice renewal(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody ConfirmPayment body) { return billing.recordRenewal(a, scoped(r), id, body); }
    @PatchMapping("/platform-subscriptions/{id}/plan")
    public AdminRow plan(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody ChangePlan body) { return billing.changePlan(a, scoped(r), id, body); }
    @PostMapping("/platform-subscriptions/{id}/pause")
    public AdminRow pause(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody Reason body) { return billing.pause(a, scoped(r), id, body); }
    @PostMapping("/platform-subscriptions/{id}/resume")
    public AdminRow resume(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id) { return billing.resume(a, scoped(r), id); }

    @GetMapping("/platform-plan-change-requests")
    public List<PlanChange> changes(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestParam(required = false) String state) { return billing.planChanges(a, scoped(r), state); }
    @PostMapping("/platform-plan-change-requests/{id}/approve")
    public PlanChange approve(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody(required = false) PlanDecision body) { return billing.approvePlanChange(a, scoped(r), id, body); }
    @PostMapping("/platform-plan-change-requests/{id}/reject")
    public PlanChange reject(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody Reason body) { return billing.rejectPlanChange(a, scoped(r), id, body); }

    @GetMapping("/platform-invoices")
    public InvoicePage invoices(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestParam(required = false) String state, @RequestParam(required = false) String period,
                                @RequestParam(required = false) String q, @RequestParam(required = false) Integer page, @RequestParam(required = false) Integer size) {
        return billing.invoices(a, scoped(r), null, state, period, q, page, size);
    }
    @GetMapping("/platform-invoices/summary")
    public InvoiceSummary invoiceSummary(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return billing.invoiceSummary(a, scoped(r)); }
    @PostMapping("/platform-invoices/{id}/confirm")
    public Invoice confirm(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody ConfirmPayment body) { return billing.confirmInvoice(a, scoped(r), id, body); }
    @PostMapping("/platform-invoices/{id}/reject")
    public Invoice rejectInvoice(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody Reason body) { return billing.rejectInvoice(a, scoped(r), id, body); }

    @GetMapping("/settlements")
    public SettlementService.AdminView settlements(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r) { return settlements.overview(a, scoped(r)); }
    @GetMapping("/settlements/{ownerId}/summary")
    public SettlementService.Summary owner(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long ownerId, @RequestParam(required = false) String period) {
        return settlements.ownerSummary(a, scoped(r), ownerId, period);
    }
    @GetMapping("/settlement-payouts")
    public List<SettlementService.Payout> payouts(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestParam(required = false) Long ownerId,
                                                  @RequestParam(required = false) String status) { return settlements.payoutsAdmin(a, scoped(r), ownerId, status); }
    @PostMapping("/settlement-payouts") @ResponseStatus(HttpStatus.CREATED)
    public SettlementService.Payout pay(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestBody SettlementService.RecordPayout body) { return settlements.record(a, scoped(r), body); }
    @PostMapping("/settlement-payouts/{id}/transfer")
    public SettlementService.Payout transfer(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody SettlementService.Transfer body) { return settlements.transferred(a, scoped(r), id, body); }
    @PostMapping("/settlement-payouts/{id}/reconcile")
    public SettlementService.Payout reconcile(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id) { return settlements.reconcile(a, scoped(r), id); }
    @PostMapping("/settlement-payouts/{id}/dispute")
    public SettlementService.Payout dispute(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody Reason body) { return settlements.dispute(a, scoped(r), id, body); }
    @PostMapping("/settlement-payouts/{id}/cancel")
    public SettlementService.Payout cancel(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @PathVariable long id, @RequestBody Reason body) { return settlements.cancel(a, scoped(r), id, body); }
    @PostMapping("/settlement-adjustments") @ResponseStatus(HttpStatus.CREATED)
    public SettlementService.Summary adjust(@AuthenticationPrincipal UserPrincipal a, HttpServletRequest r, @RequestBody SettlementService.Adjustment body) { return settlements.adjust(a, scoped(r), body); }
}
