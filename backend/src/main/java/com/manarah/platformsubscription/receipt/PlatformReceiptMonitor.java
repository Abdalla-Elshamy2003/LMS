package com.manarah.platformsubscription.receipt;

import javax.sql.DataSource;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;

/** Explicit invocation with a monitor-only datasource. Database owns clocks and obligations. */
public final class PlatformReceiptMonitor {
    public interface ObservationVerifier { boolean verify(String scanner,boolean recovered,UUID episode,byte[] evidence); }
    private final DataSource source;
    private final ObservationVerifier verifier;
    private final UUID worker;
    public PlatformReceiptMonitor(DataSource source,UUID worker){this(source,worker,(s,r,e,d)->false);}
    public PlatformReceiptMonitor(DataSource source,UUID worker,ObservationVerifier verifier){
        this.source=Objects.requireNonNull(source);this.worker=Objects.requireNonNull(worker);this.verifier=Objects.requireNonNull(verifier);
    }
    public int runOnce(){
        call(source,"SELECT public.s1w_worker_heartbeat('MONITOR',?)",worker);
        return query(source,"SELECT public.s1w_alert_due(100)",r->{r.next();return r.getInt(1);});
    }
    public UUID observe(String scanner,boolean recovered,UUID episode,byte[] evidenceDigest) {
        if(evidenceDigest==null || evidenceDigest.length!=32)throw new IllegalArgumentException("Recovery evidence digest required");
        byte[] copy=evidenceDigest.clone();
        if(!verifier.verify(scanner,recovered,episode,copy.clone()))throw new SecurityException("Unverified scanner observation");
        return query(source,"SELECT public.s1w_scanner_observe(?,?,?,?)",r->{r.next();return r.getObject(1,UUID.class);},
            scanner,recovered,episode,copy);
    }
}
