package com.manarah.video;

import com.manarah.common.util.JobLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

/** Drops video uploads whose browser went away: the parts already sent cost storage and can never become a video. */
@Component
public class StaleUploadJob {
    private static final Logger log = LoggerFactory.getLogger(StaleUploadJob.class);
    private static final long LOCK_KEY = 851207L;
    /** Well past the six hours an upload's links live. */
    private static final Duration ABANDONED_AFTER = Duration.ofHours(48);

    private final VideoAssetRepository assets;
    private final VideoStore store;
    private final JobLock lock;

    public StaleUploadJob(VideoAssetRepository assets, VideoStore store, JobLock lock) {
        this.assets = assets; this.store = store; this.lock = lock;
    }

    @Scheduled(cron = "0 30 2 * * *", zone = "UTC")
    public void run() { lock.run(LOCK_KEY, this::dropAbandoned); }

    void dropAbandoned() {
        Instant cutoff = Instant.now().minus(ABANDONED_AFTER);
        for (VideoAsset a : assets.findByStatus(VideoAsset.UPLOADING)) {
            if (!a.getCreatedAt().isBefore(cutoff) || !store.name().equals(a.getStorage())) continue;
            try {
                store.abortUpload(a);
                a.setStatus(VideoAsset.ABORTED);
                a.setUploadId(null);
                a.setError("abandoned");
                assets.save(a);
            } catch (RuntimeException e) {
                log.warn("video_upload_cleanup outcome=failed asset={} cause={}", a.getId(), e.toString());
            }
        }
    }
}
