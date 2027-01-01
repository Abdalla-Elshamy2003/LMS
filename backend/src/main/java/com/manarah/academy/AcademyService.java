package com.manarah.academy;

import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.identity.domain.*;
import com.manarah.identity.repo.UserRepository;
import com.manarah.org.domain.*;
import com.manarah.org.repo.*;
import com.manarah.student.domain.Student;
import com.manarah.student.repo.StudentRepository;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.domain.Enrollment;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.security.UserPrincipal;
import com.manarah.security.PasswordPolicy;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service
public class AcademyService {
    private final TeacherAcademyRepository academies;
    private final TenantRepository tenants;
    private final BranchRepository branches;
    private final UserRepository users;
    private final StudentRepository students;
    private final CourseRepository courses;
    private final EnrollmentRepository enrollments;
    private final PasswordEncoder passwords;
    private final com.manarah.audit.AuditService audit;
    private final LinkedStudentAccounts linked;
    private final com.manarah.identity.LoginCredentials logins;
    private final com.manarah.media.PublicImageRepository publicImages;
    public AcademyService(TeacherAcademyRepository academies, TenantRepository tenants, BranchRepository branches,
            UserRepository users, StudentRepository students, CourseRepository courses, EnrollmentRepository enrollments, PasswordEncoder passwords,
            com.manarah.audit.AuditService audit, LinkedStudentAccounts linked, com.manarah.identity.LoginCredentials logins,
            com.manarah.media.PublicImageRepository publicImages) {
        this.academies = academies; this.tenants = tenants; this.branches = branches; this.users = users;
        this.students = students; this.courses = courses; this.enrollments = enrollments; this.passwords = passwords;
        this.audit = audit; this.linked = linked; this.logins = logins; this.publicImages = publicImages;
    }
    /** Status for a student removed from an academy — see {@link #removeStudent}. */
    private static final String ARCHIVED = "ARCHIVED";
    /** Marks an archived login so its username can be reused. */
    private static final String FREED_PREFIX = "deleted-";

    public record CreateAcademy(String name, String slug, String username, String password, Long ownerUserId) {
        public CreateAcademy(String name, String slug, String username, String password) {
            this(name, slug, username, password, null);
        }
    }
    /** Subjects a public page can be dressed for; the frontend holds the matching copy and notation. */
    public static final Set<String> SUBJECT_THEMES =
            Set.of("math", "physics", "chemistry", "history", "geography", "arabic", "philosophy", "general");

    /** {@code videos}, {@code gallery}, {@code subjectTheme} and {@code typingEffect} left null keep what the page already has. */
    public record Content(String name, String tagline, String headline, String description, String aboutText,
                          String subject, String phone, boolean demoContent, boolean published, List<Video> videos,
                          String instapayNumber, String vodafoneCashNumber, String paymentNote, List<String> gallery,
                          String subjectTheme, Boolean typingEffect) {
        public Content(String name, String tagline, String headline, String description, String aboutText,
                       String subject, String phone, boolean demoContent, boolean published, List<Video> videos) {
            this(name, tagline, headline, description, aboutText, subject, phone, demoContent, published, videos, "", "", "", null, null, null);
        }
        public Content(String name, String tagline, String headline, String description, String aboutText,
                       String subject, String phone, boolean demoContent, boolean published, List<Video> videos,
                       String instapayNumber, String vodafoneCashNumber, String paymentNote) {
            this(name, tagline, headline, description, aboutText, subject, phone, demoContent, published, videos,
                    instapayNumber, vodafoneCashNumber, paymentNote, null, null, null);
        }
    }
    public record Video(String title, String description, String url, String poster, String category) {}
    public record Account(String fullName, String username, String password, List<Long> courseIds) {}
    /** {@code email}, when given, is a second way for the teacher to sign in, next to the username. */
    public record Credentials(String username, String password, String email) {
        public Credentials(String username, String password) { this(username, password, null); }
    }
    /** How many promotional posters a teacher page can show. */
    public static final int GALLERY_LIMIT = 8;

