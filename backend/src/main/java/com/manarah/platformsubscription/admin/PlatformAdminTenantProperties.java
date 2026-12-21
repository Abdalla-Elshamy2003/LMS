package com.manarah.platformsubscription.admin;

import org.springframework.boot.context.properties.ConfigurationProperties;
import java.util.List;

/** Trusted deployment configuration, never inferred from tenant data or request input. */
@ConfigurationProperties("manarah.platform-admin")
public record PlatformAdminTenantProperties(List<Long> tenantIds) {
    public PlatformAdminTenantProperties {
        tenantIds = tenantIds == null ? List.of() : List.copyOf(tenantIds);
        if (tenantIds.stream().anyMatch(id -> id <= 0)
                || tenantIds.stream().distinct().count() != tenantIds.size()) {
            throw new IllegalArgumentException("Platform admin tenant IDs must be distinct positive IDs");
        }
    }
}
