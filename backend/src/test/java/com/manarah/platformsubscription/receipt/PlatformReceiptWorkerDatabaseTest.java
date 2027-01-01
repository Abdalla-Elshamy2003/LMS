package com.manarah.platformsubscription.receipt;

import java.sql.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.flywaydb.core.Flyway;
import org.postgresql.ds.PGSimpleDataSource;

/** Standalone JDBC contract checks. Requires the task-created, network-isolated container.
 * No application datasource fallback, scanner, notification provider, or Spring startup. */
@org.junit.jupiter.api.Tag("isolated-container")
public final class PlatformReceiptWorkerDatabaseTest {
    private static final String URL = "jdbc:postgresql://127.0.0.1:5432/s1b1_disposable";
    private static int passed;
    private static int failed;
    private static PGSimpleDataSource source(String url,String user) {
        var source=new PGSimpleDataSource();source.setURL(url);source.setUser(user);source.setPassword("synthetic");return source;
    }
    /** Only the new disposable fixture is touched; migrations and production guards remain unchanged.
     * Retry due times are advanced as fixture setup, under the migration owner, so the test
     * exercises every real claim/finish rather than fabricating attempt counters or history. */
    private static void dueNow(Connection owner,String table,String trigger,String idColumn,UUID id) throws SQLException {
        require(value(owner,"SELECT current_database()").startsWith("fixture_"));
        owner.setAutoCommit(false);
        try {
            exec(owner,"ALTER TABLE "+table+" DISABLE TRIGGER "+trigger);
            exec(owner,"UPDATE "+table+" SET "+(idColumn.equals("receipt_id")?"due_at":"next_attempt_at")+"=clock_timestamp() WHERE "+idColumn+"='"+id+"'");
            exec(owner,"ALTER TABLE "+table+" ENABLE TRIGGER "+trigger);
            owner.commit();
        } catch(SQLException e){owner.rollback();throw e;}
        finally{owner.setAutoCommit(true);}
    }
    @Test void javaRepositoriesWorkersAndFourthAttemptCrash() throws Exception {
        Map<String,java.util.function.Supplier<Object>> properties=new HashMap<>();
        com.manarah.TestDatabase.register(properties::put,"s1b1-worker-"+UUID.randomUUID());
        String url=(String)properties.get("spring.datasource.url").get();
        var ownerSource=source(url,"s1b1_owner");
        Flyway.configure().dataSource(ownerSource).load().migrate();
        try(var owner=ownerSource.getConnection()) {
            exec(owner,"REVOKE CREATE ON SCHEMA public FROM PUBLIC");
            exec(owner,"GRANT USAGE ON SCHEMA public TO s1_receipt_intake,s1_receipt_scan_worker,s1_receipt_monitor,s1_receipt_alert_delivery");
            exec(owner,"GRANT EXECUTE ON FUNCTION s1_accept_receipt(BIGINT,TEXT,TIMESTAMPTZ,BYTEA,BYTEA,BYTEA,BYTEA,BYTEA,TEXT,NUMERIC,TEXT,TEXT,TIMESTAMPTZ,TEXT),s1_receipt_replay(BIGINT,TEXT,BYTEA,BYTEA,TIMESTAMPTZ) TO s1_receipt_intake");
            exec(owner,"GRANT EXECUTE ON FUNCTION s1w_scan_claim(UUID,TEXT,INTEGER,INTEGER),s1w_scan_evidence(UUID,UUID,BIGINT),s1w_scan_heartbeat(UUID,UUID,BIGINT,INTEGER),s1w_scan_finish(UUID,UUID,BIGINT,TEXT,BYTEA,BYTEA,TEXT,TEXT,UUID),s1w_scan_recover(INTEGER),s1w_worker_heartbeat(TEXT,UUID) TO s1_receipt_scan_worker");
            exec(owner,"GRANT EXECUTE ON FUNCTION s1w_delivery_claim(UUID,INTEGER),s1w_delivery_heartbeat(UUID,UUID,BIGINT,INTEGER),s1w_delivery_finish(UUID,UUID,BIGINT,TEXT,JSONB),s1w_delivery_recover(),s1w_worker_heartbeat(TEXT,UUID) TO s1_receipt_alert_delivery");
            exec(owner,"GRANT EXECUTE ON FUNCTION s1w_alert_due(INTEGER),s1w_scanner_observe(TEXT,BOOLEAN,UUID,BYTEA),s1w_worker_heartbeat(TEXT,UUID) TO s1_receipt_monitor");
            String ref="SUB-"+UUID.randomUUID().toString().replace("-","").toUpperCase();
            String plan=value(owner,"INSERT INTO platform_plans(code,name,price,currency) VALUES ('"+ref+"','Synthetic',125,'EGP') RETURNING id");
            String app=value(owner,"INSERT INTO platform_applications(public_ref,idempotency_key_hash,request_fingerprint,account_type,full_name,email,phone,institution_name,plan_id,plan_code,plan_name,plan_price,plan_currency,submitted_at) VALUES ('"+ref+"',md5('"+ref+"'),md5('"+ref+"'),'TEACHER','Synthetic','synthetic@example.test','000','Synthetic',"+plan+",'TEST','Test',125,'EGP',now()) RETURNING id");
            exec(owner,"INSERT INTO platform_application_invoices(application_id,amount,currency,issued_at,expires_at) VALUES ("+app+",125,'EGP',now(),now()+interval '1 day')");
            var scanSource=source(url,"s1b1_scan");var deliverySource=source(url,"s1b1_delivery");
            var scan=new PlatformReceiptScanRepository(scanSource);var delivery=new PlatformReceiptOutboxRepository(deliverySource);
            var monitor=new PlatformReceiptMonitor(source(url,"s1b1_monitor"),UUID.randomUUID(),(s,r,e,d)->true);
            UUID outage=monitor.observe("synthetic",false,null,new byte[32]);
            UUID receipt;
            try(var intake=source(url,"s1b1_intake").getConnection()) {
                receipt=UUID.fromString(value(intake,"SELECT (s1_accept_receipt("+app+",'"+ref+"',now()+interval '10 minutes',sha256('key'::bytea),sha256('fp'::bytea),'x'::bytea,'{}'::bytea,sha256('x'::bytea),'image/png',125,'EGP',NULL,NULL,NULL)::jsonb)->>'receiptId'"));
            }
            String firstFailure=null;
            PlatformReceiptWorkerDtos.ScanClaim prior=null;
            for(int attempt=1;attempt<=3;attempt++) {
                PlatformReceiptWorkerDtos.ScanClaim claim;
                if(attempt==1) {
                    try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
                        var start=new java.util.concurrent.CountDownLatch(1);
                        var a=pool.submit(()->{start.await();return scan.claim(UUID.randomUUID(),"synthetic");});
                        var b=pool.submit(()->{start.await();return scan.claim(UUID.randomUUID(),"synthetic");});
                        start.countDown();var left=a.get(10,java.util.concurrent.TimeUnit.SECONDS);var right=b.get(10,java.util.concurrent.TimeUnit.SECONDS);
                        require((left==null)!=(right==null));claim=left==null?right:left;
                    }
                } else claim=scan.claim(UUID.randomUUID(),"synthetic");
                require(claim.attempt()==attempt);
                require(claim.generation()==attempt);require(scan.claim(UUID.randomUUID(),"synthetic")==null);
                if(prior!=null) {
                    try{scan.evidence(prior);throw new AssertionError("Stale evidence authorized");}
                    catch(PlatformReceiptWorkerDtos.OwnershipLost expected){}
                }
                scan.heartbeat(claim);require(scan.evidence(claim).bytes()[0]=='x');
                scan.finish(claim,PlatformReceiptScanner.Outcome.TRANSIENT_FAILURE,new byte[32],null,null,null,outage);
                String started=value(owner,"SELECT failure_started_at::text FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'");
                if(firstFailure==null)firstFailure=started;else require(firstFailure.equals(started));
                require(scan.claim(UUID.randomUUID(),"synthetic")==null);
                dueNow(owner,"platform_payment_receipt_scan_jobs","trg_s1_scan_foundation","receipt_id",receipt);
                prior=claim;
            }
            var fourth=scan.claim(UUID.randomUUID(),"synthetic");require(fourth.attempt()==4);
            // An independent historical outage produces a delivery obligation while the
            // fourth scan claim is abandoned; both leases expire against real DB time.
            exec(owner,"INSERT INTO platform_receipt_failure_episodes(scope,scanner_identity,failure_started_at,last_failed_at,failure_class) VALUES ('SCANNER','historical',clock_timestamp()-interval '2 hours',clock_timestamp(),'SCANNER_UNAVAILABLE')");
            require(monitor.runOnce()==1);require(monitor.runOnce()==0);
            var abandoned=delivery.claim(UUID.randomUUID());require(abandoned!=null);
            Thread.sleep(30_200);
            try{scan.heartbeat(fourth);throw new AssertionError("Expired heartbeat authorized");}
            catch(PlatformReceiptWorkerDtos.OwnershipLost expected){}
            require(scan.recover()==1);require(scan.claim(UUID.randomUUID(),"synthetic")==null);
            require("4".equals(value(owner,"SELECT attempt_count FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));
            require("SCAN_FAILED".equals(value(owner,"SELECT security_status FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));
            require(firstFailure.equals(value(owner,"SELECT failure_started_at::text FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));
            require("8".equals(value(owner,"SELECT count(*) FROM platform_payment_receipt_events WHERE receipt_id='"+receipt+"' AND attempt_phase IS NOT NULL")));
            require("1".equals(value(owner,"SELECT count(*) FROM platform_payment_receipt_security_outbox WHERE receipt_id='"+receipt+"' AND escalation_stage='RETRY_EXHAUSTED'")));
            delivery.recover();
            try{delivery.finish(abandoned,PlatformReceiptAlertSink.Result.DELIVERED);throw new AssertionError("Stale delivery authorized");}
            catch(PlatformReceiptWorkerDtos.OwnershipLost expected){}
            dueNow(owner,"platform_payment_receipt_security_outbox","trg_s1_outbox_foundation","id",abandoned.id());
            var retry=delivery.claim(UUID.randomUUID());require(retry!=null);
            delivery.finish(retry,PlatformReceiptAlertSink.Result.TRANSIENT_FAILURE);
            dueNow(owner,"platform_payment_receipt_security_outbox","trg_s1_outbox_foundation","id",retry.id());
            var sent=new ArrayList<UUID>();
            try(var worker=new PlatformReceiptOutboxWorker(delivery,(id,payload)->{sent.add(id);return PlatformReceiptAlertSink.Result.DELIVERED;},UUID.randomUUID(),java.time.Duration.ofSeconds(1),java.time.Duration.ofMillis(100))) {
                require(worker.runOnce()==PlatformReceiptWorkerDtos.Run.COMPLETED);
            }
            require(sent.size()==1);
            UUID untrusted;
            try(var intake=source(url,"s1b1_intake").getConnection()) {
                untrusted=UUID.fromString(value(intake,"SELECT (s1_accept_receipt("+app+",'"+ref+"',now()+interval '10 minutes',sha256('key2'::bytea),sha256('fp2'::bytea),'x'::bytea,'{}'::bytea,sha256('x'::bytea),'image/png',125,'EGP',NULL,NULL,NULL)::jsonb)->>'receiptId'"));
            }
            try(var worker=new PlatformReceiptScanWorker(scan,q->new PlatformReceiptScanner.Result(PlatformReceiptScanner.Outcome.CLEAN,q.attemptId(),q.expectedSha256(),"synthetic","e","s"),
                new PlatformReceiptScanPolicy(),"synthetic",UUID.randomUUID(),java.time.Duration.ofSeconds(1),java.time.Duration.ofMillis(100))) {
                require(worker.runOnce(outage)==PlatformReceiptWorkerDtos.Run.COMPLETED);
            }
            require("SCAN_FAILED".equals(value(owner,"SELECT security_status FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+untrusted+"'")));
            monitor.observe("synthetic",true,outage,new byte[32]);
            require("2".equals(value(owner,"SELECT count(*) FROM platform_receipt_failure_episodes WHERE scope='RECEIPT' AND recovered_at IS NULL")));
            try(var runtime=scanSource.getConnection()) {
                denied(runtime,"SELECT original_image FROM platform_payment_receipts","42501");
                denied(runtime,"UPDATE platform_payment_receipt_scan_jobs SET security_status='CLEAN'","42501");
            }
            require("UNPAID".equals(value(owner,"SELECT status FROM platform_application_invoices WHERE application_id="+app)));
        }
    }
    interface Check { void run() throws Exception; }
    static Connection connect(String role) throws SQLException {
        if (!"manarah-s1b1-6edd0bb6".equals(System.getenv("S1B1_ISOLATED_TASK")))
            throw new IllegalStateException("Explicit disposable container namespace required");
        return DriverManager.getConnection(URL,"s1b1_"+role,"");
    }
    static String value(Connection c,String sql) throws SQLException {
        try(var s=c.createStatement();var r=s.executeQuery(sql)) { return r.next()?r.getString(1):null; }
    }
    static void exec(Connection c,String sql) throws SQLException { try(var s=c.createStatement()){s.execute(sql);} }
    static void require(boolean condition) { if(!condition) throw new AssertionError("Contract assertion failed"); }
    static void denied(Connection c,String sql,String state) throws SQLException {
        try {exec(c,sql);} catch(SQLException e) {require(state.equals(e.getSQLState())); return;}
        throw new AssertionError("Operation unexpectedly authorized");
    }
    static void check(String name,Check check) {
        try {check.run();passed++;System.out.println("PASS "+name);}
        catch(Exception|AssertionError e){failed++;System.out.println("FAIL "+name+": "+e);}
    }
    static String receipt() throws SQLException {
        String ref="SUB-"+UUID.randomUUID().toString().replace("-","").toUpperCase();
        long app;
        try(var c=connect("owner")) {
            String plan=value(c,"INSERT INTO platform_plans(code,name,price,currency) VALUES ('"+ref+"','Synthetic',125,'EGP') RETURNING id");
            app=Long.parseLong(value(c,"INSERT INTO platform_applications(public_ref,idempotency_key_hash,request_fingerprint,account_type,full_name,email,phone,institution_name,plan_id,plan_code,plan_name,plan_price,plan_currency,submitted_at) VALUES ('"+ref+"',md5('"+ref+"'),md5('"+ref+"'),'TEACHER','Synthetic','synthetic@example.test','000','Synthetic',"+plan+",'TEST','Test',125,'EGP',now()) RETURNING id"));
            exec(c,"INSERT INTO platform_application_invoices(application_id,amount,currency,issued_at,expires_at) VALUES ("+app+",125,'EGP',now(),now()+interval '1 day')");
        }
        try(var c=connect("intake")) {
            return value(c,"SELECT (s1_accept_receipt("+app+",'"+ref+"',now()+interval '10 minutes',sha256('key'::bytea),sha256('fp'::bytea),'x'::bytea,'{}'::bytea,sha256('x'::bytea),'image/png',125,'EGP',NULL,NULL,NULL)::jsonb)->>'receiptId'");
        }
    }
    record Claim(String receipt,String worker,long generation) {}
    static Claim claim(Connection c,String scanner) throws SQLException {
        String worker=UUID.randomUUID().toString();
        try(var s=c.createStatement();var r=s.executeQuery("SELECT receipt_id,fencing_generation FROM s1w_scan_claim('"+worker+"','"+scanner+"',1,15)")) {
            return r.next()?new Claim(r.getString(1),worker,r.getLong(2)):null;
        }
    }
    static String args(Claim c) {return "'"+c.receipt+"','"+c.worker+"',"+c.generation;}
    static void finish(Connection c,Claim claim,String outcome,String outage) throws SQLException {
        exec(c,"SELECT s1w_scan_finish("+args(claim)+",'"+outcome+"',sha256('verified-test'::bytea),sha256('x'::bytea),'test-engine','test-signatures',"+(outage==null?"NULL":"'"+outage+"'")+")");
    }
    public static void main(String[] args) throws Exception {
        check("nineteen functions and fixed search paths",()->{try(var c=connect("owner")) {
            require("19".equals(value(c,"SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND starts_with(proname,'s1w_')")));
            require("0".equals(value(c,"SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND starts_with(proname,'s1w_') AND NOT ('search_path=pg_catalog, pg_temp'=ANY(proconfig))")));
            try(var s=c.createStatement();var r=s.executeQuery("SELECT oid::regprocedure,pg_get_function_result(oid) FROM pg_proc WHERE pronamespace='public'::regnamespace AND starts_with(proname,'s1w_') ORDER BY proname")) {
                while(r.next()) System.out.println("CONTRACT "+r.getString(1)+" -> "+r.getString(2));
            }
        }});
        check("role separation and protected direct access",()->{for(String role:List.of("intake","scan","monitor","delivery"))try(var c=connect(role)) {
            for(String table:List.of("platform_payment_receipts","platform_payment_receipt_scan_jobs","platform_payment_receipt_events","platform_payment_receipt_security_outbox")) {
                denied(c,"DELETE FROM "+table,"42501"); denied(c,"TRUNCATE "+table,"42501");
            }
            denied(c,"SELECT original_image FROM platform_payment_receipts","42501");
            denied(c,"SET ROLE s1b1_owner","42501");
            if(!role.equals("scan"))denied(c,"SELECT s1w_scan_claim(gen_random_uuid(),'test',1,15)","42501");
            if(!role.equals("delivery"))denied(c,"SELECT s1w_delivery_claim(gen_random_uuid(),15)","42501");
        }});
        check("intake, evidence, heartbeat, clean and immutable history",()->{
            receipt();try(var c=connect("scan");var o=connect("owner")) {
                Claim j=claim(c,"clean"); require(j!=null);
                require("78".equals(value(c,"SELECT encode(original_image,'hex') FROM s1w_scan_evidence("+args(j)+")")));
                exec(c,"SELECT s1w_scan_heartbeat("+args(j)+",15)");
                denied(c,"SELECT s1w_scan_evidence('"+j.receipt+"',gen_random_uuid(),"+j.generation+")","P0001");
                finish(c,j,"CLEAN",null);
                require("CLEAN".equals(value(o,"SELECT security_status FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+j.receipt+"'")));
                require("2".equals(value(o,"SELECT count(*) FROM platform_payment_receipt_events WHERE receipt_id='"+j.receipt+"' AND attempt_phase IS NOT NULL")));
                denied(o,"UPDATE platform_payment_receipts SET original_image='bad'::bytea WHERE id='"+j.receipt+"'","P0001");
                denied(o,"DELETE FROM platform_payment_receipt_events WHERE receipt_id='"+j.receipt+"'","P0001");
                denied(c,"SELECT s1w_scan_finish("+args(j)+",'CLEAN',sha256('proof'::bytea),sha256('x'::bytea),'e','s',NULL)","P0001");
            }
        });
        check("skip locked and rollback release",()->{
            receipt();try(var a=connect("scan");var b=connect("scan")) {
                a.setAutoCommit(false); Claim first=claim(a,"race");require(first!=null);
                require(claim(b,"race")==null);a.rollback();
                Claim second=claim(b,"race");require(second!=null && first.receipt.equals(second.receipt) && second.generation==1);
                finish(b,second,"CLEAN",null);
            }
        });
        check("independent outage and receipt incident with immediate infection alert",()->{
            String outage;try(var m=connect("monitor")){outage=value(m,"SELECT s1w_scanner_observe('incident',false,NULL,sha256('outage'::bytea))");}
            receipt();try(var c=connect("scan");var o=connect("owner");var m=connect("monitor")) {
                Claim j=claim(c,"incident");finish(c,j,"INFECTED",outage);
                require("1".equals(value(o,"SELECT count(*) FROM platform_receipt_outage_links WHERE scanner_episode_id='"+outage+"'")));
                require("1".equals(value(o,"SELECT count(*) FROM platform_payment_receipt_security_outbox WHERE receipt_id='"+j.receipt+"' AND escalation_stage='INFECTION'")));
                exec(m,"SELECT s1w_alert_due(100)");exec(m,"SELECT s1w_alert_due(100)");
                require("1".equals(value(o,"SELECT count(*) FROM platform_payment_receipt_security_outbox WHERE receipt_id='"+j.receipt+"'")));
                String start=value(o,"SELECT failure_started_at::text FROM platform_receipt_failure_episodes WHERE id='"+outage+"'");
                exec(m,"SELECT s1w_scanner_observe('incident',false,'"+outage+"',sha256('retry'::bytea))");
                require(start.equals(value(o,"SELECT failure_started_at::text FROM platform_receipt_failure_episodes WHERE id='"+outage+"'")));
                exec(m,"SELECT s1w_scanner_observe('incident',true,'"+outage+"',sha256('recovered'::bytea))");
            }
        });
        check("outbox claim, heartbeat, delivery and stale completion",()->{try(var c=connect("delivery");var o=connect("owner")) {
            String worker=UUID.randomUUID().toString();String id=value(c,"SELECT id FROM s1w_delivery_claim('"+worker+"',15)");require(id!=null);
            exec(c,"SELECT s1w_delivery_heartbeat('"+id+"','"+worker+"',1,15)");
            denied(c,"SELECT s1w_delivery_finish('"+id+"',gen_random_uuid(),1,'DELIVERED','{}')","P0001");
            exec(c,"SELECT s1w_delivery_finish('"+id+"','"+worker+"',1,'DELIVERED','{}')");
            require("DELIVERED".equals(value(o,"SELECT delivery_state FROM platform_payment_receipt_security_outbox WHERE id='"+id+"'")));
            require("2".equals(value(o,"SELECT count(*) FROM platform_receipt_delivery_attempts WHERE outbox_id='"+id+"'")));
        }});
        check("expired claim rejects evidence and result; recovery preserves failure clock",()->{
            receipt();try(var c=connect("scan");var o=connect("owner")) {
                Claim j=claim(c,"expiry");Thread.sleep(15_200);
                denied(c,"SELECT s1w_scan_evidence("+args(j)+")","P0001");
                denied(c,"SELECT s1w_scan_finish("+args(j)+",'CLEAN',sha256('p'::bytea),sha256('x'::bytea),'e','s',NULL)","P0001");
                require("1".equals(value(c,"SELECT s1w_scan_recover(100)")));
                require("READY".equals(value(o,"SELECT job_state FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+j.receipt+"'")));
                require("LEASE_EXPIRED".equals(value(o,"SELECT failure_class FROM platform_receipt_failure_episodes WHERE receipt_id='"+j.receipt+"'")));
            }
        });
        check("NOT VALID constraint gate validates resulting fixture",()->{try(var c=connect("owner")) {
            require("5".equals(value(c,"SELECT count(*) FROM pg_constraint WHERE conname IN ('fk_s1w_job_episode','ck_s1w_scan_owner','ck_s1w_scan_outcome','ck_s1w_delivery_owner','ck_s1w_delivery_result') AND NOT convalidated")));
            for(String name:List.of("fk_s1w_job_episode","ck_s1w_scan_owner","ck_s1w_scan_outcome"))exec(c,"ALTER TABLE platform_payment_receipt_scan_jobs VALIDATE CONSTRAINT "+name);
            for(String name:List.of("ck_s1w_delivery_owner","ck_s1w_delivery_result"))exec(c,"ALTER TABLE platform_payment_receipt_security_outbox VALIDATE CONSTRAINT "+name);
        }});
        System.out.println("DATABASE CHECKS: executed="+(passed+failed)+" passed="+passed+" failed="+failed+" skipped=0");
        if(failed>0)throw new AssertionError("Database contract validation failed");
    }
}
