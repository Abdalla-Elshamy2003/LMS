package com.manarah.common.util;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;

/**
 * Lets one backend instance at a time run a background job. The Postgres advisory lock belongs to a database session,
 * so one connection is held for the whole job: locking and unlocking through the pool could land on two different
 * connections, leaving the lock taken and the job skipped from then on.
 */
@Component
public class JobLock {
    private static final Logger log = LoggerFactory.getLogger(JobLock.class);
    private final DataSource dataSource;

    public JobLock(DataSource dataSource) { this.dataSource = dataSource; }

    /** Runs {@code work} if nobody else holds {@code key}; false when it was skipped. */
    public boolean run(long key, Runnable work) {
        try (Connection connection = dataSource.getConnection()) {
            if (!call(connection, "SELECT pg_try_advisory_lock(?)", key)) return false;
            try {
                work.run();
            } finally {
                unlock(connection, key);
            }
            return true;
        } catch (SQLException e) {
            log.warn("job_lock outcome=error key={} cause={}", key, e.toString());
            return false;
        }
    }

    private void unlock(Connection connection, long key) {
        try {
            call(connection, "SELECT pg_advisory_unlock(?)", key);
        } catch (SQLException e) {
            // The session is broken, and Postgres drops its locks with it.
            log.warn("job_unlock outcome=error key={} cause={}", key, e.toString());
        }
    }

    private static boolean call(Connection connection, String sql, long key) throws SQLException {
        try (var statement = connection.prepareStatement(sql)) {
            statement.setLong(1, key);
            try (var result = statement.executeQuery()) { return result.next() && result.getBoolean(1); }
        }
    }
}
