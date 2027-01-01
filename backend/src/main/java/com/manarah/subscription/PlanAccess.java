package com.manarah.subscription;

import com.manarah.academy.TeacherAcademy;
import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.billing.PaymentInvoice;
import com.manarah.billing.PaymentInvoiceRepository;
import com.manarah.billing.PaymentSubmission;
import com.manarah.billing.PaymentSubmissionRepository;
import com.manarah.common.SchoolYears;
import com.manarah.common.events.DomainEvents;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.CourseAccess;
import com.manarah.enrollment.CourseRequests;
import com.manarah.enrollment.domain.Enrollment;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.notification.NotificationDtos.NotifyCommand;
import com.manarah.notification.NotificationService;
import com.manarah.student.repo.StudentRepository;
import jakarta.persistence.EntityManager;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

import static com.manarah.subscription.PlanSubscription.*;

/**
 * What a subscription to "a year and a subject with this teacher" opens, and for how long.
 *
 * <p>A plan covers every published course of its teacher whose year and subject match — a course with no year
 * belongs to every year of its subject — including courses the teacher adds later. While a period runs, the student
 * has an ACTIVE enrollment in each of those courses, so exams, homework, the schedule and every count keep working
 * off enrollments as they always have. The enrollments a plan opened are recorded ({@link PlanEnrollment}); when no
 * period runs any more they are locked ({@link #LOCKED}) unless something else covers them (the rule is
 * {@link CourseAccess#release}) and reopened on renewal. A plan never reopens a course the teacher closed.
 */
