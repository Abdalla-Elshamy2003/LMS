package com.manarah.platformsubscription.receipt;

import javax.net.ssl.SSLContext;
import java.net.InetAddress;
import java.time.*;
import java.util.Objects;
import java.util.function.Supplier;

/** Explicit configuration only. The TLS context must contain dedicated client keys and trust roots. */
public record PlatformReceiptClamdSettings(InetAddress address, int port, String serverName,
        String peerCertificateSha256, String clientCertificateSha256, SSLContext tls,
        Duration connectTimeout, Duration handshakeTimeout, Duration writeTimeout,
        Duration readTimeout, Duration totalTimeout, Supplier<Instant> trustedTime,
        LoadedSignatures loadedSignatures) {
    /** Trusted deployment boundary: must attest the actually loaded database on this peer and session,
     * not an updater file, VERSION date, service availability, or cached unrelated observation.
     * Called before and after scanning; implementations must be bounded and cancellation aware. */
    public interface LoadedSignatures {
        Freshness verify(Context context) throws Exception;
        /** Full authenticated VERSION metadata plus a local TLS session reference. Neither the
         * local nonce nor the session reference is a challenge acknowledged by clamd.
         * Implementations must bind these observations to independently verified loaded state. */
        default Freshness verify(Context context, String versionResponse, String localTlsSessionSha256) throws Exception {
            throw new SecurityException("Loaded-state correlation implementation required");
        }
    }
    public record Context(String peerPin, String engine, String signatures, String sessionNonce) {}
    public record Freshness(Context context, Instant databasePublishedAt, Instant observedAt,
                            String evidenceSha256) {}
    public PlatformReceiptClamdSettings {
        Objects.requireNonNull(address); Objects.requireNonNull(tls);
        Objects.requireNonNull(trustedTime); Objects.requireNonNull(loadedSignatures);
        if (!(address.isSiteLocalAddress() || address.isLoopbackAddress()) || port < 1 || port > 65535
                || serverName == null || !serverName.matches("[A-Za-z0-9.-]{1,200}")
                || !digest(peerCertificateSha256) || !digest(clientCertificateSha256))
            throw new IllegalArgumentException("Private endpoint and pinned identities required");
        for (Duration d : new Duration[]{connectTimeout, handshakeTimeout, writeTimeout, readTimeout, totalTimeout})
            if (d == null || d.isZero() || d.isNegative() || d.compareTo(Duration.ofMinutes(2)) > 0
                    || d.toMillis() < 1) throw new IllegalArgumentException("Invalid deadline");
    }
    static boolean digest(String value) { return value != null && value.matches("[a-f0-9]{64}"); }
    @Override public String toString() { return "ClamdSettings[redacted]"; }
}
