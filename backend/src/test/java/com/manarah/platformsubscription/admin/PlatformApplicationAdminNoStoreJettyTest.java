package com.manarah.platformsubscription.admin;

import com.manarah.identity.repo.UserRepository;
import com.manarah.security.JwtService;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.boot.web.servlet.ServletRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import java.io.IOException;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import static org.assertj.core.api.Assertions.*;
import static com.manarah.platformsubscription.admin.PlatformApplicationAdminReadHttpSecurityTest.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "manarah.security.jwt.secret=" + SECRET, "manarah.demo.seed-enabled=false",
        "manarah.platform-admin.tenant-ids=900001,900002"})
@Import(PlatformApplicationAdminNoStoreJettyTest.ProbeConfiguration.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@org.junit.jupiter.api.Tag("isolated-container")
class PlatformApplicationAdminNoStoreJettyTest {
    @DynamicPropertySource static void database(DynamicPropertyRegistry properties) {
        if (!"1".equals(System.getenv("S1A_ISOLATED_CONTAINER"))) throw new IllegalStateException("Isolated fixture required");
        com.manarah.TestDatabase.register(properties, "b3a-jetty-" + UUID.randomUUID());
    }
    @LocalServerPort int port;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired JwtService jwt;
    @Autowired ServletContext servletContext;
    @Autowired FilterRegistrationBean<PlatformApplicationAdminNoStoreFilter> platformApplicationAdminNoStore;
    @Autowired AtomicInteger errorDispatches;
    Fixtures f; long applicationId;
    @BeforeAll void fixtures() {
        f = new Fixtures(jdbc, users, jwt);
        applicationId = f.application("jetty", "TEACHER", Instant.now(), "Synthetic applicant");
    }
    HttpResponse<String> read(String path, String bearer, String... headers) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(15)).GET();
        if (bearer != null) request.header("Authorization", bearer);
        if (headers.length > 0) request.headers(headers);
        try (var client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
            return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
        }
    }
    void protectedResponse(HttpResponse<?> response, int status) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.headers().allValues("Cache-Control")).containsExactly("no-store");
    }

    @Test void allFourReadsAndMultiplePositivePlatformTenantsUseRealSecurityChain() throws Exception {
        for (var admin : List.of(f.admin, f.secondAdmin))
            for (String suffix : List.of("", "/" + applicationId, "/" + applicationId + "/invoice", "/" + applicationId + "/events"))
                protectedResponse(read(ROOT + suffix, f.bearer(admin)), 200);
    }

    @Test void successAnd400401403404AreNotCacheable() throws Exception {
        protectedResponse(read(ROOT + "/" + applicationId, f.bearer(f.admin)), 200);
        for (String suffix : List.of("?size=0", "/invalid", "/0", "/" + applicationId + "/events?afterId=0"))
            protectedResponse(read(ROOT + suffix, f.bearer(f.admin)), 400);
        for (String bearer : Arrays.asList(null, "Bearer invalid")) protectedResponse(read(ROOT, bearer), 401);
        for (var denied : List.of(f.unconfigured, f.teacher)) protectedResponse(read(ROOT + "/9223372036854775807", f.bearer(denied)), 403);
        for (String header : List.of("X-Academy-Id", "X-Tenant-Id"))
            protectedResponse(read(ROOT + "/" + applicationId, f.bearer(f.admin), header, ""), 403);
        for (String suffix : List.of("/9223372036854775807", "/9223372036854775807/invoice", "/9223372036854775807/events"))
            protectedResponse(read(ROOT + suffix, f.bearer(f.admin)), 404);
    }

    @Test void resetHeaderReplacementAndActualErrorDispatchKeepNoStore() throws Exception {
        protectedResponse(read(ROOT + "/__filter-test/reset", f.bearer(f.admin)), 200);
        int before = errorDispatches.get();
        // Existing SecurityConfig re-authenticates /error and returns 401. This filter preserves that behavior.
        protectedResponse(read(ROOT + "/__filter-test/error", f.bearer(f.admin)), 401);
        assertThat(errorDispatches.get()).isGreaterThan(before);
        var unrelated = read("/b3a-unrelated", f.bearer(f.admin));
        assertThat(unrelated.statusCode()).isEqualTo(200);
        assertThat(unrelated.headers().firstValue("Cache-Control")).contains("public, max-age=60");
    }

    @Test void filterIsRegisteredOnceBeforeSpringSecurityAndServerIsJetty() {
        assertThat(servletContext.getServerInfo()).containsIgnoringCase("jetty");
        assertThat(servletContext.getFilterRegistrations().values().stream()
                .filter(r -> PlatformApplicationAdminNoStoreFilter.class.getName().equals(r.getClassName())).count()).isEqualTo(1);
        assertThat(platformApplicationAdminNoStore.getOrder()).isLessThan(org.springframework.boot.autoconfigure.security.SecurityProperties.DEFAULT_FILTER_ORDER);
    }

    @Test void currentRoleUserAndTenantStatusOverridePreviouslyIssuedIdentity() throws Exception {
        String bearer = f.bearer(f.admin);
        try {
            jdbc.update("UPDATE users SET role='TEACHER' WHERE id=?", f.admin.getId());
            protectedResponse(read(ROOT, bearer), 403);
            jdbc.update("UPDATE users SET role='SUPER_ADMIN',status='DISABLED' WHERE id=?", f.admin.getId());
            protectedResponse(read(ROOT, bearer), 401);
            jdbc.update("UPDATE users SET status='ACTIVE' WHERE id=?", f.admin.getId());
            jdbc.update("UPDATE tenants SET status='DISABLED' WHERE id=900001");
            protectedResponse(read(ROOT, bearer), 403);
        } finally {
            jdbc.update("UPDATE users SET role='SUPER_ADMIN',status='ACTIVE' WHERE id=?", f.admin.getId());
            jdbc.update("UPDATE tenants SET status='ACTIVE' WHERE id=900001");
        }
    }

    /** Test-only servlet/filter exercise reset and the container's real ERROR dispatch. */
    @TestConfiguration(proxyBeanMethods = false)
    static class ProbeConfiguration {
        @Bean AtomicInteger errorDispatches() { return new AtomicInteger(); }
        @Bean ServletRegistrationBean<HttpServlet> cacheResetProbe() {
            return new ServletRegistrationBean<>(new HttpServlet() {
                @Override protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
                    response.reset(); response.setHeader("Cache-Control", "public, max-age=60");
                    response.addHeader("Cache-Control", "public"); response.resetBuffer();
                    if (request.getRequestURI().endsWith("/error")) response.sendError(404, "Synthetic missing resource");
                    else { response.setHeader("Cache-Control", "public, max-age=60"); response.getWriter().write("synthetic"); }
                }
            }, ROOT + "/__filter-test/*", "/b3a-unrelated");
        }
        @Bean FilterRegistrationBean<Filter> errorResetProbe(AtomicInteger errorDispatches) {
            Filter probe = (request, response, chain) -> {
                Object original = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);
                if (request.getDispatcherType() == DispatcherType.ERROR && original instanceof String path && path.startsWith(ROOT)) {
                    errorDispatches.incrementAndGet();
                    var out = (HttpServletResponse) response;
                    out.reset(); out.setStatus(404); out.setHeader("Cache-Control", "public, max-age=60");
                }
                chain.doFilter(request, response);
            };
            var registration = new FilterRegistrationBean<>(probe);
            registration.setName("b3aTestErrorResetProbe"); registration.setOrder(org.springframework.core.Ordered.HIGHEST_PRECEDENCE + 2);
            registration.setDispatcherTypes(DispatcherType.ERROR); registration.addUrlPatterns("/*");
            return registration;
        }
    }
}
