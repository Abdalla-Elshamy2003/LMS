package com.manarah.payment;

import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.common.tenant.TenantContext;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.domain.Enrollment;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.identity.domain.Role;
import com.manarah.payment.domain.CoursePurchaseOrder;
import com.manarah.payment.gateway.PaymobGatewayService;
import com.manarah.payment.repo.CoursePurchaseOrderRepository;
import com.manarah.security.UserPrincipal;
import com.manarah.student.repo.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Service
public class CourseCheckoutService {
    private static final Set<String> DEMO_METHODS = Set.of("CARD", "WALLET", "FAWRY");
    private final CoursePurchaseOrderRepository orders;
    private final CourseRepository courses;
    private final StudentRepository students;
    private final EnrollmentRepository enrollments;
    private final PaymobGatewayService gateway;
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(CourseCheckoutService.class);
    private final com.manarah.academy.AcademyAccess academyAccess;
    private final jakarta.persistence.EntityManager em;
    private final com.manarah.enrollment.CourseAccess courseAccess;
    private final com.manarah.billing.PaymentNotices notices;
    @org.springframework.beans.factory.annotation.Value("${manarah.payment.sandbox-enabled:false}")
    private boolean sandboxEnabled;

    public CourseCheckoutService(CoursePurchaseOrderRepository orders, CourseRepository courses,
                                 StudentRepository students, EnrollmentRepository enrollments,
                                 PaymobGatewayService gateway, com.manarah.academy.AcademyAccess academyAccess, jakarta.persistence.EntityManager em,
                                 com.manarah.enrollment.CourseAccess courseAccess, com.manarah.billing.PaymentNotices notices) {
        this.em = em; this.courseAccess = courseAccess; this.notices = notices;
        this.academyAccess = academyAccess;
        this.orders = orders; this.courses = courses; this.students = students; this.enrollments = enrollments;
        this.gateway = gateway;
    }
    public record CreateOrder(Long courseId) {}
    public record PayRequest(String method) {}
    public record OrderView(String reference, Long courseId, String courseTitle, String subject, BigDecimal amount,
                            String currency, String status, String paymentMethod, String checkoutUrl,
                            boolean liveGateway, Instant paidAt) {}

    @Transactional
    public OrderView create(UserPrincipal actor, CreateOrder req) {
        academyAccess.rejectManagedAcademySelfService(actor.getTenantId());
        if (actor.getRole() != Role.STUDENT) throw new ForbiddenException("شراء الكورسات متاح لحساب الطالب");
        var student = students.findByTenantIdAndUserId(actor.getTenantId(), actor.getId())
                .orElseThrow(() -> new NotFoundException("لا يوجد ملف طالب مرتبط بالحساب"));
        // A course that ran out or is waiting for payment is exactly what is being paid for here.
        String enrolled = enrollments.findByTenantIdAndStudentIdAndCourseId(actor.getTenantId(), student.getId(), req.courseId())
                .map(Enrollment::getStatus).orElse("");
        if (Set.of("ACTIVE", "COMPLETED").contains(enrolled)) throw new ConflictException("أنت ملتحق بهذا الكورس بالفعل");
        if ("INACTIVE".equals(enrolled)) throw new ForbiddenException("المدرس قافل الكورس ده على حسابك. كلّمه الأول قبل ما تدفع.");
        return openOrder(actor.getTenantId(), actor.getId(), student.getId(),
                student.getFullName(), actor.getUsername(), student.getPhone(), req.courseId());
    }

