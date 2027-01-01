package com.manarah.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.List;

/**
 * Per-IP request throttling for the handful of unauthenticated POST endpoints (see
 * SecurityConfig's permitAll list) that would otherwise have no abuse limit at all: password
 * reset requests, public self-registration, checkout, access-code redemption and the contact
 * form. Login has its own {@link com.manarah.security.auth.LoginAttemptLimiter} with different
 * (post-failure) semantics; this is a flat "N attempts per window" throttle applied before the
 * request reaches the controller.
 *
 * <p>Backed by the same Redis fixed-window-counter pattern as LoginAttemptLimiter, and fails open
 * (logs and lets the request through) if Redis is unreachable - a Redis outage should not take
 * the public site down.
 */
@Component
public class PublicEndpointRateLimitFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(PublicEndpointRateLimitFilter.class);
    private static final String KEY_PREFIX = "ratelimit:public:";

    /** {@code path} matches exactly, or - when {@code prefix} - as a path prefix (e.g. /verify/{token}). */
    private record Rule(String method, String path, boolean prefix, int maxRequests, Duration window) {
        Rule(String method, String path, int maxRequests, Duration window) {
            this(method, path, false, maxRequests, window);
        }

        boolean matches(String requestMethod, String uri) {
            return method.equalsIgnoreCase(requestMethod) && (prefix ? uri.startsWith(path) : uri.equals(path));
        }
    }

    private static final List<Rule> RULES = List.of(
            new Rule("POST", "/api/auth/email-code/request", 10, Duration.ofMinutes(15)),
            new Rule("POST", "/api/auth/email-code/verify", 30, Duration.ofMinutes(15)),
            new Rule("POST", "/api/auth/forgot-password", 5, Duration.ofMinutes(15)),
            new Rule("POST", "/api/public/register", 10, Duration.ofMinutes(15)),
            new Rule("POST", "/api/public/checkout", 20, Duration.ofMinutes(15)),
            new Rule("POST", "/api/public/redeem-code", 10, Duration.ofMinutes(15)),
            new Rule("POST", "/api/public/contact", 5, Duration.ofMinutes(15)),
            new Rule("POST", "/api/public/platform/applications", 5, Duration.ofMinutes(15)),
            // Signed-in code entry: guessing is hopeless per account, but one account must not be able to grind through
            // codes. A whole classroom can share one address, so the limit is generous.
            new Rule("POST", "/api/courses/redeem-code", 60, Duration.ofMinutes(15)),
            new Rule("POST", "/api/me/packages/redeem", 60, Duration.ofMinutes(15)),
            // Student QR verification: a real scan is one request; this only stops token guessing/scraping.
            new Rule("GET", "/api/public/students/verify/", true, 60, Duration.ofMinutes(5)),
            // A center student's card page and its book reservations: same idea, the token is the key.
            new Rule("GET", "/api/public/center-pass/", true, 60, Duration.ofMinutes(5)),
            new Rule("POST", "/api/public/center-pass/", true, 20, Duration.ofMinutes(15))
    );

    private final StringRedisTemplate redis;
    private final TrustedClientIpResolver clientIps;

    public PublicEndpointRateLimitFilter(StringRedisTemplate redis, TrustedClientIpResolver clientIps) {
        this.clientIps = clientIps;
        this.redis = redis;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Rule rule = RULES.stream()
                .filter(r -> r.matches(request.getMethod(), request.getRequestURI()))
                .findFirst().orElse(null);

        Boolean allowed = rule == null ? Boolean.TRUE : allow(rule, clientIps.bestEffort(request));
        if (allowed == null) {
            response.setStatus(503);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"status\":503,\"error\":\"Service Unavailable\",\"message\":\"Application submission temporarily unavailable\"}");
            return;
        }
        if (!allowed) {
            response.setStatus(429);
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write("{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"محاولات كثيرة. حاول مرة أخرى بعد قليل\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private Boolean allow(Rule rule, String ip) {
        // The method is part of the key: a page view and a reservation on the same path prefix count separately.
        String key = KEY_PREFIX + rule.method() + ":" + rule.path() + ":" + ip;
        boolean applicationSubmission = rule.method().equals("POST")
                && rule.path().equals("/api/public/platform/applications");
        try {
            Long count = redis.opsForValue().increment(key);
            if (count != null && count == 1L) {
                Boolean expirySet = redis.expire(key, rule.window());
                if (applicationSubmission && !Boolean.TRUE.equals(expirySet)) return null;
            }
            if (applicationSubmission && count == null) return null;
            return count == null || count <= rule.maxRequests();
        } catch (DataAccessException e) {
            log.warn("Public endpoint rate limiter unavailable (Redis), {}: {}",
                    applicationSubmission ? "application submission denied" : "failing open", e.getMessage());
            return applicationSubmission ? null : true;
        }
    }
}
