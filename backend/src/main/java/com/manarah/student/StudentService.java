package com.manarah.student;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import com.manarah.identity.domain.Role;
import com.manarah.identity.domain.User;
import com.manarah.common.util.Phones;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.common.util.Json;
import com.manarah.common.web.PageResponse;
import com.manarah.course.repo.CourseRepository;
import com.manarah.enrollment.repo.EnrollmentRepository;
import com.manarah.risk.domain.RiskAssessment;
import com.manarah.risk.repo.RiskAssessmentRepository;
import com.manarah.student.StudentDtos.*;
import com.manarah.student.domain.Guardian;
import com.manarah.student.domain.Student;
import com.manarah.student.domain.StudentGuardian;
import com.manarah.student.repo.GuardianRepository;
import com.manarah.student.repo.StudentGuardianRepository;
import com.manarah.student.repo.StudentRepository;
import com.manarah.audit.AuditService;
import com.manarah.security.UserPrincipal;
import com.fasterxml.jackson.core.type.TypeReference;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class StudentService {
    private static final int MAX_PAGE = 100;
    private static final Set<String> STATUSES = Set.of("ACTIVE", "INACTIVE", "SUSPENDED", "GRADUATED", "DROPPED", "TRIAL", "PENDING_PAYMENT");
    /** An identity number is for the people who run the school's records. Teachers and assistants teach without it. */
    private static final Set<Role> SEES_NATIONAL_ID = Set.of(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.ACADEMIC_MANAGER);
    private static final Set<Role> SEES_STAFF_FIELDS = Set.of(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.ACADEMIC_MANAGER, Role.TEACHER, Role.ASSISTANT);

    private final StudentRepository students;
    private final GuardianRepository guardians;
    private final StudentGuardianRepository links;
    private final EnrollmentRepository enrollments;
    private final CourseRepository courses;
    private final RiskAssessmentRepository riskAssessments;
    private final AuditService audit;
    private final com.manarah.identity.repo.UserRepository users;
    private final com.manarah.org.repo.BranchRepository branches;

    public StudentService(StudentRepository students, GuardianRepository guardians, StudentGuardianRepository links,
                          EnrollmentRepository enrollments, CourseRepository courses,
                          RiskAssessmentRepository riskAssessments, AuditService audit,
                          com.manarah.identity.repo.UserRepository users, com.manarah.org.repo.BranchRepository branches) {
        this.branches = branches;
        this.users = users;
        this.students = students;
        this.guardians = guardians;
        this.links = links;
        this.enrollments = enrollments;
        this.courses = courses;
        this.riskAssessments = riskAssessments;
        this.audit = audit;
    }

    public PageResponse<StudentSummary> search(String q, Long branchId, String status, String academicStatus,
                                               int page, int size) {
        Long tenantId = TenantContext.require();
        var pageable = PageRequest.of(Math.max(0, page), Math.max(1, Math.min(size, MAX_PAGE)),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        var found = students.search(tenantId, branchId, blankToNull(status), blankToNull(academicStatus), trimToNull(q), pageable);
        Map<Long, String> emails = loginEmails(found.getContent());
        return PageResponse.of(found, s -> toSummary(s, emails.get(s.getId())));
    }

    /** Just the ids of every match, for "select all" on a list that is read one page at a time. */
    public List<Long> ids(String q) {
        return students.searchIds(TenantContext.require(), trimToNull(q));
    }

    /** The student record linked to the currently logged-in STUDENT user. */
    public StudentDetail me(UserPrincipal actor) {
        Student s = students.findByTenantIdAndUserId(actor.getTenantId(), actor.getId())
                .orElseThrow(() -> new NotFoundException("لا يوجد ملف طالب مرتبط بحسابك"));
        return get(actor, s.getId());
    }

    public Long myStudentId(UserPrincipal actor) {
        return students.findByTenantIdAndUserId(actor.getTenantId(), actor.getId()).map(Student::getId).orElse(null);
    }

    /** Students linked to the currently logged-in PARENT user (their children). */
    public List<StudentSummary> children(UserPrincipal actor) {
        Long tenantId = TenantContext.require();
        return guardians.findByTenantIdAndUserId(tenantId, actor.getId())
                .map(g -> summaries(students.findByTenantIdAndIdIn(tenantId, links.findByTenantIdAndGuardianId(tenantId, g.getId())
                        .stream().map(StudentGuardian::getStudentId).toList())))
                .orElse(List.of());
    }

    /** The profile as this reader may see it: the national ID and the staff's own notes never reach the student or a parent. */
    public StudentDetail get(UserPrincipal actor, Long id) {
        Long tenantId = TenantContext.require();
        Student s = students.findByTenantIdAndId(tenantId, id).orElseThrow(() -> NotFoundException.of("الطالب", id));

        List<GuardianView> gv = links.findByTenantIdAndStudentId(tenantId, id).stream()
                .map(l -> guardians.findByTenantIdAndId(tenantId, l.getGuardianId())
                        .map(g -> new GuardianView(g.getId(), g.getFullName(), g.getPhone(), g.getEmail(), l.getRelation(), g.getUserId()))
                        .orElse(null))
                .filter(java.util.Objects::nonNull).toList();

        List<EnrollmentView> ev = enrollments.findByTenantIdAndStudentId(tenantId, id).stream()
                .map(e -> new EnrollmentView(e.getId(), e.getCourseId(),
                        courses.findByTenantIdAndId(tenantId, e.getCourseId()).map(c -> c.getTitle()).orElse("—"),
                        e.getStatus()))
                .toList();

        RiskView rv = riskAssessments.findFirstByTenantIdAndStudentIdOrderByAssessedAtDesc(tenantId, id)
                .map(this::toRiskView).orElse(null);

        boolean staff = SEES_STAFF_FIELDS.contains(actor.getRole());
        return new StudentDetail(summaries(List.of(s)).get(0), SEES_NATIONAL_ID.contains(actor.getRole()) ? s.getNationalId() : null, s.getBirthDate(), s.getGender(),
                s.getSchool(), staff ? s.getNotes() : null, gv, ev, rv);
    }

    @Transactional
    public StudentDetail create(UserPrincipal actor, CreateStudentRequest req) {
        Long tenantId = TenantContext.require();
        boolean autoCode = req.code() == null || req.code().isBlank();
        Student s = new Student();
        s.setTenantId(tenantId);
        s.setFullName(name(req.fullName()));
        s.setBranchId(req.branchId() != null ? branch(tenantId, req.branchId()) : actor.getBranchId());
        // A temporary placeholder when auto-generating: satisfies the NOT NULL/UNIQUE(tenant_id, code)
        // constraint for the initial insert. Replaced below with an ID-derived code once the DB has
        // assigned one — see the comment there for why this avoids a count-based race entirely.
        s.setCode(autoCode ? "PENDING-" + java.util.UUID.randomUUID() : req.code().trim());
        s.setNationalId(nationalId(req.nationalId()));
        s.setBirthDate(birthDate(req.birthDate()));
        s.setGender(trimToNull(req.gender()));
        s.setGradeLevel(trimToNull(req.gradeLevel()));
        s.setGrade(trimToNull(req.grade()));
        s.setSchool(trimToNull(req.school()));
        s.setPhone(Phones.optional(req.phone()));
        s.setNotes(notes(req.notes()));
        try {
            students.saveAndFlush(s);
        } catch (DataIntegrityViolationException e) {
            throw new ConflictException("كود الطالب مستخدم بالفعل");
        }
        if (autoCode) {
            // Derive the code from the just-assigned, DB-atomic auto-increment ID instead of
            // counting existing rows — two concurrent requests can never race for the same ID,
            // so this is unique by construction with no retry loop needed.
            s.setCode(String.format("STD-%05d", s.getId()));
            students.save(s);
        }
        audit.record(actor, "CREATE_STUDENT", "Student", s.getId(), null, s.getFullName());
        return get(actor, s.getId());
    }

    @Transactional
    public StudentDetail update(UserPrincipal actor, Long id, UpdateStudentRequest req) {
        Long tenantId = TenantContext.require();
        Student s = students.findByTenantIdAndId(tenantId, id).orElseThrow(() -> NotFoundException.of("الطالب", id));
        String before = s.getFullName() + " / " + s.getStatus() + " / " + s.getPhone();
        if (req.fullName() != null) s.setFullName(name(req.fullName()));
        // An archived student left through the delete action; this form neither archives nor quietly brings one back.
        if (req.status() != null && !req.status().equals(s.getStatus())) {
            if (!STATUSES.contains(req.status()) || "ARCHIVED".equals(s.getStatus())) throw new BadRequestException("حالة الطالب غير معروفة");
            s.setStatus(req.status());
        }
        if (req.gradeLevel() != null) s.setGradeLevel(trimToNull(req.gradeLevel()));
        if (req.grade() != null) s.setGrade(trimToNull(req.grade()));
        if (req.school() != null) s.setSchool(trimToNull(req.school()));
        if (req.phone() != null) s.setPhone(Phones.optional(req.phone()));
        if (req.notes() != null) s.setNotes(notes(req.notes()));
        if (req.branchId() != null) s.setBranchId(branch(tenantId, req.branchId()));
        if (req.nationalId() != null && !req.nationalId().trim().equals(s.getNationalId() == null ? "" : s.getNationalId())) {
            // Someone who cannot see the number must not replace or wipe it without knowing.
            if (!SEES_NATIONAL_ID.contains(actor.getRole())) throw new com.manarah.common.exception.ApiExceptions.ForbiddenException("الرقم القومي بيعدّله مدير النظام أو مدير الفرع بس");
            s.setNationalId(nationalId(req.nationalId()));
        }
        if (req.birthDate() != null) s.setBirthDate(birthDate(req.birthDate()));
        if (req.gender() != null) s.setGender(trimToNull(req.gender()));
        students.save(s);
        audit.record(actor, "UPDATE_STUDENT", "Student", s.getId(), before, s.getFullName() + " / " + s.getStatus() + " / " + s.getPhone());
        return get(actor, id);
    }

    @Transactional
    public GuardianView addGuardian(UserPrincipal actor, Long studentId, CreateGuardianRequest req) {
        Long tenantId = TenantContext.require();
        students.findByTenantIdAndId(tenantId, studentId).orElseThrow(() -> NotFoundException.of("الطالب", studentId));
        String phone = Phones.optional(req.phone()), email = trimToNull(req.email());
        if (email != null && !email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")) throw new BadRequestException("الإيميل مكتوب غلط");
        if (phone == null && email == null) throw new BadRequestException("اكتب تليفون ولي الأمر أو إيميله عشان نقدر نوصله");
        List<Long> current = links.findByTenantIdAndStudentId(tenantId, studentId).stream().map(StudentGuardian::getGuardianId).toList();
        boolean there = guardians.findAllById(current).stream().anyMatch(x -> phone != null && phone.equals(x.getPhone())
                || email != null && email.equalsIgnoreCase(x.getEmail()));
        if (there) throw new ConflictException("ولي الأمر ده متسجل للطالب بالفعل");
        Guardian g = new Guardian();
        g.setTenantId(tenantId);
        g.setFullName(name(req.fullName()));
        g.setPhone(phone);
        g.setEmail(email);
        guardians.save(g);
        StudentGuardian link = new StudentGuardian();
        link.setTenantId(tenantId);
        link.setStudentId(studentId);
        link.setGuardianId(g.getId());
        link.setRelation(trimToNull(req.relation()));
        links.save(link);
        audit.record(actor, "ADD_GUARDIAN", "Student", studentId, null, g.getFullName());
        return new GuardianView(g.getId(), g.getFullName(), g.getPhone(), g.getEmail(), link.getRelation(), g.getUserId());
    }

    // ---- what a student record accepts ------------------------------------------------------------------------

    private static String name(String raw) {
        String name = raw == null ? "" : raw.trim();
        if (name.length() < 2 || name.length() > 150) throw new BadRequestException("اكتب الاسم كامل (من حرفين لـ150 حرف)");
        return name;
    }

    private static String nationalId(String raw) {
        String id = trimToNull(raw);
        if (id != null && !id.matches("\\d{14}")) throw new BadRequestException("الرقم القومي 14 رقم");
        return id;
    }

    private static LocalDate birthDate(LocalDate d) {
        if (d != null && (d.isAfter(LocalDate.now()) || d.isBefore(LocalDate.of(1930, 1, 1)))) throw new BadRequestException("راجع تاريخ الميلاد");
        return d;
    }

    private static String notes(String raw) {
        String notes = trimToNull(raw);
        if (notes != null && notes.length() > 2000) throw new BadRequestException("الملاحظات طويلة، خليها 2000 حرف بالكتير");
        return notes;
    }

    private Long branch(Long tenantId, Long branchId) {
        return branches.findByTenantIdAndId(tenantId, branchId).orElseThrow(() -> new BadRequestException("الفرع غير موجود")).getId();
    }

    // ---- views ------------------------------------------------------------------------------------------------

    private List<StudentSummary> summaries(List<Student> list) {
        Map<Long, String> emails = loginEmails(list);
        return list.stream().map(s -> toSummary(s, emails.get(s.getId()))).toList();
    }

    private StudentSummary toSummary(Student s, String email) {
        return new StudentSummary(s.getId(), s.getCode(), s.getFullName(), s.getGrade(), s.getGradeLevel(),
                s.getStatus(), s.getAcademicStatus(), s.getAvgScore(), s.getAttendanceRate(),
                s.getHomeworkRate(), s.getOverallPercent(), s.getBranchId(), s.getPhone(), email);
    }

    /** By student id, the email each signs in with — for a student who joined from another teacher, their own account's.
     *  Accounts a teacher creates by username get a placeholder address, which is not shown. */
    private Map<Long, String> loginEmails(List<Student> list) {
        Map<Long, User> accounts = byId(list.stream().map(Student::getUserId));
        Map<Long, User> owners = byId(accounts.values().stream().map(User::getPrimaryUserId));
        Map<Long, String> out = new HashMap<>();
        for (Student s : list) {
            User u = s.getUserId() == null ? null : accounts.get(s.getUserId());
            if (u != null && u.getPrimaryUserId() != null) u = owners.getOrDefault(u.getPrimaryUserId(), u);
            if (u != null && u.getEmail() != null && !u.getEmail().endsWith("@accounts.local")) out.put(s.getId(), u.getEmail());
        }
        return out;
    }

    private Map<Long, User> byId(java.util.stream.Stream<Long> ids) {
        Map<Long, User> out = new HashMap<>();
        users.findAllById(ids.filter(java.util.Objects::nonNull).distinct().toList()).forEach(u -> out.put(u.getId(), u));
        return out;
    }

    private RiskView toRiskView(RiskAssessment ra) {
        List<String> reasons = ra.getReasons() == null ? List.of()
                : Json.read(ra.getReasons(), new TypeReference<List<String>>() {});
        return new RiskView(ra.getLevel(), ra.getScore(), reasons, ra.getAssessedAt().toString());
    }

    private static String trimToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s;
    }
}
