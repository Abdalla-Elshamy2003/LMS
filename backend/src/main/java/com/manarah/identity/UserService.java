package com.manarah.identity;

import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.common.util.Phones;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.identity.domain.Role;
import com.manarah.identity.domain.User;
import com.manarah.identity.repo.UserRepository;
import com.manarah.security.UserPrincipal;
import com.manarah.security.PasswordPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

@Service
public class UserService {
    private static final Pattern EMAIL = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");

    private final UserRepository users;
    private final CourseRepository courses;
    private final EnrollmentRepository enrollments;
    private final PasswordEncoder passwordEncoder;
    private final com.manarah.audit.AuditService audit;
    private final com.manarah.academy.TeacherAcademyRepository academies;
    private final com.manarah.org.repo.BranchRepository branches;

    public UserService(UserRepository users, CourseRepository courses, EnrollmentRepository enrollments,
                       PasswordEncoder passwordEncoder, com.manarah.academy.TeacherAcademyRepository academies, com.manarah.audit.AuditService audit,
                       com.manarah.org.repo.BranchRepository branches) {
        this.branches = branches;
        this.academies = academies;
        this.users = users;
        this.courses = courses;
        this.enrollments = enrollments;
        this.passwordEncoder = passwordEncoder;
        this.audit = audit;
    }

    public record UserSummary(Long id, String fullName, String email, String phone, String role, String roleArabic,
                              String status, Long branchId, String subjects, String bio, String photoUrl,
                              String schedule, String title) {
        UserSummary withoutContact() {
            return new UserSummary(id, fullName, null, null, role, roleArabic, status, branchId, subjects, bio, photoUrl, schedule, title);
        }
    }

    public record CreateUserRequest(String fullName, String email, String phone, String password, String role,
                                    Long branchId, String subjects, String bio, String photoUrl, String schedule,
                                    String title) {
    }

    /** {@code academyId}/{@code academySlug} are set only for teachers who have their own academy
     *  space — the staff page uses them to link straight into that workspace. Null otherwise. */
    public record TeacherDetail(Long id, String fullName, String email, String phone, String photoUrl,
                                String subjects, String bio, String schedule, String title,
                                long totalStudents, List<Map<String, Object>> courses,
                                Long academyId, String academyName, String academySlug) {
    }
    public record SelfProfile(Long id, String fullName, String email, String phone, String role, String roleArabic,
                              String photoUrl, String title, String subjects, String bio, String schedule) {}
    public record SelfUpdateRequest(String fullName, String phone, String photoUrl, String title,
                                    String subjects, String bio, String schedule) {}
    public record PasswordRequest(String currentPassword, String newPassword) {}

    public SelfProfile me(UserPrincipal actor) {
        User u = users.findByTenantIdAndId(actor.getTenantId(), actor.getId()).orElseThrow(() -> NotFoundException.of("المستخدم", actor.getId()));
        return toSelf(u);
    }

    @Transactional
    public SelfProfile updateSelf(UserPrincipal actor, SelfUpdateRequest req) {
        User u = users.findByTenantIdAndId(actor.getTenantId(), actor.getId()).orElseThrow(() -> NotFoundException.of("المستخدم", actor.getId()));
        if (req.fullName() != null && !req.fullName().isBlank()) u.setFullName(req.fullName().trim());
        if (req.phone() != null) u.setPhone(req.phone().trim());
        if (req.photoUrl() != null) u.setPhotoUrl(req.photoUrl().trim());
        if (u.getRole() == Role.TEACHER || u.getRole() == Role.ASSISTANT) {
            if (req.title() != null) u.setTitle(req.title().trim());
            if (req.subjects() != null) u.setSubjects(req.subjects().trim());
            if (req.bio() != null) u.setBio(req.bio().trim());
            if (req.schedule() != null) u.setSchedule(req.schedule().trim());
        }
        users.save(u);
        return toSelf(u);
    }

    @Transactional
    public void changePassword(UserPrincipal actor, PasswordRequest req) {
        PasswordPolicy.requireStrong(req.newPassword());
        User u = users.findByTenantIdAndId(actor.getTenantId(), actor.getId()).orElseThrow(() -> NotFoundException.of("المستخدم", actor.getId()));
        // A student inside another teacher's space still signs in with their own account — that is the password
        // being changed, and changing it ends their sessions with every teacher.
        if (u.getPrimaryUserId() != null)
            u = users.findById(u.getPrimaryUserId()).orElseThrow(() -> NotFoundException.of("المستخدم", actor.getId()));
        if (req.currentPassword() == null || !passwordEncoder.matches(req.currentPassword(), u.getPasswordHash()))
            throw new BadRequestException("كلمة المرور الحالية غير صحيحة");
        u.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        users.save(u);
        audit.record(actor, "PASSWORD_CHANGED", "User", u.getId(), null, "credentials rotated");
    }

