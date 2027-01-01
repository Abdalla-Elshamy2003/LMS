package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.PlatformApplicationTokenService;
import com.manarah.security.TrustedClientIpResolver;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.*;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;
import java.time.Instant;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class PlatformApplicationTrackingSecurityTest {
    static final String ROOT = "/api/public/platform/applications/" + PlatformReceiptFoundationTest.REF;
    final PlatformReceiptRepository repository = mock(PlatformReceiptRepository.class);
    final PlatformApplicationTokenService tokens = new PlatformApplicationTokenService(PlatformReceiptFoundationTest.SECRET);
    final PlatformReceiptRateLimiter uploads = mock(PlatformReceiptRateLimiter.class);
    final PlatformApplicationTrackingRateLimiter limits = mock(PlatformApplicationTrackingRateLimiter.class);
    final TrustedClientIpResolver ips = mock(TrustedClientIpResolver.class);
    final PlatformReceiptErrorWriter errors = new PlatformReceiptErrorWriter(new com.fasterxml.jackson.databind.ObjectMapper());
    PlatformReceiptBoundaryFilter filter;
    String token;
    @BeforeEach void setup() {
        token = tokens.issue(PlatformReceiptFoundationTest.application(Instant.now()));
        when(repository.bound(1, PlatformReceiptFoundationTest.REF)).thenReturn(true);
        when(ips.resolve(any())).thenReturn("192.0.2.1"); when(ips.bestEffort(any())).thenReturn("192.0.2.1");
        filter = new PlatformReceiptBoundaryFilter(new PlatformApplicationAccessService(tokens, repository), ips, uploads, errors, limits);
    }
    MockHttpServletRequest request(String method, String path, String auth) {
        var r = new MockHttpServletRequest(method, path); if (auth != null) r.addHeader("Authorization", auth); return r;
    }
    MockHttpServletResponse run(MockHttpServletRequest r) throws Exception {
        var out = new MockHttpServletResponse();
        new PlatformReceiptBodyGuardFilter(errors).doFilter(r, out, (guarded, response) ->
                filter.doFilter(guarded, response, (authorized, result) -> {
                    var current = (jakarta.servlet.http.HttpServletRequest)authorized;
                    assertThat(new PlatformReceiptAuthorizationManager().check(() -> null,
                            new RequestAuthorizationContext(current)).isGranted()).isTrue();
                    ((jakarta.servlet.http.HttpServletResponse)result).setStatus(204);
                }));
        assertThat(out.getHeader("Cache-Control")).isEqualTo("no-store");
        if (PlatformApplicationTrackingRoutes.reference(r) != null) assertThat(out.getHeaders("Vary")).contains("Authorization");
        assertThat(r.getAttribute(PlatformApplicationAccess.ATTRIBUTE)).isNull();
        return out;
    }
    @Test void allTrackingReadsShareAppBudgetAndNeverConsumeUploadBudget() throws Exception {
        for (String suffix : List.of("", "/invoice", "/payment-instructions"))
            assertThat(run(request("GET", ROOT + suffix, "Application " + token)).getStatus()).isEqualTo(204);
        verify(limits, times(3)).ip("192.0.2.1"); verify(limits, times(3)).application(1); verifyNoInteractions(uploads);
    }
    @Test void credentialsIdorAndCookieOnlyRequestsAreDenied() throws Exception {
        for (String auth : Arrays.asList(null, "Bearer " + token, "Application bad", "Application a.b.c"))
            assertThat(run(request("GET", ROOT, auth)).getStatus()).isEqualTo(401);
        var cookie = request("GET", ROOT, null); cookie.setCookies(new jakarta.servlet.http.Cookie("token", token));
        assertThat(run(cookie).getStatus()).isEqualTo(401);
        var duplicate = request("GET", ROOT, "Application " + token); duplicate.addHeader("Authorization", "Application " + token);
        assertThat(run(duplicate).getStatus()).isEqualTo(401);
        for (String suffix : List.of("", "/invoice", "/payment-instructions"))
            assertThat(run(request("GET", ROOT.replace("A", "B") + suffix, "Application " + token)).getStatus()).isEqualTo(401);
        verify(limits, never()).application(anyLong()); verifyNoInteractions(uploads);
    }
    @Test void loginSignedCredentialAndExpiredApplicationCredentialAreDenied() throws Exception {
        var login = io.jsonwebtoken.Jwts.builder().subject("1").expiration(Date.from(Instant.now().plusSeconds(60)))
                .signWith(io.jsonwebtoken.security.Keys.hmacShaKeyFor(Base64.getDecoder().decode(PlatformReceiptFoundationTest.SECRET))).compact();
        var old = tokens.issue(PlatformReceiptFoundationTest.application(Instant.now().minusSeconds(31L * 86400)));
        for (String credential : List.of(login, old)) {
            var response = run(request("GET", ROOT, "Application " + credential));
            assertThat(response.getStatus()).isEqualTo(401);
            assertThat(response.getContentAsString()).contains("APPLICATION_ACCESS_DENIED").doesNotContain(credential);
        }
    }
    @Test void methodSpecificAllowAndUnknownAliasesRemainFenced() throws Exception {
        for (String method : List.of("HEAD", "POST", "PUT", "PATCH", "DELETE")) {
            var out = run(request(method, ROOT + "/invoice", null));
            assertThat(out.getStatus()).isEqualTo(405); assertThat(out.getHeader("Allow")).isEqualTo("GET, OPTIONS");
            assertThat(out.getContentAsString()).contains("TRACKING_METHOD_NOT_ALLOWED");
        }
        assertThat(run(request("OPTIONS", ROOT, null)).getStatus()).isEqualTo(204);
        for (String path : List.of(ROOT + "/", ROOT + "/unknown", ROOT + "/%69nvoice", ROOT.replace("SUB-", "%53UB-"))) {
            var r = request("GET", path, "Application " + token);
            assertThat(PlatformApplicationTrackingRoutes.reference(r)).isNull();
            assertThat(PlatformReceiptRequestMatcher.INSTANCE.matches(r)).isTrue();
            assertThat(run(r).getStatus()).isNotEqualTo(204);
        }
    }
    @Test void forbiddenInputsAreRejectedWithoutReadingBody() throws Exception {
        for (String header : List.of("Transfer-Encoding", "Content-Length", "X-Academy-Id", "X-Tenant-Id", "Content-Type")) {
            var r = spy(request("GET", ROOT, "Application " + token));
            r.addHeader(header, switch (header) { case "Transfer-Encoding" -> "chunked"; case "Content-Type" -> "multipart/form-data; boundary=x"; default -> "1"; });
            assertThat(run(r).getStatus()).isEqualTo(400);
            verify(r, never()).getInputStream(); verify(r, never()).getParts(); verify(r, never()).getParameterMap();
        }
        for (String length : List.of("invalid", "-1", "0,0", "00")) {
            var r = request("GET", ROOT, null); r.addHeader("Content-Length", length);
            assertThat(run(r).getStatus()).isEqualTo(400);
        }
        var duplicate = request("GET", ROOT, null); duplicate.addHeader("Content-Length", "0"); duplicate.addHeader("Content-Length", "0");
        assertThat(run(duplicate).getStatus()).isEqualTo(400);
        var form = request("GET", ROOT, null); form.setContentType("application/x-www-form-urlencoded");
        assertThat(run(form).getStatus()).isEqualTo(400);
        var query = request("GET", ROOT, null); query.setQueryString("token=" + token);
        assertThat(run(query).getStatus()).isEqualTo(400);
        var empty = request("GET", ROOT, "Application " + token); empty.addHeader("Content-Length", "0");
        assertThat(run(empty).getStatus()).isEqualTo(204);
    }
    @Test void outageAndLimitErrorsAreTrackingSpecific() throws Exception {
        doThrow(new PlatformReceiptException(429, "TRACKING_RATE_LIMITED", 12)).when(limits).ip(anyString());
        var limited = run(request("GET", ROOT, null)); assertThat(limited.getStatus()).isEqualTo(429);
        assertThat(limited.getHeader("Retry-After")).isEqualTo("12"); verifyNoInteractions(repository);
        reset(limits); doThrow(PlatformApplicationTrackingRoutes.unavailable()).when(limits).ip(anyString());
        var unavailable = run(request("GET", ROOT, null)); assertThat(unavailable.getStatus()).isEqualTo(503);
        assertThat(unavailable.getHeader("Retry-After")).isEqualTo("30");
        assertThat(unavailable.getContentAsString()).contains("TRACKING_UNAVAILABLE").doesNotContain("RECEIPT_INTAKE");
    }
    @Test void trackingWorksBeforeTrustedProxiesAreConfigured() throws Exception {
        when(ips.resolve(any())).thenThrow(PlatformReceiptException.unavailable());
        assertThat(run(request("GET", ROOT, "Application " + token)).getStatus()).isEqualTo(204);
    }
    @Test void guardedParserFailuresUseTrackingCodes() throws Exception {
        for (String operation : List.of("reader", "parts", "part", "parameter", "map", "names", "values", "stream", "listener", "oversize")) {
            var r = request("GET", ROOT, null);
            if (operation.equals("listener") || operation.equals("oversize")) {
                r.setAttribute(PlatformApplicationAccess.ATTRIBUTE,
                        mock(PlatformApplicationAccess.class));
                if (operation.equals("oversize")) r.setContent(new byte[PlatformReceiptProperties.REQUEST_BYTES + 1]);
            }
            var out = new MockHttpServletResponse();
            new PlatformReceiptBodyGuardFilter(errors).doFilter(r, out, (guarded, response) -> {
                var g = (jakarta.servlet.http.HttpServletRequest) guarded;
                switch (operation) {
                    case "reader" -> g.getReader();
                    case "parts" -> g.getParts();
                    case "part" -> g.getPart("x");
                    case "parameter" -> g.getParameter("x");
                    case "map" -> g.getParameterMap();
                    case "names" -> g.getParameterNames();
                    case "values" -> g.getParameterValues("x");
                    case "stream" -> g.getInputStream();
                    case "listener" -> g.getInputStream().setReadListener(null);
                    case "oversize" -> g.getInputStream().readAllBytes();
                }
            });
            // A body-bearing GET is rejected before the chain; parser APIs also remain fenced.
            assertThat(out.getStatus()).isEqualTo(operation.equals("stream") ? 401 : 400);
            assertThat(out.getContentAsString()).contains(operation.equals("stream")
                    ? "APPLICATION_ACCESS_DENIED" : "INVALID_TRACKING_REQUEST")
                    .doesNotContain("INVALID_RECEIPT_REQUEST", "APPLICATION_AUTH_REQUIRED", "RECEIPT_TOO_LARGE");
        }
    }
    @Test void varyIsMergedAndSecurityEntryPointUsesTrackingErrors() throws Exception {
        var out = new MockHttpServletResponse(); out.addHeader("Vary", "Origin, Access-Control-Request-Method");
        PlatformApplicationTrackingRoutes.headers(out); PlatformApplicationTrackingRoutes.headers(out);
        errors.write(out, PlatformReceiptException.unauthorized());
        assertThat(out.getHeaders("Vary")).containsExactly("Origin, Access-Control-Request-Method", "Authorization");
        assertThat(out.getContentAsString()).contains("APPLICATION_ACCESS_DENIED");
        var wildcard = new MockHttpServletResponse(); wildcard.setHeader("Vary", "*");
        PlatformApplicationTrackingRoutes.headers(wildcard);
        errors.write(wildcard, PlatformReceiptException.unauthorized());
        assertThat(wildcard.getHeaders("Vary")).containsExactly("*", "Authorization");
        assertThat(wildcard.getContentAsString()).contains("APPLICATION_ACCESS_DENIED").doesNotContain("APPLICATION_AUTH_REQUIRED");
    }
}
