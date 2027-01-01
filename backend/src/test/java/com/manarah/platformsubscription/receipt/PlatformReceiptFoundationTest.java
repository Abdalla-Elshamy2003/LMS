package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.*;
import com.manarah.security.TrustedClientIpResolver;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class PlatformReceiptFoundationTest {
    static final String REF = "SUB-" + "A".repeat(32);
    static final String PATH = "/api/public/platform/applications/" + REF + "/payment-receipts";
    static final String SECRET = "dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=";
    static final byte[] META = "{\"declaredAmount\":\"125.00\",\"declaredCurrency\":\"EGP\"}".getBytes(StandardCharsets.UTF_8);
    static byte[] multipart(byte[] image, String metadataName, String metadataType) throws Exception {
        var out = new ByteArrayOutputStream();
        out.write(("--s1test\r\nContent-Disposition: form-data; name=\"" + metadataName + "\"\r\nContent-Type: " + metadataType + "\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(META);
        out.write("\r\n--s1test\r\nContent-Disposition: form-data; name=\"image\"; filename=\"synthetic.png\"\r\nContent-Type: image/png\r\n\r\n".getBytes(StandardCharsets.US_ASCII));
        out.write(image); out.write("\r\n--s1test--\r\n".getBytes(StandardCharsets.US_ASCII));
        return out.toByteArray();
    }
    static MockHttpServletRequest request(byte[] bytes) {
        var r = new MockHttpServletRequest("POST", PATH);
        r.setContentType("multipart/form-data; boundary=s1test"); r.setContent(bytes); return r;
    }
    static PlatformApplication application(Instant submitted) {
        var a = new PlatformApplication(); a.setId(1L); a.setPublicRef(REF); a.setSubmittedAt(submitted); return a;
    }
    static void status(org.assertj.core.api.ThrowableAssert.ThrowingCallable action, int status) {
        assertThatThrownBy(action).isInstanceOfSatisfying(PlatformReceiptException.class, e -> assertThat(e.status).isEqualTo(status));
    }
    @Test void streamingBoundaryAndDuplicateParts() throws Exception {
        var parser = new PlatformReceiptMultipartReader();
        assertThat(parser.read(request(multipart(new byte[3_000_000], "metadata", "application/json"))).image()).hasSize(3_000_000);
        status(() -> parser.read(request(multipart(new byte[3_000_001], "metadata", "application/json"))), 413);
        status(() -> parser.read(request(multipart(new byte[1], "image", "application/json"))), 400);
        status(() -> parser.read(request(multipart(new byte[1], "metadata", "text/plain"))), 415);
        byte[] complete = multipart(new byte[1], "metadata", "application/json");
        status(() -> parser.read(request(Arrays.copyOf(complete, complete.length - 10))), 400);
    }
    @Test void guardNeverReadsBeforeAuthorizationAndBlocksNativeEntryPoints() throws Exception {
        var underlying = spy(request(new byte[PlatformReceiptProperties.REQUEST_BYTES + 1]));
        var guard = new PlatformReceiptBodyGuardFilter.Guarded(underlying);
        status(guard::getInputStream, 401); verify(underlying, never()).getInputStream();
        status(guard::getParts, 400); status(() -> guard.getParameter("image"), 400);
        status(guard::getParameterMap, 400); status(guard::getParameterNames, 400);
        status(() -> guard.getParameterValues("image"), 400); status(() -> guard.getPart("image"), 400);
        guard.setAttribute(PlatformApplicationAccess.ATTRIBUTE, new PlatformApplicationAccess("synthetic", 1, REF, Instant.now().plusSeconds(60)));
        status(() -> guard.getInputStream().readAllBytes(), 413);
    }
    @Test void realDecodeRejectsGarbageAndMetadataIsStrict() throws Exception {
        var validator = new PlatformReceiptValidator();
        status(() -> validator.image(new byte[]{1,2,3}), 415);
        var out = new ByteArrayOutputStream(); ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "png", out);
        assertThat(validator.image(out.toByteArray())).isEqualTo("image/png");
        assertThatThrownBy(() -> validator.image(Arrays.copyOf(out.toByteArray(), 35))).isInstanceOf(PlatformReceiptException.class);
        status(() -> validator.metadata(new PlatformReceiptMultipartReader.Parts("{\"declaredAmount\":\"1\",\"declaredAmount\":\"2\",\"declaredCurrency\":\"EGP\"}".getBytes(StandardCharsets.UTF_8), new byte[1])), 400);
        assertThat(validator.metadata(new PlatformReceiptMultipartReader.Parts(META, new byte[1])).metadata().declaredAmount()).isEqualByComparingTo("125.00");
    }
    @Test void tokenIsolationExpiryAndDefaultClosure() {
        var tokens = new PlatformApplicationTokenService(SECRET);
        assertThat(tokens.receiptScope(tokens.issue(application(Instant.now()))).applicationId()).isEqualTo(1);
        assertThatThrownBy(() -> tokens.receiptScope(tokens.issue(application(Instant.now().minusSeconds(31L*86400))))).isInstanceOf(RuntimeException.class);
        var login = io.jsonwebtoken.Jwts.builder().subject("1").expiration(Date.from(Instant.now().plusSeconds(60)))
                .signWith(io.jsonwebtoken.security.Keys.hmacShaKeyFor(Base64.getDecoder().decode(SECRET))).compact();
        assertThatThrownBy(() -> tokens.receiptScope(login)).isInstanceOf(RuntimeException.class);
        assertThat(new PlatformReceiptProperties().isEnabled()).isFalse();
        status(() -> new PlatformReceiptReadiness().requireNewAcceptance(), 503);
    }
    @Test void trackingClassificationDoesNotNarrowReceiptFenceOrChangeUploadRoute() {
        String root = PATH.substring(0, PATH.lastIndexOf('/'));
        for (String suffix : List.of("", "/invoice", "/payment-instructions", "/unknown", "/%69nvoice"))
            assertThat(PlatformReceiptRequestMatcher.INSTANCE.matches(new MockHttpServletRequest("GET", root + suffix))).isTrue();
        var upload = new MockHttpServletRequest("POST", PATH);
        assertThat(PlatformApplicationTrackingRoutes.reference(upload)).isNull();
        assertThat(PlatformReceiptRequestMatcher.reference(upload)).isEqualTo(REF);
        var properties = new org.springframework.boot.autoconfigure.web.servlet.MultipartProperties();
        assertThat(new PlatformReceiptMultipartConfiguration().multipartResolver(properties).isMultipart(request(new byte[0]))).isFalse();
        assertThat(PlatformReceiptConclusiveAuthority.classificationEstablished()).isFalse();
    }
    @Test void proxyAndRedisFailClosed() {
        var properties = new PlatformReceiptProperties(); var resolver = new TrustedClientIpResolver(properties);
        var r = request(new byte[0]); status(() -> resolver.resolve(r), 503);
        properties.setTrustedBoundaryVerified(true); properties.setTrustedProxyCidrs(List.of("127.0.0.0/8"));
        r.setRemoteAddr("127.0.0.1"); r.addHeader("X-Forwarded-For", "192.0.2.10");
        assertThat(resolver.resolve(r)).isEqualTo("192.0.2.10");
        r.addHeader("Forwarded", "for=192.0.2.10"); status(() -> resolver.resolve(r), 503);
        status(() -> new PlatformReceiptRateLimiter(mock(StringRedisTemplate.class)).check("192.0.2.10", 1), 503);
    }
    @org.junit.jupiter.api.Tag("isolated-container") @Test void liveRedisEnforcesAtomicBudgetsTtlAndConnectionFailure() {
        if (!"1".equals(System.getenv("S1A_ISOLATED_CONTAINER"))
                || !"127.0.0.1".equals(System.getenv("MANARAH_REDIS_HOST"))
                || !"16389".equals(System.getenv("MANARAH_REDIS_PORT")))
            throw new IllegalStateException("Explicit task-created Redis required");
        var config = new org.springframework.data.redis.connection.RedisStandaloneConfiguration("127.0.0.1", 16389);
        config.setPassword("s1a_redis_synthetic");
        var client = org.springframework.data.redis.connection.lettuce.LettuceClientConfiguration.builder()
                .commandTimeout(java.time.Duration.ofSeconds(2)).build();
        var factory = new org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory(config, client);
        factory.afterPropertiesSet(); factory.start();
        try {
            var redis = new StringRedisTemplate(factory);
            var limiter = new PlatformReceiptRateLimiter(redis);
            long app = UUID.randomUUID().getMostSignificantBits() & Long.MAX_VALUE;
            String ip = "2001:db8:" + Long.toHexString(app & 65535) + "::1";
            for (int i=0;i<10;i++) limiter.check(ip, app);
            status(() -> limiter.check(ip, app), 429);
            Long ttl = redis.getExpire("ratelimit:platform-receipts:app:"+app, java.util.concurrent.TimeUnit.MILLISECONDS);
            assertThat(ttl).isBetween(1L,900000L);
            String ipBudget = ip.replace("::1", "::2");
            for (int i=1;i<=30;i++) limiter.check(ipBudget,app+i);
            status(() -> limiter.check(ipBudget,app+31),429);
            redis.opsForValue().set("ratelimit:platform-receipts:app:"+(app+100),"1");
            status(() -> limiter.check(ip.replace("::1","::3"),app+100),503);
        } finally { factory.destroy(); }
        var absent = new org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory(
                new org.springframework.data.redis.connection.RedisStandaloneConfiguration("127.0.0.1",16390),client);
        absent.afterPropertiesSet(); absent.start();
        try { status(() -> new PlatformReceiptRateLimiter(new StringRedisTemplate(absent)).check("192.0.2.10",1),503); }
        finally { absent.destroy(); }
    }
}
