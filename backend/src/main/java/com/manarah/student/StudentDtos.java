package com.manarah.student;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public class StudentDtos {

    public record StudentSummary(
            Long id, String code, String fullName, String grade, String gradeLevel,
            String status, String academicStatus, Double avgScore, Double attendanceRate,
            Double homeworkRate, Double overallPercent, Long branchId, String phone, String email) {
    }

    public record GuardianView(Long id, String fullName, String phone, String email, String relation, Long userId) {
    }

    public record EnrollmentView(Long id, Long courseId, String courseTitle, String status) {
    }

    public record RiskView(String level, double score, List<String> reasons, String assessedAt) {
    }

    public record StudentDetail(
            StudentSummary summary,
            String nationalId, LocalDate birthDate, String gender, String school, String notes,
            List<GuardianView> guardians,
            List<EnrollmentView> enrollments,
            RiskView risk) {
    }

    public record CreateStudentRequest(
            @NotBlank(message = "اكتب اسم الطالب") String fullName,
            @Size(max = 40, message = "الكود طويل، خليه 40 حرف بالكتير") String code,
            String nationalId,
            LocalDate birthDate,
            String gender,
            String gradeLevel,
            String grade,
            String school,
            String phone,
            Long branchId,
            String notes) {
    }

    /** A field left out (null) stays as it is; an empty one is cleared. */
    public record UpdateStudentRequest(
            String fullName, String status, String gradeLevel, String grade,
            String school, String phone, String notes, Long branchId,
            String nationalId, LocalDate birthDate, String gender) {
    }

    public record CreateGuardianRequest(
            @NotBlank(message = "اكتب اسم ولي الأمر") String fullName, String phone, String email, String relation) {
    }
}