    public List<TeacherAcademy> list(UserPrincipal actor) {
        var own = academies.findByTenantId(actor.getTenantId());
        if (own.isPresent()) return List.of(own.get());
        if (!actor.isAdmin()) {
            // A teacher with a school account sees the page(s) linked to that account. Teachers who
            // have no page yet get an empty list, not an error — the screen explains it instead.
            return academies.findByOwnerUserIdAndArchivedAtIsNull(actor.getId());
        }
        return academies.managedBy(actor.getTenantId());
    }
    public TeacherAcademy manage(UserPrincipal actor, Long id) {
        var a = academies.findById(id).filter(x -> !x.isArchived()).orElseThrow(() -> NotFoundException.of("صفحة المدرس", id));
        if ((actor.isAdmin() && (a.getManagerTenantId().equals(actor.getTenantId()) || a.getTenantId().equals(actor.getTenantId())))
                || (actor.getRole() == Role.TEACHER && a.getTeacherId().equals(actor.getId()) && a.getTenantId().equals(actor.getTenantId()))
                || (actor.getRole() == Role.ASSISTANT && a.getTenantId().equals(actor.getTenantId()))
                || Objects.equals(a.getOwnerUserId(), actor.getId())) return a;
        throw new ForbiddenException("لا يمكنك إدارة مساحة مدرس آخر");
    }

    /** {@link #manage} minus assistants: the teacher's own decisions (who their assistants are, what the page says
     *  about money) are not delegated to the people they delegate to. */
    TeacherAcademy manageAsOwner(UserPrincipal actor, Long id) {
        if (actor.getRole() == Role.ASSISTANT) throw new ForbiddenException("هذا الإجراء متاح للمدرس والإدارة فقط");
        return manage(actor, id);
    }

