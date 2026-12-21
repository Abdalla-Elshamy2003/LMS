package com.manarah.platformsubscription.receipt;

import javax.sql.DataSource;
import java.sql.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;

/** Explicit worker contracts; none of these objects is a Spring bean. */
public final class PlatformReceiptWorkerDtos {
    private PlatformReceiptWorkerDtos() {}
    public enum Run { IDLE, COMPLETED, OWNERSHIP_LOST, BUSY }
    public record ScanClaim(UUID receiptId, UUID workerId, long generation, int attempt) {}
    public record Evidence(byte[] bytes, String sha256) {
        public Evidence { bytes=bytes.clone(); }
        @Override public byte[] bytes(){return bytes.clone();}
        @Override public String toString(){return "Evidence[redacted]";}
    }
    public record Alert(UUID id,UUID workerId,long generation,String payload) {
        @Override public String toString(){return "Alert[redacted]";}
    }
    public static final class OwnershipLost extends RuntimeException {
        public OwnershipLost(){super("Receipt worker ownership lost");}
    }
    public static final class PersistenceFailure extends RuntimeException {
        public PersistenceFailure(){super("Receipt worker persistence operation failed");}
    }
    interface Read<T> { T read(ResultSet result) throws SQLException; }
    static <T> T query(DataSource source,String sql,Read<T> read,Object... arguments) {
        // Fresh, short, autocommit calls only. Never join a transaction around an adapter.
        try(var connection=source.getConnection()) {
            if(!connection.getAutoCommit()) throw new PersistenceFailure();
            try(var statement=connection.prepareStatement(sql)) {
                statement.setQueryTimeout(10);
                for(int i=0;i<arguments.length;i++)statement.setObject(i+1,arguments[i]);
                try(var result=statement.executeQuery()){return read.read(result);}
            }
        } catch(SQLException e) {
            String message=e.getMessage();
            if("P0001".equals(e.getSQLState()) && message!=null && (
                message.contains("Stale or expired scan claim") || message.contains("Evidence claim expired")
                || message.contains("Invalid or expired scan heartbeat") || message.contains("Stale or expired delivery claim")
                || message.contains("Invalid delivery heartbeat") || message.contains("Stale or inconsistent delivery completion")
                || message.contains("Expired claims can only record abandonment")))throw new OwnershipLost();
            // Driver errors can contain bound evidence/payload values. Do not retain them.
            throw new PersistenceFailure();
        }
    }
    static void call(DataSource source,String sql,Object... args){query(source,sql,r->null,args);}

    /** One daemon thread, no queue; a non-cooperative adapter cannot accumulate tasks. */
    static final class BoundedCall implements AutoCloseable {
        private final ThreadPoolExecutor executor=new ThreadPoolExecutor(1,1,0,TimeUnit.SECONDS,
            new SynchronousQueue<>(),r->{var t=new Thread(r,"receipt-adapter");t.setDaemon(true);return t;});
        private final Duration timeout,heartbeat;
        BoundedCall(Duration timeout,Duration heartbeat) {
            if(timeout==null || heartbeat==null || timeout.isNegative() || timeout.isZero()
                || timeout.compareTo(Duration.ofMinutes(2))>0 || heartbeat.isNegative() || heartbeat.isZero()
                || heartbeat.compareTo(Duration.ofSeconds(5))>0)throw new IllegalArgumentException("Invalid bounded execution timing");
            this.timeout=timeout;this.heartbeat=heartbeat;
        }
        boolean busy(){return executor.isShutdown() || executor.getActiveCount()!=0;}
        <T> T invoke(Callable<T> action,Runnable renew) throws Exception {
            Future<T> future=executor.submit(action);long end=System.nanoTime()+timeout.toNanos();
            try {
                while(true) {
                    long remaining=end-System.nanoTime();if(remaining<=0)throw new TimeoutException();
                    try{return future.get(Math.min(remaining,heartbeat.toNanos()),TimeUnit.NANOSECONDS);}
                    catch(TimeoutException e){if(System.nanoTime()>=end)throw e;renew.run();}
                }
            } finally {future.cancel(true);}
        }
        @Override public void close(){executor.shutdownNow();}
    }
}