    /** Everyone who works here. Students and parents have their own lists. */
    public List<UserSummary> staff() {
        return users.findByTenantId(TenantContext.require(), org.springframework.data.domain.Pageable.unpaged())
                .stream().filter(u -> RoleRules.isStaffAccount(u.getRole())).map(this::toSummary).toList();
    }

    /** Colleagues by role, for pickers. Emails and phones go to admins only, and so do the lists of students and parents. */
    public List<UserSummary> byRole(UserPrincipal actor, String roleName) {
        Role role = RoleRules.parse(roleName);
        if (!actor.isAdmin() && !RoleRules.isStaffAccount(role)) throw new ForbiddenException("القايمة دي متاحة للإدارة بس");
        return users.findByTenantIdAndRole(TenantContext.require(), role).stream().map(this::toSummary)
                .map(u -> actor.isAdmin() ? u : u.withoutContact()).toList();
    }

    /** Teachers with what they teach, their schedule and how many students — for staff management.
     *  Spans the caller's own tenant plus every academy tenant they manage, so a teacher created as
     *  their own academy space shows up here automatically instead of only inside that workspace. */
    public List<TeacherDetail> teachersDetail() {
        List<Long> tenantIds = academies.visibleTenantIds(TenantContext.require());
        return users.findByTenantIdInAndRole(tenantIds, Role.TEACHER).stream().map(u -> {
            var taught = courses.findByTenantIdAndTeacherId(u.getTenantId(), u.getId());
            long total = taught.stream().mapToLong(c -> enrollments.countStudying(c.getTenantId(), c.getId())).sum();
            var courseList = taught.stream().map(c -> Map.<String, Object>of(
                    "id", c.getId(), "title", c.getTitle(), "subject", c.getSubject() == null ? "" : c.getSubject(),
                    "schedule", c.getSchedule() == null ? "" : c.getSchedule(),
                    "students", enrollments.countStudying(c.getTenantId(), c.getId()))).toList();
            var academy = academies.findByTenantId(u.getTenantId()).orElse(null);
            return new TeacherDetail(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getPhotoUrl(),
                    u.getSubjects(), u.getBio(), u.getSchedule(), u.getTitle(), total, courseList,
                    academy == null ? null : academy.getId(),
                    academy == null ? null : academy.getName(),
                    academy == null ? null : academy.getSlug());
        }).toList();
    }

    @Transactional
    public UserSummary create(UserPrincipal actor, CreateUserRequest req) {
        Long tenantId = TenantContext.require();
        boolean headOffice = academies.findByTenantId(tenantId).isEmpty();
        Role role = RoleRules.parse(req.role());
        RoleRules.requireMayGrant(actor.getRole(), role, headOffice);
        if (!headOffice && role == Role.TEACHER)
            throw new BadRequestException("هذه المساحة مخصصة لمدرس واحد. أنشئ مساحة مستقلة للمدرس الجديد من الإدارة الرئيسية.");
        if (req.fullName() == null) throw new BadRequestException("اكتب الاسم");
        if (req.email() == null) throw new BadRequestException("اكتب البريد الإلكتروني");
        User u = new User();
        u.setTenantId(tenantId);
        u.setRole(role);
        apply(u, req);
        u.setPasswordHash(passwordEncoder.encode(PasswordPolicy.requireStrong(req.password())));
        users.save(u);
        audit.record(actor, "USER_CREATED", "User", u.getId(), null, role.name() + " " + u.getEmail());
        return toSummary(u);
    }

    /** Head office may also edit the teacher of a space it runs: the staff page lists them together. */
    @Transactional
    public UserSummary update(UserPrincipal actor, Long id, CreateUserRequest req) {
        User u = users.findById(id).filter(x -> academies.visibleTenantIds(TenantContext.require()).contains(x.getTenantId()))
                .orElseThrow(() -> NotFoundException.of("المستخدم", id));
        boolean self = u.getId().equals(actor.getId());
        if (!self) RoleRules.requireMayEdit(actor.getRole(), u.getRole());
        Role before = u.getRole();
        Role wanted = req.role() == null ? before : RoleRules.parse(req.role());
        if (wanted != before) changeRole(actor, u, wanted, self);
        String email = u.getEmail(), profile = profileLine(u);
        apply(u, req);
        users.save(u);
        if (wanted != before) audit.record(actor, "USER_ROLE_CHANGED", "User", id, before.name(), wanted.name());
        if (!email.equals(u.getEmail())) audit.record(actor, "USER_EMAIL_CHANGED", "User", id, email, u.getEmail());
        if (!profile.equals(profileLine(u))) audit.record(actor, "USER_UPDATED", "User", id, profile, profileLine(u));
        return toSummary(u);
    }

