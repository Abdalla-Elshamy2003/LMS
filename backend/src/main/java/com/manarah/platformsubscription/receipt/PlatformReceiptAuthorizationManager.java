package com.manarah.platformsubscription.receipt;

import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import org.springframework.stereotype.Component;
import java.time.Instant;
import java.util.function.Supplier;

@Component
public final class PlatformReceiptAuthorizationManager implements AuthorizationManager<RequestAuthorizationContext> {
    @Override public AuthorizationDecision check(Supplier<Authentication> ignored, RequestAuthorizationContext context) {
        var r = context.getRequest();
        if ("OPTIONS".equals(r.getMethod())) return new AuthorizationDecision(true);
        Object value = r.getAttribute(PlatformApplicationAccess.ATTRIBUTE);
        String trackingRef = PlatformApplicationTrackingRoutes.reference(r);
        if (trackingRef != null) return new AuthorizationDecision("GET".equals(r.getMethod())
                && value instanceof PlatformApplicationAccess a && a.expiresAt.isAfter(Instant.now())
                && trackingRef.equals(a.publicRef));
        boolean allowed = "POST".equals(r.getMethod()) && value instanceof PlatformApplicationAccess a
                && a.expiresAt.isAfter(Instant.now()) && a.publicRef.equals(PlatformReceiptRequestMatcher.reference(r));
        return new AuthorizationDecision(allowed);
    }
}
