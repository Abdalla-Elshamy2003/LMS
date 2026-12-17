package com.manarah.platformsubscription.receipt;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;
import java.util.List;

@Component
public final class PlatformReceiptRateLimiter {
    private static final DefaultRedisScript<Long> SCRIPT = new DefaultRedisScript<>("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]); end; local t=redis.call('PTTL',KEYS[1]); if t<0 then return -1; end; if n>tonumber(ARGV[2]) then return math.max(1,t); end; return 0", Long.class);
    private final StringRedisTemplate redis;
    public PlatformReceiptRateLimiter(StringRedisTemplate redis) { this.redis = redis; }
    public void check(String ip, long applicationId) { budget("ip:" + PlatformReceiptFingerprint.hash(ip.getBytes(java.nio.charset.StandardCharsets.UTF_8)), 30); budget("app:" + applicationId, 10); }
    private void budget(String scope, int max) {
        try {
            Long result = redis.execute(SCRIPT, List.of("ratelimit:platform-receipts:" + scope), "900000", Integer.toString(max));
            if (result == null || result < 0) throw PlatformReceiptException.unavailable();
            if (result > 0) throw new PlatformReceiptException(429, "RECEIPT_RATE_LIMITED", (int)Math.min(900, (result+999)/1000));
        } catch (PlatformReceiptException e) { throw e; }
        catch (RuntimeException e) { throw PlatformReceiptException.unavailable(); }
    }
}