    /**
     * Opens (or reuses) a pending purchase order and, when a live gateway is configured, attaches
     * its hosted-checkout URL. Shared by the logged-in student flow above and by public
     * registration checkout, so a visitor buying from a teacher's page reaches the same gateway
     * instead of the manual invoice that path used to raise.
     *
     * <p>Takes ids rather than a principal because the registration caller has just created the
     * account and has no authenticated principal yet.
     */
    @Transactional
    public OrderView openOrder(Long tenantId, Long userId, Long studentId, String buyerName,
                               String buyerEmail, String buyerPhone, Long courseId) {
        var course = courses.findByTenantIdAndId(tenantId, courseId)
                .filter(c -> "ACTIVE".equals(c.getStatus())).orElseThrow(() -> NotFoundException.of("الكورس", courseId));
        if (course.getFinalPrice() != null && course.getFinalPrice().signum() > 0 && !gateway.isEnabled() && !sandboxEnabled)
            throw new BadRequestException("الدفع الإلكتروني غير متاح حالياً. تواصل مع إدارة الأكاديمية للاشتراك.");
        var existing = orders.findFirstByTenantIdAndUserIdAndCourseIdAndStatusOrderByCreatedAtDesc(tenantId, userId, course.getId(), "PENDING");
        BigDecimal amount = course.getFinalPrice() == null ? BigDecimal.ZERO : course.getFinalPrice();
        if (existing.isPresent()) {
            if (stillPayable(existing.get(), amount)) return view(existing.get());
            // Its price or its payment page is out of date. Money that still arrives for it settles it all the same.
            existing.get().setStatus("EXPIRED");
            orders.save(existing.get());
        }

        CoursePurchaseOrder order = new CoursePurchaseOrder();
        order.setTenantId(tenantId);
        order.setUserId(userId);
        order.setStudentId(studentId);
        order.setCourseId(course.getId());
        order.setReference("MNR-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT));
        order.setAmount(amount);
        orders.save(order);

        if (order.getAmount().compareTo(BigDecimal.ZERO) == 0) {
            complete(order, "FREE", null);
            return view(order);
        }
        if (gateway.isEnabled()) {
            var billing = new PaymobGatewayService.BillingData(buyerName, buyerEmail, buyerPhone);
            var session = gateway.createCheckout(order.getReference(), order.getAmount(), course.getTitle(), billing)
                    .orElseThrow(() -> new BadRequestException("بوابة الدفع مش بترد دلوقتي. جرّب كمان شوية."));
            order.setCheckoutUrl(session.checkoutUrl());
            order.setCheckoutExpiresAt(session.expiresAt());
            order.setGatewayOrderId(session.gatewayOrderId());
            orders.save(order);
        }
        return view(order);
    }

    private boolean stillPayable(CoursePurchaseOrder order, BigDecimal amount) {
        if (order.getAmount().compareTo(amount) != 0) return false;
        return !gateway.isEnabled() || (order.getCheckoutUrl() != null && order.getCheckoutExpiresAt() != null
                && order.getCheckoutExpiresAt().isAfter(Instant.now().plusSeconds(300)));
    }

    public OrderView get(UserPrincipal actor, String reference) { return view(access(actor, reference)); }

    /** Demo/sandbox "mark as paid" — only usable while no live gateway is configured. Once a
     *  real gateway is enabled, an order can only be confirmed paid by {@link #confirmPaid},
     *  called from the HMAC-verified webhook — never by a client-reported "I paid" call. */
    @Transactional
    public OrderView pay(UserPrincipal actor, String reference, PayRequest req) {
        CoursePurchaseOrder order = access(actor, reference);
        if ("PAID".equals(order.getStatus())) return view(order);
        if (gateway.isEnabled())
            throw new BadRequestException("الدفع الحقيقي مفعّل لهذا الكورس — أكمل الدفع من رابط بوابة الدفع، ولا يمكن تأكيده يدوياً");
        if (!sandboxEnabled) throw new ForbiddenException("الدفع التجريبي غير متاح في هذه البيئة. تواصل مع الإدارة.");
        String method = req.method() == null ? "CARD" : req.method().toUpperCase(Locale.ROOT);
        if (!DEMO_METHODS.contains(method)) throw new BadRequestException("طريقة الدفع غير مدعومة");
        complete(order, method, "SANDBOX-" + order.getReference());
        return view(order);
    }

    /**
     * Called only by {@code PaymobWebhookController} after HMAC verification — the sole path that can mark a real-gateway
     * order paid, and only for the order's exact amount. Idempotent: the order is locked, and a repeated callback for a
     * paid one changes nothing. A callback that matches no order is logged for someone to look into, never applied.
     */
    @Transactional
    public void confirmPaid(String gatewayOrderId, String providerTransactionId, long amountCents, String currency) {
        CoursePurchaseOrder order = gatewayOrderId.isBlank() ? null : orders.findByGatewayOrderId(gatewayOrderId)
                .flatMap(o -> orders.lockById(o.getId())).orElse(null);
        if (order == null) {
            log.error("[PAYMOB] payment {} names gateway order {}, which is not ours", providerTransactionId, gatewayOrderId);
            return;
        }
        em.refresh(order);
        // A refund is itself a successful transaction on the same order: it must not open the course again.
        if ("PAID".equals(order.getStatus()) || REFUNDED.equals(order.getStatus())) return;
        if (order.getAmount().movePointRight(2).compareTo(BigDecimal.valueOf(amountCents)) != 0 || !order.getCurrency().equalsIgnoreCase(currency)) {
            log.error("[PAYMOB] payment {} is {} {} but order {} is {} {}: not applied", providerTransactionId, amountCents, currency,
                    order.getReference(), order.getAmount(), order.getCurrency());
            return;
        }
        boolean boughtBefore = orders.existsByStudentIdAndCourseIdAndStatus(order.getStudentId(), order.getCourseId(), "PAID");
        TenantContext.set(order.getTenantId());
        try {
            complete(order, "GATEWAY", providerTransactionId);
            if (boughtBefore) notices.headOffice(order.getTenantId(), "كورس اتدفع مرتين",
                    describe(order) + " اتدفع بالكارت مرة تانية وهو مدفوع قبل كده. راجع العملية " + providerTransactionId + " مع بوابة الدفع ورجّع الزيادة.");
        } finally {
            TenantContext.clear();
        }
    }

    private static final String REFUNDED = "REFUNDED";

    /**
     * Called only by {@code PaymobWebhookController} after HMAC verification, when a payment was refunded or voided. The
     * whole amount back ends the purchase and closes the course unless something else covers it; part of it only tells
     * head office, whose decision it is. {@code refundedCents} is -1 when the gateway did not say, meaning all of it.
     */
    @Transactional
    public void refunded(String gatewayOrderId, String providerTransactionId, long refundedCents) {
        CoursePurchaseOrder order = gatewayOrderId.isBlank() ? null : orders.findByGatewayOrderId(gatewayOrderId)
                .flatMap(o -> orders.lockById(o.getId())).orElse(null);
        if (order == null) {
            log.error("[PAYMOB] refund {} names gateway order {}, which is not ours", providerTransactionId, gatewayOrderId);
            return;
        }
        em.refresh(order);
        // Only the payment that bought the course closes it: a declined or second payment given back changes nothing here.
        if (!"PAID".equals(order.getStatus()) || !Objects.equals(order.getProviderReference(), providerTransactionId)) {
            log.warn("[PAYMOB] refund {} changes nothing on order {} ({})", providerTransactionId, order.getReference(), order.getStatus());
            return;
        }
        TenantContext.set(order.getTenantId());
        try {
            if (refundedCents >= 0 && order.getAmount().movePointRight(2).compareTo(BigDecimal.valueOf(refundedCents)) > 0) {
                notices.headOffice(order.getTenantId(), "استرداد جزئي", describe(order) + " اترد جزء من فلوسه ("
                        + BigDecimal.valueOf(refundedCents, 2).toPlainString() + " ج.م). الكورس لسه مفتوح للطالب.");
                return;
            }
            order.setStatus(REFUNDED);
            order.setRefundedAt(Instant.now());
            orders.saveAndFlush(order);
            enrollments.findByTenantIdAndStudentIdAndCourseId(order.getTenantId(), order.getStudentId(), order.getCourseId())
                    .ifPresent(e -> courseAccess.release(e.getId(), Instant.now()));
            notices.headOffice(order.getTenantId(), "فلوس كورس اتردت", describe(order) + " فلوسه اتردت بالكامل، والكورس اتقفل لو مفيش حاجة تانية فاتحاه.");
        } finally {
            TenantContext.clear();
        }
    }

    private String describe(CoursePurchaseOrder order) {
        String title = courses.findByTenantIdAndId(order.getTenantId(), order.getCourseId()).map(c -> c.getTitle()).orElse("كورس");
        String name = students.findByTenantIdAndId(order.getTenantId(), order.getStudentId()).map(s -> s.getFullName()).orElse("طالب");
        return "«" + title + "» للطالب " + name + " (طلب " + order.getReference() + ")";
    }

    private void complete(CoursePurchaseOrder order, String method, String providerRef) {
        order.setPaymentMethod(method);
        order.setStatus("PAID");
        order.setPaidAt(Instant.now());
        order.setProviderReference(providerRef != null ? providerRef : "SANDBOX-" + order.getReference());
        orders.save(order);
        // Activate rather than only create: a student who came through public checkout may already
        // have a PENDING_PAYMENT enrollment row, and an existence check alone would leave it
        // un-activated — paid for, but still locked out of the course.
        Enrollment e = enrollments
                .findByTenantIdAndStudentIdAndCourseId(order.getTenantId(), order.getStudentId(), order.getCourseId())
                .orElseGet(() -> {
                    Enrollment fresh = new Enrollment();
                    fresh.setTenantId(order.getTenantId());
                    fresh.setStudentId(order.getStudentId());
                    fresh.setCourseId(order.getCourseId());
                    return fresh;
                });
        e.setStatus("ACTIVE");
        enrollments.save(e);
        // Same reasoning for the student record itself: left at PENDING_PAYMENT they'd be missing
        // from every "active students" count on the admin dashboard despite having paid.
        students.findByTenantIdAndId(order.getTenantId(), order.getStudentId())
                .filter(s -> "PENDING_PAYMENT".equals(s.getStatus()))
                .ifPresent(s -> { s.setStatus("ACTIVE"); students.save(s); });
    }

    private CoursePurchaseOrder access(UserPrincipal actor, String reference) {
        CoursePurchaseOrder order = orders.findByTenantIdAndReference(actor.getTenantId(), reference)
                .orElseThrow(() -> new NotFoundException("طلب الدفع غير موجود"));
        if (!actor.isAdmin() && !order.getUserId().equals(actor.getId())) throw new ForbiddenException("ليس لديك صلاحية لعرض عملية الدفع");
        return order;
    }
    private OrderView view(CoursePurchaseOrder order) {
        var c = courses.findByTenantIdAndId(order.getTenantId(), order.getCourseId()).orElseThrow(() -> NotFoundException.of("الكورس", order.getCourseId()));
        return new OrderView(order.getReference(), c.getId(), c.getTitle(), c.getSubject(), order.getAmount(), order.getCurrency(),
                order.getStatus(), order.getPaymentMethod(), order.getCheckoutUrl(), gateway.isEnabled(), order.getPaidAt());
    }
}
