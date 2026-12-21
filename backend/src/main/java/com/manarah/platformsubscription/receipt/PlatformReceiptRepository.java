package com.manarah.platformsubscription.receipt;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.time.Instant;
import java.sql.Timestamp;

@Repository
public class PlatformReceiptRepository {
    private final JdbcTemplate jdbc;
    public PlatformReceiptRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }
    public boolean bound(long id, String reference) {
        try { return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM platform_applications WHERE id=? AND public_ref=?)", Boolean.class, id, reference)); }
        catch (org.springframework.dao.DataAccessException e) { throw PlatformReceiptException.unavailable(); }
    }
    public long invoice(long app) {
        try { return jdbc.queryForObject("SELECT id FROM platform_application_invoices WHERE application_id=?", Long.class, app); }
        catch (org.springframework.dao.DataAccessException e) { throw PlatformReceiptException.unavailable(); }
    }
    public Instant now() { return jdbc.queryForObject("SELECT clock_timestamp()", Timestamp.class).toInstant(); }
    public String replay(PlatformApplicationAccess a, String keyHash, String fingerprint) {
        try { return jdbc.queryForObject("SELECT public.s1_receipt_replay(?, ?, decode(?,'hex'), decode(?,'hex'), ?)", String.class,
                a.applicationId, a.publicRef, keyHash, fingerprint, Timestamp.from(a.expiresAt)); }
        catch (org.springframework.dao.DataAccessException e) { throw mapped(e); }
    }
    public String accept(PlatformApplicationAccess a, String keyHash, String fingerprint, PlatformReceiptDtos.Payload p, String type) {
        var m = p.metadata();
        try {
            return jdbc.queryForObject("SELECT public.s1_accept_receipt(?, ?, ?, decode(?,'hex'), decode(?,'hex'), ?, ?, decode(?,'hex'), ?, ?, ?, ?, ?, ?)", String.class,
                    a.applicationId, a.publicRef, Timestamp.from(a.expiresAt), keyHash, fingerprint,
                    p.image(), p.originalMetadata(), p.imageHash(), type, m.declaredAmount(), m.declaredCurrency(),
                    m.transferReference(), m.transferTimestamp() == null ? null : Timestamp.from(m.transferTimestamp()), m.senderInformation());
        } catch (org.springframework.dao.DataAccessException e) { throw mapped(e); }
    }
    private static PlatformReceiptException mapped(Exception e) {
        for (Throwable t = e; t != null; t = t.getCause()) if (t instanceof java.sql.SQLException sql) {
            String state = sql.getSQLState();
            if ("SR401".equals(state)) return PlatformReceiptException.unauthorized();
            if ("SR409".equals(state)) return new PlatformReceiptException(409, "IDEMPOTENCY_CONFLICT");
            if ("SR410".equals(state)) return new PlatformReceiptException(409, "INVOICE_EXPIRED");
            if ("SR411".equals(state)) return new PlatformReceiptException(409, "RECEIPT_INTAKE_SUSPENDED");
            if ("SR412".equals(state)) return new PlatformReceiptException(409, "RECEIPT_QUOTA_EXCEEDED");
            if ("SR413".equals(state)) return new PlatformReceiptException(409, "RECEIPT_INTAKE_INELIGIBLE");
        }
        return PlatformReceiptException.unavailable();
    }
}