    private void changeRole(UserPrincipal actor, User u, Role wanted, boolean self) {
        if (self) throw new BadRequestException("مينفعش تغيّر دورك بنفسك");
        var academy = academies.findByTenantId(u.getTenantId());
        RoleRules.requireMayGrant(actor.getRole(), wanted, academy.isEmpty());
        if (academy.isPresent() && (wanted == Role.TEACHER || u.getId().equals(academy.get().getTeacherId())))
            throw new BadRequestException("لا يمكن تغيير مدرس هذه المساحة أو إضافة مدرس آخر إليها");
        u.setRole(wanted);
    }

    private static String profileLine(User u) {
        return Objects.toString(u.getFullName(), "") + " | " + Objects.toString(u.getPhone(), "");
    }

    /** Fields left out of the request stay as they are. */
    private void apply(User u, CreateUserRequest req) {
        if (req.fullName() != null) {
            if (req.fullName().isBlank()) throw new BadRequestException("اكتب الاسم");
            u.setFullName(text(req.fullName(), 120, "الاسم"));
        }
        if (req.email() != null) u.setEmail(email(u, req.email()));
        if (req.phone() != null) u.setPhone(Phones.optional(req.phone()));
        if (req.branchId() != null) {
            if (branches.findById(req.branchId()).filter(b -> b.getTenantId().equals(u.getTenantId())).isEmpty())
                throw new BadRequestException("الفرع ده مش موجود");
            u.setBranchId(req.branchId());
        }
        if (req.subjects() != null) u.setSubjects(text(req.subjects(), 300, "المواد"));
        if (req.bio() != null) u.setBio(text(req.bio(), 2000, "النبذة"));
        if (req.photoUrl() != null) u.setPhotoUrl(photo(req.photoUrl()));
        if (req.schedule() != null) u.setSchedule(text(req.schedule(), 500, "المواعيد"));
        if (req.title() != null) u.setTitle(text(req.title(), 120, "اللقب"));
    }

    private static String text(String value, int max, String label) {
        String v = value.trim();
        if (v.length() > max) throw new BadRequestException(label + " أطول من المسموح (" + max + " حرف)");
        return v;
    }

    private String email(User u, String raw) {
        String email = raw.trim();
        if (email.equalsIgnoreCase(u.getEmail())) return u.getEmail();
        if (email.length() > 254 || !EMAIL.matcher(email).matches()) throw new BadRequestException("اكتب بريد إلكتروني صحيح");
        // Sign-in looks an address up across every tenant, so a shared one would be ambiguous.
        if (users.existsByEmailIgnoreCase(email)) throw new ConflictException("البريد الإلكتروني مستخدم بالفعل");
        return email;
    }

    private static String photo(String raw) {
        String url = raw.trim();
        if (url.length() > 1000 || !(url.isEmpty() || url.startsWith("https://") || url.startsWith("http://") || (url.startsWith("/") && !url.startsWith("//"))))
            throw new BadRequestException("رابط الصورة لازم يبدأ بـ https://");
        return url;
    }

    /** A student's seat with another teacher carries a placeholder address; the real one is on the account they sign in with. */
    private String displayEmail(User u) {
        if (u.getPrimaryUserId() == null) return u.getEmail();
        return users.findById(u.getPrimaryUserId()).map(User::getEmail).orElse(u.getEmail());
    }

    private UserSummary toSummary(User u) {
        return new UserSummary(u.getId(), u.getFullName(), displayEmail(u), u.getPhone(), u.getRole().name(),
                u.getRole().getArabicName(), u.getStatus(), u.getBranchId(), u.getSubjects(), u.getBio(),
                u.getPhotoUrl(), u.getSchedule(), u.getTitle());
    }

    private SelfProfile toSelf(User u) {
        return new SelfProfile(u.getId(), u.getFullName(), displayEmail(u), u.getPhone(), u.getRole().name(),
                u.getRole().getArabicName(), u.getPhotoUrl(), u.getTitle(), u.getSubjects(), u.getBio(), u.getSchedule());
    }
}
