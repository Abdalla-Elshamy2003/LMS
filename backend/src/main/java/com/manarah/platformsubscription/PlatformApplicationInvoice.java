package com.manarah.platformsubscription;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "platform_application_invoices")
@Getter @Setter
public class PlatformApplicationInvoice {
    public static final String UNPAID = "UNPAID";
    public static final String PAID = "PAID";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, updatable = false)
    private Long applicationId;
    @Column(nullable = false, precision = 12, scale = 2, updatable = false)
    private BigDecimal amount;
    @Column(nullable = false, length = 3, updatable = false)
    private String currency;
    @Column(nullable = false)
    private String status = UNPAID;
    @Column(nullable = false, updatable = false)
    private Instant issuedAt;
    @Column(nullable = false, updatable = false)
    private Instant expiresAt;
}
