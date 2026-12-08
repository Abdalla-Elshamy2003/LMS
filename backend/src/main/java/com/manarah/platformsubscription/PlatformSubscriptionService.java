package com.manarah.platformsubscription;

import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.center.CenterRepository;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.identity.domain.Role;
import com.manarah.org.repo.TenantRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import static com.manarah.platformsubscription.PlatformSubscriptionDtos.*;

@Service
public class PlatformSubscriptionService {
    private final PlatformPlanRepository plans;
    private final PlatformSubscriptionRepository subscriptions;
    private final TenantRepository tenants;
    private final TeacherAcademyRepository academies;
    private final CenterRepository centers;

    public PlatformSubscriptionService(PlatformPlanRepository plans, PlatformSubscriptionRepository subscriptions,
                                       TenantRepository tenants, TeacherAcademyRepository academies,
                                       CenterRepository centers) {
        this.plans = plans;
        this.subscriptions = subscriptions;
        this.tenants = tenants;
        this.academies = academies;
        this.centers = centers;
    }

    @Transactional(readOnly = true)
    public List<PlanView> plans(UserPrincipal actor, String academyScope) {
        authorize(actor, academyScope);
        return plans.findByPublishedTrueOrderByIdAsc().stream()
                .map(p -> new PlanView(p.getId(), p.getCode(), p.getName(), p.getPrice(), p.getCurrency()))
                .toList();
    }

    @Transactional(readOnly = true)
    public MineView mine(UserPrincipal actor, String academyScope) {
        Long tenantId = authorize(actor, academyScope);
        var tenant = tenants.findById(tenantId).orElseThrow(() -> NotFoundException.of("Tenant", tenantId));
        Instant now = Instant.now();
        List<PlatformSubscription> started =
                subscriptions.findByTenantIdAndStartsAtLessThanEqualOrderByStartsAtDescIdDesc(tenantId, now);

        List<PlatformSubscription> active = new ArrayList<>();
        for (PlatformSubscription s : started) {
            if (s.getStartsAt() == null || s.getStartsAt().isAfter(now) || s.getExpiresAt() == null
                    || !s.getExpiresAt().isAfter(s.getStartsAt())) {
                throw new IllegalStateException("Invalid platform subscription period");
            }
            // Only a recorded ACTIVE period can be selected as active. Dates and grace metadata grant nothing.
            if ("ACTIVE".equals(s.getStatus()) && now.isBefore(s.getExpiresAt())) active.add(s);
        }
        if (active.size() > 1) throw new ConflictException("Overlapping active platform subscription periods");

        PlatformSubscription selected = active.isEmpty()
                ? (started.isEmpty() ? null : started.get(0)) : active.get(0);
        SubscriptionView view = null;
        if (selected != null) {
            PlatformPlan plan = plans.findById(selected.getPlanId())
                    .orElseThrow(() -> new IllegalStateException("Platform subscription plan missing"));
            view = new SubscriptionView(selected.getId(), plan.getCode(), selected.getStatus(),
                    selected.getStartsAt(), selected.getExpiresAt(), selected.getGraceEndsAt());
        }
        return new MineView(tenantId, tenant.getPlan(), view);
    }

    private Long authorize(UserPrincipal actor, String academyScope) {
        if (actor == null || actor.getId() == null || actor.getTenantId() == null || academyScope != null) {
            throw new ForbiddenException("Platform subscription access denied");
        }
        Long tenantId = actor.getTenantId();
        Role role = actor.getRole();
        // teacherId is the tenant-local teaching account. ownerUserId may be in a manager tenant;
        // it is not billing authority for this tenant's /me endpoint.
        boolean allowed = role == Role.SUPER_ADMIN
                || (role == Role.CENTER_ADMIN && centers.findByTenantId(tenantId)
                    .map(c -> Objects.equals(c.getOwnerUserId(), actor.getId())).orElse(false))
                || (role == Role.TEACHER && academies.findByTenantId(tenantId)
                    .filter(a -> !a.isArchived())
                    .map(a -> Objects.equals(a.getTeacherId(), actor.getId())).orElse(false));
        if (!allowed || !tenants.existsById(tenantId)) {
            throw new ForbiddenException("Platform subscription access denied");
        }
        return tenantId;
    }
}
