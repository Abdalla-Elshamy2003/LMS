package com.manarah.platformsubscription;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.Instant;

@Entity
@Table(name = "platform_subscriptions")
@Getter @Setter
public class PlatformSubscription {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private Long tenantId;
    @Column(nullable = false)
    private Long planId;
    @Column(nullable = false)
    private String status;
    @Column(nullable = false)
    private Instant startsAt;
    @Column(nullable = false)
    private Instant expiresAt;
    private Instant graceEndsAt;
}
