package com.manarah.platformsubscription.receipt.authority;

import java.util.ServiceLoader;
import com.manarah.platformsubscription.receipt.*;

/** Separate process entry point. No provider registration, credentials or deployment are supplied. */
public final class PlatformReceiptConclusiveAuthorityMain {
    private PlatformReceiptConclusiveAuthorityMain() {}
    public static void main(String[] args)throws Exception {
        if(args.length!=1 || !"--enable-independent-authority".equals(args[0]))
            throw new SecurityException("Independent authority disabled by default");
        if(!PlatformReceiptConclusiveAuthority.classificationEstablished())
            throw new SecurityException("Pinned engine limit classification remains unverified; service disabled");
        var providers=ServiceLoader.load(PlatformReceiptAuthorityTrustProvider.class).stream().toList();
        if(providers.size()!=1)throw new SecurityException("Exactly one independently commissioned trust provider required");
        var service=new PlatformReceiptConclusiveResultService(providers.get(0).get());
        while(!Thread.currentThread().isInterrupted()) {
            if(!service.runOnce())Thread.sleep(250);
        }
    }
}
