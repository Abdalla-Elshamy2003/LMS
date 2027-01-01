package com.manarah.platformsubscription.admin;

import com.manarah.academy.AcademyService;
import com.manarah.audit.AuditService;
import com.manarah.center.CenterAdminService;
import com.manarah.center.CenterRepository;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.notification.channel.SmtpEmailSender;
import com.manarah.platformsubscription.PlatformPlanRepository;
import com.manarah.platformsubscription.billing.BillingInput;
import com.manarah.platformsubscription.billing.BillingInput.Checked;
import com.manarah.platformsubscription.billing.BillingInput.ConfirmPayment;
import com.manarah.platformsubscription.billing.PlatformBillingService;
import com.manarah.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

/**
 * The three decisions on an application: the money arrived, open the account, or refuse. Confirming a payment opens
 * nothing by itself. Approving creates the owner's space, their sign-in and the subscription together or not at all, and
 * approving twice gives the same account back.
 */
@Service
public class PlatformApplicationReviewService {
    private static final Set<String> REASONS = Set.of("AMOUNT_MISMATCH", "TRANSFER_NOT_RECEIVED", "RECEIPT_UNCLEAR", "INCOMPLETE_DATA", "OTHER");

    private final PlatformApplicationAdminAuthorization admins;
    private final PlatformApplicationAdminReadService reads;
    private final PlatformBillingService billing;
    private final PlatformPlanRepository plans;
    private final AcademyService academies;
    private final CenterAdminService centerAdmin;
    private final CenterRepository centers;
    private final AuditService audit;
    private final SmtpEmailSender mail;
    private final JdbcTemplate jdbc;
    private final String appUrl;

    public PlatformApplicationReviewService(PlatformApplicationAdminAuthorization admins, PlatformApplicationAdminReadService reads,
                                            PlatformBillingService billing, PlatformPlanRepository plans, AcademyService academies,
                                            CenterAdminService centerAdmin, CenterRepository centers, AuditService audit, SmtpEmailSender mail,
                                            JdbcTemplate jdbc, @Value("${manarah.public-app-url:}") String appUrl) {
        this.admins = admins; this.reads = reads; this.billing = billing; this.plans = plans; this.academies = academies;
        this.centerAdmin = centerAdmin; this.centers = centers; this.audit = audit; this.mail = mail; this.jdbc = jdbc; this.appUrl = appUrl;
    }

    /** {@code slug} is the address of a teacher's page; a center has none. */
    public record Approve(String username, String password, String slug) {}
    public record Reject(String reasonCode, String customerMessage) {}

    private record Held(long id, String status, String accountType, String fullName, String email, String phone, String institutionName, long planId,
                        BigDecimal invoiceAmount, BigDecimal received, String reference, LocalDate receivedOn, String method, String notes, Instant confirmedAt) {}

    private Held hold(long id) {
        return jdbc.query("SELECT a.*, i.amount AS invoice_amount FROM platform_applications a JOIN platform_application_invoices i ON i.application_id = a.id WHERE a.id = ? FOR UPDATE OF a, i",
                (r, n) -> new Held(r.getLong("id"), r.getString("status"), r.getString("account_type"), r.getString("full_name"), r.getString("email"), r.getString("phone"),
                        r.getString("institution_name"), r.getLong("plan_id"), r.getBigDecimal("invoice_amount"), r.getBigDecimal("received_amount"), r.getString("payment_reference"),
                        r.getObject("payment_received_on", LocalDate.class), r.getString("payment_method"), r.getString("payment_notes"),
                        r.getTimestamp("payment_confirmed_at") == null ? null : r.getTimestamp("payment_confirmed_at").toInstant()), id)
                .stream().findFirst().orElseThrow(() -> NotFoundException.of("الطلب", id));
    }

    @Transactional
    public PlatformApplicationAdminDtos.Detail confirmPayment(UserPrincipal actor, boolean scoped, long id, ConfirmPayment in) {
        admins.require(actor, scoped);
        Held a = hold(id);
        if (!"SUBMITTED".equals(a.status())) throw new ConflictException("الطلب ده اتراجع قبل كده. حدّث الصفحة.");
        Checked paid = BillingInput.confirmation(in, a.invoiceAmount());
        billing.refuseUsedReference(paid.reference(), null);
        jdbc.update("UPDATE platform_applications SET status = 'PAYMENT_CONFIRMED', received_amount = ?, payment_method = ?, payment_reference = ?, payment_received_on = ?, payment_notes = ?,"
                        + " payment_confirmed_by = ?, payment_confirmed_at = now() WHERE id = ?",
                paid.amount(), paid.method(), paid.reference(), Date.valueOf(paid.receivedOn()), paid.notes(), actor.getId(), id);
        jdbc.update("UPDATE platform_application_invoices SET status = 'PAID' WHERE application_id = ?", id);
        event(id, "PAYMENT_CONFIRMED");
        audit.record(actor, "PLATFORM_APPLICATION_PAYMENT_CONFIRMED", "PlatformApplication", id, "SUBMITTED", paid.amount().toPlainString());
        return reads.detail(actor, scoped, id);
    }

