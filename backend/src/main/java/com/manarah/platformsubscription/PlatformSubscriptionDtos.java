package com.manarah.platformsubscription;

import java.math.BigDecimal;
import java.time.Instant;

public final class PlatformSubscriptionDtos {
    private PlatformSubscriptionDtos() {}

    public record PlanView(Long id, String code, String name, BigDecimal price, String currency) {}
    public record CreatePlanRequest(String code, String name, BigDecimal price, String currency) {}
    public record AdminPlanView(Long id, String code, String name, BigDecimal price, String currency,
                                boolean published) {}
    public record SubscriptionView(Long id, String planCode, String status, Instant startsAt,
                                   Instant expiresAt, Instant graceEndsAt) {}
    public record MineView(Long tenantId, String legacyPlan, SubscriptionView subscription) {}
}
