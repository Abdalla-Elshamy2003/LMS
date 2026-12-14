package com.manarah.platformsubscription.receipt;

import javax.sql.DataSource;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;

/** Supply a dedicated scan-capability datasource. No direct protected-table access. */
public class PlatformReceiptScanRepository {
    private final DataSource source;
    public PlatformReceiptScanRepository(DataSource source){this.source=Objects.requireNonNull(source);}
    public ScanClaim claim(UUID worker,String scanner) {
        return query(source,"SELECT receipt_id,fencing_generation,attempt_count FROM public.s1w_scan_claim(?,?,1,30)",
            r->r.next()?new ScanClaim(r.getObject(1,UUID.class),worker,r.getLong(2),r.getInt(3)):null,worker,scanner);
    }
    public Evidence evidence(ScanClaim c) {
        return query(source,"SELECT original_image,image_sha256 FROM public.s1w_scan_evidence(?,?,?)",
            r->{if(!r.next())throw new OwnershipLost();return new Evidence(r.getBytes(1),HexFormat.of().formatHex(r.getBytes(2)));},
            c.receiptId(),c.workerId(),c.generation());
    }
    public void heartbeat(ScanClaim c){call(source,"SELECT public.s1w_scan_heartbeat(?,?,?,30)",c.receiptId(),c.workerId(),c.generation());}
    public int recover(){return query(source,"SELECT public.s1w_scan_recover(100)",r->{r.next();return r.getInt(1);});}
    /** Fresh, short autocommit query; also suitable as the explicitly configured adapter's trusted clock. */
    public java.time.Instant databaseNow(){return query(source,"SELECT clock_timestamp()",r->{r.next();return r.getTimestamp(1).toInstant();});}
    public void finish(ScanClaim c,PlatformReceiptScanner.Outcome outcome,byte[] auditDigest,
                       String observedHash,String engine,String signatures,UUID outage) {
        call(source,"SELECT public.s1w_scan_finish(?,?,?,?,?,?,?,?,?)",c.receiptId(),c.workerId(),c.generation(),outcome.name(),
            auditDigest,observedHash==null?null:HexFormat.of().parseHex(observedHash),engine,signatures,outage);
    }
}
