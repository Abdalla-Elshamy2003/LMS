package com.manarah.platformsubscription.receipt;

import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;

/** Explicit controls only; successful probing never enables intake or registers workers. */
public final class PlatformReceiptClamdProbe {
    private static final byte[] BENIGN="receipt scanner negative control\n".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] POSITIVE=("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*").getBytes(StandardCharsets.US_ASCII);
    private final PlatformReceiptScanner scanner;
    private final PlatformReceiptClamdVerifier verifier;
    private final AtomicReference<Observation> latest=new AtomicReference<>();
    private record Observation(String scanner,UUID episode,String digest,Request negative,Result clean,Request positive,Result infected) {}
    public record Report(boolean recovered,String evidenceDigest) {
        @Override public String toString(){return "ClamdProbe[recovered="+recovered+"]";}
    }
    public PlatformReceiptClamdProbe(PlatformReceiptClamdScanner scanner,PlatformReceiptClamdVerifier verifier) {
        this.scanner=Objects.requireNonNull(scanner);this.verifier=Objects.requireNonNull(verifier);
    }
    public synchronized Report run(UUID outageEpisode) {
        latest.set(null);
        try {
            Request negative=request(BENIGN),positive=request(POSITIVE);
            Result clean=scanner.scan(negative),infected=scanner.scan(positive);
            if(clean.outcome()!=Outcome.CLEAN || infected.outcome()!=Outcome.INFECTED
                    || !verifier.verify(negative,clean) || !verifier.verify(positive,infected)
                    || !Objects.equals(clean.scannerIdentity(),infected.scannerIdentity())
                    || !Objects.equals(clean.engineVersion(),infected.engineVersion())
                    || !Objects.equals(clean.signatureVersion(),infected.signatureVersion()))return new Report(false,null);
            String digest=PlatformReceiptFingerprint.hash(("LOCAL_PROBE_V1:"+outageEpisode+":"+
                    clean.transcript().digest()+":"+infected.transcript().digest()).getBytes(StandardCharsets.US_ASCII));
            latest.set(new Observation(clean.scannerIdentity(),outageEpisode,digest,negative,clean,positive,infected));
            return new Report(true,digest);
        } catch(InterruptedException cancelled){Thread.currentThread().interrupt();return new Report(false,null);}
        catch(Exception untrusted){return new Report(false,null);}
    }
    /** One-use, episode-bound recovery evidence. Failed persistence requires a fresh probe. */
    public PlatformReceiptMonitor.ObservationVerifier recoveryVerifier() {
        return (scanner,recovered,episode,evidence)->{
            Observation o=latest.get();
            return recovered && o!=null && episode!=null && episode.equals(o.episode()) && o.scanner().equals(scanner)
                    && evidence!=null && HexFormat.of().formatHex(evidence).equals(o.digest())
                    && verifier.verify(o.negative(),o.clean()) && verifier.verify(o.positive(),o.infected())
                    && latest.compareAndSet(o,null);
        };
    }
    private static Request request(byte[] bytes){return new Request(UUID.randomUUID(),UUID.randomUUID(),1,bytes,PlatformReceiptFingerprint.hash(bytes));}
}
