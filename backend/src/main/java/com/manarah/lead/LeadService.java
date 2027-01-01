package com.manarah.lead;

import com.manarah.academy.HeadOffice;
import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.tenant.TenantContext;
import com.manarah.common.util.Phones;
import com.manarah.identity.domain.Role;
import com.manarah.identity.repo.UserRepository;
import com.manarah.lead.LeadDtos.ContactRequest;
import com.manarah.lead.LeadDtos.LeadView;
import com.manarah.lead.domain.ContactLead;
import com.manarah.lead.repo.ContactLeadRepository;
import com.manarah.notification.NotificationDtos.NotifyCommand;
import com.manarah.notification.NotificationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

/** Contact-form messages: saved with head office, whose administrators are told at once. */
@Service
public class LeadService {
    private final ContactLeadRepository leads;
    private final HeadOffice headOffice;
    private final UserRepository users;
    private final NotificationService notifications;

    public LeadService(ContactLeadRepository leads, HeadOffice headOffice, UserRepository users, NotificationService notifications) {
        this.leads = leads; this.headOffice = headOffice; this.users = users; this.notifications = notifications;
    }

    @Transactional
    public void submit(ContactRequest req) {
        ContactLead l = new ContactLead();
        l.setFullName(required(req.fullName(), 120, "اكتب اسمك", "الاسم أطول من ١٢٠ حرف"));
        l.setEmail(email(req.email()));
        l.setPhone(Phones.optional(req.phone()));
        l.setInstitutionType(optional(req.institutionType(), 60, "نوع الجهة أطول من اللازم"));
        l.setExpectedStudents(optional(req.expectedStudents(), 60, "عدد الطلاب أطول من اللازم"));
        l.setMessage(optional(req.message(), 2000, "الرسالة أطول من ٢٠٠٠ حرف"));
        l.setTenantId(headOffice.tenantId());
        leads.save(l);
        for (Role role : List.of(Role.SUPER_ADMIN, Role.BRANCH_ADMIN))
            for (var u : users.findByTenantIdAndRole(l.getTenantId(), role))
                if ("ACTIVE".equals(u.getStatus())) notifications.notify(l.getTenantId(), new NotifyCommand(u.getId(), null,
                        "رسالة جديدة من «تواصل معنا»", l.getFullName() + " بعت رسالة، هتلاقيها في صفحة العملاء المحتملين.",
                        "LEAD", "ContactLead", l.getId(), List.of(NotificationService.IN_APP)));
    }

    public List<LeadView> list() {
        Long tenantId = TenantContext.require();
        return leads.findByTenantIdOrderByCreatedAtDesc(tenantId).stream().map(l -> new LeadView(
                l.getId(), l.getFullName(), l.getEmail(), l.getPhone(), l.getInstitutionType(),
                l.getExpectedStudents(), l.getMessage(), l.getStatus(), l.getCreatedAt())).toList();
    }

    private static String email(String raw) {
        String email = required(raw, 254, "اكتب بريدك الإلكتروني", "البريد الإلكتروني أطول من اللازم").toLowerCase(Locale.ROOT);
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$")) throw new BadRequestException("البريد الإلكتروني غير صحيح");
        return email;
    }

    private static String required(String raw, int max, String missing, String tooLong) {
        String value = optional(raw, max, tooLong);
        if (value == null) throw new BadRequestException(missing);
        return value;
    }

    private static String optional(String raw, int max, String tooLong) {
        if (raw == null || raw.isBlank()) return null;
        if (raw.trim().length() > max) throw new BadRequestException(tooLong);
        return raw.trim();
    }
}
