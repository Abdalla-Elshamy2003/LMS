package com.manarah.platformsubscription.billing;

import com.manarah.common.util.JobLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Sends the «about to end / ended» notices. A period ends by its dates whether or not this runs. */
@Component
public class PlatformBillingJob {
    private static final Logger log = LoggerFactory.getLogger(PlatformBillingJob.class);
    private static final long LOCK_KEY = 851206L;
    private final PlatformBillingService billing;
    private final JobLock lock;

    public PlatformBillingJob(PlatformBillingService billing, JobLock lock) { this.billing = billing; this.lock = lock; }

    @Scheduled(fixedDelayString = "${manarah.platform-billing.notice-interval-ms:3600000}", initialDelay = 90000)
    public void run() {
        lock.run(LOCK_KEY, () -> {
            try {
                int sent = billing.sendNotices();
                if (sent > 0) log.info("platform_billing_notices sent={}", sent);
            } catch (RuntimeException e) {
                log.error("platform_billing_notices outcome=error cause={}", e.toString(), e);
            }
        });
    }
}
