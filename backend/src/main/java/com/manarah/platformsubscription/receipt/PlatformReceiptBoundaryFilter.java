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
    public PlatformReceiptBoundaryFilter(PlatformApplicationAccessService access, TrustedClientIpResolver ips, PlatformReceiptRateLimiter limits, PlatformReceiptErrorWriter errors) {
        this.access = access; this.ips = ips; this.limits = limits; this.errors = errors;
    }
    @Override protected boolean shouldNotFilter(HttpServletRequest r) { return !PlatformReceiptRequestMatcher.INSTANCE.matches(r); }
    @Override protected void doFilterInternal(HttpServletRequest r, HttpServletResponse response, FilterChain chain) throws IOException, ServletException {
        response.setHeader("Cache-Control", "no-store");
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
}
