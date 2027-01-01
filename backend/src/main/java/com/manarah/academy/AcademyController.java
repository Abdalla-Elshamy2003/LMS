package com.manarah.academy;

import com.manarah.security.UserPrincipal;
import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.course.repo.CourseRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@RestController @RequestMapping("/api")
public class AcademyController {
    private final AcademyService service;
    private final TeacherAcademyRepository academies;
    private final CourseRepository courses;
    private final com.manarah.student.repo.StudentRepository students;
    private final BundleService bundles;
    private final com.manarah.subscription.SubscriptionPlanRepository plans;
    private final BlockService blocks;
    private final com.manarah.media.MediaContent media;
    private final PublicDirectory directory;
    public AcademyController(AcademyService service, TeacherAcademyRepository academies, CourseRepository courses,
                             com.manarah.student.repo.StudentRepository students, BundleService bundles,
                             com.manarah.subscription.SubscriptionPlanRepository plans, BlockService blocks, com.manarah.media.MediaContent media,
                             PublicDirectory directory) {
        this.service = service; this.academies = academies; this.courses = courses; this.students = students; this.bundles = bundles;
        this.plans = plans; this.blocks = blocks;
        this.media = media; this.directory = directory;
    }

    /** Public home page payload: platform-wide numbers, the teacher cards and the teacher packages. */
    @GetMapping("/public/home")
    public Object home() {
        var pages = directory.pages();
        // A student with several teachers is one student, not one per teacher.
        var tenantIds = pages.stream().map(p -> p.card().getTenantId()).toList();
        long studentCount = tenantIds.isEmpty() ? 0 : students.countPeople(tenantIds) + students.countByTenantIdInAndUserIdIsNull(tenantIds);
        long courseCount = pages.stream().mapToLong(p -> p.courses().size()).sum();
        return Map.of("stats", Map.of("teachers", pages.size(), "courses", courseCount, "students", studentCount),
                "teachers", cards(pages), "bundles", bundles.publicCards());
    }
    @GetMapping("/academies") @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER','TEACHER','ASSISTANT')")
    public Object list(@AuthenticationPrincipal UserPrincipal actor) { return service.list(actor); }
    @GetMapping("/academy-context")
    public Object context(@AuthenticationPrincipal UserPrincipal actor) {
        return academies.findByTenantId(actor.getTenantId()).map(a -> Map.<String,Object>of("id", a.getId(), "name", a.getName(), "slug", a.getSlug(), "teacherId", a.getTeacherId())).orElse(Map.of());
    }
    @PostMapping("/academies") @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public Object create(@AuthenticationPrincipal UserPrincipal actor, @RequestBody AcademyService.CreateAcademy req) { return service.create(actor, req); }
    @PutMapping("/academies/{id}")
    public Object save(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestBody AcademyService.Content req) { return service.save(actor, id, req); }
    public record OwnerBody(Long userId) {}

