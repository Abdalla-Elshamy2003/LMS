package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import static com.manarah.platformsubscription.receipt.PlatformApplicationTrackingDtos.*;

@RestController
@RequestMapping("/api/public/platform/applications")
public final class PlatformApplicationTrackingController {
    private final PlatformApplicationTrackingService service;
    public PlatformApplicationTrackingController(PlatformApplicationTrackingService service) { this.service = service; }

    @GetMapping("/{publicRef}")
    public ApplicationView application(HttpServletRequest request) { return service.application(credential(request)); }
    @GetMapping("/{publicRef}/invoice")
    public InitialInvoiceView invoice(HttpServletRequest request) { return service.invoice(credential(request)); }
    @GetMapping("/{publicRef}/payment-instructions")
    public PaymentInstructionsView instructions(HttpServletRequest request) { return service.instructions(credential(request)); }

    private PlatformApplicationAccess credential(HttpServletRequest request) {
        Object value = request.getAttribute(PlatformApplicationAccess.ATTRIBUTE);
        String ref = PlatformApplicationTrackingRoutes.reference(request);
        if (!"GET".equals(request.getMethod()) || ref == null || !(value instanceof PlatformApplicationAccess a)
                || !ref.equals(a.publicRef)) throw PlatformApplicationTrackingRoutes.denied();
        return a;
    }
}
