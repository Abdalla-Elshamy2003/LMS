package com.manarah.platformsubscription;

import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.audit.AuditService;
import com.manarah.center.CenterRepository;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.identity.domain.Role;
import com.manarah.org.repo.TenantRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.math.BigDecimal;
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
    private final AuditService audit;

    public PlatformSubscriptionService(PlatformPlanRepository plans, PlatformSubscriptionRepository subscriptions,
                                       TenantRepository tenants, TeacherAcademyRepository academies,
                                       CenterRepository centers, AuditService audit) {
        this.plans = plans;
        this.subscriptions = subscriptions;
        this.tenants = tenants;
        this.academies = academies;
        this.centers = centers;
        this.audit = audit;
    }

    @Transactional
    public AdminPlanView createPlan(UserPrincipal actor, String academyScope, CreatePlanRequest request) {
        authorizePlanAdmin(actor, academyScope);
        if (request == null) throw new BadRequestException("بيانات الخطة مطلوبة");
        String code = request.code() == null ? "" : request.code().trim();
        String name = request.name() == null ? "" : request.name().trim();
        String currency = request.currency() == null ? "" : request.currency().trim();
        BigDecimal price = request.price();
        if (plans.existsByCode(code)) throw new ConflictException("فيه خطة بنفس الكود ده");
        PlatformPlan plan = new PlatformPlan();
        plan.setCode(code);
        plan.setName(name);
        plan.setPrice(price);
        plan.setCurrency(currency);
        plan.setPublicKey(request.publicKey());
        plan.setPricingMode(request.pricingMode());
        plan.setCommercialTerms(request.commercialTerms());
        PlatformPlanCatalogService.validate(plan,false);
        plan.setPublished(false);
        try {
            plan = plans.saveAndFlush(plan);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("فيه خطة بنفس الكود ده");
        }
        audit.record(actor, "PLATFORM_PLAN_CREATED", "PlatformPlan", plan.getId(), null,
                plan.getCode() + "/DRAFT");
        return adminView(plan);
    }

    @Transactional
    public AdminPlanView publishPlan(UserPrincipal actor, String academyScope, Long id) {
        authorizePlanAdmin(actor, academyScope);
        PlatformPlan plan = plans.findByIdForUpdate(id)
                .orElseThrow(() -> NotFoundException.of("PlatformPlan", id));
        if (plan.isPublished()) throw new ConflictException("الخطة دي منشورة بالفعل");
        // Historical drafts must still satisfy today's publication contract.
        try {
            PlatformPlanCatalogService.validate(plan,true);
        } catch (BadRequestException ex) {
            throw new ConflictException("بيانات الخطة ناقصة أو غلط — صلّحها قبل النشر");
        }
        plan.setPublished(true);
        plans.saveAndFlush(plan);
        audit.record(actor, "PLATFORM_PLAN_PUBLISHED", "PlatformPlan", plan.getId(),
                "DRAFT", "PUBLISHED");
        return adminView(plan);
    }

    private void authorizePlanAdmin(UserPrincipal actor, String academyScope) {
        if (actor == null || actor.getId() == null || actor.getTenantId() == null
                || actor.getRole() != Role.SUPER_ADMIN || academyScope != null
                || !tenants.existsById(actor.getTenantId())) {
            throw new ForbiddenException("إدارة خطط المنصة للسوبر أدمن بس");
        }
    }

    private static AdminPlanView adminView(PlatformPlan p) {
        return new AdminPlanView(p.getId(), p.getCode(), p.getName(), p.getPrice(), p.getCurrency(), p.isPublished(),PlatformPlanCatalogService.details(p));
    }

    private static void validatePlan(String code, String name, BigDecimal price, String currency) {
        if (code == null || !code.matches("[A-Z][A-Z0-9_-]{1,63}"))
            throw new BadRequestException("كود الخطة لازم يبدأ بحرف إنجليزي كبير، وحروف كبيرة وأرقام و_ أو - بس (زي STARTER)");
        if (name == null || name.isBlank() || name.length() > 255)
            throw new BadRequestException("اسم الخطة مطلوب ولحد 255 حرف");
        if (price == null || price.signum() < 0 || price.scale() > 2 || price.precision() - price.scale() > 10)
            throw new BadRequestException("سعر الخطة لازم يكون صفر أو أكتر، وبحد أقصى رقمين بعد العلامة");
        if (currency == null || !currency.matches("[A-Z]{3}"))
            throw new BadRequestException("العملة ٣ حروف إنجليزي كبيرة (زي EGP)");
    }

    @Transactional(readOnly = true)
    public List<PlanView> plans(UserPrincipal actor, String academyScope) {
        authorize(actor, academyScope);
        return plans.findByPublishedTrueOrderByIdAsc().stream()
                .map(p -> new PlanView(p.getId(), p.getCode(), p.getName(), p.getPrice(), p.getCurrency(),PlatformPlanCatalogService.details(p)))
                .toList();
    }

    @Transactional(readOnly=true)
    public List<AdminPlanView> adminPlans(UserPrincipal actor,String scope) {
        authorizePlanAdmin(actor,scope);
        return plans.findAll(org.springframework.data.domain.Sort.by("id")).stream().map(PlatformSubscriptionService::adminView).toList();
    }
    @Transactional(readOnly=true)
    public AdminPlanView adminPlan(UserPrincipal actor,String scope,Long id) {
        authorizePlanAdmin(actor,scope);
        return adminView(plans.findById(id).orElseThrow(()->NotFoundException.of("PlatformPlan",id)));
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
            throw new ForbiddenException("اشتراك المنصة بيظهر لصاحب الأكاديمية أو السنتر بس");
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
            throw new ForbiddenException("اشتراك المنصة بيظهر لصاحب الأكاديمية أو السنتر بس");
        }
        return tenantId;
    }
}