    /** Links an existing staff account to a teacher page so they manage it with their normal login. */
    @Transactional
    public TeacherAcademy assignOwner(UserPrincipal actor, Long id, Long userId) {
        if (!actor.isAdmin()) throw new ForbiddenException("ربط الحساب متاح للإدارة فقط");
        var a = academies.findById(id).orElseThrow(() -> NotFoundException.of("صفحة المدرس", id));
        if (!a.getManagerTenantId().equals(actor.getTenantId())) throw new ForbiddenException("هذه الصفحة تتبع إدارة أخرى");
        if (userId == null) {
            audit.record(actor, "ACADEMY_OWNER_UNLINKED", "TeacherAcademy", a.getId(), "user=" + a.getOwnerUserId(), null);
            a.setOwnerUserId(null);
            return academies.save(a);
        }
        var u = users.findById(userId).filter(x -> x.getTenantId().equals(actor.getTenantId()))
                .orElseThrow(() -> NotFoundException.of("المستخدم", userId));
        if (u.getRole() != Role.TEACHER) throw new BadRequestException("اختر حساب مدرس");
        a.setOwnerUserId(u.getId());
        audit.record(actor, "ACADEMY_OWNER_LINKED", "TeacherAcademy", a.getId(), null, "user=" + u.getId());
        return academies.save(a);
    }
    /** A field the teacher may leave empty (the subject: a new page starts without one so it never claims the wrong subject). */
    private String optional(String s, int max) {
        String v = s == null ? "" : s.trim();
        if (v.length() > max) throw new BadRequestException("أكمل الحقول المطلوبة ضمن الحد المسموح");
        return v;
    }
    private String required(String s, int max) {
        if (s == null || s.isBlank() || s.length() > max) throw new BadRequestException("أكمل الحقول المطلوبة ضمن الحد المسموح");
        return s.trim();
    }
    private void credentials(User u, String username, String password) {
        logins.assign(u, username, password);
    }
    @Transactional
    public TeacherAcademy create(UserPrincipal actor, CreateAcademy req) {
        if (!actor.isAdmin() || academies.findByTenantId(actor.getTenantId()).isPresent()) throw new ForbiddenException("إنشاء مساحة مدرس متاح من الإدارة الرئيسية فقط");
        String slug = required(req.slug(), 70).toLowerCase(Locale.ROOT);
        if (!slug.matches("[a-z0-9]+(?:-[a-z0-9]+)*")) throw new BadRequestException("استخدم حروفاً إنجليزية وأرقاماً وشرطات في الرابط");
        if (tenants.existsBySlug(slug)) throw new ConflictException("رابط الصفحة مستخدم بالفعل");
        var t = new Tenant(); t.setName(required(req.name(), 120)); t.setSlug(slug); tenants.save(t);
        var b = new Branch(); b.setTenantId(t.getId()); b.setName(t.getName()); branches.save(b);
        var u = new User(); u.setTenantId(t.getId()); u.setBranchId(b.getId()); u.setFullName(t.getName());
        u.setEmail(UUID.randomUUID() + "@accounts.local"); u.setRole(Role.TEACHER); credentials(u, req.username(), req.password()); users.save(u);
        var a = new TeacherAcademy(); a.setTenantId(t.getId()); a.setManagerTenantId(actor.getTenantId());
        a.setTeacherId(u.getId()); a.setName(t.getName()); a.setSlug(slug); a.setDefaultHome(academies.count() == 0);
        if (req.ownerUserId() != null) users.findById(req.ownerUserId())
                .filter(o -> o.getTenantId().equals(actor.getTenantId()) && o.getRole() == Role.TEACHER)
                .ifPresent(o -> a.setOwnerUserId(o.getId()));
        a.setDemoContent(false);
        // The entity's defaults are the first (math) teacher's words; a new page of any subject must not open saying
        // «الرياضيات مش صعبة» under «معلم الرياضيات». Neutral lines until the teacher writes their own.
        a.setTagline("مدرس على دروس");
        a.setHeadline("الفهم الأول.. والدرجات بتيجي بعده.");
        a.setSubject("");
        a.setDescription("من أول فكرة لحد أصعب مسألة، هنفهم ونطبّق ونراجع سوا. رحلتك تبدأ هنا، خطوة بخطوة مع مستر " + a.getName() + ".");
        academies.save(a);
        audit.record(actor, "ACADEMY_CREATED", "TeacherAcademy", a.getId(), null, a.getSlug());
        return a;
    }
    @Transactional
    public TeacherAcademy save(UserPrincipal actor, Long id, Content req) {
        var a = manage(actor, id); boolean wasPublished = a.isPublished(); a.setName(required(req.name(), 120)); a.setTagline(required(req.tagline(), 150));
        a.setHeadline(required(req.headline(), 220)); a.setDescription(required(req.description(), 1500));
        a.setAboutText(required(req.aboutText(), 3000)); a.setSubject(optional(req.subject(), 100));
        String phone = req.phone() == null ? "" : req.phone().trim();
        if (!phone.isEmpty() && !phone.matches("[+0-9 ()-]{7,25}")) throw new BadRequestException("رقم التواصل غير صحيح");
        a.setPhone(phone); a.setDemoContent(req.demoContent()); a.setPublished(req.published());
        if (req.subjectTheme() != null) {
            if (!SUBJECT_THEMES.contains(req.subjectTheme())) throw new BadRequestException("اختيار المادة غير صحيح");
            a.setSubjectTheme(req.subjectTheme());
        }
        if (req.typingEffect() != null) a.setTypingEffect(req.typingEffect());
        String instapay = req.instapayNumber() == null ? "" : req.instapayNumber().trim();
        String vodafone = req.vodafoneCashNumber() == null ? "" : req.vodafoneCashNumber().trim();
        if (instapay.length() > 40) throw new BadRequestException("رقم إنستاباي طويل جداً");
        if (vodafone.length() > 40) throw new BadRequestException("رقم فودافون كاش طويل جداً");
        String paymentNote = req.paymentNote() == null ? "" : req.paymentNote().trim();
        if (paymentNote.length() > 500) throw new BadRequestException("ملاحظة الدفع طويلة جداً");
        // Where students send money, and whether the page is public, stay with the teacher: an assistant may
        // fix a typo in the page text, but changing these has to be the teacher's own act.
        if (actor.getRole() == Role.ASSISTANT && (wasPublished != req.published()
                || !instapay.equals(Objects.toString(a.getInstapayNumber(), ""))
                || !vodafone.equals(Objects.toString(a.getVodafoneCashNumber(), ""))
                || !paymentNote.equals(Objects.toString(a.getPaymentNote(), ""))))
            throw new ForbiddenException("بيانات الدفع ونشر الصفحة يعدّلها المدرس فقط");
        a.setInstapayNumber(instapay); a.setVodafoneCashNumber(vodafone); a.setPaymentNote(paymentNote);
        if (req.videos() != null) {
            if (req.videos().size() > 30) throw new BadRequestException("يمكن إضافة 30 فيديو بحد أقصى");
            var videos = req.videos().stream().map(v -> {
                String title = required(v.title(), 150), url = required(v.url(), 2000);
                if (!url.matches("^https://[^\\s]+$") && !url.matches("^/videos/[a-zA-Z0-9._-]+\\.mp4$")) throw new BadRequestException("استخدم رابط HTTPS مباشر لفيديو MP4");
                String poster = v.poster() == null ? "" : v.poster().trim();
                if (!poster.isEmpty() && !poster.matches("^https://[^\\s]+$") && !poster.matches("^/videos/[a-zA-Z0-9._-]+\\.(png|jpg)$") && !poster.matches("^/api/public/images/[0-9]+$")) throw new BadRequestException("رابط غلاف الفيديو غير صحيح");
                String description = v.description() == null ? "" : v.description().trim();
                if (description.length() > 500) throw new BadRequestException("وصف الفيديو طويل جداً");
                return new Video(title, description, url, poster, required(v.category(), 80));
            }).toList();
            try { a.setVideosJson(new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(videos)); }
            catch (com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException(e); }
        }
        if (req.gallery() != null) {
            // Saving can reorder or drop posters, never bring in one from elsewhere: new ones arrive through
            // addGalleryImage, which stores them under this page's own tenant.
            var current = a.getGallery();
            var kept = req.gallery().stream().distinct().toList();
            if (!current.containsAll(kept)) throw new BadRequestException("ارفع الصورة الدعائية من صفحة المستر نفسها");
            a.setGallery(kept);
        }
        var t = tenants.findById(a.getTenantId()).orElseThrow(); t.setName(a.getName());
        var u = users.findById(a.getTeacherId()).orElseThrow(); u.setFullName(a.getName()); u.setSubjects(a.getSubject()); u.setBio(a.getAboutText()); u.setTitle(a.getTagline());
        u.setPhotoUrl(a.getPhotoUrl()); return academies.save(a);
    }
    @Transactional
    public void home(UserPrincipal actor, Long id) {
        var a = manage(actor, id);
        if (!actor.isAdmin() || !a.getManagerTenantId().equals(actor.getTenantId())) throw new ForbiddenException("متاح للإدارة الرئيسية فقط");
        var current = academies.findByDefaultHomeTrue();
        if (current.isPresent() && !current.get().getManagerTenantId().equals(actor.getTenantId())) throw new ForbiddenException("الصفحة الرئيسية تابعة لإدارة أخرى");
        current.ifPresent(old -> { old.setDefaultHome(false); academies.saveAndFlush(old); });
        a.setDefaultHome(true); academies.save(a);
        audit.record(actor, "ACADEMY_HOME_CHANGED", "TeacherAcademy", id, null, a.getSlug());
    }
    @Transactional
    public void teacherCredentials(UserPrincipal actor, Long id, Credentials req) {
        var a = manage(actor, id);
        if (!actor.isAdmin()) throw new ForbiddenException("تعديل حساب المدرس متاح للإدارة فقط");
        var u = users.findById(a.getTeacherId()).orElseThrow();
        // A blank password keeps the current one, so a new username or email doesn't force a new password.
        if (req.password() == null || req.password().isBlank()) u.setUsername(logins.username(u, req.username()));
        else credentials(u, req.username(), req.password());
        if (req.email() != null && !req.email().isBlank()) {
            String email = required(req.email(), 120).toLowerCase(Locale.ROOT);
            if (!EMAIL.matcher(email).matches()) throw new BadRequestException("البريد الإلكتروني غير صالح");
            // Login looks an address up across every academy, so it must not open anyone else's account.
            if (!email.equalsIgnoreCase(u.getEmail()) && users.existsByEmailIgnoreCase(email)) throw new ConflictException("البريد الإلكتروني مستخدم بالفعل");
            u.setEmail(email);
        }
        users.save(u);
        audit.record(actor, "TEACHER_CREDENTIALS_CHANGED", "TeacherAcademy", id, null, "credentials rotated");
    }

