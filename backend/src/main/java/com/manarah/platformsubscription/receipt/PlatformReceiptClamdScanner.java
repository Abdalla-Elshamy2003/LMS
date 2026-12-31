package com.manarah.platformsubscription.receipt;

import javax.net.ssl.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.cert.X509Certificate;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdSettings.*;

/** Explicitly invoked, bounded private TLS client. No beans, scheduling, retries, or logging. */
public final class PlatformReceiptClamdScanner implements PlatformReceiptScanner {
    private final PlatformReceiptClamdSettings settings;
    private final PlatformReceiptClamdVerifier verifier;
    public PlatformReceiptClamdScanner(PlatformReceiptClamdSettings settings,PlatformReceiptClamdVerifier verifier) {
        this.settings=Objects.requireNonNull(settings);this.verifier=Objects.requireNonNull(verifier);
    }
    String identity(){return settings.serverName();}
    @Override public Result scan(Request request) throws Exception {
        byte[] bytes=request.originalBytes();
        if(!PlatformReceiptFingerprint.hash(bytes).equals(request.expectedSha256()))return failure(request,Outcome.INTEGRITY_FAILURE);
        Thread caller=Thread.currentThread();
        var timer=Executors.newSingleThreadScheduledExecutor(r->{var t=new Thread(r,"clamd-deadline");t.setDaemon(true);return t;});
        var reader=Executors.newFixedThreadPool(2,r->{var t=new Thread(r,"clamd-replies");t.setDaemon(true);return t;});
        try(Socket tcp=new Socket()) {
            long end=System.nanoTime()+settings.totalTimeout().toNanos();
            AtomicLong phaseEnd=new AtomicLong(end);
            var watchdog=timer.scheduleAtFixedRate(()->{
                // Close the underlying transport directly: a TLS close_notify write must not
                // block cancellation behind an already blocked application write.
                if(caller.isInterrupted() || System.nanoTime()>=end || System.nanoTime()>=phaseEnd.get())close(tcp);
            },0,5,TimeUnit.MILLISECONDS);
            try {
                try {tcp.connect(new InetSocketAddress(settings.address(),settings.port()),millis(settings.connectTimeout()));}
                catch(ConnectException|SocketTimeoutException localConnectFailure) {
                    if(caller.isInterrupted())throw new InterruptedException();
                    // Only failures before authentication and before any command/byte are retryable.
                    return verifier.record(request,Outcome.TRANSIENT_FAILURE,"",0,"",UUID.randomUUID().toString(),"","",Map.of(),null,null,trustedNow(reader,end));
                }
                if(caller.isInterrupted())throw new InterruptedException();
                try(SSLSocket tls=(SSLSocket)settings.tls().getSocketFactory().createSocket(tcp,settings.serverName(),settings.port(),true)) {
                    tls.setEnabledProtocols(new String[]{"TLSv1.3"});
                    SSLParameters parameters=tls.getSSLParameters();
                    parameters.setEndpointIdentificationAlgorithm("HTTPS");tls.setSSLParameters(parameters);
                    phaseEnd.set(Math.min(end,System.nanoTime()+settings.handshakeTimeout().toNanos()));
                    tls.setSoTimeout(millis(settings.handshakeTimeout()));tls.startHandshake();
                    SSLSession session=tls.getSession();
                    X509Certificate peer=(X509Certificate)session.getPeerCertificates()[0];
                    var local=session.getLocalCertificates();
                    if(local==null || local.length==0 || !"TLSv1.3".equals(session.getProtocol()))throw new SSLPeerUnverifiedException("Client authentication required");
                    peer.checkValidity();((X509Certificate)local[0]).checkValidity();
                    String peerPin=hash(peer.getEncoded());
                    if(!settings.peerCertificateSha256().equals(peerPin)
                            || !settings.clientCertificateSha256().equals(hash(local[0].getEncoded())))
                        throw new SSLPeerUnverifiedException("Certificate pin mismatch");
                    phaseEnd.set(end);tls.setSoTimeout(millis(settings.readTimeout()));
                    var replies=new ConcurrentHashMap<Integer,String>();
                    AtomicInteger issued=new AtomicInteger(2);
                    AtomicBoolean streamFinished=new AtomicBoolean();
                    var first=new CompletableFuture<Void>();
                    var completion=reader.submit(()->{
                        try {
                            InputStream input=tls.getInputStream();
                            for(int i=0;i<4;i++) {
                                String frame=frame(input);
                                int separator=frame.indexOf(": ");
                                if(separator!=1 || frame.charAt(0)<'1' || frame.charAt(0)>'4')throw new IOException("Invalid correlation");
                                int id=frame.charAt(0)-'0';
                                // Commands 3 and 4 cannot have replies before their transmission.
                                if(id>issued.get())throw new IOException("Unsolicited reply");
                                if(id==3 && !streamFinished.get())throw new IOException("Premature verdict");
                                if(replies.putIfAbsent(id,frame.substring(3))!=null)throw new IOException("Duplicate reply");
                                if(replies.containsKey(1) && replies.containsKey(2))first.complete(null);
                            }
                            if(input.read()!=-1)throw new IOException("Unexpected trailing response");
                            return true;
                        } catch(Exception e){first.completeExceptionally(e);throw e;}
                    });
                    try {
                        OutputStream output=tls.getOutputStream();
                        writeDeadline(phaseEnd,end);command(output,"IDSESSION");command(output,"PING");command(output,"VERSION");output.flush();phaseEnd.set(end);
                        first.get(remaining(end),TimeUnit.NANOSECONDS);
                        if(!"PONG".equals(replies.get(1)))throw new IOException("Invalid liveness response");
                        String[] version=version(replies.get(2));
                        String sessionReference=hash(session.getId());
                        // Local correlation only; clamd does not acknowledge this nonce.
                        String nonce="local:"+UUID.randomUUID()+":"+sessionReference;
                        Context context=new Context(peerPin,version[0],version[1],nonce);
                        Freshness before=freshness(reader,context,replies.get(2),sessionReference,end);
                        if(!verifier.fresh(before,context,trustedNow(reader,end)))return failure(request,Outcome.UNKNOWN_FAILURE);
                        MessageDigest digest=MessageDigest.getInstance("SHA-256");long count=0;
                        writeDeadline(phaseEnd,end);issued.set(3);command(output,"INSTREAM");
                        var data=new DataOutputStream(output);
                        for(int offset=0;offset<bytes.length;) {
                            if(caller.isInterrupted())throw new InterruptedException();
                            int size=Math.min(8192,bytes.length-offset);data.writeInt(size);data.write(bytes,offset,size);
                            digest.update(bytes,offset,size);count+=size;offset+=size;
                        }
                        streamFinished.set(true);data.writeInt(0);issued.set(4);command(output,"VERSION");command(output,"END");output.flush();phaseEnd.set(end);
                        completion.get(remaining(end),TimeUnit.NANOSECONDS);
                        if(!Objects.equals(replies.get(2),replies.get(4)))return failure(request,Outcome.UNKNOWN_FAILURE);
                        Outcome outcome=PlatformReceiptClamdClassification.classify(replies.get(3));
                        if(outcome==Outcome.UNKNOWN_FAILURE)return failure(request,outcome);
                        Freshness after=freshness(reader,context,replies.get(4),sessionReference,end);
                        String observed=HexFormat.of().formatHex(digest.digest());
                        if(count!=bytes.length || !observed.equals(request.expectedSha256()))return failure(request,Outcome.INTEGRITY_FAILURE);
                        if(caller.isInterrupted() || System.nanoTime()>=end)throw new InterruptedException();
                        var completedAt=trustedNow(reader,end);
                        Result result=verifier.record(request,outcome,observed,count,peerPin,nonce,version[0],version[1],replies,before,after,completedAt);
                        return verifier.verifyAt(request,result,completedAt)?result:failure(request,Outcome.UNKNOWN_FAILURE);
                    } finally {close(tcp);close(tls);completion.cancel(true);}
                }
            } finally {watchdog.cancel(false);}
        } catch(InterruptedException cancelled){Thread.currentThread().interrupt();throw cancelled;}
        catch(Exception untrusted){if(caller.isInterrupted())throw new InterruptedException();return failure(request,Outcome.UNKNOWN_FAILURE);}
        finally {timer.shutdownNow();reader.shutdownNow();}
    }
    private Freshness freshness(ExecutorService executor,Context context,String fullVersion,String sessionReference,long end)throws Exception {
        var call=executor.submit(()->settings.loadedSignatures().verify(context,fullVersion,sessionReference));
        try{return call.get(remaining(end),TimeUnit.NANOSECONDS);}finally{call.cancel(true);}
    }
    private java.time.Instant trustedNow(ExecutorService executor,long end)throws Exception {
        var call=executor.submit(verifier::now);
        try{return call.get(remaining(end),TimeUnit.NANOSECONDS);}finally{call.cancel(true);}
    }
    private void writeDeadline(AtomicLong phaseEnd,long end){phaseEnd.set(Math.min(end,System.nanoTime()+settings.writeTimeout().toNanos()));}
    private static long remaining(long end)throws TimeoutException{long r=end-System.nanoTime();if(r<=0)throw new TimeoutException();return r;}
    private static int millis(java.time.Duration d){return Math.toIntExact(d.toMillis());}
    private static void close(Socket socket){try{socket.close();}catch(IOException ignored){}}
    private static String hash(byte[] bytes)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));}
    private static Result failure(Request request,Outcome outcome){return new Result(outcome,request.attemptId(),null,null,null,null);}
    static void command(OutputStream output,String command)throws IOException{output.write(("z"+command+"\0").getBytes(StandardCharsets.US_ASCII));}
    static String frame(InputStream input)throws IOException {
        var buffer=new ByteArrayOutputStream();
        while(buffer.size()<1024){int b=input.read();if(b<0)throw new EOFException("Truncated response");if(b==0)return buffer.toString(StandardCharsets.US_ASCII);
            if(b<32 || b>126)throw new IOException("Invalid response encoding");buffer.write(b);}
        throw new IOException("Oversized response");
    }
    static String[] version(String value)throws IOException {
        if(value==null || !value.matches("ClamAV [A-Za-z0-9._-]{1,80}/[0-9]{1,20}/[ -~]{1,100}"))throw new IOException("Invalid engine metadata");
        String[] parts=value.substring(7).split("/",3);return new String[]{parts[0],parts[1]};
    }
}
