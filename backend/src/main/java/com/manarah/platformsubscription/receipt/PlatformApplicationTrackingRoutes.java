package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Collections;
import java.util.Locale;
import java.util.regex.Pattern;

/** Classification never decodes or normalizes an alias into an authorized route. */
final class PlatformApplicationTrackingRoutes {
    private static final Pattern EXACT = Pattern.compile(
            "^/api/public/platform/applications/(SUB-[A-F0-9]{32})(?:/(invoice|payment-instructions))?$");
    private PlatformApplicationTrackingRoutes() {}

    static String reference(HttpServletRequest request) {
        var match = EXACT.matcher(request.getRequestURI());
        return match.matches() ? match.group(1) : null;
    }

    static void headers(HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        boolean present = response.getHeaders("Vary").stream()
                .flatMap(v -> java.util.Arrays.stream(v.split(",")))
                .anyMatch(v -> v.trim().equalsIgnoreCase("Authorization"));
        if (!present) response.addHeader("Vary", "Authorization");
    }

    static PlatformReceiptException denied() { return new PlatformReceiptException(401, "APPLICATION_ACCESS_DENIED"); }
    static PlatformReceiptException invalid() { return new PlatformReceiptException(400, "INVALID_TRACKING_REQUEST"); }
    static PlatformReceiptException unavailable() { return new PlatformReceiptException(503, "TRACKING_UNAVAILABLE", 30); }
    static PlatformReceiptException mapped(PlatformReceiptException error) {
        return error.status == 401 ? denied() : unavailable();
    }

    static void validateInput(HttpServletRequest request) {
        if (request.getQueryString() != null || request.getHeader("X-Academy-Id") != null
                || request.getHeader("X-Tenant-Id") != null || request.getHeader("Transfer-Encoding") != null)
            throw invalid();
        var lengths = Collections.list(request.getHeaders("Content-Length"));
        if (lengths.size() > 1 || (!lengths.isEmpty() && !lengths.getFirst().equals("0"))
                || request.getContentLengthLong() > 0) throw invalid();
        for (String type : Collections.list(request.getHeaders("Content-Type"))) {
            String media = type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
            if (media.startsWith("multipart/") || media.equals("application/x-www-form-urlencoded")) throw invalid();
        }
    }
}
