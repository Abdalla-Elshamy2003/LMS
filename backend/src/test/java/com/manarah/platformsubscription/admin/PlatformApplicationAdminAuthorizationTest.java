package com.manarah.platformsubscription.admin;

import com.manarah.academy.TeacherAcademy;
import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.center.Center;
import com.manarah.center.CenterRepository;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.identity.domain.Role;
import com.manarah.identity.domain.User;
import com.manarah.identity.repo.UserRepository;
import com.manarah.org.domain.Tenant;
import com.manarah.org.repo.TenantRepository;
import com.manarah.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class PlatformApplicationAdminAuthorizationTest {
    final UserRepository users = mock(UserRepository.class);
    final TenantRepository tenants = mock(TenantRepository.class);
    final TeacherAcademyRepository academies = mock(TeacherAcademyRepository.class);
    final CenterRepository centers = mock(CenterRepository.class);
    final User current = new User();
    final Tenant tenant = new Tenant();
    final UserPrincipal actor = new UserPrincipal(101L, 201L, null, "Synthetic", "admin@example.test", Role.SUPER_ADMIN);

    PlatformApplicationAdminAuthorization policy(List<Long> allowed) {
        return new PlatformApplicationAdminAuthorization(new PlatformAdminTenantProperties(allowed),
                users, tenants, academies, centers);
    }

    @BeforeEach void setup() {
        current.setId(101L); current.setTenantId(201L); current.setRole(Role.SUPER_ADMIN); current.setStatus("ACTIVE");
        tenant.setId(201L); tenant.setStatus("ACTIVE");
        when(users.findById(101L)).thenReturn(Optional.of(current));
        when(tenants.findById(201L)).thenReturn(Optional.of(tenant));
    }

    @Test void explicitMultiplePlatformIdentitiesAreSupported() {
        policy(List.of(201L, 202L)).require(actor, false);
        tenant.setId(202L); current.setTenantId(202L);
        when(tenants.findById(202L)).thenReturn(Optional.of(tenant));
        policy(List.of(201L, 202L)).require(new UserPrincipal(101L, 202L, null,
                "Synthetic", "admin@example.test", Role.SUPER_ADMIN), false);
    }

    @Test void missingIdentityAndScopeOverridesDenyBeforeLookup() {
        assertThatThrownBy(() -> policy(List.of()).require(actor, false)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> policy(List.of(202L)).require(actor, false)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> policy(List.of(201L)).require(actor, true)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> policy(List.of(201L)).require(null, false)).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> policy(List.of(201L)).require(new UserPrincipal(101L, 201L, null,
                "Synthetic", "admin@example.test", Role.CENTER_ADMIN), false)).isInstanceOf(ForbiddenException.class);
        verifyNoInteractions(users, tenants, academies, centers);
    }

    @Test void currentUserMustStillHaveTheUnscopedPlatformIdentity() {
        var p = policy(List.of(201L));
        current.setTenantId(202L);
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        current.setTenantId(201L); current.setRole(Role.TEACHER);
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        current.setRole(Role.SUPER_ADMIN); current.setStatus("DISABLED");
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        current.setStatus("ACTIVE"); current.setBlockedAt(Instant.now());
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        current.setBlockedAt(null); current.setPrimaryUserId(102L);
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        when(users.findById(101L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
    }

    @Test void configuredTenantMustExistBeActiveAndNotContradictItsClassification() {
        var p = policy(List.of(201L));
        tenant.setStatus("DISABLED");
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        tenant.setStatus("ACTIVE");
        when(academies.findByTenantId(201L)).thenReturn(Optional.of(new TeacherAcademy()));
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        when(academies.findByTenantId(201L)).thenReturn(Optional.empty());
        when(centers.findByTenantId(201L)).thenReturn(Optional.of(new Center()));
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
        when(tenants.findById(201L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> p.require(actor, false)).isInstanceOf(ForbiddenException.class);
    }

    @Test void lookupFailureCannotGrantAccess() {
        when(users.findById(101L)).thenThrow(new org.springframework.dao.DataAccessResourceFailureException("Synthetic failure"));
        assertThatThrownBy(() -> policy(List.of(201L)).require(actor, false))
                .isInstanceOf(org.springframework.dao.DataAccessException.class);
    }

    @Test void missingAndEmptyConfigurationBindToDenyAll() {
        var runner = new ApplicationContextRunner().withUserConfiguration(PlatformApplicationAdminWebConfiguration.class);
        runner.run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PlatformAdminTenantProperties.class).tenantIds()).isEmpty();
        });
        runner.withPropertyValues("manarah.platform-admin.tenant-ids=").run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PlatformAdminTenantProperties.class).tenantIds()).isEmpty();
        });
    }

    @Test void malformedConfigurationFailsInitialization() {
        for (String value : List.of("0", "-1", "not-an-id", "201,201", "9223372036854775808")) {
            new ApplicationContextRunner().withUserConfiguration(PlatformApplicationAdminWebConfiguration.class)
                    .withPropertyValues("manarah.platform-admin.tenant-ids=" + value)
                    .run(context -> assertThat(context).hasFailed());
        }
        new ApplicationContextRunner().withUserConfiguration(PlatformApplicationAdminWebConfiguration.class)
                .withPropertyValues("manarah.platform-admin.tenant-ids=201,202")
                .run(context -> {
                    assertThat(context).hasNotFailed();
                    assertThat(context.getBean(PlatformAdminTenantProperties.class).tenantIds()).containsExactly(201L, 202L);
                });
    }
}
