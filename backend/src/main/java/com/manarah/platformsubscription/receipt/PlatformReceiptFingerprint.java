package com.manarah.platformsubscription.receipt;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import org.springframework.stereotype.Component;

@Component
public final class PlatformReceiptFingerprint {
    public static String hash(byte[] bytes) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)); }
        catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException("SHA-256 unavailable", e); }
    }
    public String fingerprint(long app, long invoice, PlatformReceiptDtos.Payload payload) {
        var m = payload.metadata();
        var out = new ByteArrayOutputStream();
        String[] fields = {"S1_V1", Long.toString(app), Long.toString(invoice), "INSTAPAY",
                m.declaredAmount().toPlainString(), m.declaredCurrency(), m.transferReference(),
                m.transferTimestamp() == null ? null : m.transferTimestamp().toString(), m.senderInformation(),
                payload.imageHash(), Integer.toString(payload.image().length)};
        for (String field : fields) {
            byte[] b = (field == null ? "" : field).getBytes(StandardCharsets.UTF_8);
            out.writeBytes((b.length + ":").getBytes(StandardCharsets.US_ASCII)); out.writeBytes(b);
        }
        return hash(out.toByteArray());
    }
    public String keyHash(String key) {
        if (key == null || !key.matches("[A-Za-z0-9._:-]{16,128}")) throw PlatformReceiptException.invalid();
        return hash(key.getBytes(StandardCharsets.US_ASCII));
    }
}
