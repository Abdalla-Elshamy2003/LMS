package com.manarah.platformsubscription;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import static com.manarah.platformsubscription.PlatformApplicationDtos.*;

@Service
public class PlatformApplicationService {
    private final PlatformPlanRepository plans;
    private final PlatformApplicationRepository applications;
    private final PlatformApplicationInvoiceRepository invoices;
    private final PlatformApplicationEventRepository events;
    private final PlatformApplicationTokenService tokens;
    private final JdbcTemplate jdbc;

    public PlatformApplicationService(PlatformPlanRepository plans, PlatformApplicationRepository applications,
                                      PlatformApplicationInvoiceRepository invoices,
                                      PlatformApplicationEventRepository events,
                                      PlatformApplicationTokenService tokens, JdbcTemplate jdbc) {
        this.plans = plans;
        this.applications = applications;
        this.invoices = invoices;
        this.events = events;
        this.tokens = tokens;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<PublicPlanView> plans() {
        return plans.findByPublishedTrueOrderByIdAsc().stream()
                .map(p -> new PublicPlanView(p.getId(), p.getCode(), p.getName(), p.getPrice(), p.getCurrency(),PlatformPlanCatalogService.details(p)))
                .toList();
    }

    @Transactional
    public SubmitResponse submit(String idempotencyKey, SubmitRequest input) {
        if (idempotencyKey == null || !idempotencyKey.matches("[A-Za-z0-9._:-]{16,128}"))
            throw new BadRequestException("Valid Idempotency-Key is required");
        Normalized request = normalize(input);
        String keyHash = sha256(idempotencyKey);
        String fingerprint = fingerprint(request);
        long lock = ByteBuffer.wrap(HexFormat.of().parseHex(keyHash), 0, Long.BYTES).getLong();
        // Serialize identical keys before reading or creating. The unique index is the durable backstop.
        jdbc.execute("SELECT pg_advisory_xact_lock(" + lock + ")");
        var existing = applications.findByIdempotencyKeyHash(keyHash);
        if (existing.isPresent()) {
            PlatformApplication application = existing.get();
            if (!fingerprint.equals(application.getRequestFingerprint()))
                throw new ConflictException("Idempotency-Key already used for another application");
            PlatformApplicationInvoice invoice = invoices.findByApplicationId(application.getId())
                    .orElseThrow(() -> new IllegalStateException("Application invoice missing"));
            return response(application, invoice);
        }

        PlatformPlan plan = plans.findById(request.planId()).filter(PlatformPlan::isPublished)
                .orElseThrow(() -> NotFoundException.of("PlatformPlan", request.planId()));
        PlatformPlanCatalogService.requirePurchase(plan,request.accountType());
        if (plan.getPrice() == null || plan.getPrice().signum() < 0 || plan.getCurrency() == null)
            throw new IllegalStateException("Published platform plan is invalid");
        Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
        PlatformApplication application = new PlatformApplication();
        application.setPublicRef(publicReference());
        application.setIdempotencyKeyHash(keyHash);
        application.setRequestFingerprint(fingerprint);
        application.setAccountType(request.accountType());
        application.setFullName(request.fullName());
        application.setEmail(request.email());
        application.setPhone(request.phone());
        application.setInstitutionName(request.institutionName());
        application.setInstitutionType(request.institutionType());
        application.setExpectedStudents(request.expectedStudents());
        application.setExpectedTeachers(request.expectedTeachers());
        application.setMessage(request.message());
        application.setPlanId(plan.getId());
        application.setPlanCode(plan.getCode());
        application.setPlanName(plan.getName());
        application.setPlanPrice(plan.getPrice());
        application.setPlanCurrency(plan.getCurrency());
        application.setStatus(PlatformApplication.SUBMITTED);
        application.setSubmittedAt(now);
        application = applications.saveAndFlush(application);

        PlatformApplicationInvoice invoice = new PlatformApplicationInvoice();
        invoice.setApplicationId(application.getId());
        invoice.setAmount(plan.getPrice());
        invoice.setCurrency(plan.getCurrency());
        invoice.setStatus(PlatformApplicationInvoice.UNPAID);
        invoice.setIssuedAt(now);
        invoice.setExpiresAt(now.plus(7, ChronoUnit.DAYS));
        invoice = invoices.saveAndFlush(invoice);

        PlatformApplicationEvent event = new PlatformApplicationEvent();
        event.setApplicationId(application.getId());
        event.setEventType(PlatformApplicationEvent.APPLICATION_SUBMITTED);
        event.setOccurredAt(now);
        events.saveAndFlush(event);
        return response(application, invoice);
    }

    private SubmitResponse response(PlatformApplication application, PlatformApplicationInvoice invoice) {
        // The replay uses immutable submission data; later lifecycle changes do not rewrite the 201 result.
        return new SubmitResponse(application.getId(), application.getPublicRef(), tokens.issue(application),
                PlatformApplication.SUBMITTED, application.getSubmittedAt(), invoice.getId(), invoice.getAmount(),
                invoice.getCurrency(), PlatformApplicationInvoice.UNPAID, invoice.getExpiresAt());
    }

    private String publicReference() {
        for (int i = 0; i < 5; i++) {
            String ref = "SUB-" + UUID.randomUUID().toString().replace("-", "").toUpperCase(Locale.ROOT);
            if (!applications.existsByPublicRef(ref)) return ref;
        }
        throw new IllegalStateException("Could not generate a unique application reference");
    }

    private record Normalized(Long planId, String accountType, String fullName, String email, String phone,
                              String institutionName, String institutionType, String expectedStudents,
                              String expectedTeachers, String message) {}

    private static Normalized normalize(SubmitRequest input) {
        if (input == null || input.planId() == null || input.planId() <= 0)
            throw new BadRequestException("Published plan is required");
        String type = required(input.accountType(), 16, "Account type");
        if (!type.equals("TEACHER") && !type.equals("CENTER"))
            throw new BadRequestException("Account type must be TEACHER or CENTER");
        String fullName = required(input.fullName(), 255, "Applicant name");
        String email = required(input.email(), 255, "Email").toLowerCase(Locale.ROOT);
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) throw new BadRequestException("Invalid email");
        String phone = required(input.phone(), 40, "Phone");
        if (!phone.matches("[+0-9(). -]{7,40}")) throw new BadRequestException("Invalid phone");
        return new Normalized(input.planId(), type, fullName, email, phone,
                required(input.institutionName(), 255, "Institution name"),
                optional(input.institutionType(), 120, "Institution type"),
                optional(input.expectedStudents(), 80, "Expected students"),
                optional(input.expectedTeachers(), 80, "Expected teachers"),
                optional(input.message(), 2000, "Message"));
    }

    private static String required(String value, int max, String label) {
        String normalized = optional(value, max, label);
        if (normalized == null) throw new BadRequestException(label + " is required");
        return normalized;
    }

    private static String optional(String value, int max, String label) {
        if (value == null) return null;
        String normalized = value.trim();
        if (normalized.length() > max) throw new BadRequestException(label + " is too long");
        return normalized.isEmpty() ? null : normalized;
    }

    private static String fingerprint(Normalized request) {
        List<String> fields = new ArrayList<>();
        fields.add(String.valueOf(request.planId()));
        fields.add(request.accountType());
        fields.add(request.fullName());
        fields.add(request.email());
        fields.add(request.phone());
        fields.add(request.institutionName());
        fields.add(request.institutionType());
        fields.add(request.expectedStudents());
        fields.add(request.expectedTeachers());
        fields.add(request.message());
        StringBuilder canonical = new StringBuilder();
        for (String field : fields) {
            String value = field == null ? "" : field;
            canonical.append(value.length()).append(':').append(value);
        }
        return sha256(canonical.toString());
    }

    private static String sha256(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 unavailable", ex);
        }
    }
}
