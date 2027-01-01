package com.manarah.notification;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.notification.delivery.DeliveryStore;
import com.manarah.common.web.PageResponse;
import com.manarah.notification.NotificationDtos.NotificationView;
import com.manarah.notification.domain.NotificationRule;
import com.manarah.notification.repo.NotificationRuleRepository;
import com.manarah.security.UserPrincipal;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/notifications")
@Tag(name = "Notifications")
public class NotificationController {

    private static final Set<String> TRIGGERS = Set.of("STUDENT_ABSENT", "LOW_SCORE", "HOMEWORK_MISSED", "RISK_ESCALATED", "INSTALLMENT_DUE");
    private static final Set<String> CHANNELS = Set.of("IN_APP", "WHATSAPP", "SMS", "EMAIL", "PUSH");
    private static final Set<String> DELIVERY_STATUSES = Set.of("QUEUED", "SENDING", "SENT", "FAILED", "SKIPPED");

    private final NotificationService service;
    private final NotificationRuleRepository rules;
    private final DeliveryStore deliveries;

    public NotificationController(NotificationService service, NotificationRuleRepository rules, DeliveryStore deliveries) {
        this.service = service;
        this.rules = rules;
        this.deliveries = deliveries;
    }

    @GetMapping
    public PageResponse<NotificationView> inbox(@AuthenticationPrincipal UserPrincipal me,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "20") int size) {
        return service.inbox(me.getId(), page, size);
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unread(@AuthenticationPrincipal UserPrincipal me) {
        return Map.of("count", service.unreadCount(me.getId()));
    }

    @PostMapping("/{id}/read")
    public void read(@AuthenticationPrincipal UserPrincipal me, @PathVariable Long id) {
        service.markRead(me.getId(), id);
    }

    @PostMapping("/read-all")
    public void readAll(@AuthenticationPrincipal UserPrincipal me) {
        service.markAllRead(me.getId());
    }

    // ---- Rules (§34) ----
    @GetMapping("/rules")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public List<NotificationRule> listRules() {
        return rules.findByTenantId(TenantContext.require());
    }

    public record RuleRequest(String name, String triggerType, Double threshold, String channels,
                              Boolean notifyParent, Boolean notifyTeacher, Boolean active, String template) {
    }

    @PostMapping("/rules")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public NotificationRule createRule(@RequestBody RuleRequest req) {
        NotificationRule r = new NotificationRule();
        r.setTenantId(TenantContext.require());
        applyRule(r, req);
        r.setCreatedAt(Instant.now());
        return rules.save(r);
    }

    @PutMapping("/rules/{id}")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public NotificationRule updateRule(@PathVariable Long id, @RequestBody RuleRequest req) {
        NotificationRule r = rules.findByTenantIdAndId(TenantContext.require(), id).orElseThrow(() -> NotFoundException.of("القاعدة", id));
        applyRule(r, req);
        return rules.save(r);
    }

    @PostMapping("/rules/{id}/toggle")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public NotificationRule toggle(@PathVariable Long id) {
        NotificationRule r = rules.findByTenantIdAndId(TenantContext.require(), id).orElseThrow(() -> NotFoundException.of("القاعدة", id));
        r.setActive(!r.isActive());
        return rules.save(r);
    }

    /** What the alerts sent outside the platform came to, newest first: who, on which channel, and why one did not arrive. */
    @GetMapping("/deliveries")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public PageResponse<DeliveryStore.DeliveryView> deliveries(@RequestParam(required = false) String status,
                                                               @RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "20") int size) {
        if (status != null && !DELIVERY_STATUSES.contains(status)) throw new BadRequestException("الحالة غير معروفة");
        return deliveries.list(TenantContext.require(), status, Math.max(0, page), Math.min(Math.max(1, size), 100));
    }

    private static void applyRule(NotificationRule r, RuleRequest req) {
        if (req.name() == null || req.name().isBlank()) throw new BadRequestException("اكتب اسم القاعدة");
        if (req.name().trim().length() > 120) throw new BadRequestException("اسم القاعدة أطول من ١٢٠ حرف");
        if (req.triggerType() == null || !TRIGGERS.contains(req.triggerType())) throw new BadRequestException("اختار الشرط اللي يشغّل القاعدة");
        if (req.template() != null && req.template().length() > 1000) throw new BadRequestException("نص الرسالة أطول من ١٠٠٠ حرف");
        if (req.threshold() != null && (req.threshold().isNaN() || req.threshold() < 0)) throw new BadRequestException("الحد لازم يكون صفر أو أكتر");
        List<String> channels = req.channels() == null ? List.of("IN_APP")
                : Arrays.stream(req.channels().split(",")).map(String::trim).filter(c -> !c.isEmpty()).distinct().toList();
        if (channels.isEmpty() || !CHANNELS.containsAll(channels)) throw new BadRequestException("اختار قناة إرسال واحدة على الأقل");
        boolean parent = req.notifyParent() == null || req.notifyParent(), teacher = Boolean.TRUE.equals(req.notifyTeacher());
        if (!parent && !teacher) throw new BadRequestException("اختار مين يوصله التنبيه: ولي الأمر أو المدرس");
        r.setName(req.name().trim());
        r.setTriggerType(req.triggerType());
        r.setThreshold(req.threshold());
        r.setChannels(String.join(",", channels));
        r.setNotifyParent(parent);
        r.setNotifyTeacher(teacher);
        r.setActive(req.active() == null || req.active());
        r.setTemplate(req.template() == null || req.template().isBlank() ? null : req.template().trim());
    }
}
