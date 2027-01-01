package com.manarah.enrollment;

import com.manarah.academy.BundleEnrollment;
import com.manarah.academy.BundleEnrollmentRepository;
import com.manarah.academy.BundleSubscription;
import com.manarah.academy.BundleSubscriptionRepository;
import com.manarah.academy.TeacherAcademy;
import com.manarah.academy.TeacherAcademyRepository;
import com.manarah.academy.TeacherBundleMemberRepository;
import com.manarah.common.SchoolYears;
import com.manarah.course.domain.Course;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.domain.Enrollment;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.identity.repo.UserRepository;
import com.manarah.payment.repo.CourseAccessCodeRepository;
import com.manarah.payment.repo.CoursePurchaseOrderRepository;
import com.manarah.student.domain.Student;
import com.manarah.student.repo.StudentRepository;
import com.manarah.subscription.PlanAccess;
import com.manarah.subscription.PlanEnrollment;
import com.manarah.subscription.PlanEnrollmentRepository;
import com.manarah.subscription.PlanSubscription;
import com.manarah.subscription.PlanSubscriptionRepository;
import com.manarah.subscription.SubscriptionPlan;
import com.manarah.subscription.SubscriptionPlanRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Objects;

/**
 * The one rule for closing a course something temporary opened: it stays open while anything else still covers it —
 * another running plan, another active package, a course code or order of its own, or being free. Plans running out
 * and packages being cancelled or deleted all go through {@link #release}.
 *
 * <p>Status meanings: {@link PlanAccess#LOCKED} ("EXPIRED") is a course waiting to be paid for again, which a plan or
 * package may reopen; INACTIVE is a course the teacher closed for this student, which nothing reopens by itself.
 */
@Service
public class CourseAccess {
    private final EnrollmentRepository enrollments;
    private final CourseRepository courses;
    private final StudentRepository students;
    private final UserRepository users;
    private final TeacherAcademyRepository academies;
    private final SubscriptionPlanRepository plans;
    private final PlanSubscriptionRepository planSubs;
    private final PlanEnrollmentRepository planEnrollments;
    private final BundleSubscriptionRepository bundleSubs;
    private final TeacherBundleMemberRepository bundleMembers;
    private final BundleEnrollmentRepository bundleEnrollments;
    private final CourseAccessCodeRepository codes;
    private final CoursePurchaseOrderRepository orders;

    public CourseAccess(EnrollmentRepository enrollments, CourseRepository courses, StudentRepository students, UserRepository users,
                        TeacherAcademyRepository academies, SubscriptionPlanRepository plans, PlanSubscriptionRepository planSubs,
                        PlanEnrollmentRepository planEnrollments, BundleSubscriptionRepository bundleSubs,
                        TeacherBundleMemberRepository bundleMembers, BundleEnrollmentRepository bundleEnrollments,
                        CourseAccessCodeRepository codes, CoursePurchaseOrderRepository orders) {
        this.enrollments = enrollments; this.courses = courses; this.students = students; this.users = users;
        this.academies = academies; this.plans = plans; this.planSubs = planSubs; this.planEnrollments = planEnrollments;
        this.bundleSubs = bundleSubs; this.bundleMembers = bundleMembers; this.bundleEnrollments = bundleEnrollments;
        this.codes = codes; this.orders = orders;
    }

    /** Locks an open course unless something still covers it. Call it after ending the plan period or package. */
    public void release(Long enrollmentId, Instant now) {
        Enrollment e = enrollments.findById(enrollmentId).orElse(null);
        if (e == null || !"ACTIVE".equals(e.getStatus())) return;
        Course c = courses.findById(e.getCourseId()).orElse(null);
        if (c != null && (CourseRequests.isFree(c) || boughtSeparately(e))) return;
        // Both run, not just the first: each one left covering the course takes it over, so it closes when the last ends.
        boolean byPlan = c != null && heldByPlan(e, c, now);
        boolean byPackage = heldByPackage(e, c);
        if (byPlan || byPackage) return;
        e.setStatus(PlanAccess.LOCKED);
        enrollments.save(e);
    }

