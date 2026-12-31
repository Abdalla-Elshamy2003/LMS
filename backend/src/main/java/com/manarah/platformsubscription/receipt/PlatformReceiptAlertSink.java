package com.manarah.platformsubscription.receipt;

import java.util.UUID;

/** No provider implementation is registered. Provider must reuse eventId for deduplication.
 * A successful send followed by a lost database acknowledgement can be sent again. */
public interface PlatformReceiptAlertSink {
    enum Result { DELIVERED, TRANSIENT_FAILURE, PERMANENT_FAILURE }
    Result deliver(UUID eventId,String immutablePayload) throws Exception;
}
