package com.manarah.platformsubscription.receipt;

import java.time.Instant;

/** Request-only credential; never persisted, serialized, or used as a login principal. */
public final class PlatformApplicationAccess {
    static final String ATTRIBUTE = PlatformApplicationAccess.class.getName();
    final String token;
    final long applicationId;
    final String publicRef;
    final Instant expiresAt;
    PlatformApplicationAccess(String token, long id, String ref, Instant expiry) {
        this.token = token; applicationId = id; publicRef = ref; expiresAt = expiry;
    }
    @Override public String toString() { return "ApplicationReceiptAccess[redacted]"; }
}
