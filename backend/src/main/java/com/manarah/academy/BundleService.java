package com.manarah.academy;

import com.manarah.common.exception.ApiExceptions.*;
import com.manarah.course.repo.CourseRepository;
import com.manarah.security.UserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Teacher packages. They are managed by head-office admins (the tenant that manages the academies), and a member
 * may only link an academy that head office manages. The public side shows published packages only, and a
 * member's teacher page, videos and courses only while that academy is itself published.
 */
@Service
public class BundleService {
    private static final int MAX_MEMBERS = 12;
    private static final Pattern SLUG = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
    private static final Pattern PHOTO = Pattern.compile("^(/images/bundles/[a-z0-9._-]+\\.(jpg|jpeg|png|webp)|/api/public/images/[0-9]+|https://\\S+)$");
    /** Same rule as the academy video playlist. */
    private static final Pattern VIDEO = Pattern.compile("^(https://\\S+|/videos/[a-zA-Z0-9._-]+\\.mp4)$");

    private final TeacherBundleRepository bundles;
    private final TeacherBundleMemberRepository members;
    private final TeacherAcademyRepository academies;
    private final CourseRepository courses;
    private final com.manarah.audit.AuditService audit;
    private final BundleSubscriptionRepository subscriptions;
    private final BundleAccessCodeRepository codes;
    private final PublicDirectory directory;
    private final AcademyAccess access;

    public BundleService(TeacherBundleRepository bundles, TeacherBundleMemberRepository members, TeacherAcademyRepository academies,
                         CourseRepository courses, com.manarah.audit.AuditService audit,
                         BundleSubscriptionRepository subscriptions, BundleAccessCodeRepository codes,
                         PublicDirectory directory, AcademyAccess access) {
        this.bundles = bundles; this.members = members; this.academies = academies; this.courses = courses; this.audit = audit;
        this.subscriptions = subscriptions; this.codes = codes; this.directory = directory; this.access = access;
    }

    public record MemberRequest(Long academyId, String displayName, String subject, String photoUrl, String introVideoUrl) {}
    public record BundleRequest(String slug, String name, String tagline, String description, Boolean published,
                                Integer sortOrder, List<MemberRequest> members, java.math.BigDecimal price,
                                String instapayNumber, String vodafoneCashNumber, String paymentNote) {
        public BundleRequest(String slug, String name, String tagline, String description, Boolean published,
                             Integer sortOrder, List<MemberRequest> members) {
            this(slug, name, tagline, description, published, sortOrder, members, null, null, null, null);
        }
    }

    // ---- Public ------------------------------------------------------------------------------------------------