@Service
public class PlanAccess {
    public static final ZoneId CAIRO = ZoneId.of("Africa/Cairo");
    /** Enrollment status of a plan course while none of its plans runs for the student. */
    public static final String LOCKED = "EXPIRED";
    private static final Duration REMIND_BEFORE = Duration.ofDays(2);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.forLanguageTag("ar-EG")).withZone(CAIRO);

    private final SubscriptionPlanRepository plans;
    private final PlanSubscriptionRepository subs;
    private final PlanEnrollmentRepository planEnrollments;
    private final EnrollmentRepository enrollments;
    private final CourseRepository courses;
    private final TeacherAcademyRepository academies;
    private final StudentRepository students;
    private final NotificationService notifications;
    private final CourseAccess access;
    private final PaymentInvoiceRepository invoices;
    private final PaymentSubmissionRepository payments;
    private final EntityManager em;
    private final org.springframework.transaction.support.TransactionTemplate tx;
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(PlanAccess.class);

    public PlanAccess(SubscriptionPlanRepository plans, PlanSubscriptionRepository subs, PlanEnrollmentRepository planEnrollments,
                      EnrollmentRepository enrollments, CourseRepository courses, TeacherAcademyRepository academies,
                      StudentRepository students, NotificationService notifications, CourseAccess access,
                      PaymentInvoiceRepository invoices, PaymentSubmissionRepository payments, EntityManager em,
                      org.springframework.transaction.support.TransactionTemplate tx) {
        this.tx = tx;
        this.plans = plans; this.subs = subs; this.planEnrollments = planEnrollments; this.enrollments = enrollments;
        this.courses = courses; this.academies = academies; this.students = students; this.notifications = notifications;
        this.access = access; this.invoices = invoices; this.payments = payments; this.em = em;
    }

    // ---- One at a time -------------------------------------------------------------------------------------------

    /**
     * Holds this student's dealings with this plan until the transaction ends, and re-reads them: whatever another
     * request changed while this one waited (a payment confirmed, a code used) is what the caller then decides on.
     */
    public void lock(Long planId, Long studentId) {
        em.flush();
        subs.lock(planId, studentId);
        List<PlanSubscription> periods = subs.findByPlanIdAndStudentIdOrderByIdDesc(planId, studentId);
        for (PlanSubscription s : periods) {
            em.refresh(s);
            invoices.findByPlanSubscriptionIdOrderByIdDesc(s.getId()).forEach(em::refresh);
            payments.findByPlanSubscriptionId(s.getId()).forEach(em::refresh);
        }
    }

    public void lock(PlanSubscription s) { lock(s.getPlanId(), s.getStudentId()); }

    // ---- Which plan a course belongs to ------------------------------------------------------------------------

    /** A course's subject, or its teacher's subject when the course doesn't name one. */
    public String subjectOf(Course c) {
        return access.subjectOf(c);
    }

    public boolean covers(SubscriptionPlan p, Course c) {
        return "ACTIVE".equals(c.getStatus()) && access.matches(p, c);
    }

    public List<Course> coursesOf(SubscriptionPlan p) {
        return courses.findByTenantId(p.getTenantId()).stream().filter(c -> covers(p, c)).toList();
    }

    /** The plan a course is sold under for this student: the course's year, or the student's own year for a course with none. */
    public Optional<SubscriptionPlan> findPlanFor(Course c, String studentGrade) {
        String year = !blank(c.getGrade()) ? c.getGrade() : studentGrade;
        if (blank(year)) return Optional.empty();
        return plans.findByTenantIdAndYearKeyAndSubjectKey(c.getTenantId(), SchoolYears.key(year), SchoolYears.subjectKey(subjectOf(c)));
    }

    /** {@link #findPlanFor(Course, String)} against plans already loaded, for a list of one teacher's courses. */
    public Optional<SubscriptionPlan> findPlanFor(Course c, String studentGrade, List<SubscriptionPlan> tenantPlans) {
        String year = !blank(c.getGrade()) ? c.getGrade() : studentGrade;
        if (blank(year)) return Optional.empty();
        String yearKey = SchoolYears.key(year), subjectKey = SchoolYears.subjectKey(subjectOf(c));
        return tenantPlans.stream().filter(p -> yearKey.equals(p.getYearKey()) && subjectKey.equals(p.getSubjectKey())).findFirst();
    }

    /** Same, creating the plan (with no price yet) the first time a student asks for it. */
    @Transactional
    public SubscriptionPlan planFor(Course c, String studentGrade) {
        String year = !blank(c.getGrade()) ? c.getGrade().trim() : Objects.toString(studentGrade, "").trim();
        if (year.isEmpty()) throw new BadRequestException("اختار سنتك الدراسية الأول عشان تشترك في كورسات سنتك");
        return planOrCreate(c.getTenantId(), year, subjectOf(c));
    }

    @Transactional
    public SubscriptionPlan planOrCreate(Long tenantId, String yearLabel, String subject) {
        String yearKey = SchoolYears.key(yearLabel), subjectKey = SchoolYears.subjectKey(subject);
        return plans.findByTenantIdAndYearKeyAndSubjectKey(tenantId, yearKey, subjectKey).orElseGet(() -> {
            SubscriptionPlan p = new SubscriptionPlan();
            p.setTenantId(tenantId); p.setYearKey(yearKey); p.setYearLabel(yearLabel.trim());
            p.setSubjectKey(subjectKey); p.setSubject(Objects.toString(subject, "").trim());
            return plans.save(p);
        });
    }

    // ---- Periods -------------------------------------------------------------------------------------------------

    /** Whether a period of this plan runs for the student — now, or paid ahead. */
    public boolean running(Long planId, Long studentId, Instant now) {
        return subs.findByPlanIdAndStudentIdOrderByIdDesc(planId, studentId).stream().anyMatch(s -> runs(s, now));
    }

    public static boolean runs(PlanSubscription s, Instant now) {
        return ACTIVE.equals(s.getStatus()) && s.getEndsAt() != null && s.getEndsAt().isAfter(now);
    }

    public Optional<PlanSubscription> pending(Long planId, Long studentId) {
        return subs.findByPlanIdAndStudentIdOrderByIdDesc(planId, studentId).stream().filter(s -> PENDING.equals(s.getStatus())).findFirst();
    }

    /** The student asks to subscribe (or renew): one waiting request per plan, and the teacher hears about it. */
    @Transactional
    public PlanSubscription request(SubscriptionPlan p, Long studentId) {
        return request(p, studentId, null);
    }

    /**
     * The same, for a chosen length ({@code months}, one of {@link SubscriptionPlan#options}; null = the plan's own). Asking
     * again for another length changes the waiting request: the period that starts is the one finally paid for.
     */
    @Transactional
    public PlanSubscription request(SubscriptionPlan p, Long studentId, Integer months) {
        if (!p.isActive()) throw new BadRequestException("الاشتراك ده مش متاح دلوقتي. تواصل مع المدرس.");
        SubscriptionPlan.Option choice = months == null ? p.option(null).orElse(null)
                : p.option(months).orElseThrow(() -> new BadRequestException("المدة دي مش من المدد اللي المدرس حددها"));
        lock(p.getId(), studentId);
        var waiting = pending(p.getId(), studentId);
        // Asking again without naming a length keeps the one already chosen (an invoice may be open for it).
        if (waiting.isPresent() && months == null) return waiting.get();
        PlanSubscription s = waiting.orElseGet(() -> fresh(p, studentId, "REQUEST"));
        if (choice != null) { s.setMonths(choice.months()); s.setPrice(choice.price()); }
        subs.save(s);
        if (waiting.isEmpty()) tellTeacher(p, studentId);
        return s;
    }

    /**
     * A period with no payment before it — the teacher renewing at the desk, or a code — for exactly the length and price
     * given. A request left waiting is closed with its unpaid invoices, so it can't be paid for the same thing later; one
     * whose receipt is being reviewed stays: that money is real, and approving it starts after this period.
     */
    @Transactional
    public PlanSubscription grant(SubscriptionPlan p, Long studentId, Long by, String source, Long codeId, int months, BigDecimal price) {
        lock(p.getId(), studentId);
        pending(p.getId(), studentId).filter(s -> !underReview(s))
                .ifPresent(s -> closeRequest(s, CANCELLED, "CODE".equals(source) ? "اتفعّل بكود" : "المدرس فعّل الاشتراك"));
        PlanSubscription s = fresh(p, studentId, source);
        s.setMonths(months); s.setPrice(price); s.setCodeId(codeId);
        return start(s, p, by, source);
    }

    /** Whether the student sent a receipt for this request that head office hasn't answered yet. */
    public boolean underReview(PlanSubscription s) {
        return invoices.findByPlanSubscriptionIdOrderByIdDesc(s.getId()).stream().anyMatch(i -> PaymentInvoice.AWAITING_REVIEW.equals(i.getStatus()))
                || payments.findByPlanSubscriptionId(s.getId()).stream().anyMatch(x -> PaymentSubmission.SUBMITTED.equals(x.getStatus()));
    }

    /** Ends a request that will never start. Its row, invoices and receipts all stay, for the money's history. */
    void closeRequest(PlanSubscription s, String status, String note) {
        s.setStatus(status); s.setNote(note); s.setEndedAt(Instant.now());
        subs.save(s);
        cancelOpenInvoices(s, note);
    }

    /** Invoices of this request nobody has paid: nothing is left to pay for. */
    public void cancelOpenInvoices(PlanSubscription s, String note) {
        for (PaymentInvoice i : invoices.findByPlanSubscriptionIdOrderByIdDesc(s.getId())) {
            if (!PaymentInvoice.UNPAID.equals(i.getStatus()) && !PaymentInvoice.EXPIRED.equals(i.getStatus())) continue;
            i.setStatus(PaymentInvoice.CANCELLED); i.setNote(note); i.setUpdatedAt(Instant.now());
            invoices.save(i);
        }
    }

    /** The teacher turns a request down. Refused while a receipt waits: head office has to answer the money first. */
    @Transactional
    public void reject(PlanSubscription s, String reason) {
        if (underReview(s)) throw new ConflictException("الطالب بعت إيصال دفع لسه الإدارة ما راجعتوش. استنى المراجعة الأول.");
        closeRequest(s, REJECTED, reason);
        plans.findById(s.getPlanId()).ifPresent(p -> tellStudent(s, "طلب اشتراكك ما اتقبلش: " + label(p),
                "السبب: " + reason + ". تقدر تكلم المدرس أو تبعت طلب جديد."));
    }

    /** Starts a period: now, or when the running one ends if the student renewed early, for the length and price asked for. */
    @Transactional
    public PlanSubscription start(PlanSubscription s, SubscriptionPlan p, Long by, String source) {
        Instant now = Instant.now();
        Instant from = subs.findByPlanIdAndStudentIdOrderByIdDesc(p.getId(), s.getStudentId()).stream()
                .filter(x -> runs(x, now) && !Objects.equals(x.getId(), s.getId()))
                .map(PlanSubscription::getEndsAt).max(Comparator.naturalOrder()).orElse(now);
        int months = s.getMonths() > 0 ? s.getMonths() : p.getMonths();
        s.setMonths(months);
        if (s.getPrice() == null) s.setPrice(p.finalPrice());
        s.setStartsAt(from);
        s.setEndsAt(from.atZone(CAIRO).plusMonths(months).toInstant());
        s.setStatus(ACTIVE);
        s.setActivatedAt(now);
        s.setActivatedBy(by);
        if (source != null) s.setSource(source);
        subs.save(s);
        open(p, s.getStudentId());
        tellStudent(s, "اشتراكك اتفعّل: " + label(p),
                "من " + DAY.format(s.getStartsAt()) + " لحد " + DAY.format(s.getEndsAt()) + ". كل كورسات " + label(p) + " مفتوحة ليك.");
        return s;
    }

    /** The teacher stops a period early: what it opened is locked unless another period still runs. */
    @Transactional
    public void cancel(PlanSubscription s) {
        Instant now = Instant.now();
        s.setStatus(CANCELLED);
        s.setEndedAt(now);
        subs.save(s);
        plans.findById(s.getPlanId()).ifPresent(p -> close(p, s.getStudentId(), now));
    }

    private PlanSubscription fresh(SubscriptionPlan p, Long studentId, String source) {
        PlanSubscription s = new PlanSubscription();
        s.setTenantId(p.getTenantId()); s.setPlanId(p.getId()); s.setStudentId(studentId);
        s.setStatus(PENDING); s.setMonths(p.getMonths()); s.setPrice(p.finalPrice()); s.setSource(source);
        return s;
    }

    // ---- Opening and locking the plan's courses ------------------------------------------------------------------

    public void open(SubscriptionPlan p, Long studentId) {
        for (Course c : coursesOf(p)) openCourse(p, studentId, c);
    }

    void openCourse(SubscriptionPlan p, Long studentId, Course c) {
        Enrollment e = enrollments.findByTenantIdAndStudentIdAndCourseId(p.getTenantId(), studentId, c.getId()).orElse(null);
        if (e == null) {
            e = new Enrollment();
            e.setTenantId(p.getTenantId()); e.setStudentId(studentId); e.setCourseId(c.getId()); e.setStatus("ACTIVE");
            enrollments.save(e);
            access.record(p, e);
            return;
        }
        String status = e.getStatus();
        if (LOCKED.equals(status) || CourseRequests.WAITING.equals(status)) {
            e.setStatus("ACTIVE");
            enrollments.save(e);
            access.record(p, e);
        } else if ("ACTIVE".equals(status) && !planEnrollments.findByEnrollmentId(e.getId()).isEmpty()) {
            // Already open through another plan: this one shares it, so either plan keeps it open.
            access.record(p, e);
        }
        // Open through something else (package, code, free) — not ours to track; if that ends first, CourseAccess hands it
        // over to this plan. Closed by the teacher — stays closed.
    }

    /** No period of the plan runs for the student any more: lock what it opened, unless something else still covers it. */
    void close(SubscriptionPlan p, Long studentId, Instant now) {
        if (running(p.getId(), studentId, now)) return;
        for (PlanEnrollment pe : planEnrollments.findByPlanIdAndStudentId(p.getId(), studentId)) access.release(pe.getEnrollmentId(), now);
    }

    /** A course the teacher just published opens at once for everyone whose plan covers it. */
    @EventListener
    public void onCourseOffered(DomainEvents.CourseOffered e) {
        Course c = courses.findByTenantIdAndId(e.tenantId(), e.courseId()).orElse(null);
        if (c == null || !"ACTIVE".equals(c.getStatus())) return;
        Instant now = Instant.now();
        for (SubscriptionPlan p : plans.findByTenantId(e.tenantId())) {
            if (!covers(p, c)) continue;
            subs.findByPlanIdAndStatus(p.getId(), ACTIVE).stream().filter(s -> runs(s, now))
                    .map(PlanSubscription::getStudentId).collect(Collectors.toSet())
                    .forEach(studentId -> openCourse(p, studentId, c));
        }
    }

    // ---- Periods running out (see PlanExpiryJob) -----------------------------------------------------------------

    /**
     * Ends every period that ran out by {@code now} and locks what it opened. Returns how many ended. Each period is a
     * transaction of its own: one that fails is logged and tried again next time, and the rest still end.
     */
    public int expire(Instant now) {
        int ended = 0;
        for (Long id : subs.endingBy(now).stream().map(PlanSubscription::getId).toList()) {
            try {
                if (Boolean.TRUE.equals(tx.execute(x -> expireOne(id, now)))) ended++;
            } catch (RuntimeException e) {
                log.error("plan_expiry outcome=error subscription={}", id, e);
            }
        }
        return ended;
    }

    private boolean expireOne(Long id, Instant now) {
        PlanSubscription s = subs.findById(id).orElse(null);
        if (s == null) return false;
        lock(s);
        if (!ACTIVE.equals(s.getStatus()) || s.getEndsAt().isAfter(now)) return false;
        s.setStatus(ENDED);
        s.setEndedAt(now);
        subs.save(s);
        var plan = plans.findById(s.getPlanId()).orElse(null);
        if (plan == null) return true;
        close(plan, s.getStudentId(), now);
        if (!running(plan.getId(), s.getStudentId(), now))
            tellStudent(s, "اشتراك " + label(plan) + " خلص", "خلص يوم " + DAY.format(s.getEndsAt())
                    + ". جدّده من «مدفوعاتي» عشان الكورسات تتفتح تاني.");
        return true;
    }

    /** Tells students once, a few days ahead, that a period ends — unless they already renewed. */
    @Transactional
    public int remind(Instant now) {
        int reminded = 0;
        for (PlanSubscription s : subs.endingBy(now.plus(REMIND_BEFORE))) {
            if (s.getRemindedAt() != null || !s.getEndsAt().isAfter(now)) continue;
            s.setRemindedAt(now);
            subs.save(s);
            boolean renewed = subs.findByPlanIdAndStudentIdOrderByIdDesc(s.getPlanId(), s.getStudentId()).stream()
                    .anyMatch(x -> !x.getId().equals(s.getId()) && runs(x, now) && x.getStartsAt() != null && !x.getStartsAt().isBefore(s.getEndsAt()));
            if (renewed) continue;
            plans.findById(s.getPlanId()).ifPresent(p -> tellStudent(s, "اشتراكك هيخلص قريب",
                    "اشتراك " + label(p) + " هيخلص يوم " + DAY.format(s.getEndsAt()) + ". جدّده من «مدفوعاتي» قبلها عشان الكورسات ما تتقفلش"
                            + " — المدة الجديدة بتبدأ بعد الحالية، فمش هتخسر ولا يوم."));
            reminded++;
        }
        return reminded;
    }

    // ---- Messages ------------------------------------------------------------------------------------------------

    public static String label(SubscriptionPlan p) {
        return label(p.getYearLabel(), p.getSubject());
    }

    public static String label(String year, String subject) {
        return year + (blank(subject) ? "" : " — " + subject);
    }

    public static String day(Instant at) { return at == null ? "" : DAY.format(at); }

    private void tellTeacher(SubscriptionPlan p, Long studentId) {
        Long teacher = academies.findByTenantId(p.getTenantId()).map(TeacherAcademy::getTeacherId).orElse(null);
        if (teacher == null) return;
        String name = students.findById(studentId).map(s -> s.getFullName()).orElse("طالب");
        notifications.notify(p.getTenantId(), new NotifyCommand(teacher, null, "طلب اشتراك جديد",
                name + " عايز يشترك في " + label(p) + " ومستني يدفع. الدفع بيتم من «مدفوعاتي» عند الطالب، والاشتراك بيتفعّل لوحده أول ما يتأكد."
                        + " لو دفعلك إنت مباشرة فعّله من «طلبات الاشتراك» أو ابعتله كود.",
                "SUBSCRIPTION", "SubscriptionPlan", p.getId(), List.of("IN_APP")));
    }

    private void tellStudent(PlanSubscription s, String title, String body) {
        students.findById(s.getStudentId()).filter(st -> st.getUserId() != null).ifPresent(st ->
                notifications.notify(s.getTenantId(), new NotifyCommand(st.getUserId(), null, title, body,
                        "SUBSCRIPTION", "SubscriptionPlan", s.getPlanId(), List.of("IN_APP"))));
    }

    private static boolean blank(String s) { return s == null || s.isBlank(); }
}