    /** Links (or unlinks, with a null userId) a school teacher account to this page. */
    @PutMapping("/academies/{id}/owner") @PreAuthorize("hasAnyRole('SUPER_ADMIN','BRANCH_ADMIN','ACADEMIC_MANAGER')")
    public Object owner(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestBody OwnerBody body) {
        return service.assignOwner(actor, id, body.userId());
    }
    @PutMapping("/academies/{id}/home")
    public void home(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) { service.home(actor, id); }
    @PutMapping("/academies/{id}/credentials")
    public void credentials(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestBody AcademyService.Credentials req) { service.teacherCredentials(actor, id, req); }
    @GetMapping("/academies/{id}/courses")
    public Object courses(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) {
        var a = service.manage(actor, id); return courses.findByTenantIdAndTeacherId(a.getTenantId(), a.getTeacherId());
    }
    @GetMapping("/academies/{id}/students")
    public Object students(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) { return service.accounts(actor, id); }
    @PostMapping("/academies/{id}/students")
    public Object createStudent(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestBody AcademyService.Account req) { return service.createStudent(actor, id, req); }
    @PutMapping("/academies/{id}/students/{studentId}")
    public void access(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @PathVariable Long studentId, @RequestBody AcademyService.Account req) { service.access(actor, id, studentId, req); }
    @DeleteMapping("/academies/{id}/students/{studentId}")
    public void removeStudent(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @PathVariable Long studentId) { service.removeStudent(actor, id, studentId); }
    // A teacher blocking one of their students in their own space, with the reason the student is shown.
    public record BlockBody(String reason) {}
    @GetMapping("/academies/{id}/blocks")
    public Object seatBlocks(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) { return blocks.seats(actor, id); }
    @PutMapping("/academies/{id}/students/{studentId}/block")
    public void blockSeat(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @PathVariable Long studentId, @RequestBody BlockBody body) {
        blocks.blockSeat(actor, id, studentId, body.reason());
    }
    @DeleteMapping("/academies/{id}/students/{studentId}/block")
    public void unblockSeat(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @PathVariable Long studentId) {
        blocks.unblockSeat(actor, id, studentId);
    }
    @GetMapping("/academies/{id}/assistants")
    public Object assistants(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id) { return service.assistants(actor, id); }
    @PostMapping("/academies/{id}/assistants")
    public Object createAssistant(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestBody AcademyService.AssistantRequest req) { return service.createAssistant(actor, id, req); }
    @PutMapping("/academies/{id}/assistants/{userId}")
    public Object updateAssistant(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @PathVariable Long userId, @RequestBody AcademyService.AssistantRequest req) { return service.updateAssistant(actor, id, userId, req); }
    @DeleteMapping("/academies/{id}/assistants/{userId}")
    public void removeAssistant(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @PathVariable Long userId) { service.removeAssistant(actor, id, userId); }
    @PostMapping("/academies/{id}/images/{slot}") @Transactional
    public Object upload(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @PathVariable String slot, @RequestParam MultipartFile file) throws Exception {
        var a = service.manage(actor, id);
        if (!Set.of("photo", "cover").contains(slot)) throw new BadRequestException("مكان الصورة غير صالح");
        String type = com.manarah.media.ImageFiles.validatedType(file);
        String data = media.storeImage(a.getTenantId(), "academy-images", file, type, true);
        if (slot.equals("photo")) { a.setPhotoData(data); a.setPhotoUrl("/api/public/academies/" + a.getSlug() + "/images/photo?v=" + System.currentTimeMillis()); }
        else a.setCoverData(data);
        academies.save(a); return Map.of("url", slot.equals("photo") ? a.getPhotoUrl() : "/api/public/academies/" + a.getSlug() + "/images/cover?v=" + System.currentTimeMillis());
    }
    /** Adds a promotional poster; reordering and removing go through the page save ({@code gallery}). */
    @PostMapping("/academies/{id}/gallery")
    public Object addGalleryImage(@AuthenticationPrincipal UserPrincipal actor, @PathVariable Long id, @RequestParam MultipartFile file) throws Exception {
        var academy = service.manage(actor, id);
        var image = new com.manarah.media.PublicImage();
        image.setContentType(com.manarah.media.ImageFiles.validatedType(file));
        image.setData(media.storeImage(academy.getTenantId(), "public-images", file, image.getContentType(), false));
        return service.addGalleryImage(actor, id, image);
    }
    @org.springframework.beans.factory.annotation.Autowired
    private AcademyAccess academyAccess;

    private TeacherAcademy published(String slug) {
        return (slug.equals("default") ? academies.findByDefaultHomeTrue() : academies.findBySlug(slug))
            .filter(TeacherAcademy::isPublished).filter(a -> !academyAccess.teacherBlocked(a))
            .orElseThrow(() -> new NotFoundException("صفحة المدرس غير متاحة"));
    }
    /** The public directory: every published teacher page, as a card. */
    @GetMapping("/public/academies")
    public Object directory() { return cards(directory.pages()); }

