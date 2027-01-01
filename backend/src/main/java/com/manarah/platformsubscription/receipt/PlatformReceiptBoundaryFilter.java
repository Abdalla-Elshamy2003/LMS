package com.manarah.platformsubscription.receipt;

import com.manarah.security.TrustedClientIpResolver;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.util.Collections;

@Component
public final class PlatformReceiptBoundaryFilter extends OncePerRequestFilter {
    private final PlatformApplicationAccessService access;
    private final TrustedClientIpResolver ips;
    private final PlatformReceiptRateLimiter limits;
    private final PlatformReceiptErrorWriter errors;
    private final PlatformApplicationTrackingRateLimiter trackingLimits;
    public PlatformReceiptBoundaryFilter(PlatformApplicationAccessService access, TrustedClientIpResolver ips, PlatformReceiptRateLimiter limits, PlatformReceiptErrorWriter errors, PlatformApplicationTrackingRateLimiter trackingLimits) {
        this.access = access; this.ips = ips; this.limits = limits; this.errors = errors; this.trackingLimits = trackingLimits;
    }
    @Override protected boolean shouldNotFilter(HttpServletRequest r) { return !PlatformReceiptRequestMatcher.INSTANCE.matches(r); }
    @Override protected void doFilterInternal(HttpServletRequest r, HttpServletResponse response, FilterChain chain) throws IOException, ServletException {
        response.setHeader("Cache-Control", "no-store");
        String trackingRef = PlatformApplicationTrackingRoutes.reference(r);
        if (trackingRef != null) {
            tracking(r, response, chain, trackingRef);
            return;
        }
        try {
            if ("OPTIONS".equals(r.getMethod())) { chain.doFilter(r, response); return; }
            if (!"POST".equals(r.getMethod())) throw new PlatformReceiptException(405, "METHOD_NOT_ALLOWED");
            var headers = Collections.list(r.getHeaders("Authorization"));
            if (headers.size() != 1 || headers.get(0).length() > 4096 || !headers.get(0).matches("(?i:Application) [A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+")) throw PlatformReceiptException.unauthorized();
            var credential = access.authorize(headers.get(0).substring(12), PlatformReceiptRequestMatcher.reference(r));
            if (r.getHeader("X-Academy-Id") != null || r.getQueryString() != null) throw PlatformReceiptException.invalid();
            limits.check(ips.resolve(r), credential.applicationId);
            r.setAttribute(PlatformApplicationAccess.ATTRIBUTE, credential);
            chain.doFilter(r, response);
        } catch (PlatformReceiptException e) { errors.write(response, e); }
        finally { r.removeAttribute(PlatformApplicationAccess.ATTRIBUTE); }
    }

    private void tracking(HttpServletRequest r, HttpServletResponse response, FilterChain chain, String ref) throws IOException, ServletException {
        PlatformApplicationTrackingRoutes.headers(response);
        try {
            if ("OPTIONS".equals(r.getMethod())) { chain.doFilter(r, response); return; }
            if (!"GET".equals(r.getMethod())) throw new PlatformReceiptException(405, "TRACKING_METHOD_NOT_ALLOWED");
            PlatformApplicationTrackingRoutes.validateInput(r);
            // Reading needs the address only as a rate-limit key (the token is the authority), so an unconfigured
            // proxy must not close tracking. Receipt uploads above keep the strict answer.
            trackingLimits.ip(ips.bestEffort(r));
            var headers = Collections.list(r.getHeaders("Authorization"));
            if (headers.size() != 1 || headers.getFirst().length() > 4096
                    || !headers.getFirst().matches("(?i:Application) [A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+"))
                throw PlatformApplicationTrackingRoutes.denied();
            final PlatformApplicationAccess credential;
            try { credential = access.authorize(headers.getFirst().substring(12), ref); }
            catch (PlatformReceiptException e) { throw PlatformApplicationTrackingRoutes.mapped(e); }
            trackingLimits.application(credential.applicationId);
            r.setAttribute(PlatformApplicationAccess.ATTRIBUTE, credential);
            chain.doFilter(r, response);
        } catch (PlatformReceiptException e) { errors.writeTracking(response, e); }
        finally { r.removeAttribute(PlatformApplicationAccess.ATTRIBUTE); }
    }
}
