package com.manarah.security;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HexFormat;

/** Tokens signed out before they expired. Only their hash is kept, and only until the token would have died anyway. */
@Component
public class RevokedTokens {
    private final JdbcTemplate jdbc;

    public RevokedTokens(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public void revoke(String token, Instant expiresAt) {
        jdbc.update("DELETE FROM revoked_tokens WHERE expires_at < now()");
        jdbc.update("INSERT INTO revoked_tokens(token_hash, expires_at) VALUES (?, ?) ON CONFLICT DO NOTHING", hash(token), Timestamp.from(expiresAt));
    }

    public boolean contains(String token) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT EXISTS(SELECT 1 FROM revoked_tokens WHERE token_hash = ?)", Boolean.class, hash(token)));
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
