package com.manarah.admin;

import com.manarah.common.util.JobLock;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** An empty database, no demo data: the two bootstrap variables alone give the owner a working sign-in. */
@SpringBootTest(properties = {
        "manarah.security.jwt.secret=dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=",
        "manarah.demo.seed-enabled=false"
}) @AutoConfigureMockMvc
class FirstAdminTest {
    static final String RUN = "first-admin-" + UUID.randomUUID();
    @DynamicPropertySource static void database(DynamicPropertyRegistry p) {
        com.manarah.TestDatabase.register(p, RUN);
        p.add("manarah.bootstrap.admin.username", () -> "Owner.One");
        p.add("manarah.bootstrap.admin.password-hash", () -> new BCryptPasswordEncoder(4).encode("FirstOwner123"));
    }
    @Autowired MockMvc mvc;
    @Autowired AdminBootstrap bootstrap;
    @Autowired JdbcTemplate jdbc;
    @Autowired JobLock lock;

    @Test void theOwnerCanSignInToABrandNewInstall() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"owner.one\",\"password\":\"FirstOwner123\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.user.role").value("SUPER_ADMIN"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM branches b JOIN tenants t ON t.id=b.tenant_id WHERE t.slug='droos'", Integer.class)).isOne();
        // A restart with the variables still set changes nothing.
        bootstrap.onStart();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tenants WHERE slug='droos'", Integer.class)).isOne();
    }

    @Test void oneInstanceRunsAJobAndTheLockIsAlwaysReleased() {
        boolean[] second = {true};
        assertThat(lock.run(42, () -> second[0] = lock.run(42, () -> {}))).isTrue();
        assertThat(second[0]).as("held elsewhere").isFalse();
        try { lock.run(42, () -> { throw new IllegalStateException("job failed"); }); } catch (IllegalStateException expected) { }
        assertThat(lock.run(42, () -> {})).isTrue();
    }
}
