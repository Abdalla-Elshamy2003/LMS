package com.manarah.config;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class MigrationPreflightTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);

    @Test void aMissingRoleIsNamedWithTheScriptThatCreatesIt() {
        when(jdbc.queryForObject(anyString(), eq(Boolean.class), eq("present"))).thenReturn(true);
        when(jdbc.queryForObject(anyString(), eq(Boolean.class), eq("absent"))).thenReturn(false);
        assertThatCode(() -> MigrationPreflight.requireRoles(jdbc, List.of("present"))).doesNotThrowAnyException();
        assertThatThrownBy(() -> MigrationPreflight.requireRoles(jdbc, List.of("present", "absent")))
                .hasMessageContaining("absent").hasMessageNotContaining("present,").hasMessageContaining("ops/db-roles/receipt-roles.sql");
    }
}