    /** Adds a promotional poster's metadata to the teacher page under the page's own tenant. */
    @Transactional
    public TeacherAcademy addGalleryImage(UserPrincipal actor, Long id, com.manarah.media.PublicImage image) {
        var a = manage(actor, id);
        var gallery = new ArrayList<>(a.getGallery());
        if (gallery.size() >= GALLERY_LIMIT) throw new BadRequestException("الحد الأقصى " + GALLERY_LIMIT + " صور دعائية — احذف صورة الأول");
        image.setTenantId(a.getTenantId()); image.setCreatedBy(actor.getId());
        publicImages.save(image);
        gallery.add("/api/public/images/" + image.getId());
        a.setGallery(gallery);
        audit.record(actor, "ACADEMY_GALLERY_IMAGE_ADDED", "TeacherAcademy", id, null, "image=" + image.getId());
        return academies.save(a);
    }
    public List<Map<String,Object>> accounts(UserPrincipal actor, Long id) {
        var a = manage(actor, id);
        return students.findByTenantId(a.getTenantId()).stream()
            .filter(s -> s.getUserId() != null && !ARCHIVED.equals(s.getStatus())).map(s -> {
            // A student who joined from another teacher signs in with their own account: show that login, not
            // the placeholder on this space's row.
            var u = linked.owner(users.findById(s.getUserId()).orElseThrow());
            return Map.<String,Object>of("id", s.getId(), "fullName", s.getFullName(), "username", Objects.toString(u.getUsername(), u.getEmail()),
                "linked", !u.getId().equals(s.getUserId()),
                "courseIds", enrollments.findByTenantIdAndStudentId(a.getTenantId(), s.getId()).stream()
                .filter(e -> Set.of("ACTIVE", "COMPLETED").contains(e.getStatus())).map(Enrollment::getCourseId).toList());
        }).toList();
    }
    private Set<Long> validCourses(TeacherAcademy a, List<Long> ids) {
        var selected = new HashSet<>(ids == null ? List.<Long>of() : ids);
        for (Long id : selected) courses.findByTenantIdAndId(a.getTenantId(), id)
            .filter(c -> Objects.equals(c.getTeacherId(), a.getTeacherId()))
            .orElseThrow(() -> new BadRequestException("اختر كورسات هذا المدرس فقط"));
        return selected;
    }
    @Transactional
    public Map<String,Object> createStudent(UserPrincipal actor, Long id, Account req) {
        var a = manage(actor, id); var ids = validCourses(a, req.courseIds());
        var teacher = users.findById(a.getTeacherId()).orElseThrow();
        var u = new User(); u.setTenantId(a.getTenantId()); u.setBranchId(teacher.getBranchId()); u.setRole(Role.STUDENT);
        u.setFullName(required(req.fullName(), 120)); u.setEmail(UUID.randomUUID() + "@accounts.local"); credentials(u, req.username(), req.password()); users.save(u);
        var s = new Student(); s.setTenantId(a.getTenantId()); s.setBranchId(teacher.getBranchId()); s.setFullName(u.getFullName());
        s.setUserId(u.getId()); s.setCode("PENDING-" + UUID.randomUUID()); students.save(s);
        // The short code is made from the row's own number (unique by itself), as at registration.
        s.setCode(String.format("STD-%05d", s.getId())); students.save(s);
        replaceAccess(a, s.getId(), ids);
        audit.record(actor, "ACADEMY_STUDENT_CREATED", "Student", s.getId(), null, "academy=" + id);
        return Map.of("id", s.getId(), "username", u.getUsername());
    }
    private void replaceAccess(TeacherAcademy a, Long studentId, Set<Long> ids) {
        var current = enrollments.findByTenantIdAndStudentId(a.getTenantId(), studentId);
        // Ticking a course the student is waiting to pay for (or whose subscription ran out) opens it; leaving it
        // unticked leaves it as it is rather than closing it for good — the editor only shows the courses the student
        // has open, and a renewal must still be able to reopen a course whose subscription ran out.
        for (var e : current) {
            if (ids.remove(e.getCourseId())) e.setStatus("ACTIVE");
            else if (!com.manarah.enrollment.CourseRequests.WAITING.equals(e.getStatus())
                    && !com.manarah.subscription.PlanAccess.LOCKED.equals(e.getStatus())) e.setStatus("INACTIVE");
            enrollments.save(e);
        }
        for (Long courseId : ids) { var e = new Enrollment(); e.setTenantId(a.getTenantId()); e.setStudentId(studentId); e.setCourseId(courseId); enrollments.save(e); }
    }
    @Transactional
    public void access(UserPrincipal actor, Long id, Long studentId, Account req) {
        var a = manage(actor, id); var ids = validCourses(a, req.courseIds());
        var s = students.findByTenantIdAndId(a.getTenantId(), studentId).orElseThrow(() -> NotFoundException.of("الطالب", studentId));
        // The name lives on both the login user and the student record, so a correction has to
        // touch both or the two views of the same person drift apart.
        if (req.fullName() != null && !req.fullName().isBlank()) {
            var u = users.findByTenantIdAndId(a.getTenantId(), s.getUserId()).orElseThrow();
            u.setFullName(required(req.fullName(), 120)); users.save(u);
            s.setFullName(u.getFullName()); students.save(s);
        }
        if (req.password() != null && !req.password().isBlank()) {
            var u = users.findByTenantIdAndId(a.getTenantId(), s.getUserId()).orElseThrow();
            // That password belongs to the student's own account, which other teachers rely on too: either this seat
            // opens from an account elsewhere, or this is the account that opens seats elsewhere.
            if (u.getPrimaryUserId() != null || linked.hasSeatsElsewhere(u, a.getTenantId()))
                throw new BadRequestException("الطالب ده داخل بحسابه اللي مشترك بيه مع مدرس تاني — كلمة المرور بيغيّرها هو من حسابه");
            // A new password must not reopen an account head office stopped.
            if (!"ACTIVE".equals(u.getStatus()))
                throw new BadRequestException("حساب الطالب موقوف من الإدارة — كلّم الإدارة الأول عشان تفتحه");
            credentials(u, u.getUsername(), req.password()); users.save(u);
        }
        replaceAccess(a, studentId, ids);
        audit.record(actor, "ACADEMY_STUDENT_ACCESS_CHANGED", "Student", studentId, null, "academy=" + id);
    }

