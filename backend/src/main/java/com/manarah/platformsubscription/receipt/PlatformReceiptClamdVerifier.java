package com.manarah.platformsubscription.receipt;

import java.io.*;
import java.time.*;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptScanner.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptClamdSettings.*;

/** Trusts only opaque records issued by its paired local adapter. No scanner digital signature is claimed. */
public final class PlatformReceiptClamdVerifier implements ResultVerifier {
    private final PlatformReceiptClamdSettings settings;
    public PlatformReceiptClamdVerifier(PlatformReceiptClamdSettings settings) { this.settings=Objects.requireNonNull(settings); }
    /** Immutable, process-local capability. Never deserialize or expose through an API. */
    public static final class Transcript {
        private final PlatformReceiptClamdVerifier issuer;
        private final Request request;
        private final Outcome outcome;
        private final String observed, engine, signatures, peer, nonce;
        private final long count;
        private final Map<Integer,String> replies;
        private final Freshness before, after;
        private final Instant completedAt;
        private final String digest;
        private Transcript(PlatformReceiptClamdVerifier issuer, Request request, Outcome outcome, String observed,
                long count, String peer, String nonce, String engine, String signatures, Map<Integer,String> replies,
                Freshness before, Freshness after, Instant completedAt) {
            this.issuer=issuer; this.request=request; this.outcome=outcome; this.observed=observed; this.count=count;
            this.peer=peer; this.nonce=nonce; this.engine=engine; this.signatures=signatures;
            this.replies=Map.copyOf(replies); this.before=before; this.after=after; this.completedAt=completedAt;
            try {
                var bytes=new ByteArrayOutputStream(); var data=new DataOutputStream(bytes);
                for(String v:List.of("LOCAL_MTLS_TRANSCRIPT_V1",request.receiptId().toString(),request.attemptId().toString(),
                        Long.toString(request.fencingGeneration()),request.expectedSha256(),observed,Long.toString(count),
                        peer,nonce,outcome.name(),engine,signatures,completedAt.toString())) data.writeUTF(v);
                for(var entry:new TreeMap<>(replies).entrySet()){data.writeInt(entry.getKey());data.writeUTF(entry.getValue());}
                data.writeInt(-1);
                for(Freshness f:new Freshness[]{before,after}) {
                    data.writeBoolean(f!=null);
                    if(f!=null) for(String v:List.of(f.context().peerPin(),f.context().engine(),f.context().signatures(),
                            f.context().sessionNonce(),f.databasePublishedAt().toString(),f.observedAt().toString(),f.evidenceSha256()))data.writeUTF(v);
                }
                digest=PlatformReceiptFingerprint.hash(bytes.toByteArray());
            } catch(IOException impossible){throw new IllegalStateException("Transcript encoding failed");}
        }
        public String digest(){return digest;}
        @Override public String toString(){return "LocalClamdTranscript[redacted; not scanner-signed]";}
    }
    // Only the trusted adapter calls this after authenticating transport or identifying a local connect failure.
    Result record(Request request,Outcome outcome,String observed,long count,String peer,String nonce,
            String engine,String signatures,Map<Integer,String> replies,Freshness before,Freshness after,Instant completedAt) {
        var t=new Transcript(this,request,outcome,observed,count,peer,nonce,engine,signatures,replies,before,after,completedAt);
        return new Result(outcome,request.attemptId(),observed,settings.serverName(),engine,signatures,t);
    }
    Instant now(){return Objects.requireNonNull(settings.trustedTime().get());}
    /** Export metadata only after this process's verifier accepts its own opaque record.
     * This is not transferable authorization; only the independent service may persist it. */
    public Binding binding(Request request,Result result) {
        if(!verify(request,result))throw new SecurityException("Unverified scanner binding");
        Transcript t=result.transcript();
        if(t.outcome!=Outcome.CLEAN && t.outcome!=Outcome.INFECTED)throw new SecurityException("No conclusive binding");
        return new Binding(t.peer,t.nonce,t.before,t.after,t.completedAt,t.digest);
    }
    public record Binding(String peer,String localSession,Freshness before,Freshness after,
                          Instant completedAt,String transcriptDigest) {}
    boolean fresh(Freshness evidence,Context context,Instant now) {
        if(evidence==null || !context.equals(evidence.context()) || !digest(evidence.evidenceSha256())
                || evidence.databasePublishedAt()==null || evidence.observedAt()==null)return false;
        Instant published=evidence.databasePublishedAt(),observed=evidence.observedAt();
        return !published.isBefore(now.minus(Duration.ofHours(24)))
                && !published.isAfter(now.plus(Duration.ofMinutes(5)))
                && !observed.isBefore(now.minus(Duration.ofMinutes(5)))
                && !observed.isAfter(now.plus(Duration.ofMinutes(5)))
                && !published.isAfter(observed.plus(Duration.ofMinutes(5)));
    }
    @Override public boolean verify(Request request,Result result) {
        return verifyAt(request,result,now());
    }
    @Override public boolean verifyAt(Request request,Result result,Instant now) {
        Objects.requireNonNull(now);
        if(result==null || result.transcript()==null)return false;
        Transcript t=result.transcript();
        if(t.issuer!=this || t.outcome!=result.outcome() || !request.receiptId().equals(t.request.receiptId())
                || !request.attemptId().equals(t.request.attemptId()) || !request.attemptId().equals(result.attemptId())
                || request.fencingGeneration()!=t.request.fencingGeneration()
                || !request.expectedSha256().equals(t.request.expectedSha256())
                || !PlatformReceiptFingerprint.hash(request.originalBytes()).equals(request.expectedSha256())
                || !Objects.equals(t.observed,result.observedSha256())
                || !settings.serverName().equals(result.scannerIdentity())
                || !Objects.equals(t.engine,result.engineVersion()) || !Objects.equals(t.signatures,result.signatureVersion()))return false;
        if(t.completedAt.isAfter(now.plusSeconds(300)) || t.completedAt.isBefore(now.minusSeconds(300)))return false;
        if(t.outcome==Outcome.TRANSIENT_FAILURE) return t.replies.isEmpty() && t.count==0 && t.peer.isEmpty();
        if(t.outcome!=Outcome.CLEAN && t.outcome!=Outcome.INFECTED)return false;
        Context context=new Context(t.peer,t.engine,t.signatures,t.nonce);
        return settings.peerCertificateSha256().equals(t.peer) && request.originalBytes().length==t.count
                && request.expectedSha256().equals(t.observed) && t.replies.size()==4
                && "PONG".equals(t.replies.get(1)) && Objects.equals(t.replies.get(2),t.replies.get(4))
                && PlatformReceiptClamdClassification.classify(t.replies.get(3))==t.outcome
                && fresh(t.before,context,now) && fresh(t.after,context,now)
                && !t.after.observedAt().isBefore(t.before.observedAt())
                && t.before.databasePublishedAt().equals(t.after.databasePublishedAt());
    }
}
