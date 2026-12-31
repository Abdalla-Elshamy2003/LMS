package com.manarah.platformsubscription;

import java.math.BigDecimal;
import java.time.Instant;

public final class PlatformSubscriptionDtos {
    private PlatformSubscriptionDtos() {}

    public record PlanView(Long id, String code, String name, BigDecimal price, String currency,
                           PlatformPlanCatalogService.Details catalogue) {
        public PlanView(Long id,String code,String name,BigDecimal price,String currency){this(id,code,name,price,currency,null);}
    }
    public record CreatePlanRequest(String code, String name, BigDecimal price, String currency,
                                    String publicKey,String pricingMode,PlatformPlanCatalogService.Terms commercialTerms) {
        public CreatePlanRequest(String code,String name,BigDecimal price,String currency){this(code,name,price,currency,null,null,null);}
    }
    public record AdminPlanView(Long id, String code, String name, BigDecimal price, String currency,
                                boolean published,PlatformPlanCatalogService.Details catalogue) {}
    public record SubscriptionView(Long id, String planCode, String status, Instant startsAt,
                                   Instant expiresAt, Instant graceEndsAt) {}
    public record MineView(Long tenantId, String legacyPlan, SubscriptionView subscription) {}
}
