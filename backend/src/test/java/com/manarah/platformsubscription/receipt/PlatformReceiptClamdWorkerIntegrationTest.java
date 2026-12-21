package com.manarah.platformsubscription.receipt;

import java.sql.*;
import java.time.*;
import java.util.*;
import org.flywaydb.core.Flyway;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdIntegrationFixture.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;

/** Disposable PostgreSQL acceptance helpers, invoked only by the opt-in genuine runner. */
public final class PlatformReceiptClamdWorkerIntegrationTest {
    final PlatformReceiptClamdIntegrationFixture f;
    PlatformReceiptClamdWorkerIntegrationTest(PlatformReceiptClamdIntegrationFixture f){this.f=f;}
    void initialize()throws Exception {
        try(var c=f.owner.getConnection()) {
            require("s1c_disposable".equals(value(c,"SELECT current_database()")));
            for(String capability:List.of("intake","scan_worker","monitor","alert_delivery","conclusive_authority","recovery_reviewer"))exec(c,"DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='s1_receipt_"+capability+"') THEN CREATE ROLE s1_receipt_"+capability+" NOLOGIN; END IF; END $$");
        }
        Flyway.configure().dataSource(f.owner).locations("classpath:db/migration/postgres").load().migrate();
        Map<String,Set<String>> grants=Map.of(
                "intake",Set.of("s1_accept_receipt","s1_receipt_replay"),
                "scan",Set.of("s1w_scan_claim","s1w_scan_evidence","s1w_scan_heartbeat","s1w_scan_finish","s1w_scan_recover","s1w_worker_heartbeat"),
                "monitor",Set.of("s1w_scanner_observe","s1w_alert_due","s1w_worker_heartbeat"),
                "delivery",Set.of("s1w_delivery_claim","s1w_delivery_heartbeat","s1w_delivery_finish","s1w_delivery_recover","s1w_worker_heartbeat"));
        try(var c=f.owner.getConnection()) {
            exec(c,"REVOKE CREATE ON SCHEMA public FROM PUBLIC");
            for(String role:grants.keySet()) {
                String capability=switch(role){case "scan"->"scan_worker";case "delivery"->"alert_delivery";default->role;};
                exec(c,"DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='s1c_"+role+"') THEN CREATE ROLE s1c_"+role+" LOGIN PASSWORD 's1c2-synthetic-only' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS IN ROLE s1_receipt_"+capability+"; END IF; END $$");
                exec(c,"GRANT USAGE ON SCHEMA public TO s1_receipt_"+capability);
                try(var s=c.createStatement();var r=s.executeQuery("SELECT proname,oid::regprocedure::text FROM pg_proc WHERE pronamespace='public'::regnamespace")) {
                    var exact=new ArrayList<String>();while(r.next())if(grants.get(role).contains(r.getString(1)))exact.add(r.getString(2));
                    for(String signature:exact)exec(c,"GRANT EXECUTE ON FUNCTION "+signature+" TO s1_receipt_"+capability);
                }
                try(var runtime=f.source("s1c_"+role).getConnection()) {
                    // The helper deliberately has no runtime EXECUTE grant. Exercise it
                    // through the SECURITY DEFINER capability API, preserving V45's ACL.
                    switch(role){
                        case "scan"->exec(runtime,"SELECT s1w_scan_recover(1)");
                        case "monitor"->exec(runtime,"SELECT s1w_alert_due(1)");
                        case "delivery"->exec(runtime,"SELECT s1w_delivery_recover()");
                        default->{try{exec(runtime,"SELECT s1_assert_runtime()");throw new AssertionError("Helper privilege leaked");}catch(SQLException denied){require("42501".equals(denied.getSQLState()));}}
                    }
                    require("0".equals(value(c,"SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND has_table_privilege('s1c_"+role+"',oid,'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER')")));
                    require("0".equals(value(c,"SELECT count(*) FROM pg_roles WHERE rolname='s1c_"+role+"' AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication)")));
                    System.out.println("CAPABILITY "+role+" restricted LOGIN; no helper grant; no protected direct writes");
                }
            }
        }
    }
    UUID seed(byte[] bytes)throws Exception {
        String ref="SUB-"+UUID.randomUUID().toString().replace("-","").toUpperCase();String app;
        try(var c=f.owner.getConnection()) {
            c.setAutoCommit(false);
            try {exec(c,"ALTER TABLE platform_payment_receipt_scan_jobs DISABLE TRIGGER USER");
                exec(c,"UPDATE platform_payment_receipt_scan_jobs SET due_at=clock_timestamp()+interval '1 day' WHERE job_state='READY'");
                exec(c,"ALTER TABLE platform_payment_receipt_scan_jobs ENABLE TRIGGER USER");c.commit();
            }catch(Exception e){c.rollback();throw e;}
            c.setAutoCommit(true);
            String plan=value(c,"INSERT INTO platform_plans(code,name,price,currency) VALUES ('"+ref+"','Synthetic',125,'EGP') RETURNING id");
            app=value(c,"INSERT INTO platform_applications(public_ref,idempotency_key_hash,request_fingerprint,account_type,full_name,email,phone,institution_name,plan_id,plan_code,plan_name,plan_price,plan_currency,submitted_at) VALUES ('"+ref+"',md5('"+ref+"'),md5('"+ref+"'),'TEACHER','Synthetic','synthetic@example.test','000','Synthetic',"+plan+",'TEST','Test',125,'EGP',now()) RETURNING id");
            exec(c,"INSERT INTO platform_application_invoices(application_id,amount,currency,issued_at,expires_at) VALUES ("+app+",125,'EGP',now(),now()+interval '1 day')");
        }
        try(var c=f.source("s1c_intake").getConnection()) {
            String hex=HexFormat.of().formatHex(bytes);
            return UUID.fromString(value(c,"SELECT (s1_accept_receipt("+app+",'"+ref+"',now()+interval '10 minutes',sha256('key'::bytea),sha256('fp'::bytea),decode('"+hex+"','hex'),'{}'::bytea,sha256(decode('"+hex+"','hex')),'image/png',125,'EGP',NULL,NULL,NULL)::jsonb)->>'receiptId'"));
        }
    }
    void persist(Request q,Result expected,Pair p)throws Exception {
        UUID receipt=seed(q.originalBytes());var repo=new PlatformReceiptScanRepository(f.source("s1c_scan"));
        var result=new java.util.concurrent.atomic.AtomicReference<Result>();
        try(var worker=new PlatformReceiptScanWorker(repo,request->{var r=p.scanner().scan(request);result.set(r);return r;},new PlatformReceiptScanPolicy(p.verifier()),"gateway",UUID.randomUUID(),Duration.ofSeconds(25),Duration.ofSeconds(2))) {
            require(worker.runOnce()==Run.COMPLETED);require(result.get().outcome()==expected.outcome());
        }
        try(var c=f.owner.getConnection()) {
            require(value(c,"SELECT encode(verdict_digest,'hex') FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")==null);
            require("SCAN_FAILED".equals(value(c,"SELECT security_status FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));
            require("UNKNOWN_FAILURE".equals(value(c,"SELECT details->>'outcome' FROM platform_payment_receipt_events WHERE receipt_id='"+receipt+"' AND event_type='SCAN_RESULT_VERIFIED' ORDER BY id DESC LIMIT 1")));
            System.out.println("SCAN_ONLY_REJECTED "+receipt+" genuineInput="+expected.outcome()+" persisted=UNKNOWN_FAILURE");
        }
    }
    void mutation(Pair p)throws Exception {
        UUID receipt=seed(new byte[]{1,2,3});
        try(var c=f.owner.getConnection()) {
            c.setAutoCommit(false);
            try {
                // Deliberate storage corruption, isolated to this synthetic receipt and
                // transaction under the disposable migration owner. Guards are restored.
                exec(c,"ALTER TABLE platform_payment_receipts DISABLE TRIGGER USER");
                exec(c,"UPDATE platform_payment_receipts SET original_image=decode('000203','hex') WHERE id='"+receipt+"'");
                exec(c,"ALTER TABLE platform_payment_receipts ENABLE TRIGGER USER");c.commit();
            }catch(Exception e){c.rollback();throw e;}
        }
        var repo=new PlatformReceiptScanRepository(f.source("s1c_scan"));
        try(var worker=new PlatformReceiptScanWorker(repo,p.scanner(),new PlatformReceiptScanPolicy(p.verifier()),"gateway",UUID.randomUUID(),Duration.ofSeconds(25),Duration.ofSeconds(2))){require(worker.runOnce()==Run.COMPLETED);}
        try(var c=f.owner.getConnection()){require("HALTED".equals(value(c,"SELECT job_state FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));require("INTEGRITY_FAILURE".equals(value(c,"SELECT details->>'outcome' FROM platform_payment_receipt_events WHERE receipt_id='"+receipt+"' AND event_type='SCAN_RESULT_VERIFIED' ORDER BY id DESC LIMIT 1")));}
    }
    void defaultVerifier(Pair p,boolean requireConclusive)throws Exception {
        if(requireConclusive){var q=request(new byte[]{5});var verdict=p.scanner().scan(q);require(verdict.outcome()==Outcome.CLEAN && p.verifier().verify(q,verdict));}
        UUID receipt=seed(new byte[]{5});var repo=new PlatformReceiptScanRepository(f.source("s1c_scan"));
        try(var worker=new PlatformReceiptScanWorker(repo,p.scanner(),new PlatformReceiptScanPolicy(),"gateway",UUID.randomUUID(),Duration.ofSeconds(25),Duration.ofSeconds(2))){require(worker.runOnce()==Run.COMPLETED);}
        try(var c=f.owner.getConnection()){require("SCAN_FAILED".equals(value(c,"SELECT security_status FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));require("UNKNOWN_FAILURE".equals(value(c,"SELECT details->>'outcome' FROM platform_payment_receipt_events WHERE receipt_id='"+receipt+"' AND event_type='SCAN_RESULT_VERIFIED' ORDER BY id DESC LIMIT 1")));}
    }
    void retry(Pair p)throws Exception {
        UUID receipt=seed(new byte[]{3});var repo=new PlatformReceiptScanRepository(f.source("s1c_scan"));String started=null;
        for(int attempt=1;attempt<=4;attempt++) {
            try(var worker=new PlatformReceiptScanWorker(repo,p.scanner(),new PlatformReceiptScanPolicy(p.verifier()),"gateway",UUID.randomUUID(),Duration.ofSeconds(25),Duration.ofSeconds(2))){require(worker.runOnce()==Run.COMPLETED);}
            try(var c=f.owner.getConnection()) {
                String current=value(c,"SELECT failure_started_at::text FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'");
                if(started==null)started=current;require(started.equals(current));
                require(Integer.toString(attempt).equals(value(c,"SELECT attempt_count::text FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));
                if(attempt<4) {
                    double due=Double.parseDouble(value(c,"SELECT extract(epoch from due_at-clock_timestamp()) FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'"));
                    int seconds=new int[]{60,300,900}[attempt-1];require(due>seconds-5 && due<=seconds+1);
                    // Advance only this fixture job's due time, never database/system clocks.
                    c.setAutoCommit(false);try{exec(c,"ALTER TABLE platform_payment_receipt_scan_jobs DISABLE TRIGGER USER");exec(c,"UPDATE platform_payment_receipt_scan_jobs SET due_at=clock_timestamp() WHERE receipt_id='"+receipt+"'");exec(c,"ALTER TABLE platform_payment_receipt_scan_jobs ENABLE TRIGGER USER");c.commit();}catch(Exception e){c.rollback();throw e;}
                }else{
                    require("HALTED".equals(value(c,"SELECT job_state FROM platform_payment_receipt_scan_jobs WHERE receipt_id='"+receipt+"'")));
                    require("1".equals(value(c,"SELECT count(*) FROM platform_payment_receipt_security_outbox WHERE receipt_id='"+receipt+"' AND escalation_stage='RETRY_EXHAUSTED'")));
                }
            }
        }
        System.out.println("RETRY persisted 60/300/900 seconds; four attempts; stable episode clock; HALTED and durable RETRY_EXHAUSTED receipt="+receipt);
    }
    void failureObservation(Pair p)throws Exception {
        f.control("CLAM_STOP");
        try {
            var probe=new PlatformReceiptClamdProbe(p.scanner(),p.verifier());var monitor=new PlatformReceiptMonitor(f.source("s1c_monitor"),UUID.randomUUID(),probe.observationVerifier());
            var first=probe.run(null);require(!first.recovered() && first.evidenceDigest()!=null);
            UUID episode=monitor.observe("gateway",false,null,HexFormat.of().parseHex(first.evidenceDigest()));
            String started;try(var c=f.owner.getConnection()){started=value(c,"SELECT failure_started_at::text FROM platform_receipt_failure_episodes WHERE id='"+episode+"'");}
            var second=probe.run(episode);require(episode.equals(monitor.observe("gateway",false,episode,HexFormat.of().parseHex(second.evidenceDigest()))));
            try{monitor.observe("gateway",false,episode,HexFormat.of().parseHex(second.evidenceDigest()));throw new AssertionError("Replay accepted");}catch(SecurityException correct){}
            try(var c=f.owner.getConnection()){require(started.equals(value(c,"SELECT failure_started_at::text FROM platform_receipt_failure_episodes WHERE id='"+episode+"'")));}
            System.out.println("OUTAGE failure/repeat/replay/stable-clock PASS episode="+episode);
        }finally{f.control("CLAM_START");}
    }
    void outage(Pair p)throws Exception {
        var probe=new PlatformReceiptClamdProbe(p.scanner(),p.verifier());require(probe.run(null).recovered());failureObservation(p);
        UUID episode;try(var c=f.owner.getConnection()){episode=UUID.fromString(value(c,"SELECT id::text FROM platform_receipt_failure_episodes WHERE scope='SCANNER' AND scanner_identity='gateway' AND recovered_at IS NULL"));}
        var monitor=new PlatformReceiptMonitor(f.source("s1c_monitor"),UUID.randomUUID(),probe.observationVerifier());
        var recovered=probe.run(episode);require(recovered.recovered());byte[] digest=HexFormat.of().parseHex(recovered.evidenceDigest());
        try{monitor.observe("gateway",true,UUID.randomUUID(),digest);throw new AssertionError("Wrong episode accepted");}catch(SecurityException correct){}
        monitor.observe("gateway",true,episode,digest);try{monitor.observe("gateway",true,episode,digest);throw new AssertionError("Recovery replay accepted");}catch(SecurityException correct){}
    }
    void fencing(Pair p)throws Exception {
        UUID receipt=seed(new byte[]{1});UUID worker=UUID.randomUUID();ScanClaim claim;
        try(var c=f.source("s1c_scan").getConnection();var s=c.createStatement();var r=s.executeQuery("SELECT fencing_generation,attempt_count FROM s1w_scan_claim('"+worker+"','gateway',1,15)")){require(r.next());claim=new ScanClaim(receipt,worker,r.getLong(1),r.getInt(2));}
        var repo=new PlatformReceiptScanRepository(f.source("s1c_scan"));
        f.control("GW_PAUSE");
        try(var executor=java.util.concurrent.Executors.newSingleThreadExecutor()) {
            var old=executor.submit(()->p.scanner().scan(request(new byte[]{1})));Thread.sleep(15500);repo.recover();
            try{repo.heartbeat(claim);throw new AssertionError("Expired heartbeat accepted");}catch(OwnershipLost correct){}
            try{repo.finish(claim,Outcome.CLEAN,new byte[32],PlatformReceiptFingerprint.hash(new byte[]{1}),"x","x",null);throw new AssertionError("Conclusive finish accepted");}catch(SecurityException correct){}
            try{repo.finish(claim,Outcome.UNKNOWN_FAILURE,new byte[32],null,null,null,null);throw new AssertionError("Stale finish accepted");}catch(OwnershipLost correct){}
            old.get(5,java.util.concurrent.TimeUnit.SECONDS);
        }finally{f.control("GW_UNPAUSE");}
        // This checks DB fencing during a real failed handshake, not a verified slow verdict.
        System.out.println("FENCING stale heartbeat/finish rejected; full slow-verdict reclaim remains unverified");
    }
    void unauthorized()throws Exception {
        for(String role:List.of("intake","monitor","delivery"))try(var c=f.source("s1c_"+role).getConnection()) {
            try{exec(c,"SELECT s1w_scan_finish(gen_random_uuid(),gen_random_uuid(),1,'CLEAN',decode(repeat('00',32),'hex'),decode(repeat('00',32),'hex'),'x','x',NULL)");throw new AssertionError("Unauthorized finish accepted");}
            catch(SQLException e){require("42501".equals(e.getSQLState()));System.out.println("DENIED "+role+" SQLSTATE=42501");}
        }
    }
    void alerts()throws Exception {
        try(var c=f.owner.getConnection()) {
            for(String scope:List.of("SCANNER","RECEIPT")) {
                String receipt=scope.equals("RECEIPT")?"'"+seed(new byte[]{2})+"'":"NULL";
                String id=value(c,"INSERT INTO platform_receipt_failure_episodes(scope,receipt_id,scanner_identity,failure_started_at,last_failed_at,failure_class) VALUES ('"+scope+"',"+receipt+",'aged-"+scope+"',clock_timestamp()-interval '25 hours',clock_timestamp(),'SCANNER_UNAVAILABLE') RETURNING id");
                try(var m=f.source("s1c_monitor").getConnection()){exec(m,"SELECT s1w_alert_due(100)");exec(m,"SELECT s1w_alert_due(100)");}
                require("2".equals(value(c,"SELECT count(*) FROM platform_payment_receipt_security_outbox WHERE episode_id='"+id+"' AND escalation_stage IN ('SUSTAINED_FAILURE','ESCALATED_FAILURE')")));
                require("2".equals(value(c,"SELECT count(DISTINCT escalation_stage) FROM platform_payment_receipt_security_outbox WHERE episode_id='"+id+"'")));
                System.out.println("D22 "+scope+" sustained/escalated exactly once episode="+id);
            }
        }
    }
}
