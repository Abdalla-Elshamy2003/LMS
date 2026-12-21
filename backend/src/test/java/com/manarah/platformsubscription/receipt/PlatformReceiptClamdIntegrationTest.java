package com.manarah.platformsubscription.receipt;

import java.nio.charset.StandardCharsets;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdIntegrationFixture.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

/** Standalone opt-in acceptance runner, deliberately excluded from ordinary unit-test discovery. */
public final class PlatformReceiptClamdIntegrationTest {
    interface Check{void run()throws Exception;}
    static int passed,failed,blocked,supportingPassed,supportingFailed;
    static void check(String id,Check check){boolean genuineCase=id.matches("G[0-9]+");try{check.run();if(genuineCase)passed++;else supportingPassed++;System.out.println(id+" PASS");}catch(Exception|AssertionError e){if(genuineCase)failed++;else supportingFailed++;System.out.println(id+" FAIL type="+e.getClass().getSimpleName());}}
    static void blocked(String id,String reason){blocked++;System.out.println(id+" BLOCKED "+reason);}
    public static void main(String[] args)throws Exception {
        var f=new PlatformReceiptClamdIntegrationFixture();var pair=f.pair();
        if(args.length==1 && args[0].equals("G4")){check("G4",()->peerRejections(f));if(failed!=0)System.exit(1);return;}
        if(args.length==1 && args[0].equals("G5")){check("G5",()->clientRejections(f));if(failed!=0)System.exit(1);return;}
        if(args.length==1 && args[0].equals("G6")) {
            check("G6",()->{f.control("GW_TLS12");try{rejectTransport(f,pair);}finally{f.control("GW_NORMAL");}});
            if(failed!=0)System.exit(1);return;
        }
        var database=new PlatformReceiptClamdWorkerIntegrationTest(f);
        if(args.length==1 && args[0].equals("G7")) {
            check("G7",()->{f.control("GW_STOP");try{database.retry(pair);}finally{f.control("GW_NORMAL");}});
            if(failed!=0)System.exit(1);return;
        }
        database.initialize();
        check("AUTHENTICATED_TRANSPORT_SUBCHECK",()->{
            String state=f.control("STATE");require(state.split("\\|",-1).length==5);
            try(var socket=(javax.net.ssl.SSLSocket)f.tls.getSocketFactory().createSocket("gateway",443)) {
                socket.setSoTimeout(5000);socket.setEnabledProtocols(new String[]{"TLSv1.3"});
                var parameters=socket.getSSLParameters();parameters.setEndpointIdentificationAlgorithm("HTTPS");socket.setSSLParameters(parameters);socket.startHandshake();
                require(hash(socket.getSession().getPeerCertificates()[0].getEncoded()).equals(f.serverPin));
                require(hash(socket.getSession().getLocalCertificates()[0].getEncoded()).equals(f.clientPin));
                for(String command:List.of("IDSESSION","PING","VERSION","END"))PlatformReceiptClamdScanner.command(socket.getOutputStream(),command);
                socket.getOutputStream().flush();var replies=new HashMap<Integer,String>();
                for(int i=0;i<2;i++){String frame=PlatformReceiptClamdScanner.frame(socket.getInputStream());replies.put(Integer.parseInt(frame.substring(0,1)),frame.substring(3));}
                require("PONG".equals(replies.get(1)));require(replies.get(2).startsWith("ClamAV "));require(socket.getInputStream().read()==-1);
                System.out.println("AUTHENTICATED TLSv1.3 peerPin="+f.serverPin+" clientPin="+f.clientPin+" VERSION="+replies.get(2)+" lifecycle="+hash(state.getBytes(StandardCharsets.UTF_8)));
            }
        });
        boolean time="true".equals(f.manifest.getProperty("time.assured"));
        if(time) {
            check("G1",()->{
                for(byte[] bytes:List.of("receipt negative control".getBytes(StandardCharsets.US_ASCII),image("png"),image("jpg"))) {
                    var q=request(bytes);var r=pair.scanner().scan(q);require(r.outcome()==Outcome.CLEAN && pair.verifier().verify(q,r));database.persist(q,r,pair);
                }
            });
            check("G2",()->{byte[] eicar=("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*").getBytes(StandardCharsets.US_ASCII);
                require(eicar.length==68);var q=request(eicar);var r=pair.scanner().scan(q);require(r.outcome()==Outcome.INFECTED && pair.verifier().verify(q,r));database.persist(q,r,pair);});
        } else {blocked("G1","independent UTC assurance unavailable");blocked("G2","independent UTC assurance unavailable");}
        check("G3",()->{byte[] bytes={1,2,3};String hash=PlatformReceiptFingerprint.hash(bytes);bytes[0]++;
            var q=new Request(UUID.randomUUID(),UUID.randomUUID(),1,bytes,hash);require(pair.scanner().scan(q).outcome()==Outcome.INTEGRITY_FAILURE);database.mutation(pair);});
        check("G4",()->peerRejections(f));
        check("G5",()->clientRejections(f));
        check("G6",()->{f.control("GW_TLS12");try{rejectTransport(f,pair);}finally{f.control("GW_NORMAL");}});
        check("G7",()->{f.control("GW_STOP");try{var q=request(new byte[]{1});var r=pair.scanner().scan(q);require(r.outcome()==Outcome.TRANSIENT_FAILURE && pair.verifier().verify(q,r));
            var policy=new PlatformReceiptScanPolicy(pair.verifier());var now=f.now();for(int i=1;i<4;i++)require(policy.evaluate(q,r,i,now,0).retryAt().equals(now.plusSeconds(new int[]{60,300,900}[i-1])));
            require(policy.evaluate(q,r,4,now,0).retryExhausted());database.retry(pair);}finally{f.control("GW_NORMAL");}});
        if(time){
            check("G8",()->{f.control("MODE_CLOSE");try{reject(pair);}finally{f.control("MODE_NORMAL");}});
            check("G9",()->{f.control("MODE_STALL");long start=System.nanoTime();try{reject(pair);require(System.nanoTime()-start<java.util.concurrent.TimeUnit.SECONDS.toNanos(20));}finally{f.control("MODE_NORMAL");}});
        }else{blocked("G8","freshness gate prevents INSTREAM");blocked("G9","freshness gate prevents INSTREAM");}
        blocked("G10","no approved older publisher-signed daily generation");
        blocked("G11","no distinct approved publisher-signed loaded generation");
        if(time)check("G12",()->database.outage(pair));else{check("OUTAGE_FAILURE_SUBCHECK",()->database.failureObservation(pair));blocked("G12","failure path tested; verified recovery requires UTC assurance");}
        check("G13_PARTIAL",()->database.fencing(pair));blocked("G13","stale DB operations tested; verified slow-verdict reclaim not established");
        check("G14",database::unauthorized);
        if(time)check("G15",()->database.defaultVerifier(pair,true));
        else {check("DEFAULT_WORKER_UNKNOWN_SUBCHECK",()->database.defaultVerifier(pair,false));blocked("G15","upstream freshness already UNKNOWN; genuine CLEAN input not available");}
        check("G16",database::alerts);
        System.out.println("GENUINE_CASE_SUMMARY passed="+passed+" failed="+failed+" blocked="+blocked+" executed="+(passed+failed));
        System.out.println("SUPPORTING_CHECK_SUMMARY passed="+supportingPassed+" failed="+supportingFailed);
        if(failed!=0 || supportingFailed!=0)System.exit(1);
    }
    static void peerRejections(PlatformReceiptClamdIntegrationFixture f)throws Exception {
        rejectTransport(f,f.pair("gateway","0".repeat(64),f.clientPin,f.tls));
        rejectTransport(f,f.pair("wrong.invalid",f.serverPin,f.clientPin,f.tls));
        rejectTransport(f,f.pair("gateway",f.serverPin,f.clientPin,f.context("client","other")));
        f.control("GW_EXPIRED");try{rejectTransport(f,f.pair("gateway",f.pin("expired"),f.clientPin,f.context("client","expired")));}finally{f.control("GW_NORMAL");}
    }
    static void clientRejections(PlatformReceiptClamdIntegrationFixture f)throws Exception {
        rejectTransport(f,f.pair("gateway",f.serverPin,f.clientPin,f.context("none","server")));
        rejectTransport(f,f.pair("gateway",f.serverPin,f.pin("other"),f.context("other","server")));
    }
    static void reject(Pair p)throws Exception {var q=request(new byte[]{1,2});var r=p.scanner().scan(q);require(r.outcome()==Outcome.UNKNOWN_FAILURE);require(!p.verifier().verify(q,r));}
    static long commands()throws Exception{try(var lines=java.nio.file.Files.lines(ROOT.resolve("evidence/relay.log"))){return lines.filter(s->s.contains(" COMMAND ")).count();}}
    static void rejectTransport(PlatformReceiptClamdIntegrationFixture f,Pair p)throws Exception {long before=commands();reject(p);require(commands()==before);}
    static byte[] image(String type)throws Exception {var bytes=new java.io.ByteArrayOutputStream();javax.imageio.ImageIO.write(new java.awt.image.BufferedImage(2,2,java.awt.image.BufferedImage.TYPE_INT_RGB),type,bytes);return bytes.toByteArray();}
}
