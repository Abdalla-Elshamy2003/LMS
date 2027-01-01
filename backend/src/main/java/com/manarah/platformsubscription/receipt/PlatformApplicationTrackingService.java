package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import static com.manarah.platformsubscription.receipt.PlatformApplicationTrackingDtos.*;

@Service
public class PlatformApplicationTrackingService {
    private final PlatformApplicationAccessService access;
    private final PlatformApplicationRepository applications;
    private final PlatformApplicationInvoiceRepository invoices;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public PlatformApplicationTrackingService(PlatformApplicationAccessService access,
            PlatformApplicationRepository applications, PlatformApplicationInvoiceRepository invoices) {
        this(access, applications, invoices, Clock.systemUTC());
    }
    PlatformApplicationTrackingService(PlatformApplicationAccessService access,
            PlatformApplicationRepository applications, PlatformApplicationInvoiceRepository invoices, Clock clock) {
        this.access = access; this.applications = applications; this.invoices = invoices; this.clock = clock;
    }

    @Transactional(readOnly = true)
    public ApplicationView application(PlatformApplicationAccess credential) {
        var current = current(credential);
        var a = current.application();
        return new ApplicationView(a.getPublicRef(), a.getStatus(), a.getSubmittedAt(),
                new PlanSnapshot(a.getPlanCode(), a.getPlanName()),
                com.manarah.platformsubscription.admin.PlatformApplicationAdminReadService.approval(a.getStatus()),
                a.getRejectReason(), a.getRejectMessage(), false, current.observedAt());
    }

    @Transactional(readOnly = true)
    public InitialInvoiceView invoice(PlatformApplicationAccess credential) {
        var current = current(credential);
        var i = current.invoice();
        return new InitialInvoiceView(current.application().getPublicRef(), i.getId(), i.getAmount(), i.getCurrency(),
                i.getStatus(), i.getIssuedAt(), i.getExpiresAt(), !current.observedAt().isBefore(i.getExpiresAt()),
                com.manarah.platformsubscription.admin.PlatformApplicationAdminReadService.financial(i.getStatus()), current.observedAt());
    }

    @Transactional(readOnly = true)
    public PaymentInstructionsView instructions(PlatformApplicationAccess credential) {
        var current = current(credential);
        return new PaymentInstructionsView(current.application().getPublicRef(), current.invoice().getId(),
                "UNAVAILABLE", "PAYMENT_INSTRUCTIONS_NOT_CONFIGURED", List.of(), false, current.observedAt());
    }

    private Current current(PlatformApplicationAccess credential) {
        try {
            var authorized = access.revalidate(credential, clock.instant());
            var application = applications.findById(authorized.applicationId)
                    .filter(a -> authorized.publicRef.equals(a.getPublicRef()))
                    .orElseThrow(PlatformApplicationTrackingRoutes::denied);
            var invoice = invoices.findByApplicationId(authorized.applicationId)
                    .filter(i -> Long.valueOf(authorized.applicationId).equals(i.getApplicationId()))
                    .orElseThrow(PlatformApplicationTrackingRoutes::unavailable);
            // A state this version does not know is not guessed at.
            if (!List.of(PlatformApplication.SUBMITTED, PlatformApplication.PAYMENT_CONFIRMED, PlatformApplication.APPROVED,
                        PlatformApplication.REJECTED).contains(application.getStatus())
                    || !List.of(PlatformApplicationInvoice.UNPAID, PlatformApplicationInvoice.PAID).contains(invoice.getStatus()))
                throw new PlatformReceiptException(503, "TRACKING_STATE_UNAVAILABLE", 30);
            Instant now = clock.instant();
            if (!authorized.expiresAt.isAfter(now)) throw PlatformApplicationTrackingRoutes.denied();
            return new Current(application, invoice, now);
        } catch (PlatformReceiptException e) {
            if (e.code.startsWith("TRACKING_") || e.code.equals("APPLICATION_ACCESS_DENIED")) throw e;
            throw PlatformApplicationTrackingRoutes.mapped(e);
        } catch (RuntimeException e) { throw PlatformApplicationTrackingRoutes.unavailable(); }
    }
    private record Current(PlatformApplication application, PlatformApplicationInvoice invoice, Instant observedAt) {}
}
