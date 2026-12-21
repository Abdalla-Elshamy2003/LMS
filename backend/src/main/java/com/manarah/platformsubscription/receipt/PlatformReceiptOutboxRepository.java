package com.manarah.platformsubscription.receipt;

import javax.sql.DataSource;
import java.util.*;
import static com.manarah.platformsubscription.receipt.PlatformReceiptWorkerDtos.*;

/** Dedicated delivery-capability connection, independent of intake and monitoring. */
public class PlatformReceiptOutboxRepository {
    private final DataSource source;
    public PlatformReceiptOutboxRepository(DataSource source){this.source=Objects.requireNonNull(source);}
    public Alert claim(UUID worker) {
        return query(source,"SELECT id,fencing_generation,payload::text FROM public.s1w_delivery_claim(?,30)",r->{
            if(!r.next() || r.getObject(1)==null)return null;
            return new Alert(r.getObject(1,UUID.class),worker,r.getLong(2),r.getString(3));},worker);
    }
    public void heartbeat(Alert a){call(source,"SELECT public.s1w_delivery_heartbeat(?,?,?,30)",a.id(),a.workerId(),a.generation());}
    public void recover(){call(source,"SELECT public.s1w_delivery_recover()");}
    public void finish(Alert a,PlatformReceiptAlertSink.Result result){
        call(source,"SELECT public.s1w_delivery_finish(?,?,?,?,?::jsonb)",a.id(),a.workerId(),a.generation(),result.name(),"{}");
    }
}