    @Transactional
    public PlatformApplicationAdminDtos.Detail approve(UserPrincipal actor, boolean scoped, long id, Approve in) {
        admins.require(actor, scoped);
        Held a = hold(id);
        if ("APPROVED".equals(a.status())) return reads.detail(actor, scoped, id);
        if (!"PAYMENT_CONFIRMED".equals(a.status()))
            throw new ConflictException("SUBMITTED".equals(a.status()) ? "أكّد وصول الدفع الأول" : "الطلب ده مرفوض");
        if (in == null) throw new BadRequestException("اكتب بيانات دخول العميل");
        long tenantId = "TEACHER".equals(a.accountType())
                ? academies.create(actor, new AcademyService.CreateAcademy(cut(a.fullName()), in.slug(), in.username(), in.password())).getTenantId()
                : centers.findById(centerAdmin.create(actor, new CenterAdminService.CreateCenter(cut(a.institutionName()), in.username(), in.password(), a.phone(), null)).id())
                        .orElseThrow().getTenantId();
        var plan = plans.findById(a.planId()).orElseThrow();
        billing.activate(actor, tenantId, plan, null, a.invoiceAmount(),
                new Checked(a.received(), a.reference(), a.receivedOn(), a.method(), a.notes()), a.confirmedAt(), id);
        jdbc.update("UPDATE platform_applications SET status = 'APPROVED', provisioned_tenant_id = ?, decided_by = ?, decided_at = now() WHERE id = ?", tenantId, actor.getId(), id);
        event(id, "APPLICATION_APPROVED");
        audit.record(actor, "PLATFORM_APPLICATION_APPROVED", "PlatformApplication", id, "PAYMENT_CONFIRMED", "tenant=" + tenantId);
        // The password is never written in a message: the administrator hands it over.
        write(a.email(), "حسابك على دروس جاهز", "أهلاً " + a.fullName() + "،\n\nطلبك اتقبل وحسابك اتفتح على خطة " + plan.getName()
                + ".\nاسم المستخدم: " + in.username().trim() + (appUrl.isBlank() ? "" : "\nتسجيل الدخول: " + appUrl.replaceAll("/+$", "") + "/login")
                + "\n\nكلمة المرور هتوصلك من فريق دروس.");
        return reads.detail(actor, scoped, id);
    }

    @Transactional
    public PlatformApplicationAdminDtos.Detail reject(UserPrincipal actor, boolean scoped, long id, Reject in) {
        admins.require(actor, scoped);
        if (in == null || in.reasonCode() == null || !REASONS.contains(in.reasonCode())) throw new BadRequestException("اختار سبب الرفض");
        String message = BillingInput.optional(in.customerMessage(), 1000, "الرسالة");
        if ("OTHER".equals(in.reasonCode()) && message == null) throw new BadRequestException("اكتب للعميل سبب الرفض");
        Held a = hold(id);
        if (!List.of("SUBMITTED", "PAYMENT_CONFIRMED").contains(a.status())) throw new ConflictException("الطلب ده اتقفل قبل كده. حدّث الصفحة.");
        jdbc.update("UPDATE platform_applications SET status = 'REJECTED', reject_reason = ?, reject_message = ?, decided_by = ?, decided_at = now() WHERE id = ?",
                in.reasonCode(), message, actor.getId(), id);
        event(id, "APPLICATION_REJECTED");
        audit.record(actor, "PLATFORM_APPLICATION_REJECTED", "PlatformApplication", id, a.status(), in.reasonCode());
        write(a.email(), "بخصوص طلب اشتراكك في دروس", "أهلاً " + a.fullName() + "،\n\nللأسف ماقدرناش نقبل طلب الاشتراك."
                + (message == null ? "" : "\n\n" + message) + "\n\nلو عندك سؤال كلّم فريق دروس.");
        return reads.detail(actor, scoped, id);
    }

    private static String cut(String name) { return name.length() > 120 ? name.substring(0, 120).trim() : name; }
    private void event(long id, String type) {
        jdbc.update("INSERT INTO platform_application_events (application_id, event_type, occurred_at) VALUES (?,?,now())", id, type);
    }

    /** Sent once the decision is stored, and only where e-mail is set up: a failed message must not undo a decision. */
    private void write(String to, String subject, String body) {
        if (!mail.isDeliverable()) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() { mail.send(to, subject, body); }
        });
    }
}