    /**
     * Removes a student from the academy. Archives rather than hard-deletes: attendance records,
     * grades, submissions and gate logs all point at this student row, and foreign keys are
     * enforced, so a real DELETE would either fail or take the student's whole
     * history with it. Archiving gets the same visible result — gone from the academy's list, and
     * login refused, since AuthService only admits status ACTIVE — while the history survives.
     *
     * <p>The username is prefixed on the way out so the teacher can immediately re-create the same
     * student under the same login name; credentials() rejects duplicates and would otherwise be
     * blocked forever by an account nobody can see any more.
     */
    @Transactional
    public void removeStudent(UserPrincipal actor, Long id, Long studentId) {
        var a = manage(actor, id);
        var s = students.findByTenantIdAndId(a.getTenantId(), studentId)
            .orElseThrow(() -> NotFoundException.of("الطالب", studentId));
        replaceAccess(a, studentId, new HashSet<>());
        s.setStatus(ARCHIVED);
        students.save(s);
        audit.record(actor, "ACADEMY_STUDENT_ARCHIVED", "Student", studentId, null, "academy=" + id);
        if (s.getUserId() == null) return;
        users.findByTenantIdAndId(a.getTenantId(), s.getUserId()).ifPresent(u -> {
            // The account this student signs in with also opens their other teachers: while they still have one,
            // leaving this teacher removes the seat here (done above) but not the login.
            if (u.getPrimaryUserId() == null && linked.hasOtherTeachers(u, a.getTenantId())) return;
            u.setStatus(ARCHIVED);
            if (u.getUsername() != null && !u.getUsername().startsWith(FREED_PREFIX))
                u.setUsername(FREED_PREFIX + u.getId() + "-" + u.getUsername());
            users.save(u);
        });
    }

