package com.manarah.platformsubscription.receipt;

import java.math.BigDecimal;
import java.time.Instant;

public final class PlatformReceiptDtos {
    private PlatformReceiptDtos() {}
    public record Metadata(BigDecimal declaredAmount, String declaredCurrency, String transferReference,
                           Instant transferTimestamp, String senderInformation) {}
    public record Payload(byte[] originalMetadata, byte[] image, Metadata metadata, String imageHash) {}
}
