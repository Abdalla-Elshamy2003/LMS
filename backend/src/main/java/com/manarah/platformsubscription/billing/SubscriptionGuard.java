package com.manarah.platformsubscription.billing;

import com.manarah.common.exception.ApiExceptions.CodedException;
import com.manarah.identity.domain.Role;
import com.manarah.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Set;

/**
 * Makes course management read-only for an owner whose platform subscription has ended or is paused. It covers the
 * people who build the content; students keep everything they paid for, marking goes on, and owners with no recorded
 * subscription are never restricted.
 */
@Component
public class SubscriptionGuard implements HandlerInterceptor, WebMvcConfigurer {
    public static final String READ_ONLY = "SUBSCRIPTION_READ_ONLY", SEATS_FULL = "TEACHER_LIMIT_REACHED";
    private static final Set<String> READS = Set.of("GET", "HEAD", "OPTIONS", "TRACE");
    private static final Set<Role> BUILDERS = Set.of(Role.TEACHER, Role.ASSISTANT, Role.CONTENT_MANAGER);

    private final PlatformBillingService billing;

    public SubscriptionGuard(@Lazy PlatformBillingService billing) { this.billing = billing; }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this)
                .addPathPatterns("/api/courses", "/api/courses/**", "/api/exams", "/api/exams/**", "/api/homework/assignments",
                        "/api/homework/assignments/**", "/api/videos/uploads", "/api/videos/uploads/**")
                .excludePathPatterns("/api/exams/attempts/**", "/api/homework/assignments/*/mark-missing",
                        "/api/courses/*/access-codes", "/api/courses/access-codes/**");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (READS.contains(request.getMethod())) return true;
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof UserPrincipal actor && BUILDERS.contains(actor.getRole()))
            requireOpen(actor.getTenantId());
        return true;
    }

    public void requireOpen(Long tenantId) {
        if (tenantId != null && billing.courseManagementLocked(tenantId)) throw new CodedException(HttpStatus.FORBIDDEN, READ_ONLY,
                "اشتراك المنصة منتهي أو موقوف، فالتعديل مقفول لحد التجديد. الطلاب شغالين عادي. جدّد من صفحة «اشتراكي».");
    }

    public PlatformBillingDtos.Pair teacherSeats(Long tenantId) { return billing.teacherSeats(tenantId); }

    /** Adding a teacher to a center, or bringing one back, needs a free seat in its plan. */
    public void requireTeacherSeat(Long tenantId) {
        billing.lockOwner(tenantId); // two teachers added at once must not share the last seat
        requireOpen(tenantId);
        var seats = billing.teacherSeats(tenantId);
        if (seats != null && seats.limit() != null && seats.used() >= seats.limit()) throw new CodedException(HttpStatus.CONFLICT, SEATS_FULL,
                "وصلت لعدد المدرسين في خطتك (" + seats.limit() + "). غيّر الخطة من «اشتراكي» أو وقّف مدرس مش شغال.");
    }
}