    /** Paid for on its own: a course code the student used, or a settled card order. Neither ever runs out. */
    public boolean boughtSeparately(Enrollment e) {
        return codes.existsByUsedByStudentIdAndCourseIdAndStatus(e.getStudentId(), e.getCourseId(), "USED")
                || orders.existsByStudentIdAndCourseIdAndStatus(e.getStudentId(), e.getCourseId(), "PAID");
    }

    /** Open only for as long as a plan or a package lasts (so a code of its own still adds something). */
    public boolean temporary(Enrollment e) {
        return !boughtSeparately(e)
                && (!planEnrollments.findByEnrollmentId(e.getId()).isEmpty() || !bundleEnrollments.findByEnrollmentId(e.getId()).isEmpty());
    }

    private boolean heldByPlan(Enrollment e, Course c, Instant now) {
        boolean held = false;
        for (PlanSubscription s : planSubs.findByStudentIdAndStatus(e.getStudentId(), PlanSubscription.ACTIVE)) {
            if (!PlanAccess.runs(s, now)) continue;
            boolean recorded = planEnrollments.existsByPlanIdAndEnrollmentId(s.getPlanId(), e.getId());
            if (!recorded) {
                SubscriptionPlan p = plans.findById(s.getPlanId()).orElse(null);
                if (p == null || !matches(p, c)) continue;
                record(p, e);
            }
            held = true;
        }
        return held;
    }

    private boolean heldByPackage(Enrollment e, Course c) {
        Long owner = ownerOf(e.getStudentId());
        if (owner == null) return false;
        boolean held = false;
        for (BundleSubscription s : bundleSubs.findByUserIdAndStatus(owner, "ACTIVE")) {
            boolean recorded = bundleEnrollments.existsBySubscriptionIdAndEnrollmentId(s.getId(), e.getId());
            if (!recorded) {
                if (c == null || !packageCovers(s.getBundleId(), c)) continue;
                record(s, e);
            }
            held = true;
        }
        return held;
    }

    /** Whether a plan is for this course's year and subject with this teacher, hidden courses included. */
    public boolean matches(SubscriptionPlan p, Course c) {
        return p.getTenantId().equals(c.getTenantId()) && p.getSubjectKey().equals(SchoolYears.subjectKey(subjectOf(c)))
                && (blank(c.getGrade()) || p.getYearKey().equals(SchoolYears.key(c.getGrade())));
    }

    /** A course's subject, or its teacher's subject when the course doesn't name one. */
    public String subjectOf(Course c) {
        if (!blank(c.getSubject())) return c.getSubject().trim();
        return academies.findByTenantId(c.getTenantId()).map(a -> Objects.toString(a.getSubject(), "")).orElse("").trim();
    }

    private boolean packageCovers(Long bundleId, Course c) {
        TeacherAcademy a = academies.findByTenantId(c.getTenantId()).orElse(null);
        return a != null && Objects.equals(a.getTeacherId(), c.getTeacherId())
                && bundleMembers.findByBundleIdOrderByPositionAsc(bundleId).stream().anyMatch(m -> a.getId().equals(m.getAcademyId()));
    }

    /** Remembers that the plan holds this course open, so the plan ending is what closes it. */
    public void record(SubscriptionPlan p, Enrollment e) {
        if (planEnrollments.existsByPlanIdAndEnrollmentId(p.getId(), e.getId())) return;
        PlanEnrollment pe = new PlanEnrollment();
        pe.setPlanId(p.getId()); pe.setStudentId(e.getStudentId()); pe.setEnrollmentId(e.getId());
        planEnrollments.save(pe);
    }

    /** The same for a package. */
    public void record(BundleSubscription s, Enrollment e) {
        if (bundleEnrollments.existsBySubscriptionIdAndEnrollmentId(s.getId(), e.getId())) return;
        BundleEnrollment be = new BundleEnrollment();
        be.setSubscriptionId(s.getId()); be.setEnrollmentId(e.getId());
        bundleEnrollments.save(be);
    }

    /** The account behind a student's seat: packages belong to it, not to the seat. */
    private Long ownerOf(Long studentId) {
        return students.findById(studentId).map(Student::getUserId).flatMap(users::findById)
                .map(u -> u.getPrimaryUserId() != null ? u.getPrimaryUserId() : u.getId()).orElse(null);
    }

    private static boolean blank(String s) { return s == null || s.isBlank(); }
}
