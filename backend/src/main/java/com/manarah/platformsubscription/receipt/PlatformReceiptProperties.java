package com.manarah.platformsubscription.receipt;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;
import java.util.List;

@Component
@ConfigurationProperties("manarah.receipts")
public class PlatformReceiptProperties {
    public static final int IMAGE_BYTES = 3_000_000, METADATA_BYTES = 8192, REQUEST_BYTES = 3_065_536;
    public static final long INVOICE_BYTES = 15_000_000;
    public static final int RECEIPTS = 5;
    private boolean enabled;
    private boolean trustedBoundaryVerified;
    private List<String> trustedProxyCidrs = List.of();
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean value) { enabled = value; }
    public boolean isTrustedBoundaryVerified() { return trustedBoundaryVerified; }
    public void setTrustedBoundaryVerified(boolean value) { trustedBoundaryVerified = value; }
    public List<String> getTrustedProxyCidrs() { return trustedProxyCidrs; }
    public void setTrustedProxyCidrs(List<String> value) { trustedProxyCidrs = List.copyOf(value); }
}
