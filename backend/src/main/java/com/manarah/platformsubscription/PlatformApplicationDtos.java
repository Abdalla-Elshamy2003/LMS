package com.manarah.platformsubscription;

import java.math.BigDecimal;
import java.time.Instant;

public final class PlatformApplicationDtos {
    private PlatformApplicationDtos() {}

    public record PublicPlanView(Long id, String code, String name, BigDecimal price, String currency,
                                 PlatformPlanCatalogService.Details catalogue) {}

    public record SubmitRequest(Long planId, String accountType, String fullName, String email,
                                String phone, String institutionName, String institutionType,
                                String expectedStudents, String expectedTeachers, String message) {}

    public record SubmitResponse(Long applicationId, String publicRef, String accessToken,
                                 String applicationStatus, Instant submittedAt, Long invoiceId,
                                 BigDecimal invoiceAmount, String currency, String invoiceStatus,
                                 Instant invoiceExpiresAt) {}
}
