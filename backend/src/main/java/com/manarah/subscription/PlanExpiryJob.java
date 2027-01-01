package com.manarah.subscription;

import com.manarah.common.util.JobLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;

/**
 * Ends subscription periods that ran out (locking the courses they opened) and reminds students a few days before.
 * Every backend instance fires on the same schedule; a Postgres advisory lock lets one of them do the work.
 */
@Component
public class PlanExpiryJob {
    private static final Logger log = LoggerFactory.getLogger(PlanExpiryJob.class);
    private static final long LOCK_KEY = 851204L;

    private final PlanAccess access;
    private final JobLock lock;

    public PlanExpiryJob(PlanAccess access, JobLock lock) { this.access = access; this.lock = lock; }

    @Scheduled(fixedDelayString = "${manarah.subscriptions.expiry-interval-ms:600000}", initialDelay = 60000)
    public void run() {
        lock.run(LOCK_KEY, this::expireAndRemind);
    }

    private void expireAndRemind() {
        try {
            Instant now = Instant.now();
            int ended = access.expire(now), reminded = access.remind(now);
            if (ended + reminded > 0) log.info("plan_expiry ended={} reminded={}", ended, reminded);
        } catch (RuntimeException e) {
            log.error("plan_expiry outcome=error cause={}", e.toString(), e);
        }
    }
}
