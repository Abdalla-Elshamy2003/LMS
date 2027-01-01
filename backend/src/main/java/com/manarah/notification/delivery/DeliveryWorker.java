package com.manarah.notification.delivery;

import com.manarah.notification.channel.ExternalMessageSender;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Sends queued messages after the transaction that raised them committed. Each channel has its own thread, so a slow
 * provider holds neither a request, a database transaction, the shared scheduler, nor another channel.
 */
@Component
public class DeliveryWorker {
    private static final Logger log = LoggerFactory.getLogger(DeliveryWorker.class);

    /** Published inside the transaction that queued something. */
    public record Queued() {}

    private final DeliveryStore store;
    private final List<Lane> lanes;
    private volatile boolean stopping;

    public DeliveryWorker(DeliveryStore store, List<ExternalMessageSender> senders) {
        this.store = store;
        this.lanes = senders.stream().map(Lane::new).toList();
    }

    @TransactionalEventListener(fallbackExecution = true)
    public void onQueued(Queued event) { lanes.forEach(Lane::wake); }

    /** Picks up retries, and anything left by a restart. */
    @Scheduled(fixedDelayString = "${manarah.notifications.retry-interval-ms:30000}", initialDelay = 30000)
    public void tick() {
        store.failInterrupted();
        lanes.forEach(Lane::wake);
    }

    @PreDestroy
    void stop() throws InterruptedException {
        stopping = true;
        for (Lane lane : lanes) lane.thread.shutdown();
        for (Lane lane : lanes) lane.thread.awaitTermination(5, TimeUnit.SECONDS);
    }

    private final class Lane {
        private final ExternalMessageSender sender;
        private final ExecutorService thread;
        /** At most one drain waits behind the running one, however many messages are queued. */
        private final AtomicBoolean waiting = new AtomicBoolean();

        Lane(ExternalMessageSender sender) {
            this.sender = sender;
            this.thread = Executors.newSingleThreadExecutor(r -> {
                var t = new Thread(r, "deliver-" + sender.channel().toLowerCase(java.util.Locale.ROOT));
                t.setDaemon(true);
                return t;
            });
        }

        void wake() {
            if (!sender.isDeliverable() || stopping || !waiting.compareAndSet(false, true)) return;
            try { thread.execute(this::drain); } catch (RejectedExecutionException e) { waiting.set(false); }
        }

        private void drain() {
            waiting.set(false);
            try {
                while (!stopping) {
                    var job = store.claim(sender.channel()).orElse(null);
                    if (job == null) return;
                    if (send(job)) store.sent(job); else store.refused(job);
                }
            } catch (RuntimeException e) {
                log.warn("delivery channel={} outcome=error cause={}", sender.channel(), e.getClass().getSimpleName());
            }
        }

        private boolean send(DeliveryStore.Job job) {
            try {
                return sender.send(job.address(), job.title(), job.body());
            } catch (RuntimeException e) {
                log.warn("delivery channel={} id={} outcome=error cause={}", sender.channel(), job.id(), e.getClass().getSimpleName());
                return false;
            }
        }
    }
}
