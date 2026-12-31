package com.manarah.platformsubscription.receipt;

import javax.net.ssl.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.security.cert.Certificate;
import java.sql.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.postgresql.ds.PGSimpleDataSource;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdSettings.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

/** Opt-in disposable fixture. No application configuration or datasource fallback. */
public final class PlatformReceiptClamdIntegrationFixture {
    static final Path ROOT=Path.of("/fixture"), CONTROL=ROOT.resolve("control");
    final Properties manifest=new Properties();
    final Map<String,String> sessions=new ConcurrentHashMap<>();
    final PGSimpleDataSource owner;
    final String serverPin,clientPin;
    final SSLContext tls;
    final Instant published;
    PlatformReceiptClamdIntegrationFixture()throws Exception {
        if(!"1".equals(System.getenv("S1C_ISOLATED_SCANNER")) || !"jdbc:postgresql://pg:5432/s1c_disposable".equals(System.getenv("S1C_PG_URL")))
            throw new SecurityException("Explicit isolated endpoints required");
        try(var in=Files.newInputStream(ROOT.resolve("manifest.properties"))){manifest.load(in);}
        if(!manifest.getProperty("task","").startsWith("manarah-s1c2-"))throw new SecurityException("Task identity required");
        published=Instant.parse(manifest.getProperty("daily.generation"));owner=source("postgres");
        tls=context("client", "server");serverPin=pin("server");clientPin=pin("client");
    }
    PGSimpleDataSource source(String role) {
        var ds=new PGSimpleDataSource();ds.setURL("jdbc:postgresql://pg:5432/s1c_disposable");ds.setUser(role);ds.setPassword("s1c2-synthetic-only");ds.setConnectTimeout(3);ds.setSocketTimeout(10);return ds;
    }
    Instant now(){try(var c=owner.getConnection();var s=c.createStatement();var r=s.executeQuery("SELECT clock_timestamp()")){r.next();return r.getTimestamp(1).toInstant();}catch(SQLException e){throw new IllegalStateException("Disposable clock unavailable");}}
    SSLContext context(String client,String trustedServer)throws Exception {
        var keys=keys(ROOT.resolve("pki/"+client+".p12"));
        var km=KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());km.init(keys,"synthetic-test-only".toCharArray());
        var trust=KeyStore.getInstance("PKCS12");trust.load(null,null);trust.setCertificateEntry("server",keys(ROOT.resolve("pki/"+trustedServer+".p12")).getCertificate("key"));
        var tm=TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());tm.init(trust);
        var ssl=SSLContext.getInstance("TLSv1.3");ssl.init(client.equals("none")?null:km.getKeyManagers(),tm.getTrustManagers(),null);return ssl;
    }
    String pin(String key)throws Exception{return hash(keys(ROOT.resolve("pki/"+key+".p12")).getCertificate("key").getEncoded());}
    static KeyStore keys(Path file)throws Exception {var keys=KeyStore.getInstance("PKCS12");try(var in=Files.newInputStream(file)){keys.load(in,"synthetic-test-only".toCharArray());}return keys;}
    static String hash(byte[] bytes)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));}
    String control(String action)throws Exception {
        if(!action.matches("[A-Z0-9_]+"))throw new SecurityException("Invalid fixture command");
        String id=UUID.randomUUID().toString();Path request=CONTROL.resolve(id+".request"),reply=CONTROL.resolve(id+".response");
        Files.writeString(request,action,StandardCharsets.US_ASCII,StandardOpenOption.CREATE_NEW);
        long end=System.nanoTime()+TimeUnit.SECONDS.toNanos(10);
        try {
            while(!Files.exists(reply)){if(Thread.currentThread().isInterrupted())throw new InterruptedException();if(System.nanoTime()>end)throw new TimeoutException("Fixture controller timeout");Thread.sleep(10);}
            String value=Files.readString(reply,StandardCharsets.UTF_8).strip();if(value.startsWith("ERROR"))throw new IOException("Fixture operation rejected");return value;
        }finally{Files.deleteIfExists(request);Files.deleteIfExists(reply);}
    }
    LoadedSignatures loaded() {
        return new LoadedSignatures(){
            public Freshness verify(Context c){throw new SecurityException("Full channel observation required");}
            public Freshness verify(Context c,String version,String session)throws Exception {
                if(!"true".equals(manifest.getProperty("time.assured")))return null;
                if(!c.peerPin().equals(serverPin) || !c.sessionNonce().endsWith(":"+session) || !session.matches("[a-f0-9]{64}"))return null;
                // The local control response names a live, immutable, independently inspected
                // scanner generation. The local nonce is NOT acknowledged by clamd.
                String state=control("STATE");String[] p=state.split("\\|",-1);
                if(p.length!=5 || !p[0].equals(manifest.getProperty("signature.manifest")) || !p[1].equals(manifest.getProperty("clamd.config")))return null;
                String[] fields=version.split("/",3);
                if(fields.length!=3 || !fields[0].equals("ClamAV "+c.engine()) || !fields[1].equals(manifest.getProperty("daily.version")) || !fields[1].equals(c.signatures()))return null;
                var format=java.time.format.DateTimeFormatter.ofPattern("EEE MMM d HH:mm:ss yyyy",Locale.ENGLISH);
                Instant channelTime=java.time.LocalDateTime.parse(fields[2].replaceAll(" +"," "),format).toInstant(ZoneOffset.UTC);
                if(!channelTime.equals(published))return null;
                String prior=sessions.putIfAbsent(c.sessionNonce(),state);if(prior!=null && !prior.equals(state))return null;
                if(sessions.size()>2000)throw new SecurityException("Fixture session bound exceeded");
                return new Freshness(c,published,now(),hash((state+"|"+version+"|"+c.sessionNonce()+"|"+session).getBytes(StandardCharsets.UTF_8)));
            }
        };
    }
    PlatformReceiptClamdSettings settings(String hostname,String peerPin,String clientPin,SSLContext context)throws Exception {
        return new PlatformReceiptClamdSettings(InetAddress.getByName("gateway"),443,hostname,peerPin,clientPin,context,
                Duration.ofSeconds(2),Duration.ofSeconds(3),Duration.ofSeconds(5),Duration.ofSeconds(5),Duration.ofSeconds(18),this::now,loaded());
    }
    Pair pair()throws Exception{return pair("gateway",serverPin,clientPin,tls);}
    Pair pair(String name,String server,String client,SSLContext ssl)throws Exception {var settings=settings(name,server,client,ssl);var verifier=new PlatformReceiptClamdVerifier(settings);return new Pair(new PlatformReceiptClamdScanner(settings,verifier),verifier);}
    record Pair(PlatformReceiptClamdScanner scanner,PlatformReceiptClamdVerifier verifier){}
    static Request request(byte[] bytes){return new Request(UUID.randomUUID(),UUID.randomUUID(),1,bytes,PlatformReceiptFingerprint.hash(bytes));}
    static void require(boolean value){if(!value)throw new AssertionError("Integration assertion failed");}
    static String value(Connection c,String sql)throws SQLException {try(var s=c.createStatement();var r=s.executeQuery(sql)){return r.next()?r.getString(1):null;}}
    static void exec(Connection c,String sql)throws SQLException {try(var s=c.createStatement()){s.execute(sql);}}
    /** Host-side export only. No keys or certificates are embedded in repository sources. */
    public static void main(String[] args)throws Exception {
        Path dir=Path.of(args[0]);
        for(String name:List.of("server","client","expired","other")) {
            var keys=keys(dir.resolve(name+".p12"));var privateKey=keys.getKey("key","synthetic-test-only".toCharArray());
            String pem="-----BEGIN PRIVATE KEY-----\n"+Base64.getMimeEncoder(64,new byte[]{10}).encodeToString(privateKey.getEncoded())+"\n-----END PRIVATE KEY-----\n";
            for(Certificate certificate:keys.getCertificateChain("key"))pem+="-----BEGIN CERTIFICATE-----\n"+Base64.getMimeEncoder(64,new byte[]{10}).encodeToString(certificate.getEncoded())+"\n-----END CERTIFICATE-----\n";
            Files.writeString(dir.resolve(name+".pem"),pem,StandardCharsets.US_ASCII);
        }
    }
}
