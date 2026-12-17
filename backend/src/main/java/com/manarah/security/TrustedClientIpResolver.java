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
    private boolean trusted(String ip) { return properties.getTrustedProxyCidrs().stream().anyMatch(c -> new IpAddressMatcher(c).matches(ip)); }
    private static String literal(String input) throws Exception {
        if (input == null || !input.matches("[0-9A-Fa-f:.]+") || (!input.contains(":") && !input.matches("[0-9]+\\.[0-9]+\\.[0-9]+\\.[0-9]+")))
            throw PlatformReceiptException.unavailable();
        return InetAddress.getByName(input).getHostAddress();
    }
}
