package com.manarah.certificate;

import com.manarah.certificate.CertificateService.CertificateView;
import com.manarah.certificate.CertificateService.VerifyResult;
import com.manarah.security.UserPrincipal;
import com.manarah.student.StudentAccessPolicy;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "Certificates")
public class CertificateController {

    private final CertificateService service;
    private final StudentAccessPolicy accessPolicy;

    public CertificateController(CertificateService service, StudentAccessPolicy accessPolicy) {
        this.service = service;
        this.accessPolicy = accessPolicy;
    }

    public record IssueRequest(@NotNull(message = "اختار الطالب") Long studentId, Long courseId, @Size(max = 60, message = "التقدير طويل، خليه 60 حرف بالكتير") String grade) {
    }

    @PostMapping("/api/certificates/issue")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public CertificateView issue(@Valid @RequestBody IssueRequest req) {
        return service.issue(req.studentId(), req.courseId(), req.grade());
    }

    @GetMapping("/api/certificates/student/{studentId}/courses")
    @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public List<CertificateService.CourseOption> coursesOf(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long studentId) {
        accessPolicy.assertCanView(actor, studentId);
        return service.coursesOf(studentId);
    }

    @GetMapping("/api/certificates/student/{studentId}")
    public List<CertificateView> forStudent(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long studentId) {
        accessPolicy.assertCanView(actor, studentId);
        return service.forStudent(studentId);
    }

    /** Public verification endpoint — what a QR-code scan on a printed/PDF certificate resolves to. */
    @GetMapping("/api/public/verify-certificate/{code}")
    public VerifyResult verify(@PathVariable String code) {
        return service.verify(code);
    }
}
