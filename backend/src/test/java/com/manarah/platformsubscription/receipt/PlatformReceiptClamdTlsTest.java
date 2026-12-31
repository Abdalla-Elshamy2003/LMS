package com.manarah.platformsubscription.receipt;

import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import javax.net.ssl.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.security.cert.Certificate;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.UnaryOperator;
import static org.assertj.core.api.Assertions.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdSettings.*;

class PlatformReceiptClamdTlsTest {
    @TempDir static Path temp;
    static Credentials credentials;
    @BeforeAll static void credentials()throws Exception{credentials=new Credentials(temp);}
    @Test void mutualTlsAndPinsAuthorizeExactBytes()throws Exception {
        try(var h=new Harness(credentials,"normal",1)) {
            Request q=request(new byte[]{0,1,2,3});Result r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(Outcome.CLEAN);assertThat(h.verifier.verify(q,r)).isTrue();
            assertThat(h.transmitted.getFirst()).containsExactly(q.originalBytes());
            assertThat(r.observedSha256()).isEqualTo(q.expectedSha256());
        }
    }
    @Test void wrongPeerPinFailsClosed()throws Exception{reject("pin");}
    @Test void wrongServerIdentityFailsClosed()throws Exception{reject("hostname");}
    @Test void missingClientCredentialsFailsClosed()throws Exception{reject("no-client");}
    @Test void wrongClientPinFailsClosed()throws Exception{reject("client-pin");}
    @Test void untrustedServerCertificateFailsClosed()throws Exception{reject("untrusted");}
    @Test void handshakeTimeoutIsNotRetryable()throws Exception{reject("handshake-stall");}
    @Test void tls12DowngradeIsRejected()throws Exception{reject("tls12");}
    private void reject(String mode)throws Exception {
        try(var h=new Harness(credentials,mode,1)) {
            Request q=request(new byte[]{1});Result r=h.scanner.scan(q);
            assertThat(r.outcome()).isEqualTo(Outcome.UNKNOWN_FAILURE);assertThat(h.verifier.verify(q,r)).isFalse();
            assertThat(new PlatformReceiptScanPolicy(h.verifier).evaluate(q,r,1,Instant.now(),0).retryAt()).isNull();
        }
    }
    static Request request(byte[] bytes){return new Request(UUID.randomUUID(),UUID.randomUUID(),1,bytes,PlatformReceiptFingerprint.hash(bytes));}
    static final class Credentials {
        final KeyStore server,client;
        final SSLContext serverContext,clientContext,noClient,untrusted;
        final String serverPin,clientPin;
        Credentials(Path dir)throws Exception {
            server=generate(dir.resolve("server.p12"),"localhost");client=generate(dir.resolve("client.p12"),"client");
            serverPin=pin(server.getCertificate("key"));clientPin=pin(client.getCertificate("key"));
            serverContext=context(server,client.getCertificate("key"));clientContext=context(client,server.getCertificate("key"));
            noClient=context(null,server.getCertificate("key"));untrusted=context(client,client.getCertificate("key"));
        }
        static KeyStore generate(Path file,String name)throws Exception {
            String tool=Path.of(System.getProperty("java.home"),"bin",System.getProperty("os.name").startsWith("Windows")?"keytool.exe":"keytool").toString();
            var process=new ProcessBuilder(tool,"-genkeypair","-alias","key","-keyalg","RSA","-keysize","2048",
                    "-keystore",file.toString(),"-storetype","PKCS12","-storepass","synthetic-test-only",
                    "-keypass","synthetic-test-only","-dname","CN="+name,"-ext","SAN=dns:"+name,
                    "-ext","EKU=serverAuth,clientAuth","-validity","2","-noprompt").redirectErrorStream(true).start();
            if(!process.waitFor(30,TimeUnit.SECONDS)){process.destroyForcibly();throw new IOException("Synthetic credential generation timeout");}
            if(process.exitValue()!=0)throw new IOException("Synthetic credential generation failed");
            KeyStore keys=KeyStore.getInstance("PKCS12");try(var in=Files.newInputStream(file)){keys.load(in,"synthetic-test-only".toCharArray());}return keys;
        }
        static String pin(Certificate cert)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(cert.getEncoded()));}
        static SSLContext context(KeyStore keys,Certificate trusted)throws Exception {
            KeyManager[] managers=null;
            if(keys!=null){var km=KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());km.init(keys,"synthetic-test-only".toCharArray());managers=km.getKeyManagers();}
            var trust=KeyStore.getInstance("PKCS12");trust.load(null,null);trust.setCertificateEntry("trusted",trusted);
            var tm=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());tm.init(trust);
            SSLContext context=SSLContext.getInstance("TLSv1.3");context.init(managers,tm.getTrustManagers(),null);return context;
        }
    }
    static final class Harness implements AutoCloseable {
        final SSLServerSocket server;
        final ExecutorService executor=Executors.newSingleThreadExecutor();
        final List<byte[]> transmitted=new CopyOnWriteArrayList<>();
        final PlatformReceiptClamdSettings settings;
        final PlatformReceiptClamdVerifier verifier;
        final PlatformReceiptClamdScanner scanner;
        final String mode;
        volatile Socket accepted;
        Harness(Credentials c,String mode,int connections)throws Exception{this(c,mode,connections,f->f);}
        Harness(Credentials c,String mode,int connections,UnaryOperator<Freshness> freshness)throws Exception {
            this(c,mode,connections,freshness,Instant::now);
        }
        Harness(Credentials c,String mode,int connections,UnaryOperator<Freshness> freshness,java.util.function.Supplier<Instant> clock)throws Exception {
            this.mode=mode;
            server=(SSLServerSocket)c.serverContext.getServerSocketFactory().createServerSocket(0,8,InetAddress.getLoopbackAddress());
            server.setEnabledProtocols(new String[]{mode.equals("tls12")?"TLSv1.2":"TLSv1.3"});server.setNeedClientAuth(true);
            Instant publishedAt=Instant.now().minusSeconds(60);
            settings=new PlatformReceiptClamdSettings(InetAddress.getLoopbackAddress(),server.getLocalPort(),
                    mode.equals("hostname")?"wrong.invalid":"localhost",mode.equals("pin")?"0".repeat(64):c.serverPin,
                    mode.equals("client-pin")?"0".repeat(64):c.clientPin,
                    mode.equals("no-client")?c.noClient:mode.equals("untrusted")?c.untrusted:c.clientContext,
                    Duration.ofSeconds(1),Duration.ofMillis(400),Duration.ofMillis(500),Duration.ofMillis(500),Duration.ofSeconds(3),
                    clock,new LoadedSignatures(){
                        public Freshness verify(Context ctx){throw new SecurityException("Full observation required");}
                        public Freshness verify(Context ctx,String fullVersion,String localSession){
                            if(!fullVersion.startsWith("ClamAV ") || !localSession.matches("[a-f0-9]{64}")
                                    || !ctx.sessionNonce().endsWith(":"+localSession))throw new SecurityException("Missing channel metadata");
                            return freshness.apply(new Freshness(ctx,publishedAt,Instant.now(),"a".repeat(64)));
                        }
                    });
            verifier=new PlatformReceiptClamdVerifier(settings);scanner=new PlatformReceiptClamdScanner(settings,verifier);
            executor.submit(()->{for(int n=0;n<connections;n++)try(Socket socket=server.accept()) {
                accepted=socket;socket.setSoTimeout(2000);
                if(mode.equals("handshake-stall")){Thread.sleep(1000);continue;}
                serve(socket);
            }catch(Exception expectedForHostileCases){} });
        }
        private void serve(Socket socket)throws Exception {
            InputStream input=socket.getInputStream();OutputStream output=socket.getOutputStream();
            expect(input,"zIDSESSION");expect(input,"zPING");expect(input,"zVERSION");
            if(mode.equals("missing")){Thread.sleep(1000);return;}
            if(mode.equals("bad-id")){reply(output,"9: PONG");return;}
            if(mode.equals("duplicate")){reply(output,"1: PONG");reply(output,"1: PONG");return;}
            if(mode.equals("truncated")){output.write("1: PO".getBytes(StandardCharsets.US_ASCII));return;}
            if(mode.equals("malformed")){reply(output,"garbage");return;}
            if(mode.equals("unsolicited")){reply(output,"3: stream: OK");return;}
            reply(output,"2: ClamAV 1.4.0/12345/synthetic date");reply(output,"1: "+(mode.equals("bad-pong")?"OK":"PONG"));
            expect(input,"zINSTREAM");
            if(mode.equals("write-stall")){Thread.sleep(1500);return;}
            var data=new DataInputStream(input);var bytes=new ByteArrayOutputStream();
            while(true){int length=data.readInt();if(length==0)break;if(length<0 || length>8192)throw new IOException("Invalid chunk");byte[] chunk=data.readNBytes(length);if(chunk.length!=length)throw new EOFException();bytes.write(chunk);}
            transmitted.add(bytes.toByteArray());expect(input,"zVERSION");expect(input,"zEND");
            if(mode.equals("read-stall")){Thread.sleep(1000);return;}
            reply(output,"4: ClamAV 1.4.0/"+(mode.equals("reload")?"54321":"12345")+"/synthetic date");
            if(mode.equals("missing-verdict"))return;
            if(mode.equals("truncated-verdict")){output.write("3: stream: O".getBytes(StandardCharsets.US_ASCII));return;}
            if(mode.equals("duplicate-version")){reply(output,"4: ClamAV 1.4.0/12345/synthetic date");return;}
            String verdict=mode.equals("infected") || (!mode.equals("always-clean") && bytes.toString(StandardCharsets.US_ASCII).contains("EICAR-STANDARD"))?"Synthetic.Control FOUND":"OK";
            if(mode.equals("error"))verdict="size limit exceeded. ERROR";
            if(mode.startsWith("found:"))verdict=mode.substring(6)+" FOUND";
            reply(output,"3: stream: "+verdict);
            if(mode.equals("trailing"))reply(output,"3: stream: OK");
        }
        static void expect(InputStream input,String expected)throws Exception{if(!PlatformReceiptClamdScanner.frame(input).equals(expected))throw new IOException("Unexpected command");}
        static void reply(OutputStream output,String frame)throws IOException{output.write((frame+"\0").getBytes(StandardCharsets.US_ASCII));output.flush();}
        @Override public void close()throws Exception {server.close();if(accepted!=null)accepted.close();executor.shutdownNow();assertThat(executor.awaitTermination(3,TimeUnit.SECONDS)).isTrue();}
    }
}
