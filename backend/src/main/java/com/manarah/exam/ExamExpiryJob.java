package com.manarah.exam;
import com.manarah.common.tenant.TenantContext;
import com.manarah.exam.repo.StudentExamRepository;
import com.manarah.exam.repo.ExamRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import java.time.Instant;
import java.util.List;

@Component
public class ExamExpiryJob {
    // Arbitrary fixed key identifying this job for Postgres advisory locking - only needs to be
    // unique among this app's own advisory locks, not globally.
    private static final long LOCK_KEY = 851203L;

    private final StudentExamRepository attempts;
    private final ExamRepository exams;
    private final ExamService service;
    private final JdbcTemplate jdbc;
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(ExamExpiryJob.class);
    public ExamExpiryJob(StudentExamRepository attempts, ExamRepository exams, ExamService service, JdbcTemplate jdbc) {
        this.attempts=attempts; this.exams=exams; this.service=service; this.jdbc=jdbc;
    }

    @Scheduled(fixedDelayString = "${manarah.exams.expiry-interval-ms:30000}", initialDelay = 30000)
    public void finishExpired() {
        // With more than one backend instance, every instance fires this on the same schedule -
        // an advisory lock keeps only one of them actually doing the work per cycle. The lock belongs to the
        // database session that took it, so one connection is held for the whole run: a pooled unlock on another
        // connection would leave it locked and stop this job for good.
        jdbc.execute((org.springframework.jdbc.core.ConnectionCallback<Void>) connection -> {
            if (!call(connection, "SELECT pg_try_advisory_lock(?)")) return null;
            try { doFinishExpired(); }
            finally { call(connection, "SELECT pg_advisory_unlock(?)"); }
            return null;
        });
    }

    private static boolean call(java.sql.Connection connection, String sql) throws java.sql.SQLException {
        try (var statement = connection.prepareStatement(sql)) {
            statement.setLong(1, LOCK_KEY);
            try (var row = statement.executeQuery()) { return row.next() && row.getBoolean(1); }
        }
    }

    private void doFinishExpired() {
        for (var attempt : attempts.findByStatus("IN_PROGRESS")) {
            var exam = exams.findByTenantIdAndId(attempt.getTenantId(),attempt.getExamId()).orElse(null);
            if (exam == null || attempt.getStartedAt() == null) continue;
            if (!service.isOver(exam, attempt, Instant.now())) continue;
            try { TenantContext.set(attempt.getTenantId()); service.submit(attempt.getId(),attempt.getStudentId(),new ExamDtos.SubmitRequest(List.of(),attempt.getTabSwitches())); }
            catch (Exception e) { log.warn("Exam expiry retry required for attempt {} ({})",attempt.getId(),e.getClass().getSimpleName()); }
            finally { TenantContext.clear(); }
        }
    }
}
