package com.manarah.academy;

import com.manarah.common.exception.ApiExceptions.NotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

/**
 * The tenant that runs the platform: where contact-form messages land and what the public pages speak for. Set
 * {@code MANARAH_HEAD_OFFICE_TENANT_ID} to name it; otherwise it is the tenant that manages the most teacher spaces,
 * or, before there are any, the oldest tenant that is neither a teacher's space nor a center.
 */
@Component
public class HeadOffice {
    private static final Logger log = LoggerFactory.getLogger(HeadOffice.class);

    private final JdbcTemplate jdbc;
    private final Long configured;

    public HeadOffice(JdbcTemplate jdbc, @Value("${manarah.head-office.tenant-id:}") Long configured) {
        this.jdbc = jdbc; this.configured = configured;
    }

    public Long tenantId() {
        return find().orElseThrow(() -> new NotFoundException("لا توجد مؤسسة"));
    }

    /** Empty only on a brand-new database. */
    public Optional<Long> find() {
        if (configured != null) {
            var found = jdbc.queryForList("SELECT id FROM tenants WHERE id = ?", Long.class, configured);
            if (!found.isEmpty()) return Optional.of(found.get(0));
            log.error("head_office configured_tenant={} outcome=missing; falling back to the derived one", configured);
        }
        List<Long> derived = jdbc.queryForList("""
                SELECT id FROM (
                    (SELECT manager_tenant_id AS id, 1 AS pick FROM teacher_academies WHERE manager_tenant_id IS NOT NULL
                     GROUP BY manager_tenant_id ORDER BY count(*) DESC, manager_tenant_id LIMIT 1)
                    UNION ALL
                    (SELECT t.id, 2 FROM tenants t WHERE NOT EXISTS (SELECT 1 FROM teacher_academies a WHERE a.tenant_id = t.id)
                     AND NOT EXISTS (SELECT 1 FROM centers c WHERE c.tenant_id = t.id) ORDER BY t.id LIMIT 1)) candidates
                ORDER BY pick LIMIT 1""", Long.class);
        return derived.stream().findFirst();
    }
}