    // ---- The teacher's assistants ----------------------------------------------------------------------------
    // An assistant is a user with role ASSISTANT inside the academy's own tenant, so everything they can reach is
    // already fenced to this one teacher. They sign in with a real email address (or the username of any other
    // academy login), and only the teacher (or a managing admin) can add, change or remove them.

    private static final java.util.regex.Pattern EMAIL = java.util.regex.Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");

    public record AssistantRequest(String fullName, String email, String phone, String password, Boolean active) {}

    public List<Map<String, Object>> assistants(UserPrincipal actor, Long id) {
        var a = manageAsOwner(actor, id);
        return users.findByTenantIdAndRole(a.getTenantId(), Role.ASSISTANT).stream()
                .filter(u -> !ARCHIVED.equals(u.getStatus())).map(this::assistantView).toList();
    }

    @Transactional
    public Map<String, Object> createAssistant(UserPrincipal actor, Long id, AssistantRequest req) {
        var a = manageAsOwner(actor, id);
        String email = requiredEmail(req.email());
        var teacher = users.findById(a.getTeacherId()).orElseThrow();
        var u = new User(); u.setTenantId(a.getTenantId()); u.setBranchId(teacher.getBranchId()); u.setRole(Role.ASSISTANT);
        u.setFullName(required(req.fullName(), 120)); u.setEmail(email);
        u.setPhone(req.phone() == null ? null : required(req.phone(), 25));
        u.setPasswordHash(passwords.encode(PasswordPolicy.requireStrong(req.password()))); u.setStatus("ACTIVE");
        users.save(u);
        audit.record(actor, "ACADEMY_ASSISTANT_CREATED", "User", u.getId(), null, "academy=" + id);
        return assistantView(u);
    }