    /** Cards for the home page: enough to draw the package's portraits and subjects. */
    public List<Map<String, Object>> publicCards() {
        var published = bundles.findByPublishedTrueOrderBySortOrderAscIdAsc();
        if (published.isEmpty()) return List.of();
        var pages = directory.byId();
        Map<Long, List<TeacherBundleMember>> byBundle = members.findByBundleIdInOrderByPositionAsc(published.stream().map(TeacherBundle::getId).toList())
                .stream().collect(java.util.stream.Collectors.groupingBy(TeacherBundleMember::getBundleId));
        return published.stream().map(b -> {
            var team = byBundle.getOrDefault(b.getId(), List.of());
            Map<String, Object> card = new LinkedHashMap<>();
            card.put("slug", b.getSlug()); card.put("name", b.getName()); card.put("tagline", b.getTagline());
            card.put("price", b.getPrice());
            card.put("coursesValue", team.stream().map(m -> pages.get(m.getAcademyId())).filter(Objects::nonNull)
                    .flatMap(p -> p.courses().stream()).map(com.manarah.course.domain.Course::getFinalPrice).filter(Objects::nonNull)
                    .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add));
            card.put("members", team.stream().map(m -> {
                var page = pages.get(m.getAcademyId());
                return Map.<String, Object>of("name", !m.getDisplayName().isBlank() ? m.getDisplayName() : page == null ? "" : page.card().getName(),
                        "subject", m.getSubject(),
                        "photoUrl", !m.getPhotoUrl().isBlank() ? m.getPhotoUrl() : page == null ? "" : Objects.toString(page.card().getPhotoUrl(), ""));
            }).toList());
            return card;
        }).toList();
    }

    /** The package landing page: every member with their teacher page, videos and courses when they have one. */
    public Map<String, Object> publicLanding(String slug) {
        var b = bundles.findBySlug(slug).filter(TeacherBundle::isPublished)
                .orElseThrow(() -> new NotFoundException("الباقة غير متاحة"));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("slug", b.getSlug()); out.put("name", b.getName()); out.put("tagline", b.getTagline()); out.put("description", b.getDescription());
        out.put("price", b.getPrice()); out.put("coursesValue", coursesValue(b));
        // Where to pay only once there is something to pay for.
        if (b.getPrice() != null) out.put("payment", Map.of("instapayNumber", Objects.toString(b.getInstapayNumber(), ""),
                "vodafoneCashNumber", Objects.toString(b.getVodafoneCashNumber(), ""), "paymentNote", Objects.toString(b.getPaymentNote(), "")));
        out.put("members", members.findByBundleIdOrderByPositionAsc(b.getId()).stream().map(m -> {
            var a = publishedAcademy(m);
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("id", m.getId()); v.put("name", name(m, a)); v.put("subject", m.getSubject());
            v.put("photoUrl", photo(m, a)); v.put("introVideoUrl", m.getIntroVideoUrl());
            if (a == null) { v.put("teacher", null); return v; }
            var taught = courses.findByTenantIdAndTeacherId(a.getTenantId(), a.getTeacherId()).stream()
                    .filter(c -> "ACTIVE".equals(c.getStatus())).toList();
            Map<String, Object> t = new LinkedHashMap<>();
            t.put("slug", a.getSlug()); t.put("name", a.getName()); t.put("tagline", Objects.toString(a.getTagline(), ""));
            t.put("headline", Objects.toString(a.getHeadline(), "")); t.put("description", Objects.toString(a.getDescription(), ""));
            t.put("videos", a.getVideos());
            t.put("courses", taught.stream().map(c -> Map.<String, Object>of("id", c.getId(), "title", c.getTitle(),
                    "grade", Objects.toString(c.getGradeLevel(), ""), "year", Objects.toString(c.getGrade(), ""),
                    "description", Objects.toString(c.getDescription(), ""), "coverUrl", Objects.toString(c.getCoverUrl(), ""),
                    "price", c.getPrice(), "finalPrice", c.getFinalPrice())).toList());
            v.put("teacher", t);
            return v;
        }).toList());
        return out;
    }

    /** A package opens its teachers' published pages; with none, whoever pays for it would get nothing. */
    void requireOpensSomething(TeacherBundle b) {
        if (members.findByBundleIdOrderByPositionAsc(b.getId()).stream().noneMatch(m -> publishedAcademy(m) != null))
            throw new BadRequestException("الباقة لسه مفيهاش مدرس صفحته منشورة، فمش هتفتح حاجة للطالب");
    }

    /** The published member teachers' active courses, at their own prices — what the package saves the student. */
    public java.math.BigDecimal coursesValue(TeacherBundle b) {
        java.math.BigDecimal sum = java.math.BigDecimal.ZERO;
        for (var m : members.findByBundleIdOrderByPositionAsc(b.getId())) {
            var a = publishedAcademy(m);
            if (a == null) continue;
            for (var c : courses.findByTenantIdAndTeacherId(a.getTenantId(), a.getTeacherId()))
                if ("ACTIVE".equals(c.getStatus()) && c.getFinalPrice() != null) sum = sum.add(c.getFinalPrice());
        }
        return sum;
    }

    private TeacherAcademy publishedAcademy(TeacherBundleMember m) {
        return m.getAcademyId() == null ? null : academies.findById(m.getAcademyId())
                .filter(a -> a.isPublished() && !access.teacherBlocked(a)).orElse(null);
    }
    private static String name(TeacherBundleMember m, TeacherAcademy a) {
        return !m.getDisplayName().isBlank() ? m.getDisplayName() : a != null ? a.getName() : "";
    }
    private static String photo(TeacherBundleMember m, TeacherAcademy a) {
        return !m.getPhotoUrl().isBlank() ? m.getPhotoUrl() : a != null ? Objects.toString(a.getPhotoUrl(), "") : "";
    }

    // ---- Head office -------------------------------------------------------------------------------------------

    public List<Map<String, Object>> list(UserPrincipal actor) {
        requireHeadOffice(actor);
        return bundles.findByArchivedAtIsNullOrderBySortOrderAscIdAsc().stream()
                .filter(b -> b.getManagerTenantId() == null || b.getManagerTenantId().equals(actor.getTenantId()))
                .map(this::adminView).toList();
    }

    @Transactional
    public Map<String, Object> create(UserPrincipal actor, BundleRequest req) {
        requireHeadOffice(actor);
        var b = new TeacherBundle();
        b.setManagerTenantId(actor.getTenantId());
        apply(actor, b, req);
        audit.record(actor, "BUNDLE_CREATED", "TeacherBundle", b.getId(), null, b.getSlug());
        return adminView(b);
    }

    @Transactional
    public Map<String, Object> update(UserPrincipal actor, Long id, BundleRequest req) {
        var b = manage(actor, id);
        if (b.getManagerTenantId() == null) b.setManagerTenantId(actor.getTenantId());
        apply(actor, b, req);
        audit.record(actor, "BUNDLE_CHANGED", "TeacherBundle", id, null, b.getSlug());
        return adminView(b);
    }

    /** Takes the package off every screen and frees its link. {@link BundleSubscriptionService#deleteBundle} closes what it opened first. */
    void archive(UserPrincipal actor, TeacherBundle b) {
        String slug = b.getSlug();
        b.setPublished(false);
        b.setArchivedAt(java.time.Instant.now());
        b.setSlug("deleted-" + b.getId() + "-" + slug);
        bundles.save(b);
        audit.record(actor, "BUNDLE_DELETED", "TeacherBundle", b.getId(), slug, null);
    }

    public TeacherBundle manage(UserPrincipal actor, Long id) {
        requireHeadOffice(actor);
        var b = bundles.findById(id).filter(x -> x.getArchivedAt() == null).orElseThrow(() -> NotFoundException.of("الباقة", id));
        if (b.getManagerTenantId() != null && !b.getManagerTenantId().equals(actor.getTenantId()))
            throw new ForbiddenException("هذه الباقة تتبع إدارة أخرى");
        return b;
    }

    /** Packages group teacher spaces, so only the office that manages those spaces handles them — never a teacher. */
    public void requireHeadOffice(UserPrincipal actor) {
        if (!actor.isAdmin() || academies.findByTenantId(actor.getTenantId()).isPresent())
            throw new ForbiddenException("باقات المدرسين تُدار من الإدارة الرئيسية فقط");
    }

    private void apply(UserPrincipal actor, TeacherBundle b, BundleRequest req) {
        String slug = required(req.slug(), 70, "رابط الباقة").toLowerCase(Locale.ROOT);
        if (!SLUG.matcher(slug).matches()) throw new BadRequestException("استخدم حروفاً إنجليزية وأرقاماً وشرطات في رابط الباقة");
        bundles.findBySlug(slug).filter(other -> !other.getId().equals(b.getId()))
                .ifPresent(other -> { throw new ConflictException("رابط الباقة مستخدم بالفعل"); });
        b.setSlug(slug);
        b.setName(required(req.name(), 150, "اسم الباقة"));
        b.setTagline(optional(req.tagline(), 220, "السطر التعريفي"));
        b.setDescription(optional(req.description(), 1500, "وصف الباقة"));
        if (req.published() != null) b.setPublished(req.published());
        if (req.sortOrder() != null) b.setSortOrder(req.sortOrder());
        // No price means "not for sale yet"; zero would read as free, which a package never is.
        if (req.price() != null && (req.price().signum() <= 0 || req.price().compareTo(new java.math.BigDecimal("1000000")) > 0))
            throw new BadRequestException("اكتب سعر الباقة أكبر من صفر، أو سيبه فاضي لو لسه مش للبيع");
        b.setPrice(req.price());
        b.setInstapayNumber(optional(req.instapayNumber(), 40, "رقم إنستاباي"));
        b.setVodafoneCashNumber(optional(req.vodafoneCashNumber(), 40, "رقم فودافون كاش"));
        b.setPaymentNote(optional(req.paymentNote(), 500, "ملاحظة الدفع"));
        var list = req.members() == null ? List.<MemberRequest>of() : req.members();
        if (list.isEmpty()) throw new BadRequestException("أضف مدرساً واحداً على الأقل للباقة");
        if (list.size() > MAX_MEMBERS) throw new BadRequestException("الباقة تضم " + MAX_MEMBERS + " مدرساً بحد أقصى");
        var validated = new ArrayList<TeacherBundleMember>();
        var linked = new HashSet<Long>();
        for (var r : list) {
            var m = new TeacherBundleMember();
            if (r.academyId() != null) {
                var a = academies.findById(r.academyId()).filter(x -> !x.isArchived() && actor.getTenantId().equals(x.getManagerTenantId()))
                        .orElseThrow(() -> new BadRequestException("اختر مساحات مدرسين تديرها إدارتك فقط"));
                if (!linked.add(a.getId())) throw new BadRequestException("المدرس مضاف مرتين في نفس الباقة");
                m.setAcademyId(a.getId());
            }
            m.setDisplayName(optional(r.displayName(), 120, "اسم المدرس"));
            m.setSubject(required(r.subject(), 100, "مادة كل مدرس"));
            String photo = optional(r.photoUrl(), 2000, "رابط الصورة");
            if (!photo.isEmpty() && !PHOTO.matcher(photo).matches()) throw new BadRequestException("رابط صورة المدرس غير صحيح");
            m.setPhotoUrl(photo);
            String video = optional(r.introVideoUrl(), 2000, "رابط الفيديو");
            if (!video.isEmpty() && !VIDEO.matcher(video).matches()) throw new BadRequestException("استخدم رابط HTTPS لفيديو التعريف");
            m.setIntroVideoUrl(video);
            validated.add(m);
        }
        bundles.save(b);
        members.deleteByBundleId(b.getId());
        members.flush();
        for (int i = 0; i < validated.size(); i++) {
            var m = validated.get(i); m.setBundleId(b.getId()); m.setPosition(i); members.save(m);
        }
    }

    private Map<String, Object> adminView(TeacherBundle b) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("id", b.getId()); v.put("slug", b.getSlug()); v.put("name", b.getName()); v.put("tagline", b.getTagline());
        v.put("description", b.getDescription()); v.put("published", b.isPublished()); v.put("sortOrder", b.getSortOrder());
        v.put("price", b.getPrice()); v.put("coursesValue", coursesValue(b));
        v.put("instapayNumber", b.getInstapayNumber()); v.put("vodafoneCashNumber", b.getVodafoneCashNumber()); v.put("paymentNote", b.getPaymentNote());
        v.put("subscribers", subscriptions.countByBundleIdAndStatus(b.getId(), "ACTIVE"));
        v.put("unusedCodes", codes.countByBundleIdAndStatus(b.getId(), "UNUSED"));
        v.put("members", members.findByBundleIdOrderByPositionAsc(b.getId()).stream().map(m -> {
            Map<String, Object> mv = new LinkedHashMap<>();
            var page = m.getAcademyId() == null ? null : academies.findById(m.getAcademyId()).orElse(null);
            // Shown, never saved: whose page it is, and whether it opens for students now.
            mv.put("teacherName", page == null ? "" : page.getName()); mv.put("teacherPhotoUrl", page == null ? "" : Objects.toString(page.getPhotoUrl(), ""));
            mv.put("open", publishedAcademy(m) != null);
            mv.put("academyId", m.getAcademyId()); mv.put("displayName", m.getDisplayName()); mv.put("subject", m.getSubject());
            mv.put("photoUrl", m.getPhotoUrl()); mv.put("introVideoUrl", m.getIntroVideoUrl());
            return mv;
        }).toList());
        return v;
    }

    private static String required(String s, int max, String field) {
        String v = optional(s, max, field);
        if (v.isEmpty()) throw new BadRequestException("اكتب " + field);
        return v;
    }
    private static String optional(String s, int max, String field) {
        String v = s == null ? "" : s.trim();
        if (v.length() > max) throw new BadRequestException(field + " أطول من " + max + " حرف");
        return v;
    }
}
