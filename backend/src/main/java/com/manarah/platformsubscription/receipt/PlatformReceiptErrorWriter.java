package com.manarah.platformsubscription.receipt;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;

@Component
public final class PlatformReceiptErrorWriter {
    private final ObjectMapper json;
    public PlatformReceiptErrorWriter(ObjectMapper json) { this.json = json; }
    public void write(HttpServletResponse response, PlatformReceiptException e) throws IOException {
        // Security-chain authentication failures also use this entry point. The outer
        // tracking guard marks the response before Spring Security can reject it.
        boolean tracking = response.getHeaders("Vary").stream().flatMap(v -> java.util.Arrays.stream(v.split(",")))
                .anyMatch(v -> v.trim().equalsIgnoreCase("Authorization"));
        if (tracking) { writeTracking(response, PlatformApplicationTrackingRoutes.mapped(e)); return; }
        write(response, e, false);
    }
    public void writeTracking(HttpServletResponse response, PlatformReceiptException e) throws IOException {
        PlatformApplicationTrackingRoutes.headers(response);
        write(response, e, true);
    }
    private void write(HttpServletResponse response, PlatformReceiptException e, boolean tracking) throws IOException {
        if (response.isCommitted()) return;
        response.setStatus(e.status);
        response.setContentType("application/json;charset=UTF-8");
        response.setHeader("Cache-Control", "no-store");
        if (e.status == 401) response.setHeader("WWW-Authenticate", "Application");
        if (e.retryAfter != null) response.setHeader("Retry-After", e.retryAfter.toString());
        if (e.status == 405) response.setHeader("Allow", tracking ? "GET, OPTIONS" : "POST, OPTIONS");
        json.writeValue(response.getOutputStream(), Map.of("timestamp", Instant.now().toString(),
                "status", e.status, "error", HttpStatus.valueOf(e.status).getReasonPhrase(),
                "message", e.code, "details", Map.of("code", e.code)));
    }
}