    @Transactional
    public Map<String, Object> updateAssistant(UserPrincipal actor, Long id, Long userId, AssistantRequest req) {
        var a = manageAsOwner(actor, id);
        var u = assistantOf(a, userId);
        if (req.fullName() != null && !req.fullName().isBlank()) u.setFullName(required(req.fullName(), 120));
        if (req.phone() != null) u.setPhone(req.phone().isBlank() ? null : required(req.phone(), 25));
        if (req.password() != null && !req.password().isBlank())
            u.setPasswordHash(passwords.encode(PasswordPolicy.requireStrong(req.password())));
        if (req.active() != null) u.setStatus(req.active() ? "ACTIVE" : "INACTIVE");
        users.save(u);
        audit.record(actor, "ACADEMY_ASSISTANT_CHANGED", "User", userId, null, "academy=" + id);
        return assistantView(u);
    }

    /** Archives rather than deletes: tasks, notes and grading history point at this user. The email is freed for reuse. */
    @Transactional
    public void removeAssistant(UserPrincipal actor, Long id, Long userId) {
        var a = manageAsOwner(actor, id);
        var u = assistantOf(a, userId);
        u.setStatus(ARCHIVED);
        if (!u.getEmail().startsWith(FREED_PREFIX)) u.setEmail(FREED_PREFIX + u.getId() + "-" + u.getEmail());
        users.save(u);
        audit.record(actor, "ACADEMY_ASSISTANT_REMOVED", "User", userId, null, "academy=" + id);
    }

    private User assistantOf(TeacherAcademy a, Long userId) {
        return users.findByTenantIdAndId(a.getTenantId(), userId).filter(u -> u.getRole() == Role.ASSISTANT)
                .orElseThrow(() -> NotFoundException.of("المساعد", userId));
    }

    private String requiredEmail(String raw) {
        String email = required(raw, 120).toLowerCase(Locale.ROOT);
        if (!EMAIL.matcher(email).matches()) throw new BadRequestException("البريد الإلكتروني غير صالح");
        // Login looks the address up across every academy, so it has to be unique platform-wide, not per tenant.
        if (users.existsByEmailIgnoreCase(email)) throw new ConflictException("البريد الإلكتروني مستخدم بالفعل");
        return email;
    }

    private Map<String, Object> assistantView(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId()); m.put("fullName", u.getFullName()); m.put("email", u.getEmail());
        m.put("phone", Objects.toString(u.getPhone(), "")); m.put("status", u.getStatus());
        m.put("lastLoginAt", u.getLastLoginAt()); m.put("createdAt", u.getCreatedAt());
        return m;
    }
}
