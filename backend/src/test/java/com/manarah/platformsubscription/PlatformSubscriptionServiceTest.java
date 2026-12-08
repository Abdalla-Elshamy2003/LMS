package com.manarah.platformsubscription;

import com.manarah.academy.TeacherAcademy;
import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.center.Center;
import com.manarah.center.CenterRepository;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.identity.domain.Role;
import com.manarah.org.domain.Tenant;
import com.manarah.org.repo.TenantRepository;
import com.manarah.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PlatformSubscriptionServiceTest {
    private PlatformPlanRepository plans;
    private PlatformSubscriptionRepository subscriptions;
    private TenantRepository tenants;
    private TeacherAcademyRepository academies;
    private CenterRepository centers;
    private PlatformSubscriptionService service;

    @BeforeEach
    void setUp() {
        plans = mock(PlatformPlanRepository.class);
        subscriptions = mock(PlatformSubscriptionRepository.class);
        tenants = mock(TenantRepository.class);
        academies = mock(TeacherAcademyRepository.class);
        centers = mock(CenterRepository.class);
        service = new PlatformSubscriptionService(plans, subscriptions, tenants, academies, centers);
    }

    private UserPrincipal actor(Role role, long userId, long tenantId) {
        return new UserPrincipal(userId, tenantId, null, "Owner", "owner@example.test", role);
    }

    private UserPrincipal admin() {
        return actor(Role.SUPER_ADMIN, 7L, 11L);
    }

    private void tenant(long id) {
        Tenant t = new Tenant();
        t.setId(id);
        t.setPlan("STANDARD");
        when(tenants.existsById(id)).thenReturn(true);
        when(tenants.findById(id)).thenReturn(Optional.of(t));
    }

    private PlatformSubscription period(long id, String status, Instant start, Instant end) {
        PlatformSubscription s = new PlatformSubscription();
        s.setId(id);
        s.setTenantId(11L);
        s.setPlanId(21L);
        s.setStatus(status);
        s.setStartsAt(start);
        s.setExpiresAt(end);
        return s;
    }

    private void plan() {
        PlatformPlan p = new PlatformPlan();
        p.setId(21L);
        p.setCode("RECORDED");
        when(plans.findById(21L)).thenReturn(Optional.of(p));
    }

    private void started(PlatformSubscription... rows) {
        when(subscriptions.findByTenantIdAndStartsAtLessThanEqualOrderByStartsAtDescIdDesc(eq(11L), any()))
                .thenReturn(List.of(rows));
    }

    @Test
    void emptyCatalogAndLegacyTenantHaveNoInventedSubscription() {
        tenant(11L);
        when(plans.findByPublishedTrueOrderByIdAsc()).thenReturn(List.of());
        started();
        assertThat(service.plans(admin(), null)).isEmpty();
        var mine = service.mine(admin(), null);
        assertThat(mine.tenantId()).isEqualTo(11L);
        assertThat(mine.legacyPlan()).isEqualTo("STANDARD");
        assertThat(mine.subscription()).isNull();
        verify(subscriptions, never()).save(any());
    }

    @Test
    void mapsOnlyRepositoryPublishedPlans() {
        tenant(11L);
        PlatformPlan p = new PlatformPlan();
        p.setId(21L);
        p.setCode("RECORDED");
        p.setPublished(true);
        when(plans.findByPublishedTrueOrderByIdAsc()).thenReturn(List.of(p));
        assertThat(service.plans(admin(), null)).extracting(v -> v.code()).containsExactly("RECORDED");
        verify(plans).findByPublishedTrueOrderByIdAsc();
    }

    @Test
    void selectsOneRecordedActivePeriodAheadOfLaterNonEffectiveRows() {
        tenant(11L);
        plan();
        Instant now = Instant.now();
        started(period(3L, "PENDING", now.minusSeconds(600), now.plusSeconds(3600)),
                period(2L, "ACTIVE", now.minusSeconds(1800), now.plusSeconds(3600)),
                period(1L, "ACTIVE", now.minusSeconds(7200), now.minusSeconds(3600)));
        var result = service.mine(admin(), null);
        assertThat(result.subscription().id()).isEqualTo(2L);
        assertThat(result.subscription().status()).isEqualTo("ACTIVE");
        verify(subscriptions, never()).save(any());
    }

    @Test
    void returnsLatestStartedRecordedStatusWhenNoneIsActive() {
        tenant(11L);
        plan();
        Instant now = Instant.now();
        for (String status : List.of("PENDING", "REJECTED", "CANCELLED", "UNKNOWN", "ACTIVE")) {
            started(period(3L, status, now.minusSeconds(7200), now.minusSeconds(3600)));
            var view = service.mine(admin(), null).subscription();
            assertThat(view.status()).isEqualTo(status);
            assertThat(view.expiresAt()).isBefore(now);
        }
        verify(subscriptions, never()).save(any());
    }

    @Test
    void graceMetadataDoesNotPromotePendingOrExpiredPeriod() {
        tenant(11L);
        plan();
        Instant now = Instant.now();
        PlatformSubscription s = period(3L, "PENDING", now.minusSeconds(7200), now.minusSeconds(3600));
        s.setGraceEndsAt(now.plusSeconds(86400));
        started(s);
        var view = service.mine(admin(), null).subscription();
        assertThat(view.status()).isEqualTo("PENDING");
        assertThat(view.graceEndsAt()).isAfter(now);
    }

    @Test
    void futureOnlyPeriodIsNotReturned() {
        tenant(11L);
        started();
        assertThat(service.mine(admin(), null).subscription()).isNull();
        verify(subscriptions).findByTenantIdAndStartsAtLessThanEqualOrderByStartsAtDescIdDesc(eq(11L), any());
    }

    @Test
    void overlappingActivePeriodsFailClosed() {
        tenant(11L);
        Instant now = Instant.now();
        started(period(2L, "ACTIVE", now.minusSeconds(600), now.plusSeconds(3600)),
                period(1L, "ACTIVE", now.minusSeconds(1200), now.plusSeconds(3600)));
        assertThatThrownBy(() -> service.mine(admin(), null)).isInstanceOf(ConflictException.class);
        verify(plans, never()).findById(any());
    }

    @Test
    void invalidPeriodAndMissingPlanFailClosed() {
        tenant(11L);
        Instant now = Instant.now();
        started(period(1L, "ACTIVE", now.minusSeconds(3600), now.minusSeconds(7200)));
        assertThatThrownBy(() -> service.mine(admin(), null)).isInstanceOf(IllegalStateException.class);
        started(period(2L, "ACTIVE", now.minusSeconds(3600), now.plusSeconds(3600)));
        assertThatThrownBy(() -> service.mine(admin(), null)).isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("plan missing");
    }

    @Test
    void rejectsScopedHeaderStudentAndOtherTenantBeforeReadingSubscription() {
        assertThatThrownBy(() -> service.mine(admin(), "17")).isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.mine(actor(Role.STUDENT, 7L, 11L), null))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.mine(actor(Role.SUPER_ADMIN, 7L, 99L), null))
                .isInstanceOf(ForbiddenException.class);
        verifyNoInteractions(subscriptions, plans);
    }

    @Test
    void tenantLocalTeacherAndCenterOwnerAreAllowedButExternalAcademyOwnerIsNot() {
        tenant(11L);
        TeacherAcademy academy = new TeacherAcademy();
        academy.setTenantId(11L);
        academy.setTeacherId(7L);
        academy.setOwnerUserId(8L);
        when(academies.findByTenantId(11L)).thenReturn(Optional.of(academy));
        Center center = new Center();
        center.setTenantId(11L);
        center.setOwnerUserId(9L);
        when(centers.findByTenantId(11L)).thenReturn(Optional.of(center));
        started();
        assertThat(service.mine(actor(Role.TEACHER, 7L, 11L), null).subscription()).isNull();
        assertThat(service.mine(actor(Role.CENTER_ADMIN, 9L, 11L), null).subscription()).isNull();
        assertThatThrownBy(() -> service.mine(actor(Role.TEACHER, 8L, 11L), null))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.mine(actor(Role.CENTER_ADMIN, 8L, 11L), null))
                .isInstanceOf(ForbiddenException.class);
        assertThatThrownBy(() -> service.mine(actor(Role.TEACHER, 8L, 99L), null))
                .isInstanceOf(ForbiddenException.class);
        verify(subscriptions, never()).save(any());
    }
}
