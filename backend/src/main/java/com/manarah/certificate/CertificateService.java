package com.manarah.certificate;

import com.manarah.certificate.domain.Certificate;
import com.manarah.certificate.repo.CertificateRepository;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.course.repo.CourseRepository;
import com.manarah.student.repo.StudentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;

@Service
public class CertificateService {

    private static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
    private final SecureRandom random = new SecureRandom();

    private final CertificateRepository certificates;
    private final StudentRepository students;
    private final CourseRepository courses;
    private final com.manarah.student.InstitutionNameResolver institutions;
    @org.springframework.beans.factory.annotation.Autowired
    private com.manarah.enrollment.repo.EnrollmentRepository enrollments;

    public record CourseOption(Long id, String title) {}

    /** The courses a certificate can name for this student: the ones they are enrolled in. */
    public java.util.List<CourseOption> coursesOf(Long studentId) {
        Long tenantId = TenantContext.require();
        return enrollments.findByTenantIdAndStudentId(tenantId, studentId).stream()
                .map(e -> courses.findByTenantIdAndId(tenantId, e.getCourseId()).orElse(null))
                .filter(java.util.Objects::nonNull).distinct()
                .map(c -> new CourseOption(c.getId(), c.getTitle())).toList();
    }

    public CertificateService(CertificateRepository certificates, StudentRepository students, CourseRepository courses,
                              com.manarah.student.InstitutionNameResolver institutions) {
        this.institutions = institutions;
        this.certificates = certificates;
        this.students = students;
        this.courses = courses;
    }

    public record CertificateView(Long id, Long studentId, String studentName, Long courseId, String courseTitle,
                                  String grade, String serial, String verifyCode, Instant issuedAt, String issuer) {
    }

    public record VerifyResult(boolean valid, String studentName, String courseTitle, String grade, Instant issuedAt, String serial, String issuer) {
    }

    @Transactional
    public CertificateView issue(Long studentId, Long courseId, String grade) {
        Long tenantId = TenantContext.require();
        var student = students.findByTenantIdAndId(tenantId, studentId)
                .orElseThrow(() -> NotFoundException.of("الطالب", studentId));
        String courseTitle = courseId == null ? null
                : courses.findByTenantIdAndId(tenantId, courseId).map(c -> c.getTitle())
                        .orElseThrow(() -> NotFoundException.of("الكورس", courseId));
        // A course certificate says the student finished that course: never for one they never joined.
        // A request still waiting for payment is not joining; a subscription that ended after the course was finished is.
        if (courseId != null && enrollments != null && enrollments.findByTenantIdAndStudentIdAndCourseId(tenantId, studentId, courseId)
                .filter(e -> !com.manarah.enrollment.CourseRequests.WAITING.equals(e.getStatus())).isEmpty())
            throw new com.manarah.common.exception.ApiExceptions.BadRequestException("الطالب مش مشترك في الكورس ده — اختار كورس من كورساته أو اعمل شهادة عامة");

        String mark = grade == null || grade.isBlank() ? null : grade.trim();
        if (courseId != null && certificates.findByTenantIdAndStudentId(tenantId, studentId).stream()
                .anyMatch(x -> courseId.equals(x.getCourseId()) && java.util.Objects.equals(mark, x.getGrade())))
            throw new com.manarah.common.exception.ApiExceptions.ConflictException("الطالب معاه الشهادة دي بالفعل — هتلاقيها في قايمة شهاداته");
        Certificate cert = new Certificate();
        cert.setTenantId(tenantId);
        cert.setStudentId(studentId);
        cert.setCourseId(courseId);
        cert.setGrade(mark);
        // Placeholder for the initial insert; the real serial is derived from the DB-assigned id
        // right after, which is race-free by construction — see the comment below.
        cert.setSerial("PENDING-" + java.util.UUID.randomUUID());
        cert.setVerifyCode(generateVerifyCode());
        certificates.save(cert);

        // Now that the row has a real auto-increment id, derive the serial from it instead of
        // count()+1: two concurrent issuances can never be assigned the same id, so this needs
        // no locking or retry, unlike a count-based sequence would.
        cert.setSerial("MNR-%d-T%d-%06d".formatted(Instant.now().atZone(java.time.ZoneId.of("Africa/Cairo")).getYear(), tenantId, cert.getId()));
        certificates.save(cert);

        return new CertificateView(cert.getId(), studentId, student.getFullName(), courseId, courseTitle,
                grade, cert.getSerial(), cert.getVerifyCode(), cert.getIssuedAt(), issuer(tenantId));
    }

    public List<CertificateView> forStudent(Long studentId) {
        Long tenantId = TenantContext.require();
        return certificates.findByTenantIdAndStudentId(tenantId, studentId).stream()
                .map(this::toView).toList();
    }

    /** Public lookup by the code embedded in the certificate's QR — no tenant/auth required. */
    public VerifyResult verify(String code) {
        return certificates.findByVerifyCode(code == null ? "" : code.trim().toUpperCase())
                .map(c -> {
                    String name = students.findById(c.getStudentId()).map(s -> s.getFullName()).orElse("—");
                    String title = c.getCourseId() == null ? null
                            : courses.findById(c.getCourseId()).map(cc -> cc.getTitle()).orElse(null);
                    return new VerifyResult(true, name, title, c.getGrade(), c.getIssuedAt(), c.getSerial(), issuer(c.getTenantId()));
                })
                .orElse(new VerifyResult(false, null, null, null, null, null, null));
    }

    private CertificateView toView(Certificate c) {
        String name = students.findById(c.getStudentId()).map(s -> s.getFullName()).orElse("—");
        String title = c.getCourseId() == null ? null : courses.findById(c.getCourseId()).map(cc -> cc.getTitle()).orElse(null);
        return new CertificateView(c.getId(), c.getStudentId(), name, c.getCourseId(), title,
                c.getGrade(), c.getSerial(), c.getVerifyCode(), c.getIssuedAt(), issuer(c.getTenantId()));
    }

    /** Whose name stands on the certificate: the teacher's academy, or the school. */
    private String issuer(Long tenantId) { return institutions.nameOf(tenantId).orElse(null); }

    /** Random over 32^10 codes and unique in the database. Asked before inserting: a failed insert would end the transaction. */
    private String generateVerifyCode() {
        String code;
        do {
            StringBuilder sb = new StringBuilder(10);
            for (int i = 0; i < 10; i++) sb.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
            code = sb.toString();
        } while (certificates.findByVerifyCode(code).isPresent());
        return code;
    }
}
