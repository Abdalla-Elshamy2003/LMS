package com.manarah.platformsubscription;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.Date;

/** Domain-separated from login JWTs: an application token can never authenticate a user. */
@Service
public class PlatformApplicationTokenService {
    private static final String PURPOSE = "platform-application";
    private final SecretKey key;

    public PlatformApplicationTokenService(@Value("${manarah.security.jwt.secret}") String configuredSecret) {
        try {
            byte[] source;
            try { source = Base64.getDecoder().decode(configuredSecret); }
            catch (IllegalArgumentException ex) { source = configuredSecret.getBytes(StandardCharsets.UTF_8); }
            if (source.length < 32) throw new IllegalStateException("Application token secret is too short");
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(source, "HmacSHA256"));
            key = Keys.hmacShaKeyFor(mac.doFinal("manarah:platform-application:v1".getBytes(StandardCharsets.UTF_8)));
        } catch (java.security.GeneralSecurityException ex) {
            throw new IllegalStateException("Application token signing unavailable", ex);
        }
    }

    public String issue(PlatformApplication application) {
        Instant issued = application.getSubmittedAt();
        return Jwts.builder().subject(String.valueOf(application.getId()))
                .claim("purpose", PURPOSE).claim("publicRef", application.getPublicRef())
                .issuedAt(Date.from(issued))
                .expiration(Date.from(issued.plus(30, ChronoUnit.DAYS)))
                .signWith(key).compact();
    }

    public void verify(String token, Long applicationId, String publicRef) {
        try {
            Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
            if (PURPOSE.equals(claims.get("purpose", String.class))
                    && String.valueOf(applicationId).equals(claims.getSubject())
                    && publicRef.equals(claims.get("publicRef", String.class))) return;
        } catch (RuntimeException ignored) {
            // Invalid, expired, or signed for a different purpose.
        }
            throw new com.manarah.common.exception.ApiExceptions.ForbiddenException("Application token scope denied");
    }
}
