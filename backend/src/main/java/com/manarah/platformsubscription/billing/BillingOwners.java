package com.manarah.platformsubscription.billing;

import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import com.manarah.identity.domain.Role;
import com.manarah.identity.repo.UserRepository;
import com.manarah.notification.NotificationDtos.NotifyCommand;
import com.manarah.notification.NotificationService;
import com.manarah.security.UserPrincipal;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

/** Who rents the platform: a teacher with their own space, or a center. One tenant is one owner. */
@Component
public class BillingOwners {
    public static final String TEACHER = "TEACHER", CENTER = "CENTER_ADMIN";

    /** The two kinds of owner as one list; every billing query joins it. */
    static final String SQL = """
            (SELECT a.tenant_id, 'TEACHER' AS owner_type, a.name AS owner_name, a.teacher_id AS user_id,
                    a.manager_tenant_id, a.instapay_number AS payout_account
               FROM teacher_academies a WHERE a.archived_at IS NULL
             UNION ALL
             SELECT c.tenant_id, 'CENTER_ADMIN', c.name, c.owner_user_id, c.manager_tenant_id, NULL FROM centers c)""";

    public record Owner(long tenantId, String type, String name, Long userId, Long managerTenantId) {
        /** The same kind, in the words the plans use. */
        public String accountType() { return TEACHER.equals(type) ? "TEACHER" : "CENTER"; }
    }

    private static final RowMapper<Owner> MAPPER = (r, n) -> new Owner(r.getLong("tenant_id"), r.getString("owner_type"),
            r.getString("owner_name"), r.getObject("user_id", Long.class), r.getObject("manager_tenant_id", Long.class));

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final NotificationService notifications;

    public BillingOwners(JdbcTemplate jdbc, UserRepository users, NotificationService notifications) {
        this.jdbc = jdbc; this.users = users; this.notifications = notifications;
    }

    public Optional<Owner> find(long tenantId) {
        return jdbc.query("SELECT * FROM " + SQL + " o WHERE o.tenant_id = ?", MAPPER, tenantId).stream().findFirst();
    }

    public Owner get(long tenantId) { return find(tenantId).orElseThrow(() -> NotFoundException.of("العميل", tenantId)); }

    /** Owners who were on the platform before plans existed: no subscription was ever recorded for them. */
    public List<Owner> withoutSubscription() {
        return jdbc.query("SELECT * FROM " + SQL + " o WHERE NOT EXISTS (SELECT 1 FROM platform_subscriptions s WHERE s.tenant_id = o.tenant_id)"
                + " ORDER BY o.owner_name, o.tenant_id", MAPPER);
    }

    /** The signed-in owner. Always their own tenant: an id or an academy header in the request is never accepted. */
    public Owner require(UserPrincipal actor, boolean scoped) {
        if (actor != null && !scoped && (actor.getRole() == Role.TEACHER || actor.getRole() == Role.CENTER_ADMIN)) {
            Owner o = find(actor.getTenantId()).orElse(null);
            if (o != null && Objects.equals(o.userId(), actor.getId()) && o.type().equals(actor.getRole().name())) return o;
        }
        throw new ForbiddenException("الصفحة دي لصاحب الأكاديمية أو السنتر بس");
    }

    public void tell(Owner owner, String title, String body, String type, Long id) {
        if (owner.userId() != null) notifications.notify(owner.tenantId(),
                new NotifyCommand(owner.userId(), null, title, body, "PAYMENT", type, id, List.of("IN_APP")));
    }

    /** The platform's own administrators, who decide on payments and plans. */
    public void tellPlatform(Owner owner, String title, String body, String type, Long id) {
        if (owner.managerTenantId() == null) return;
        users.findByTenantIdAndRole(owner.managerTenantId(), Role.SUPER_ADMIN).forEach(u -> notifications.notify(owner.managerTenantId(),
                new NotifyCommand(u.getId(), null, title, body, "PAYMENT", type, id, List.of("IN_APP"))));
    }
}
