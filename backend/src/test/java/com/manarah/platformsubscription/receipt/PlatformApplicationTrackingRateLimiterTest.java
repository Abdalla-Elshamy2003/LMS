package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static com.manarah.platformsubscription.receipt.PlatformApplicationTrackingServiceTest.code;

class PlatformApplicationTrackingRateLimiterTest {
    @Test void countersAreIndependentAndUseOneMinuteAtomicScript() {
        var redis = mock(StringRedisTemplate.class);
        doReturn(0L).when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
        var limiter = new PlatformApplicationTrackingRateLimiter(redis);
        limiter.ip("192.0.2.1"); limiter.application(7);
        verify(redis).execute(any(RedisScript.class), eq(List.of("ratelimit:platform-tracking:app:7")), eq("60000"), eq("30"));
        verify(redis).execute(any(RedisScript.class), argThat(keys -> keys.size() == 1 && keys.getFirst().startsWith("ratelimit:platform-tracking:ip:")), eq("60000"), eq("120"));
        verifyNoMoreInteractions(redis);
    }
    @Test void missingTtlNullAndRedisOutageFailClosedAndRetryIsBounded() {
        var redis = mock(StringRedisTemplate.class); var limiter = new PlatformApplicationTrackingRateLimiter(redis);
        for (Long result : Arrays.asList(null, -1L)) {
            doReturn(result).when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
            code(() -> limiter.application(1), 503, "TRACKING_UNAVAILABLE");
        }
        doReturn(120000L).when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
        assertThatThrownBy(() -> limiter.application(1)).isInstanceOfSatisfying(PlatformReceiptException.class,
                e -> { assertThat(e.status).isEqualTo(429); assertThat(e.retryAfter).isEqualTo(60); });
        doThrow(new org.springframework.data.redis.RedisConnectionFailureException("private endpoint"))
                .when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
        code(() -> limiter.ip("192.0.2.1"), 503, "TRACKING_UNAVAILABLE");
    }
    @org.junit.jupiter.api.Tag("isolated-container") @Test void isolatedRedisConcurrencyTtlAndBudgetSeparation() throws Exception {
        if (!"1".equals(System.getenv("S1A_ISOLATED_CONTAINER"))
                || !"127.0.0.1".equals(System.getenv("MANARAH_REDIS_HOST"))
                || !"16389".equals(System.getenv("MANARAH_REDIS_PORT")))
            throw new IllegalStateException("Task-owned isolated Redis required");
        var config = new org.springframework.data.redis.connection.RedisStandaloneConfiguration("127.0.0.1", 16389);
        config.setPassword("s1a_redis_synthetic");
        var client = org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration.builder()
                .commandTimeout(java.time.Duration.ofSeconds(2)).build();
        var factory = new org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory(config, client);
        factory.afterPropertiesSet(); factory.start();
        try {
            var redis = new StringRedisTemplate(factory); var limiter = new PlatformApplicationTrackingRateLimiter(redis);
            long app = UUID.randomUUID().getMostSignificantBits() & Long.MAX_VALUE;
            String key = "ratelimit:platform-tracking:app:" + app;
            var start = new CountDownLatch(1); var allowed = new java.util.concurrent.atomic.AtomicInteger();
            var denied = new java.util.concurrent.atomic.AtomicInteger();
            try (var pool = Executors.newFixedThreadPool(8)) {
                var futures = new ArrayList<Future<?>>();
                for (int n = 0; n < 64; n++) futures.add(pool.submit(() -> {
                    start.await(); try { limiter.application(app); allowed.incrementAndGet(); }
                    catch (PlatformReceiptException e) { if (e.status != 429) throw e; denied.incrementAndGet(); } return null;
                }));
                start.countDown(); for (var future : futures) future.get(15, TimeUnit.SECONDS);
            }
            assertThat(allowed.get()).isEqualTo(30); assertThat(denied.get()).isEqualTo(34);
            assertThat(redis.getExpire(key, TimeUnit.MILLISECONDS)).isBetween(1L, 60000L);
            assertThat(redis.hasKey("ratelimit:platform-receipts:app:" + app)).isFalse();
            new PlatformReceiptRateLimiter(redis).check("2001:db8::" + Long.toHexString(app & 65535), app);
            assertThat(redis.opsForValue().get(key)).isEqualTo("64");
            String ip = "192.0.2." + (app % 200 + 1);
            for (int n = 0; n < 120; n++) limiter.ip(ip);
            code(() -> limiter.ip(ip), 429, "TRACKING_RATE_LIMITED");
            redis.opsForValue().set(key, "1");
            code(() -> limiter.application(app), 503, "TRACKING_UNAVAILABLE");
            redis.expire(key, java.time.Duration.ofMillis(1));
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(2);
            while (Boolean.TRUE.equals(redis.hasKey(key)) && System.nanoTime() < deadline) Thread.onSpinWait();
            limiter.application(app); assertThat(redis.opsForValue().get(key)).isEqualTo("1");
            redis.expire(key, java.time.Duration.ofMinutes(5));
            code(() -> limiter.application(app), 503, "TRACKING_UNAVAILABLE");
        } finally { factory.destroy(); }
        var absent = new org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory(
                new org.springframework.data.redis.connection.RedisStandaloneConfiguration("127.0.0.1", 16390), client);
        absent.afterPropertiesSet(); absent.start();
        try { code(() -> new PlatformApplicationTrackingRateLimiter(new StringRedisTemplate(absent)).application(1), 503, "TRACKING_UNAVAILABLE"); }
        finally { absent.destroy(); }
    }
}
