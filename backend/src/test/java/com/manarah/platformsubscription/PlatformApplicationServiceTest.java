package com.manarah.platformsubscription;

import com.manarah.common.exception.ApiExceptions.BadRequestException;
import com.manarah.common.exception.ApiExceptions.ConflictException;
import com.manarah.common.exception.ApiExceptions.ForbiddenException;
import com.manarah.common.exception.ApiExceptions.NotFoundException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PlatformApplicationServiceTest {
    private final PlatformPlanRepository plans = mock(PlatformPlanRepository.class);
    private final PlatformApplicationRepository applications = mock(PlatformApplicationRepository.class);
    private final PlatformApplicationInvoiceRepository invoices = mock(PlatformApplicationInvoiceRepository.class);
    private final PlatformApplicationEventRepository events = mock(PlatformApplicationEventRepository.class);
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final PlatformApplicationTokenService tokens = new PlatformApplicationTokenService(
            "dGVzdC1vbmx5LW1hbmFyYWgtand0LXNlY3JldC0zMi1ieXRlcy1taW4=");
    private final PlatformApplicationService service = new PlatformApplicationService(
            plans, applications, invoices, events, tokens, jdbc);
    private PlatformPlan published;

    @BeforeEach
    void plan() {
        published = new PlatformPlan();
        published.setId(7L);
        published.setCode("MONTHLY");
        published.setName("Monthly");
        published.setPrice(new BigDecimal("125.00"));
        published.setCurrency("EGP");
        PlatformPlanCatalogContractTest.complete(published);
        published.setPublished(true);
        when(plans.findById(7L)).thenReturn(Optional.of(published));
    }

    private PlatformApplicationDtos.SubmitRequest request(String name) {
        return new PlatformApplicationDtos.SubmitRequest(7L, "CENTER", name, " Owner@Example.Test ",
                "+201234567890", "Example Center", "Training center", "50-200", "3", null);
    }

    @Test
    void publicCatalogContainsOnlyPublishedPlans() {
        when(plans.findByPublishedTrueOrderByIdAsc()).thenReturn(List.of(published));
        assertThat(service.plans()).extracting(PlatformApplicationDtos.PublicPlanView::code)
                .containsExactly("MONTHLY");
        verify(plans).findByPublishedTrueOrderByIdAsc();
    }

    @Test
    void missingAndDraftPlansCannotBeSubmitted() {
        when(plans.findById(7L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.submit("idempotency-key-0001", request("Owner")))
                .isInstanceOf(NotFoundException.class);
        published.setPublished(false);
        when(plans.findById(7L)).thenReturn(Optional.of(published));
        assertThatThrownBy(() -> service.submit("idempotency-key-0002", request("Owner")))
                .isInstanceOf(NotFoundException.class);
        verifyNoInteractions(invoices, events);
    }

    @Test
    void validatesKeyAndApplicantFieldsBeforeWrites() {
        assertThatThrownBy(() -> service.submit(null, request("Owner"))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.submit("idempotency-key-0001", request(" ")))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.submit("idempotency-key-0001", new PlatformApplicationDtos.SubmitRequest(
                7L, "ADMIN", "Owner", "owner@example.test", "+201234567890", "Example", null, null, null, null)))
                .isInstanceOf(BadRequestException.class);
        verifyNoInteractions(applications, invoices, events);
    }

    @Test
    void createsSnapshotInvoiceAndEventThenReplaysIdentically() throws Exception {
        AtomicReference<PlatformApplication> created = new AtomicReference<>();
        AtomicReference<PlatformApplicationInvoice> billed = new AtomicReference<>();
        when(applications.findByIdempotencyKeyHash(anyString())).thenAnswer(invocation ->
                Optional.ofNullable(created.get()));
        when(applications.saveAndFlush(any())).thenAnswer(invocation -> {
            PlatformApplication a = invocation.getArgument(0);
            a.setId(11L);
            created.set(a);
            return a;
        });
        when(invoices.saveAndFlush(any())).thenAnswer(invocation -> {
            PlatformApplicationInvoice invoice = invocation.getArgument(0);
            invoice.setId(19L);
            billed.set(invoice);
            return invoice;
        });
        when(invoices.findByApplicationId(11L)).thenAnswer(invocation -> Optional.ofNullable(billed.get()));
        var first = service.submit("idempotency-key-0001", request("Owner"));
        assertThat(first.applicationStatus()).isEqualTo("SUBMITTED");
        assertThat(first.invoiceStatus()).isEqualTo("UNPAID");
        assertThat(first.publicRef()).startsWith("SUB-");
        assertThat(Duration.between(first.submittedAt(), first.invoiceExpiresAt())).isEqualTo(Duration.ofDays(7));
        assertThat(created.get().getPlanPrice()).isEqualByComparingTo("125.00");
        assertThat(created.get().getPlanCurrency()).isEqualTo("EGP");
        assertThat(created.get().getEmail()).isEqualTo("owner@example.test");
        assertThat(created.get().getIdempotencyKeyHash()).doesNotContain("idempotency-key-0001");
        assertThat(billed.get().getAmount()).isEqualByComparingTo("125.00");
        published.setPrice(new BigDecimal("999.00"));
        var replay = service.submit("idempotency-key-0001", request("Owner"));
        assertThat(replay).isEqualTo(first);
        verify(applications, times(1)).saveAndFlush(any());
        verify(invoices, times(1)).saveAndFlush(any());
        verify(events, times(1)).saveAndFlush(argThat(e ->
                e.getApplicationId().equals(11L) && e.getEventType().equals("APPLICATION_SUBMITTED")));
        tokens.verify(first.accessToken(), 11L, first.publicRef());
        String claims = new String(Base64.getUrlDecoder().decode(first.accessToken().split("\\.")[1]),
                StandardCharsets.UTF_8);
        assertThat(claims).contains("\"purpose\":\"platform-application\"").doesNotContain("owner@example.test");
        var payload = new com.fasterxml.jackson.databind.ObjectMapper().readTree(claims);
        assertThat(payload.get("exp").asLong() - payload.get("iat").asLong()).isEqualTo(30L * 86400);
        assertThatThrownBy(() -> tokens.verify(first.accessToken(), 12L, first.publicRef()))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void changedPayloadWithSameKeyConflicts() {
        PlatformApplication existing = new PlatformApplication();
        existing.setRequestFingerprint("different");
        when(applications.findByIdempotencyKeyHash(anyString())).thenReturn(Optional.of(existing));
        assertThatThrownBy(() -> service.submit("idempotency-key-0001", request("Another")))
                .isInstanceOf(ConflictException.class);
        verify(applications, never()).saveAndFlush(any());
        verifyNoInteractions(invoices, events);
    }

    @Test
    void invoiceOrEventFailurePropagatesBeforeSuccess() {
        when(applications.saveAndFlush(any())).thenAnswer(invocation -> {
            PlatformApplication a = invocation.getArgument(0);
            a.setId(11L);
            return a;
        });
        when(invoices.saveAndFlush(any())).thenThrow(new IllegalStateException("invoice failure"));
        assertThatThrownBy(() -> service.submit("idempotency-key-0001", request("Owner")))
                .hasMessage("invoice failure");
        reset(invoices);
        when(invoices.saveAndFlush(any())).thenAnswer(invocation -> {
            PlatformApplicationInvoice invoice = invocation.getArgument(0);
            invoice.setId(19L);
            return invoice;
        });
        when(events.saveAndFlush(any())).thenThrow(new IllegalStateException("event failure"));
        assertThatThrownBy(() -> service.submit("idempotency-key-0002", request("Owner")))
                .hasMessage("event failure");
    }
}
