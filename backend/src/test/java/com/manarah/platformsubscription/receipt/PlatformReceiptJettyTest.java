package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.PlatformApplicationTokenService;
import com.manarah.security.*;
import jakarta.servlet.ServletContext;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.ApplicationContext;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import java.net.*;
import java.net.http.*;
import java.io.*;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
    "manarah.security.jwt.secret="+PlatformReceiptFoundationTest.SECRET,
    "manarah.receipts.trusted-boundary-verified=true", "manarah.receipts.trusted-proxy-cidrs[0]=127.0.0.0/8",
    "server.forward-headers-strategy=none", "manarah.demo.seed-enabled=false"})
@org.junit.jupiter.api.Tag("isolated-container")
class PlatformReceiptJettyTest {
    private static final java.nio.file.Path MULTIPART_TEMP = multipartTemp();
    private static java.nio.file.Path multipartTemp() {
        try { return java.nio.file.Files.createTempDirectory("s1a-multipart-observation-"); }
        catch (IOException e) { throw new java.io.UncheckedIOException(e); }
    }
    @DynamicPropertySource static void database(DynamicPropertyRegistry p) {
        if (!"1".equals(System.getenv("S1A_ISOLATED_CONTAINER"))) throw new IllegalStateException("Disposable container required");
        com.manarah.TestDatabase.register(p,"s1a_jetty_"+UUID.randomUUID());
        p.add("spring.servlet.multipart.location",MULTIPART_TEMP::toString);
    }
    @LocalServerPort int port;
    @Autowired PlatformApplicationTokenService tokens;
    @Autowired ApplicationContext context;
    @Autowired ServletContext servletContext;
    @Autowired FilterChainProxy security;
    @Autowired PlatformReceiptProperties properties;
    @MockitoBean PlatformReceiptRepository repository;
    @MockitoBean StringRedisTemplate redis;
    String token;
    @BeforeEach void setup() {
        token=tokens.issue(PlatformReceiptFoundationTest.application(Instant.now()));
        when(repository.bound(1,PlatformReceiptFoundationTest.REF)).thenReturn(true);
        when(repository.invoice(1)).thenReturn(1L); when(repository.now()).thenAnswer(x->Instant.now());
        doReturn(0L).when(redis).execute(any(RedisScript.class),anyList(),any(Object[].class));
    }
    HttpResponse<String> post(byte[] body, boolean chunked, String auth) throws Exception {
        var builder=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+PlatformReceiptFoundationTest.PATH))
                .timeout(Duration.ofSeconds(15)).header("Content-Type","multipart/form-data; boundary=s1test")
                .header("Idempotency-Key","synthetic-key-0001").header("X-Forwarded-For","192.0.2.10");
        if(auth!=null) builder.header("Authorization",auth);
        var publisher=chunked?HttpRequest.BodyPublishers.ofInputStream(()->new ByteArrayInputStream(body)):HttpRequest.BodyPublishers.ofByteArray(body);
        try(var client=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) { return client.send(builder.POST(publisher).build(),HttpResponse.BodyHandlers.ofString()); }
    }
    @Test void securityOrderingAndSingleServletRegistration() {
        assertThat(servletContext.getServerInfo()).containsIgnoringCase("jetty");
        var chain=security.getFilterChains().getFirst().getFilters();
        var names=chain.stream().map(x->x.getClass().getSimpleName()).toList();
        assertThat(names).containsOnlyOnce("PlatformReceiptBoundaryFilter","PublicEndpointRateLimitFilter","JwtAuthFilter");
        assertThat(names.indexOf("PlatformReceiptBoundaryFilter")).isLessThan(names.indexOf("PublicEndpointRateLimitFilter"));
        assertThat(names.indexOf("PublicEndpointRateLimitFilter")).isLessThan(names.indexOf("JwtAuthFilter"));
        for(String bean:List.of("jwtServletRegistration","publicLimitServletRegistration","receiptServletRegistration"))
            assertThat(context.getBean(bean,FilterRegistrationBean.class).isEnabled()).isFalse();
        assertThat(properties.isEnabled()).isFalse();
    }
    @Test void unauthorizedBodiesAndLoginSchemeCannotReachParserOrReplay() throws Exception {
        assertThat(post(new byte[]{1},false,null).statusCode()).isEqualTo(401);
        assertThat(post(new byte[]{1},false,"Bearer "+token).statusCode()).isEqualTo(401);
        String expired=tokens.issue(PlatformReceiptFoundationTest.application(Instant.now().minusSeconds(31L*86400)));
        assertThat(post(new byte[]{1},false,"Application "+expired).statusCode()).isEqualTo(401);
        verify(repository,never()).replay(any(),anyString(),anyString());
    }
    @Test void trackingDoesNotRelaxReceiptMethodsOrMultipartBoundary() throws Exception {
        try (var client = HttpClient.newHttpClient()) {
            var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + PlatformReceiptFoundationTest.PATH))
                    .header("Authorization", "Application " + token).header("X-Forwarded-For", "192.0.2.10").GET().build();
            var response = client.send(request, HttpResponse.BodyHandlers.ofString());
            assertThat(response.statusCode()).isEqualTo(405);
            assertThat(response.headers().firstValue("Allow")).contains("POST, OPTIONS");
            assertThat(response.body()).contains("METHOD_NOT_ALLOWED").doesNotContain("TRACKING_METHOD_NOT_ALLOWED");
        }
    }
    @Test void fixedAndChunkedStreamingBoundariesRemainDisabled() throws Exception {
        byte[] exact=PlatformReceiptFoundationTest.multipart(new byte[3_000_000],"metadata","application/json");
        assertThat(post(exact,false,"Application "+token).statusCode()).isEqualTo(503);
        assertThat(post(exact,true,"Application "+token).statusCode()).isEqualTo(503);
        byte[] over=PlatformReceiptFoundationTest.multipart(new byte[3_000_001],"metadata","application/json");
        assertThat(post(over,true,"Application "+token).statusCode()).isEqualTo(413);
        assertThat(post(new byte[PlatformReceiptProperties.REQUEST_BYTES+1],false,"Application "+token).statusCode()).isEqualTo(413);
        verify(repository,never()).accept(any(),anyString(),anyString(),any(),anyString());
    }
    @Test void malformedMultipartAndRedisFailure() throws Exception {
        assertThat(post(PlatformReceiptFoundationTest.multipart(new byte[1],"image","application/json"),false,"Application "+token).statusCode()).isEqualTo(400);
        assertThat(post(PlatformReceiptFoundationTest.multipart(new byte[1],"metadata","text/plain"),false,"Application "+token).statusCode()).isEqualTo(415);
        doThrow(new org.springframework.data.redis.RedisConnectionFailureException("synthetic outage"))
                .when(redis).execute(any(RedisScript.class),anyList(),any(Object[].class));
        assertThat(post(new byte[]{1},false,"Application "+token).statusCode()).isEqualTo(503);
    }
    @Test void replayRequiresCurrentCredentialAndScope() throws Exception {
        String snapshot="{\"submissionStatus\":\"ACCEPTED\",\"securityStatus\":\"QUARANTINED\"}";
        when(repository.replay(any(),anyString(),anyString())).thenReturn(snapshot);
        byte[] body=PlatformReceiptFoundationTest.multipart(new byte[1],"metadata","application/json");
        var result=post(body,false,"Application "+token);
        assertThat(result.statusCode()).isEqualTo(201); assertThat(result.body()).isEqualTo(snapshot);
        when(repository.bound(1,PlatformReceiptFoundationTest.REF)).thenReturn(false);
        assertThat(post(body,false,"Application "+token).statusCode()).isEqualTo(401);
        verify(repository,never()).accept(any(),anyString(),anyString(),any(),anyString());
    }
    @Test void abortedChunkedUploadDoesNotPoisonNextRequest() throws Exception {
        try(var socket=new Socket("127.0.0.1",port)) {
            String header="POST "+PlatformReceiptFoundationTest.PATH+" HTTP/1.1\r\nHost: localhost\r\nAuthorization: Application "+token
                    +"\r\nIdempotency-Key: synthetic-key-0001\r\nX-Forwarded-For: 192.0.2.10\r\nContent-Type: multipart/form-data; boundary=s1test\r\nTransfer-Encoding: chunked\r\n\r\n100\r\n--s1test\r\n";
            socket.getOutputStream().write(header.getBytes(java.nio.charset.StandardCharsets.US_ASCII)); socket.getOutputStream().flush();
        }
        assertThat(post(PlatformReceiptFoundationTest.multipart(new byte[1],"metadata","application/json"),false,"Application "+token).statusCode()).isEqualTo(503);
        verify(repository,never()).accept(any(),anyString(),anyString(),any(),anyString());
    }
    @Test void receiptStreamingDoesNotCreateServletMultipartTemporaryFiles() throws Exception {
        assertThat(context.getBean(jakarta.servlet.MultipartConfigElement.class).getLocation()).isEqualTo(MULTIPART_TEMP.toString());
        var resolver=context.getBean("multipartResolver",org.springframework.web.multipart.MultipartResolver.class);
        assertThat(resolver.isMultipart(PlatformReceiptFoundationTest.request(new byte[1]))).isFalse();
        try(var watcher=MULTIPART_TEMP.getFileSystem().newWatchService()) {
            MULTIPART_TEMP.register(watcher,java.nio.file.StandardWatchEventKinds.ENTRY_CREATE,
                    java.nio.file.StandardWatchEventKinds.ENTRY_MODIFY,java.nio.file.StandardWatchEventKinds.ENTRY_DELETE);
            byte[] body=PlatformReceiptFoundationTest.multipart(new byte[3_000_000],"metadata","application/json");
            assertThat(post(body,false,"Application "+token).statusCode()).isEqualTo(503);
            assertThat(post(body,true,"Application "+token).statusCode()).isEqualTo(503);
            assertThat(watcher.poll(250,java.util.concurrent.TimeUnit.MILLISECONDS)).isNull();
            try(var files=java.nio.file.Files.list(MULTIPART_TEMP)) { assertThat(files.toList()).isEmpty(); }
        }
        verify(repository,never()).accept(any(),anyString(),anyString(),any(),anyString());
    }
    @Test void corsUsesContainerResponseNotGuaranteedJson() throws Exception {
        try(var client=HttpClient.newHttpClient()) {
            var request=HttpRequest.newBuilder(URI.create("http://127.0.0.1:"+port+PlatformReceiptFoundationTest.PATH))
                    .header("Origin","https://untrusted.example.test").header("Access-Control-Request-Method","POST")
                    .method("OPTIONS",HttpRequest.BodyPublishers.noBody()).build();
            var result=client.send(request,HttpResponse.BodyHandlers.ofString());
            assertThat(result.statusCode()).isEqualTo(403);
            assertThat(result.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
        }
    }
}
