package com.manarah.subscription;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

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
    private final JdbcTemplate jdbc;

    public PlanExpiryJob(PlanAccess access, JdbcTemplate jdbc) { this.access = access; this.jdbc = jdbc; }

    /** The lock belongs to the transaction, so it is released with it whatever happens, on whichever connection. */
    @Transactional
    @Scheduled(fixedDelayString = "${manarah.subscriptions.expiry-interval-ms:600000}", initialDelay = 60000)
    public void run() {
        if (!Boolean.TRUE.equals(jdbc.queryForObject("SELECT pg_try_advisory_xact_lock(?)", Boolean.class, LOCK_KEY))) return;
        Instant now = Instant.now();
        int ended = access.expire(now), reminded = access.remind(now);
        if (ended + reminded > 0) log.info("plan_expiry ended={} reminded={}", ended, reminded);
    }
}
