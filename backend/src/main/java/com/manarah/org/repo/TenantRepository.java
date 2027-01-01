package com.manarah.org.repo;

import com.manarah.org.domain.Tenant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.Optional;

public interface TenantRepository extends JpaRepository<Tenant, Long> {
    Optional<Tenant> findBySlug(String slug);
    boolean existsBySlug(String slug);

    /** The platform's own tenant: the one that runs the teacher spaces, else the oldest that is neither a space nor a center. */
    @Query(nativeQuery = true, value = """
            SELECT t.* FROM tenants t
            WHERE NOT EXISTS (SELECT 1 FROM teacher_academies a WHERE a.tenant_id = t.id)
              AND NOT EXISTS (SELECT 1 FROM centers c WHERE c.tenant_id = t.id)
            ORDER BY EXISTS (SELECT 1 FROM teacher_academies a WHERE a.manager_tenant_id = t.id) DESC, t.id
            LIMIT 1""")
    Optional<Tenant> findHeadOffice();
}
