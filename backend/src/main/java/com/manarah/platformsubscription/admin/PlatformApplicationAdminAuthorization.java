package com.manarah.platformsubscription.admin;

import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.center.CenterRepository;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.identity.domain.Role;
import com.manarah.identity.repo.UserRepository;
import com.manarah.org.repo.TenantRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.stereotype.Component;
import java.util.Objects;

/** Positive platform identity check, also called by each administrative read service method. */
@Component
public class PlatformApplicationAdminAuthorization {
    private final PlatformAdminTenantProperties properties;
    private final UserRepository users;
    private final TenantRepository tenants;
    private final TeacherAcademyRepository academies;
    private final CenterRepository centers;

    public PlatformApplicationAdminAuthorization(PlatformAdminTenantProperties properties,
            UserRepository users, TenantRepository tenants, TeacherAcademyRepository academies,
            CenterRepository centers) {
        this.properties = properties;
        this.users = users;
        this.tenants = tenants;
        this.academies = academies;
        this.centers = centers;
    }

    public void require(UserPrincipal actor, boolean scopeHeaderPresent) {
        if (scopeHeaderPresent || actor == null || actor.getId() == null
                || actor.getTenantId() == null || actor.getRole() != Role.SUPER_ADMIN
                || !properties.tenantIds().contains(actor.getTenantId())) throw denied();
        var current = users.findById(actor.getId()).orElseThrow(PlatformApplicationAdminAuthorization::denied);
        if (!"ACTIVE".equals(current.getStatus()) || current.getRole() != Role.SUPER_ADMIN
                || current.getBlockedAt() != null || current.getPrimaryUserId() != null
                || !Objects.equals(current.getTenantId(), actor.getTenantId())) throw denied();
        var tenant = tenants.findById(current.getTenantId()).orElseThrow(PlatformApplicationAdminAuthorization::denied);
        if (!"ACTIVE".equals(tenant.getStatus())
                || academies.findByTenantId(tenant.getId()).isPresent()
                || centers.findByTenantId(tenant.getId()).isPresent()) throw denied();
    }

    private static ForbiddenException denied() {
        return new ForbiddenException("Platform application administration denied");
    }
}
