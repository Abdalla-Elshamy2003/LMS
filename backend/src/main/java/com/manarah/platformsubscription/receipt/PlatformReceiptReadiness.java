package com.manarah.platformsubscription.receipt;

import org.springframework.stereotype.Component;

@Component
public final class PlatformReceiptReadiness {
    /** Deliberately not configurable in S1-A: commissioning belongs to a later authorized stage. */
    public void requireNewAcceptance() { throw PlatformReceiptException.unavailable(); }
}
