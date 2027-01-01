package com.manarah.config;

import org.flywaydb.core.Flyway;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;

/**
 * V46 needs database roles that only an administrator may create. Without this check V42-V45 would be applied and the
 * app would then stop at V46, leaving the database between two releases. It only looks; it never creates a role.
 */
@Component
public class MigrationPreflight implements FlywayMigrationStrategy {
    private static final List<String> ROLES = List.of("s1_receipt_intake", "s1_receipt_scan_worker", "s1_receipt_monitor",
            "s1_receipt_alert_delivery", "s1_receipt_conclusive_authority", "s1_receipt_recovery_reviewer");

    @Override
    public void migrate(Flyway flyway) {
        boolean needsRoles = Arrays.stream(flyway.info().pending())
                .anyMatch(m -> m.getVersion() != null && "46".equals(m.getVersion().getVersion()));
        if (needsRoles) requireRoles(new JdbcTemplate(flyway.getConfiguration().getDataSource()), ROLES);
        flyway.migrate();
    }

    static void requireRoles(JdbcTemplate jdbc, List<String> roles) {
        List<String> missing = roles.stream().filter(r -> !Boolean.TRUE.equals(
                jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ?)", Boolean.class, r))).toList();
        if (!missing.isEmpty()) throw new IllegalStateException("No migration was run: the database server is missing the roles "
                + String.join(", ", missing) + ". As a PostgreSQL superuser run ops/db-roles/receipt-roles.sql once, then start again.");
    }
}
