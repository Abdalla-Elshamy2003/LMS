package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.util.matcher.RequestMatcher;
import java.util.regex.Pattern;

public final class PlatformReceiptRequestMatcher implements RequestMatcher {
    public static final PlatformReceiptRequestMatcher INSTANCE = new PlatformReceiptRequestMatcher();
    private static final Pattern EXACT = Pattern.compile("^/api/public/platform/applications/(SUB-[A-F0-9]{32})/payment-receipts$");
    @Override public boolean matches(HttpServletRequest r) {
        try {
            // Guard decoded aliases before MVC can select the receipt handler or parse parts.
            String decoded = java.net.URLDecoder.decode(r.getRequestURI(), java.nio.charset.StandardCharsets.UTF_8);
            return decoded.startsWith("/api/public/platform/applications/");
        } catch (IllegalArgumentException malformedPath) { return true; }
    }
    public static String reference(HttpServletRequest r) {
        var m = EXACT.matcher(r.getRequestURI());
        if (!m.matches()) throw PlatformReceiptException.unauthorized();
        return m.group(1);
    }
}
