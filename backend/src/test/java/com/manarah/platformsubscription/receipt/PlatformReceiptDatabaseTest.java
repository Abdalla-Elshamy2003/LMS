package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.*;
import java.sql.*;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;

/** Explicitly disposable public-schema fixture. Never uses application datasource defaults. */
@org.junit.jupiter.api.Tag("isolated-container")
class PlatformReceiptDatabaseTest {
    /** Offline fallback for database assertions when Maven's test runner is unavailable.
     * This does not substitute for Spring/Jetty or API-1C regression execution. */
    public static void main(String[] args) throws Exception {
        isolationAndRoles();
        var test=new PlatformReceiptDatabaseTest();
        Map<String,Checked> checks=new LinkedHashMap<>();
        checks.put("quotasReplayAndExactlyOneJob",test::quotasReplayAndExactlyOneJob);
        checks.put("credentialsOwnershipSuspensionAndExpiredInvoice",test::credentialsOwnershipSuspensionAndExpiredInvoice);
        checks.put("concurrentMatchingRequestsAndRollback",test::concurrentMatchingRequestsAndRollback);
        checks.put("concurrentDistinctRequestsCannotOverReserveQuota",test::concurrentDistinctRequestsCannotOverReserveQuota);
        checks.put("restrictedPrivilegesImmutabilityAndFencingPrerequisites",test::restrictedPrivilegesImmutabilityAndFencingPrerequisites);
        int failed=0;
        for(var check:checks.entrySet()) {
            try { check.getValue().run();System.out.println("PASS "+check.getKey()); }
            catch(Throwable e) { failed++;System.out.println("FAIL "+check.getKey());e.printStackTrace(); }
        }
        System.out.println("DATABASE CHECKS: executed="+checks.size()+" passed="+(checks.size()-failed)+" failed="+failed);
        if(failed>0) throw new AssertionError("Database validation failed");
    }
    interface Checked { void run() throws Exception; }
    static String url;
    record Fixture(long app, long invoice, String ref) {}
    @BeforeAll static void isolationAndRoles() throws Exception {
        url = System.getenv("MANARAH_TEST_PG_URL");
        if (!"jdbc:postgresql://127.0.0.1:5432/s1a_disposable".equals(url)
                || !"1".equals(System.getenv("S1A_ISOLATED_CONTAINER")))
            throw new IllegalStateException("Requires the task's isolated container network namespace");
        try (var c = owner(); var s = c.createStatement()) {
            s.execute("DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='s1a_runtime') THEN CREATE ROLE s1a_runtime LOGIN PASSWORD 's1a_runtime_synthetic' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS; END IF; END $$");
            s.execute("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
            s.execute("GRANT USAGE ON SCHEMA public TO s1a_runtime");
            s.execute("GRANT EXECUTE ON FUNCTION s1_receipt_replay(BIGINT,TEXT,BYTEA,BYTEA,TIMESTAMPTZ), s1_accept_receipt(BIGINT,TEXT,TIMESTAMPTZ,BYTEA,BYTEA,BYTEA,BYTEA,BYTEA,TEXT,NUMERIC,TEXT,TEXT,TIMESTAMPTZ,TEXT) TO s1a_runtime");
        }
    }
    static Connection owner() throws SQLException { return DriverManager.getConnection(url, "s1a_owner", "s1a_synthetic_only"); }
    static Connection runtime() throws SQLException { return DriverManager.getConnection(url, "s1a_runtime", "s1a_runtime_synthetic"); }
    static long scalar(Connection c, String sql) throws SQLException { try (var s=c.createStatement(); var r=s.executeQuery(sql)) { r.next(); return r.getLong(1); } }
    static void execute(Connection c, String sql) throws SQLException { try (var s=c.createStatement()) { s.execute(sql); } }
    static Fixture fixture(boolean expired) throws SQLException {
        String ref="SUB-"+UUID.randomUUID().toString().replace("-", "").toUpperCase();
        try (var c=owner()) {
            long plan=scalar(c,"INSERT INTO platform_plans(code,name,price,currency) VALUES ('"+ref+"','Synthetic',125,'EGP') RETURNING id");
            long app=scalar(c,"INSERT INTO platform_applications(public_ref,idempotency_key_hash,request_fingerprint,account_type,full_name,email,phone,institution_name,plan_id,plan_code,plan_name,plan_price,plan_currency,submitted_at) VALUES ('"+ref+"',md5('"+ref+"'),md5('"+ref+"'),'TEACHER','Synthetic','synthetic@example.test','000','Synthetic',"+plan+",'TEST','Test',125,'EGP',now()) RETURNING id");
            long inv=scalar(c,"INSERT INTO platform_application_invoices(application_id,amount,currency,issued_at,expires_at) VALUES ("+app+",125,'EGP',now()-interval '2 days',now()"+(expired?"-":"+")+"interval '1 day') RETURNING id");
            return new Fixture(app, inv, ref);
        }
    }
    static String accept(Connection c, Fixture f, String key, String fingerprint, int bytes, Instant expiry) throws SQLException {
        String sql="SELECT s1_accept_receipt(?,?,?,sha256(convert_to(?,'UTF8')),sha256(convert_to(?,'UTF8')),decode(repeat('00',?),'hex'),convert_to('{}','UTF8'),sha256(decode(repeat('00',?),'hex')),'image/png',125,'EGP',NULL,NULL,NULL)";
        try (var p=c.prepareStatement(sql)) {
            p.setLong(1,f.app); p.setString(2,f.ref); p.setTimestamp(3,Timestamp.from(expiry)); p.setString(4,key); p.setString(5,fingerprint); p.setInt(6,bytes); p.setInt(7,bytes);
            try(var r=p.executeQuery()) { r.next(); return r.getString(1); }
        }
    }
    static String accept(Connection c, Fixture f, String key, int bytes) throws SQLException { return accept(c,f,key,key,bytes,Instant.now().plusSeconds(600)); }
    static void sqlState(org.assertj.core.api.ThrowableAssert.ThrowingCallable action, String state) {
        assertThatThrownBy(action).isInstanceOfSatisfying(SQLException.class,e->assertThat(e.getSQLState()).isEqualTo(state));
    }
    @Test void quotasReplayAndExactlyOneJob() throws Exception {
        var f=fixture(false);
        try(var c=runtime(); var admin=owner()) {
            String first=accept(c,f,"one",3_000_000);
            assertThat(accept(c,f,"one",3_000_000)).isEqualTo(first);
            sqlState(()->accept(c,f,"one","changed",1,Instant.now().plusSeconds(600)),"SR409");
            sqlState(()->accept(c,f,"oversize",3_000_001),"23514");
            for(int n=2;n<=5;n++) accept(c,f,"key"+n,3_000_000);
            sqlState(()->accept(c,f,"six",1),"SR412");
            assertThat(scalar(admin,"SELECT accepted_image_bytes FROM platform_payment_receipt_intake_state WHERE invoice_id="+f.invoice)).isEqualTo(15_000_000);
            assertThat(scalar(admin,"SELECT accepted_count FROM platform_payment_receipt_intake_state WHERE invoice_id="+f.invoice)).isEqualTo(5);
            assertThat(scalar(admin,"SELECT count(*) FROM platform_payment_receipt_scan_jobs j JOIN platform_payment_receipts r ON r.id=j.receipt_id WHERE r.invoice_id="+f.invoice+" AND j.security_status='QUARANTINED' AND j.attempt_count=0")).isEqualTo(5);
            assertThat(scalar(admin,"SELECT count(*) FROM platform_payment_receipt_events e JOIN platform_payment_receipts r ON r.id=e.receipt_id WHERE r.invoice_id="+f.invoice+" AND e.event_type='RECEIPT_ACCEPTED'")).isEqualTo(5);
        }
    }
    @Test void credentialsOwnershipSuspensionAndExpiredInvoice() throws Exception {
        var f=fixture(false); var expired=fixture(true);
        try(var c=runtime();var admin=owner()) {
            String response=accept(c,f,"before",1);
            execute(admin,"UPDATE platform_payment_receipt_intake_state SET intake_suspended=true WHERE invoice_id="+f.invoice);
            assertThat(accept(c,f,"before",1)).isEqualTo(response);
            sqlState(()->accept(c,f,"new",1),"SR411");
            sqlState(()->accept(c,f,"before","before",1,Instant.now().minusSeconds(1)),"SR401");
            sqlState(()->accept(c,new Fixture(f.app,f.invoice,expired.ref),"before",1),"SR401");
            sqlState(()->accept(c,expired,"late",1),"SR410");
            assertThat(scalar(admin,"SELECT count(*) FROM platform_application_invoices WHERE id="+f.invoice+" AND status='UNPAID'")).isEqualTo(1);
        }
    }
    @Test void concurrentMatchingRequestsAndRollback() throws Exception {
        var f=fixture(false); var start=new CountDownLatch(1);
        try(var pool=Executors.newFixedThreadPool(4)) {
            var results=new ArrayList<Future<String>>();
            for(int n=0;n<4;n++) results.add(pool.submit(()->{start.await();try(var c=runtime()){return accept(c,f,"same",100);}}));
            start.countDown(); String expected=results.getFirst().get(15,TimeUnit.SECONDS);
            for(var result:results) assertThat(result.get(15,TimeUnit.SECONDS)).isEqualTo(expected);
        }
        try(var c=runtime();var admin=owner()) {
            c.setAutoCommit(false); accept(c,f,"rollback",100); c.rollback();
            assertThat(scalar(admin,"SELECT accepted_count FROM platform_payment_receipt_intake_state WHERE invoice_id="+f.invoice)).isEqualTo(1);
            c.setAutoCommit(true);
            // A failing AFTER INSERT trigger must roll back evidence, quota, job and audit together.
            execute(admin,"CREATE FUNCTION s1a_injected_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic failure'; END $$");
            execute(admin,"CREATE TRIGGER zz_s1a_injected_failure AFTER INSERT ON platform_payment_receipts FOR EACH ROW EXECUTE FUNCTION s1a_injected_failure()");
            try { sqlState(()->accept(c,f,"injected",100),"P0001"); }
            finally { execute(admin,"DROP TRIGGER zz_s1a_injected_failure ON platform_payment_receipts");execute(admin,"DROP FUNCTION s1a_injected_failure()"); }
            assertThat(scalar(admin,"SELECT accepted_count FROM platform_payment_receipt_intake_state WHERE invoice_id="+f.invoice)).isEqualTo(1);
        }
    }
    @Test void concurrentDistinctRequestsCannotOverReserveQuota() throws Exception {
        var f=fixture(false);var start=new CountDownLatch(1);int accepted=0,rejected=0;
        try(var pool=Executors.newFixedThreadPool(7)) {
            var results=new ArrayList<Future<String>>();
            for(int n=0;n<7;n++) { String key="distinct"+n; results.add(pool.submit(()->{
                start.await();try(var c=runtime()) { accept(c,f,key,3_000_000);return "ACCEPTED"; }
                catch(SQLException e) { return e.getSQLState(); }
            })); }
            start.countDown();
            for(var result:results) { String state=result.get(20,TimeUnit.SECONDS);if(state.equals("ACCEPTED")) accepted++;else { assertThat(state).isEqualTo("SR412");rejected++; } }
        }
        assertThat(accepted).isEqualTo(5);assertThat(rejected).isEqualTo(2);
        try(var c=owner()) { assertThat(scalar(c,"SELECT accepted_image_bytes FROM platform_payment_receipt_intake_state WHERE invoice_id="+f.invoice)).isEqualTo(15_000_000); }
    }
    @Test void restrictedPrivilegesImmutabilityAndFencingPrerequisites() throws Exception {
        var f=fixture(false);
        try(var c=runtime();var admin=owner()) {
            accept(c,f,"fence",1);
            for(String table:List.of("platform_payment_receipts","platform_payment_receipt_events","platform_payment_receipt_scan_jobs","platform_payment_receipt_intake_state","platform_payment_receipt_security_outbox")) {
                sqlState(()->execute(c,"INSERT INTO "+table+" DEFAULT VALUES"),"42501");
                sqlState(()->execute(c,"DELETE FROM "+table),"42501");
                sqlState(()->execute(c,"TRUNCATE "+table+" CASCADE"),"42501");
            }
            sqlState(()->execute(c,"SELECT original_image FROM platform_payment_receipts"),"42501");
            sqlState(()->execute(admin,"UPDATE platform_payment_receipts SET accepted_response='{}' WHERE invoice_id="+f.invoice),"P0001");
            sqlState(()->execute(admin,"DELETE FROM platform_payment_receipt_events WHERE receipt_id IN (SELECT id FROM platform_payment_receipts WHERE invoice_id="+f.invoice+")"),"P0001");
            String where=" WHERE receipt_id IN (SELECT id FROM platform_payment_receipts WHERE invoice_id="+f.invoice+")";
            execute(admin,"UPDATE platform_payment_receipt_scan_jobs SET job_state='RUNNING',owner_id=gen_random_uuid(),lease_until=now()+interval '10 minutes',attempt_count=1,fencing_generation=1"+where);
            sqlState(()->execute(admin,"UPDATE platform_payment_receipt_scan_jobs SET owner_id=gen_random_uuid(),attempt_count=2,fencing_generation=2"+where),"P0001");
            sqlState(()->execute(admin,"UPDATE platform_payment_receipt_scan_jobs SET security_status='CLEAN'"+where),"P0001");
            sqlState(()->accept(admin,f,"owner-bypass",1),"P0001");
            execute(admin,"GRANT INSERT ON platform_payment_receipts TO s1a_runtime");
            try { sqlState(()->accept(c,f,"unsafe-grant",1),"P0001"); }
            finally { execute(admin,"REVOKE INSERT ON platform_payment_receipts FROM s1a_runtime"); }
        }
    }
}
