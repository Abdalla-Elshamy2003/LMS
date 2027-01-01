package com.manarah.security;

import com.manarah.platformsubscription.receipt.PlatformReceiptException;
import com.manarah.platformsubscription.receipt.PlatformReceiptProperties;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.web.util.matcher.IpAddressMatcher;
import org.springframework.stereotype.Component;
import java.net.InetAddress;
import java.util.*;

@Component
public final class TrustedClientIpResolver {
    private final PlatformReceiptProperties properties;
    public TrustedClientIpResolver(PlatformReceiptProperties properties) { this.properties = properties; }
    public String resolve(HttpServletRequest r) {
        if (!properties.isTrustedBoundaryVerified() || properties.getTrustedProxyCidrs().isEmpty()) throw PlatformReceiptException.unavailable();
        try {
            String peer = literal(r.getRemoteAddr());
            if (!trusted(peer)) throw PlatformReceiptException.unavailable();
            var values = Collections.list(r.getHeaders("X-Forwarded-For"));
            if (values.size() != 1 || values.get(0).length() > 2048 || r.getHeader("Forwarded") != null) throw PlatformReceiptException.unavailable();
            String[] chain = values.get(0).split(",", -1);
            if (chain.length == 0 || chain.length > 16) throw PlatformReceiptException.unavailable();
            List<String> addresses = new ArrayList<>();
            for (String value : chain) addresses.add(literal(value.trim()));
            for (int i = addresses.size()-1; i >= 0; i--) if (!trusted(addresses.get(i))) return addresses.get(i);
            throw PlatformReceiptException.unavailable();
        } catch (PlatformReceiptException e) { throw e; }
        catch (Exception e) { throw PlatformReceiptException.unavailable(); }
    }

    /**
     * The caller's address for rate limits and logs, never failing. With trusted proxies configured it is the strict
     * answer above, or the socket peer when that refuses. Without them, a private peer is taken for our own proxy and
     * the header is read from its right-hand end, where proxies append: what a visitor puts in the header themselves
     * sits further left and is never reached.
     */
    public String bestEffort(HttpServletRequest r) {
        String peer = r.getRemoteAddr();
        if (properties.isTrustedBoundaryVerified() && !properties.getTrustedProxyCidrs().isEmpty()) {
            try { return resolve(r); } catch (PlatformReceiptException e) { return peer; }
        }
        if (!internal(peer)) return peer;
        String[] chain = String.join(",", Collections.list(r.getHeaders("X-Forwarded-For"))).split(",");
        String nearest = null;
        for (int i = chain.length - 1; i >= 0; i--) {
            String address;
            try { address = literal(chain[i].trim()); } catch (Exception e) { break; }
            if (!internal(address)) return address;
            if (nearest == null) nearest = address;
        }
        return nearest == null ? peer : nearest;
    }
    /** A private, loopback or link-local address: one of our own machines, never a visitor. */
    public static boolean internal(String ip) {
        try {
            InetAddress a = InetAddress.getByName(literal(ip));
            boolean uniqueLocalV6 = a.getAddress().length == 16 && (a.getAddress()[0] & 0xfe) == 0xfc;
            return a.isLoopbackAddress() || a.isSiteLocalAddress() || a.isLinkLocalAddress() || uniqueLocalV6;
        } catch (Exception e) { return false; }
    }
    private boolean trusted(String ip) { return properties.getTrustedProxyCidrs().stream().anyMatch(c -> new IpAddressMatcher(c).matches(ip)); }
    private static String literal(String input) throws Exception {
        if (input == null || !input.matches("[0-9A-Fa-f:.]+") || (!input.contains(":") && !input.matches("[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+")))
            throw PlatformReceiptException.unavailable();
        return InetAddress.getByName(input).getHostAddress();
    }
}
