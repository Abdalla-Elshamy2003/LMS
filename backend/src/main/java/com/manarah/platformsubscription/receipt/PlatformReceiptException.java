package com.manarah.platformsubscription.receipt;

public final class PlatformReceiptException extends RuntimeException {
    public final int status;
    public final String code;
    public final Integer retryAfter;
    public PlatformReceiptException(int status, String code) { this(status, code, null); }
    public PlatformReceiptException(int status, String code, Integer retryAfter) {
        super(code); this.status = status; this.code = code; this.retryAfter = retryAfter;
    }
    public static PlatformReceiptException unauthorized() { return new PlatformReceiptException(401, "APPLICATION_AUTH_REQUIRED"); }
    public static PlatformReceiptException invalid() { return new PlatformReceiptException(400, "INVALID_RECEIPT_REQUEST"); }
    public static PlatformReceiptException unavailable() { return new PlatformReceiptException(503, "RECEIPT_INTAKE_UNAVAILABLE", 30); }
    public static PlatformReceiptException tooLarge() { return new PlatformReceiptException(413, "RECEIPT_TOO_LARGE"); }
}
