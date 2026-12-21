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
    private record Observation(String scanner,UUID episode,String digest,Request negative,Result clean,Request positive,Result infected,
                               boolean recovered,java.time.Instant observedAt) {}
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
                    || !Objects.equals(clean.signatureVersion(),infected.signatureVersion())) {
                // Dedicated, paired health controls, never an individual receipt timeout.
                // No raw replies/errors enter the canonical local failure record.
                var time=verifier.now();
                String failure=PlatformReceiptFingerprint.hash(("LOCAL_PROBE_FAILURE_V1:"+UUID.randomUUID()+":"+
                        ((PlatformReceiptClamdScanner)scanner).identity()+":"+outageEpisode+":"+time+":"+
                        negative.attemptId()+":"+clean.outcome()+":"+positive.attemptId()+":"+infected.outcome())
                        .getBytes(StandardCharsets.US_ASCII));
                latest.set(new Observation(((PlatformReceiptClamdScanner)scanner).identity(),outageEpisode,failure,
                        negative,clean,positive,infected,false,time));
                return new Report(false,failure);
            }
            String digest=PlatformReceiptFingerprint.hash(("LOCAL_PROBE_V1:"+outageEpisode+":"+
                    clean.transcript().digest()+":"+infected.transcript().digest()).getBytes(StandardCharsets.US_ASCII));
            latest.set(new Observation(clean.scannerIdentity(),outageEpisode,digest,negative,clean,positive,infected,true,verifier.now()));
            return new Report(true,digest);
        } catch(InterruptedException cancelled){Thread.currentThread().interrupt();return new Report(false,null);}
        catch(Exception untrusted){return new Report(false,null);}
    }
    /** One-use, episode-bound recovery evidence. Failed persistence requires a fresh probe. */
    public PlatformReceiptMonitor.ObservationVerifier recoveryVerifier() {
        var observations=observationVerifier();
        return (scanner,recovered,episode,evidence)->recovered && observations.verify(scanner,true,episode,evidence);
    }
    /** Local failure evidence may open/continue an outage; only independent paired successes recover it. */
    public PlatformReceiptMonitor.ObservationVerifier observationVerifier() {
        return (scanner,recovered,episode,evidence)->{
            Observation o=latest.get();
            var now=verifier.now();
            return o!=null && recovered==o.recovered() && (!recovered || episode!=null)
                    && Objects.equals(episode,o.episode()) && o.scanner().equals(scanner)
                    && !o.observedAt().isBefore(now.minusSeconds(300)) && !o.observedAt().isAfter(now.plusSeconds(300))
                    && evidence!=null && HexFormat.of().formatHex(evidence).equals(o.digest())
                    && (!recovered || (verifier.verify(o.negative(),o.clean()) && verifier.verify(o.positive(),o.infected())))
                    && latest.compareAndSet(o,null);
        };
    }
    private static Request request(byte[] bytes){return new Request(UUID.randomUUID(),UUID.randomUUID(),1,bytes,PlatformReceiptFingerprint.hash(bytes));}
}
