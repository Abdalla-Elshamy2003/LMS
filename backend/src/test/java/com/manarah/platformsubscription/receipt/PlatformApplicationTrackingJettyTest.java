package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.PlatformApplicationTokenService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import java.io.*;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "manarah.security.jwt.secret=" + PlatformReceiptFoundationTest.SECRET, "manarah.demo.seed-enabled=false",
        "manarah.receipts.trusted-boundary-verified=true", "manarah.receipts.trusted-proxy-cidrs[0]=127.0.0.0/8",
        "server.forward-headers-strategy=none"})
@org.junit.jupiter.api.Tag("isolated-container")
class PlatformApplicationTrackingJettyTest {
    private static final Path TEMP = temp();
    private static Path temp() {
        try { return Files.createTempDirectory("b2-multipart-observation-"); }
        catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }
    @DynamicPropertySource static void database(DynamicPropertyRegistry properties) {
        if (!"1".equals(System.getenv("S1A_ISOLATED_CONTAINER"))) throw new IllegalStateException("Isolated fixture required");
        com.manarah.TestDatabase.register(properties, "tracking-jetty-" + UUID.randomUUID());
        properties.add("spring.servlet.multipart.location", TEMP::toString);
    }
    @LocalServerPort int port;
    @Autowired PlatformApplicationTokenService tokens;
    @MockitoBean PlatformReceiptRepository bindings;
    @MockitoBean PlatformApplicationTrackingService service;
    @MockitoBean StringRedisTemplate redis;
    String token;
    @BeforeEach void setup() {
        token = tokens.issue(PlatformReceiptFoundationTest.application(Instant.now()));
        when(bindings.bound(1, PlatformReceiptFoundationTest.REF)).thenReturn(true);
        doReturn(0L).when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
        when(service.application(any())).thenReturn(new PlatformApplicationTrackingDtos.ApplicationView(
                PlatformReceiptFoundationTest.REF, "SUBMITTED", Instant.now(),
                new PlatformApplicationTrackingDtos.PlanSnapshot("ORIGINAL", "Original"), "PENDING", null, null, false, Instant.now()));
    }
    HttpResponse<String> send(String method, String path, HttpRequest.BodyPublisher body, String... headers) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(10))
                .header("Authorization", "Application " + token).header("X-Forwarded-For", "192.0.2.10").method(method, body);
        if (headers.length > 0) builder.headers(headers);
        try (var client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
            return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
    void secured(HttpResponse<?> response, int status) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.headers().firstValue("Cache-Control")).contains("no-store");
        assertThat(response.headers().allValues("Vary").stream().flatMap(v -> Arrays.stream(v.split(","))).map(String::trim))
                .contains("Authorization");
    }
    @Test void canonicalReadHeadAndCorsUseActualContainer() throws Exception {
        var get = send("GET", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.noBody()); secured(get, 200);
        var head = send("HEAD", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.noBody()); secured(head, 405);
        assertThat(head.headers().firstValue("Allow")).contains("GET, OPTIONS"); assertThat(head.body()).isEmpty();
        var allowed = send("OPTIONS", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.noBody(),
                "Origin", "http://localhost:5173", "Access-Control-Request-Method", "GET", "Access-Control-Request-Headers", "Authorization");
        assertThat(allowed.statusCode()).isEqualTo(200);
        assertThat(allowed.headers().firstValue("Access-Control-Allow-Origin")).contains("http://localhost:5173");
        assertThat(allowed.headers().allValues("Vary").toString()).contains("Authorization", "Origin");
        var denied = send("OPTIONS", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.noBody(),
                "Origin", "https://untrusted.example", "Access-Control-Request-Method", "GET"); secured(denied, 403);
    }
    @Test void multipartFormFixedAndChunkedGetNeverReachServiceOrCreateParts() throws Exception {
        for (String type : List.of("multipart/form-data; boundary=b2", "application/x-www-form-urlencoded"))
            secured(send("GET", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.noBody(), "Content-Type", type), 400);
        secured(send("GET", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.ofString("private")), 400);
        secured(send("GET", PlatformApplicationTrackingSecurityTest.ROOT,
                HttpRequest.BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(new byte[]{1, 2}))), 400);
        verifyNoInteractions(service);
        try (var files = Files.list(TEMP)) { assertThat(files).isEmpty(); }
    }
    @Test void rawEncodedAliasesAndTraversalCannotReachController() throws Exception {
        for (String path : List.of(PlatformApplicationTrackingSecurityTest.ROOT + "/%69nvoice",
                PlatformApplicationTrackingSecurityTest.ROOT.replace("SUB-", "%53UB-"),
                PlatformApplicationTrackingSecurityTest.ROOT + "/%2e%2e/invoice",
                PlatformApplicationTrackingSecurityTest.ROOT + "/%252e%252e/invoice",
                PlatformApplicationTrackingSecurityTest.ROOT + "/invoice/", PlatformApplicationTrackingSecurityTest.ROOT + "/unknown")) {
            try (var socket = new Socket("127.0.0.1", port)) {
                socket.setSoTimeout(10000);
                socket.getOutputStream().write(("GET " + path + " HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n"
                        + "Authorization: Application " + token + "\r\nX-Forwarded-For: 192.0.2.10\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                String response = new String(socket.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
                assertThat(response).startsWith("HTTP/1.1 4").doesNotContain("Original");
            }
        }
        verifyNoInteractions(service);
    }
    @Test void dependencyFailureAndSafeControllerErrorsAreNotCached() throws Exception {
        when(service.application(any())).thenThrow(new IllegalStateException("private financial note"));
        var failure = send("GET", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.noBody()); secured(failure, 503);
        assertThat(failure.headers().firstValue("Retry-After")).contains("30");
        assertThat(failure.body()).contains("TRACKING_UNAVAILABLE").doesNotContain("private financial note", token);
        doThrow(new org.springframework.data.redis.RedisConnectionFailureException("private"))
                .when(redis).execute(any(RedisScript.class), anyList(), any(Object[].class));
        var redisFailure = send("GET", PlatformApplicationTrackingSecurityTest.ROOT, HttpRequest.BodyPublishers.noBody());
        secured(redisFailure, 503);
        assertThat(redisFailure.headers().firstValue("Retry-After")).contains("30");
    }
}
