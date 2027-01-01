package com.manarah.security;

import com.manarah.platformsubscription.receipt.PlatformReceiptProperties;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Whose address rate limits and watch logs see. Public addresses here are the documentation ranges. */
class ClientIpTest {
    private final PlatformReceiptProperties settings = new PlatformReceiptProperties();
    private final TrustedClientIpResolver ips = new TrustedClientIpResolver(settings);

    private String ip(String peer, String forwarded) {
        var r = new MockHttpServletRequest();
        r.setRemoteAddr(peer);
        if (forwarded != null) r.addHeader("X-Forwarded-For", forwarded);
        return ips.bestEffort(r);
    }

    @Test void behindOurProxiesTheVisitorIsWhoTheProxySaw() {
        assertThat(ip("172.18.0.5", "203.0.113.7")).isEqualTo("203.0.113.7");
        assertThat(ip("172.18.0.5", "203.0.113.7, 172.18.0.1")).isEqualTo("203.0.113.7");
    }

    @Test void aHeaderTheVisitorWroteIsNeverReached() {
        assertThat(ip("172.18.0.5", "198.51.100.1, 203.0.113.7, 172.18.0.1")).isEqualTo("203.0.113.7");
        assertThat(ip("203.0.113.7", "198.51.100.1")).as("straight to the backend").isEqualTo("203.0.113.7");
        assertThat(ip("172.18.0.5", "junk, 203.0.113.7")).isEqualTo("203.0.113.7");
    }

    @Test void withoutAUsableHeaderItIsThePeer() {
        assertThat(ip("172.18.0.5", null)).isEqualTo("172.18.0.5");
        assertThat(ip("172.18.0.5", "junk")).isEqualTo("172.18.0.5");
    }

    @Test void configuredProxiesDecideWhenTheyAreSet() {
        settings.setTrustedBoundaryVerified(true);
        settings.setTrustedProxyCidrs(List.of("172.18.0.5/32"));
        assertThat(ip("172.18.0.5", "198.51.100.1, 203.0.113.7")).isEqualTo("203.0.113.7");
        assertThat(ip("172.18.0.9", "198.51.100.1")).as("not a proxy we named").isEqualTo("172.18.0.9");
    }
}