    private static List<Map<String, Object>> cards(List<PublicDirectory.Page> pages) {
        return pages.stream().map(p -> {
            var a = p.card();
            return Map.<String,Object>of("slug", a.getSlug(), "name", a.getName(), "tagline", Objects.toString(a.getTagline(), ""),
                    "subject", Objects.toString(a.getSubject(), ""), "headline", Objects.toString(a.getHeadline(), ""),
                    "photoUrl", Objects.toString(a.getPhotoUrl(), ""), "courseCount", p.courses().size(),
                    "grades", PublicDirectory.grades(p).toList());
        }).toList();
    }

    /** What a visitor sees of a teacher's page, without the ids and switches behind it. */
    public record PublicProfile(String slug, String name, String tagline, String headline, String description, String aboutText,
                                String subject, String subjectTheme, boolean typingEffect, String phone, String instapayNumber,
                                String vodafoneCashNumber, String paymentNote, String photoUrl, boolean demoContent) {
        static PublicProfile of(TeacherAcademy a) {
            return new PublicProfile(a.getSlug(), a.getName(), a.getTagline(), a.getHeadline(), a.getDescription(), a.getAboutText(),
                    a.getSubject(), a.getSubjectTheme(), a.isTypingEffect(), a.getPhone(), a.getInstapayNumber(),
                    a.getVodafoneCashNumber(), a.getPaymentNote(), a.getPhotoUrl(), a.isDemoContent());
        }
    }

    @GetMapping("/public/academies/{slug}")
    public Object landing(@PathVariable String slug) {
        var a = published(slug);
        return Map.of("profile", PublicProfile.of(a), "coverUrl", a.getCoverData() == null ? "" : "/api/public/academies/" + a.getSlug() + "/images/cover",
            // videos are whatever the teacher/admin saved from the academy settings page — the
            // landing page shows them in the same slider as the courses, so publishing either one
            // is enough to make it appear publicly.
            "videos", a.getVideos(),
            "gallery", a.getGallery(),
            // What the teacher charges per year and subject, for how many months — only the ones with a price set.
            "plans", plans.findByTenantId(a.getTenantId()).stream().filter(p -> p.isActive() && p.getPrice() != null)
                .map(p -> Map.<String,Object>of("id", p.getId(), "year", p.getYearLabel(), "yearKey", p.getYearKey(), "subject", p.getSubject(),
                    "price", p.getPrice(), "finalPrice", p.finalPrice(), "discountPercent", p.getDiscountPercent(), "months", p.getMonths())).toList(),
            "courses", courses.findByTenantIdAndTeacherId(a.getTenantId(), a.getTeacherId()).stream().filter(c -> "ACTIVE".equals(c.getStatus()))
                .map(c -> Map.<String,Object>of("id", c.getId(), "title", c.getTitle(), "grade", Objects.toString(c.getGradeLevel(), ""),
                    "year", Objects.toString(c.getGrade(), ""), "coverUrl", Objects.toString(c.getCoverUrl(), ""),
                    "description", Objects.toString(c.getDescription(), ""), "subject", Objects.toString(c.getSubject(), ""),
                    "price", c.getPrice(), "finalPrice", c.getFinalPrice(), "discountPercent", c.getDiscountPercent() == null ? 0 : c.getDiscountPercent())).toList());
    }
    @GetMapping("/public/academies/{slug}/images/{slot}")
    public ResponseEntity<byte[]> image(@PathVariable String slug, @PathVariable String slot) {
        var a = published(slug); String data = slot.equals("photo") ? a.getPhotoData() : slot.equals("cover") ? a.getCoverData() : null;
        if (data == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().header("X-Content-Type-Options", "nosniff").contentType(MediaType.parseMediaType(media.contentType(data)))
            .body(media.read(data));
    }
}
