package com.manarah.security.auth;

import com.manarah.common.exception.ApiExceptions.TooManyRequestsException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import com.manarah.security.TrustedClientIpResolver;
import java.time.Duration;
import java.util.List;
import java.util.Locale;

/**
 * Brute-force login guard. Failures are counted three ways: per account from one address (the tight limit), per
 * address over all accounts (one machine trying many), and per account from everywhere (many machines trying one).
 * The last two are loose, because a school shares one address and because a low account-wide limit would let
 * anybody lock a teacher out by typing wrong passwords. Backed by Redis so the limit is shared across every backend instance - a plain in-process map (the previous implementation)
 * would let an attacker reset their failure count just by hitting a different instance.
 *
 * <p>Fails open (logs a warning and lets the request through) if Redis is unreachable: a brief
 * Redis outage should degrade rate-limiting, not take down login entirely.
 */
@Component
public class LoginAttemptLimiter {
    private static final Logger log = LoggerFactory.getLogger(LoginAttemptLimiter.class);
    private static final String KEY_PREFIX = "login:attempts:";

    /** How much looser the two wide limits are than one account from one address. */
    private static final int PER_ADDRESS = 8, PER_ACCOUNT = 12;

    private final StringRedisTemplate redis;
    private final TrustedClientIpResolver clientIps;
    private final int maxFailures;
    private final Duration window;

    private record Counter(String key, int limit) {}

    public LoginAttemptLimiter(StringRedisTemplate redis, TrustedClientIpResolver clientIps,
                               @Value("${manarah.security.login.max-failures:8}") int maxFailures,
                               @Value("${manarah.security.login.window-minutes:15}") long windowMinutes) {
        this.redis = redis;
        this.clientIps = clientIps;
        this.maxFailures = Math.max(3, maxFailures);
        this.window = Duration.ofMinutes(Math.max(1, windowMinutes));
    }

    public void assertAllowed(String identifier) {
        try {
            for (Counter c : counters(identifier)) {
                String raw = redis.opsForValue().get(c.key());
                if (raw != null && Integer.parseInt(raw) >= c.limit())
                    throw new TooManyRequestsException("محاولات دخول كثيرة. حاول مرة أخرى بعد قليل");
            }
        } catch (DataAccessException e) {
            log.warn("Login rate limiter unavailable (Redis), failing open: {}", e.getMessage());
        }
    }

    public void failed(String identifier) {
        try {
            for (Counter c : counters(identifier)) {
                Long failures = redis.opsForValue().increment(c.key());
                // First failure in a fresh window: start its clock.
                if (failures != null && failures == 1L) redis.expire(c.key(), window);
            }
        } catch (DataAccessException e) {
            log.warn("Login rate limiter unavailable (Redis), not recording failure: {}", e.getMessage());
        }
    }

    /** Clears this account from this address only: a right password must not wipe what an attacker ran up elsewhere. */
    public void succeeded(String identifier) {
        try {
            redis.delete(counters(identifier).get(0).key());
        } catch (DataAccessException e) {
            log.warn("Login rate limiter unavailable (Redis), not clearing counter: {}", e.getMessage());
        }
    }

    private List<Counter> counters(String identifier) {
        String account = identifier == null ? "" : identifier.trim().toLowerCase(Locale.ROOT);
        String address = RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes request
                ? clientIps.bestEffort(request.getRequest()) : "internal";
        boolean visitor = !"internal".equals(address) && !TrustedClientIpResolver.internal(address);
        var pair = new Counter(KEY_PREFIX + "pair:" + address + ":" + account, maxFailures);
        var everywhere = new Counter(KEY_PREFIX + "account:" + account, maxFailures * PER_ACCOUNT);
        // An internal address is a proxy that did not name its visitor: counting on it would lock everybody out at once.
        if (!visitor) return List.of(pair, everywhere);
        return List.of(pair, everywhere, new Counter(KEY_PREFIX + "address:" + address, maxFailures * PER_ADDRESS));
    }
}
