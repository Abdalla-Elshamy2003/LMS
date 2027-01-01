package com.manarah.platformsubscription;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "platform_applications")
@Getter @Setter
public class PlatformApplication {
    public static final String SUBMITTED = "SUBMITTED";
    public static final String PAYMENT_CONFIRMED = "PAYMENT_CONFIRMED";
    public static final String APPROVED = "APPROVED";
    public static final String REJECTED = "REJECTED";

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String publicRef;
    @Column(nullable = false, unique = true, length = 64)
    private String idempotencyKeyHash;
    @Column(nullable = false, length = 64)
    private String requestFingerprint;
    @Column(nullable = false)
    private String accountType;
    @Column(nullable = false)
    private String fullName;
    @Column(nullable = false)
    private String email;
    @Column(nullable = false)
    private String phone;
    @Column(nullable = false)
    private String institutionName;
    private String institutionType;
    private String expectedStudents;
    private String expectedTeachers;
    @Column(columnDefinition = "TEXT")
    private String message;
    @Column(nullable = false, updatable = false)
    private Long planId;
    @Column(nullable = false, updatable = false)
    private String planCode;
    @Column(nullable = false, updatable = false)
    private String planName;
    @Column(nullable = false, precision = 12, scale = 2, updatable = false)
    private BigDecimal planPrice;
    @Column(nullable = false, length = 3, updatable = false)
    private String planCurrency;
    @Column(nullable = false)
    private String status = SUBMITTED;
    @Column(nullable = false)
    private Instant submittedAt;
    /** Written by the review ({@code PlatformApplicationReviewService}); read here so the applicant can see the outcome. */
    @Column(insertable = false, updatable = false)
    private String rejectReason;
    @Column(columnDefinition = "TEXT", insertable = false, updatable = false)
    private String rejectMessage;
}
