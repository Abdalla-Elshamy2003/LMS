package com.manarah.student;

import com.manarah.risk.RiskService;
import com.manarah.student.domain.Student;
import com.manarah.student.repo.StudentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Computes the figures of students that have none yet: everyone once after an upgrade that changed the formula
 * (the migration leaves {@code metrics_at} empty), later only rows written past the application. It works in small
 * batches long after startup and sends no alerts — a changed formula is not news for a parent.
 */
@Component
public class MetricsCatchUpJob {
    private static final Logger log = LoggerFactory.getLogger(MetricsCatchUpJob.class);
    private static final long LOCK_KEY = 851252L;

    private final StudentRepository students;
    private final StudentMetricsService metrics;
    private final RiskService risk;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;

    public MetricsCatchUpJob(StudentRepository students, StudentMetricsService metrics, RiskService risk, JdbcTemplate jdbc,
                             TransactionTemplate tx) {
        this.students = students; this.metrics = metrics; this.risk = risk; this.jdbc = jdbc; this.tx = tx;
    }

    @Scheduled(fixedDelayString = "${manarah.metrics.catch-up-interval-ms:600000}", initialDelayString = "${manarah.metrics.catch-up-delay-ms:60000}")
    public void run() {
        int done = 0;
        try {
            for (int n; (n = batch()) > 0; ) done += n;
        } catch (RuntimeException e) {
            log.warn("metrics_catch_up outcome=error cause={}", e.toString());
        }
        if (done > 0) log.info("metrics_catch_up students={}", done);
    }

    /** One batch in its own transaction; the lock lives as long as it does, so two instances never do the same rows. */
    int batch() {
        Integer n = tx.execute(status -> {
            if (!Boolean.TRUE.equals(jdbc.queryForObject("SELECT pg_try_advisory_xact_lock(?)", Boolean.class, LOCK_KEY))) return 0;
            List<Student> due = students.findTop200ByMetricsAtIsNullOrderById();
            due.stream().collect(Collectors.groupingBy(Student::getTenantId)).forEach((tenantId, rows) -> {
                metrics.recompute(tenantId, rows);
                risk.restoreStanding(tenantId, rows);
            });
            return due.size();
        });
        return n == null ? 0 : n;
    }
}
