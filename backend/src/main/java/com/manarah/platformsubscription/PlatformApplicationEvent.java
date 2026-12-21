package com.manarah.platformsubscription;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.Instant;

@Entity
@Table(name = "platform_application_events")
@Getter @Setter
public class PlatformApplicationEvent {
    public static final String APPLICATION_SUBMITTED = "APPLICATION_SUBMITTED";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false)
    private Long applicationId;
    @Column(nullable = false)
    private String eventType;
    @Column(nullable = false)
    private Instant occurredAt;
}
