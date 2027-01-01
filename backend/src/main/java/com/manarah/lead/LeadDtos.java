package com.manarah.lead;

import java.time.Instant;

/** LeadService checks the request, so every refusal carries its own Arabic message. */
public class LeadDtos {

    public record ContactRequest(String fullName, String email, String phone,
                                 String institutionType, String expectedStudents, String message) {
    }

    public record LeadView(Long id, String fullName, String email, String phone, String institutionType,
                           String expectedStudents, String message, String status, Instant createdAt) {
    }
}
