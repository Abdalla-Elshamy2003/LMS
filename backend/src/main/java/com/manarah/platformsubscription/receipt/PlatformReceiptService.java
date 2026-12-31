package com.manarah.platformsubscription.receipt;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.PlatformTransactionManager;

@Service
public final class PlatformReceiptService {
    private final PlatformApplicationAccessService access;
    private final PlatformReceiptRepository repository;
    private final PlatformReceiptFingerprint fingerprints;
    private final PlatformReceiptValidator validator;
    private final PlatformReceiptReadiness readiness;
    private final TransactionTemplate tx;
    public PlatformReceiptService(PlatformApplicationAccessService access, PlatformReceiptRepository repository,
            PlatformReceiptFingerprint fingerprints, PlatformReceiptValidator validator, PlatformReceiptReadiness readiness, PlatformTransactionManager manager) {
        this.access = access; this.repository = repository; this.fingerprints = fingerprints; this.validator = validator; this.readiness = readiness;
        tx = new TransactionTemplate(manager); tx.setTimeout(10);
    }
    public String submit(PlatformApplicationAccess credential, String key, PlatformReceiptMultipartReader.Parts parts) {
        var a = access.revalidate(credential, repository.now());
        String keyHash = fingerprints.keyHash(key);
        var payload = validator.metadata(parts);
        String fingerprint = fingerprints.fingerprint(a.applicationId, repository.invoice(a.applicationId), payload);
        String previous = repository.replay(a, keyHash, fingerprint);
        if (previous != null) { access.revalidate(a, repository.now()); return previous; }
        readiness.requireNewAcceptance();
        String type = validator.image(payload.image());
        return tx.execute(status -> {
            var current = access.revalidate(a, repository.now());
            return repository.accept(current, keyHash, fingerprint, payload, type);
        });
    }
}
