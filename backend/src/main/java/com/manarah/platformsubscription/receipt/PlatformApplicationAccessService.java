package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.PlatformApplicationTokenService;
import org.springframework.stereotype.Service;
import java.time.Instant;

@Service
public final class PlatformApplicationAccessService {
    private final PlatformApplicationTokenService tokens;
    private final PlatformReceiptRepository repository;
    public PlatformApplicationAccessService(PlatformApplicationTokenService tokens, PlatformReceiptRepository repository) { this.tokens = tokens; this.repository = repository; }
    public PlatformApplicationAccess authorize(String token, String ref) {
        final PlatformApplicationTokenService.ReceiptScope scope;
        try {
            scope = tokens.receiptScope(token);
            if (!scope.publicRef().equals(ref)) throw PlatformReceiptException.unauthorized();
        } catch (RuntimeException e) { throw PlatformReceiptException.unauthorized(); }
        if (!repository.bound(scope.applicationId(), ref)) throw PlatformReceiptException.unauthorized();
        return new PlatformApplicationAccess(token, scope.applicationId(), ref, scope.expiresAt());
    }
    public PlatformApplicationAccess revalidate(PlatformApplicationAccess access, Instant now) {
        if (access == null) throw PlatformReceiptException.unauthorized();
        var current = authorize(access.token, access.publicRef);
        if (current.applicationId != access.applicationId || !current.expiresAt.isAfter(now)) throw PlatformReceiptException.unauthorized();
        return current;
    }
}
