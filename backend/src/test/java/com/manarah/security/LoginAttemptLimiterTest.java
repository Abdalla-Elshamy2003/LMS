package com.manarah.security;

import com.manarah.common.exception.ApiExceptions.TooManyRequestsException;
import com.manarah.platformsubscription.receipt.PlatformReceiptProperties;
import com.manarah.security.auth.LoginAttemptLimiter;
import org.junit.jupiter.api.*;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class LoginAttemptLimiterTest {
    private final Map<String, Long> counts = new HashMap<>();
    private LoginAttemptLimiter limiter;

    @BeforeEach @SuppressWarnings("unchecked") void setUp() {
        var redis = mock(StringRedisTemplate.class);
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(ops);
        when(ops.increment(anyString())).thenAnswer(c -> counts.merge(c.getArgument(0), 1L, Long::sum));
        when(ops.get(anyString())).thenAnswer(c -> counts.containsKey(c.<String>getArgument(0)) ? counts.get(c.<String>getArgument(0)).toString() : null);
        when(redis.delete(anyString())).thenAnswer(c -> counts.remove(c.<String>getArgument(0)) != null);
        limiter = new LoginAttemptLimiter(redis, new TrustedClientIpResolver(new PlatformReceiptProperties()), 8, 15);
    }
    @AfterEach void tearDown() { RequestContextHolder.resetRequestAttributes(); }

    private void from(String address) {
        var request = new MockHttpServletRequest();
        request.setRemoteAddr(address);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));
    }
    private void fail(String account, int times) { for (int i = 0; i < times; i++) limiter.failed(account); }

    @Test void guessingLocksTheGuesserNotTheOwner() {
        from("203.0.113.1"); fail("teacher@example.com", 8);
        assertThatThrownBy(() -> limiter.assertAllowed("Teacher@example.com ")).isInstanceOf(TooManyRequestsException.class);
        from("203.0.113.2");
        assertThatCode(() -> limiter.assertAllowed("teacher@example.com")).doesNotThrowAnyException();
    }

    @Test void oneAddressCannotTryEveryAccount() {
        from("203.0.113.1");
        for (int i = 0; i < 64; i++) fail("student" + i, 1);
        assertThatThrownBy(() -> limiter.assertAllowed("fresh")).isInstanceOf(TooManyRequestsException.class);
    }

    @Test void aProxyThatHidesItsVisitorsDoesNotLockThemAllOut() {
        from("172.18.0.5");
        for (int i = 0; i < 64; i++) fail("student" + i, 1);
        assertThatCode(() -> limiter.assertAllowed("fresh")).doesNotThrowAnyException();
    }

    @Test void signingInClearsOnlyOnesOwnCounter() {
        from("203.0.113.1"); fail("a", 7); limiter.succeeded("a"); fail("a", 7);
        assertThatCode(() -> limiter.assertAllowed("a")).doesNotThrowAnyException();
    }
}
