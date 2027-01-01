package com.manarah.platformsubscription.receipt;

import com.manarah.platformsubscription.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.*;
import java.util.Optional;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class PlatformApplicationTrackingServiceTest {
    final PlatformApplicationRepository applications = mock(PlatformApplicationRepository.class);
    final PlatformApplicationInvoiceRepository invoices = mock(PlatformApplicationInvoiceRepository.class);
    final PlatformReceiptRepository bindings = mock(PlatformReceiptRepository.class);
    final PlatformApplicationTokenService tokens = new PlatformApplicationTokenService(PlatformReceiptFoundationTest.SECRET);
    final Instant issued = Instant.now().minusSeconds(86400).truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
    PlatformApplication application;
    PlatformApplicationInvoice invoice;
    PlatformApplicationAccess credential;
    PlatformApplicationAccessService access;

    @BeforeEach void setup() {
        application = PlatformReceiptFoundationTest.application(issued);
        application.setStatus("SUBMITTED"); application.setPlanCode("ORIGINAL"); application.setPlanName("Original plan");
        application.setEmail("private@example.test"); application.setPhone("private-phone"); application.setMessage("private-message");
        invoice = new PlatformApplicationInvoice(); invoice.setId(7L); invoice.setApplicationId(1L);
        invoice.setAmount(new BigDecimal("125.00")); invoice.setCurrency("EGP"); invoice.setStatus("UNPAID");
        invoice.setIssuedAt(issued); invoice.setExpiresAt(issued.plusSeconds(7L * 86400));
        when(bindings.bound(1, application.getPublicRef())).thenReturn(true);
        access = new PlatformApplicationAccessService(tokens, bindings);
        credential = access.authorize(tokens.issue(application), application.getPublicRef());
        when(applications.findById(1L)).thenReturn(Optional.of(application));
        when(invoices.findByApplicationId(1L)).thenReturn(Optional.of(invoice));
    }
    PlatformApplicationTrackingService at(Instant time) {
        return new PlatformApplicationTrackingService(access, applications, invoices, Clock.fixed(time, ZoneOffset.UTC));
    }
    static void code(org.assertj.core.api.ThrowableAssert.ThrowingCallable action, int status, String code) {
        assertThatThrownBy(action).isInstanceOfSatisfying(PlatformReceiptException.class, e -> {
            assertThat(e.status).isEqualTo(status); assertThat(e.code).isEqualTo(code);
        });
    }
    @Test void snapshotsAndInstructionsAreMinimalAndNeverWrite() throws Exception {
        var service = at(issued.plusSeconds(1));
        var app = service.application(credential);
        assertThat(app.plan().code()).isEqualTo("ORIGINAL");
        assertThat(app.administrativeApprovalStatus()).isEqualTo("PENDING");
        assertThat(app.receiptIntakeEnabled()).isFalse();
        var bill = service.invoice(credential);
        assertThat(bill.amount()).isEqualByComparingTo("125.00");
        assertThat(bill.currency()).isEqualTo("EGP");
        assertThat(bill.financialConfirmationStatus()).isEqualTo("NOT_CONFIRMED");
        var instructions = service.instructions(credential);
        assertThat(instructions.availability()).isEqualTo("UNAVAILABLE");
        assertThat(instructions.reasonCode()).isEqualTo("PAYMENT_INSTRUCTIONS_NOT_CONFIGURED");
        assertThat(instructions.instructions()).isEmpty(); assertThat(instructions.receiptIntakeEnabled()).isFalse();
        String json = new com.fasterxml.jackson.databind.ObjectMapper().findAndRegisterModules().writeValueAsString(app);
        assertThat(json).doesNotContain("private", "accessToken", "applicationId", "receiptUrl");
        verify(applications, times(3)).findById(1L); verifyNoMoreInteractions(applications);
        verify(invoices, times(3)).findByApplicationId(1L); verifyNoMoreInteractions(invoices);
        verify(bindings, times(4)).bound(1, application.getPublicRef()); verifyNoMoreInteractions(bindings);
    }
    @Test void sevenDayBoundaryIsInclusiveAndDoesNotInvalidateReads() {
        assertThat(at(invoice.getExpiresAt().minusNanos(1)).invoice(credential).expired()).isFalse();
        assertThat(at(invoice.getExpiresAt()).invoice(credential).expired()).isTrue();
        assertThat(at(invoice.getExpiresAt().plusNanos(1)).invoice(credential).expired()).isTrue();
        assertThat(invoice.getExpiresAt()).isEqualTo(issued.plusSeconds(7L * 86400));
    }
    @Test void thirtyDayBoundaryAndExpiredCredential() {
        assertThat(at(issued.plusSeconds(30L * 86400 - 1)).invoice(credential)).isNotNull();
        code(() -> at(issued.plusSeconds(30L * 86400)).invoice(credential), 401, "APPLICATION_ACCESS_DENIED");
        code(() -> at(issued.plusSeconds(30L * 86400 + 1)).invoice(credential), 401, "APPLICATION_ACCESS_DENIED");
        var expiredApp = PlatformReceiptFoundationTest.application(Instant.now().minusSeconds(31L * 86400));
        code(() -> at(issued).application(new PlatformApplicationAccess(tokens.issue(expiredApp), 1,
                expiredApp.getPublicRef(), Instant.now().plusSeconds(60))), 401, "APPLICATION_ACCESS_DENIED");
    }
    @Test void currentStatesAreReadAndUnsupportedStatesFailClosed() {
        var service = at(issued);
        assertThat(service.application(credential).applicationStatus()).isEqualTo("SUBMITTED");
        application.setStatus("PAYMENT_CONFIRMED"); invoice.setStatus("PAID");
        assertThat(service.application(credential).administrativeApprovalStatus()).isEqualTo("PENDING");
        assertThat(service.invoice(credential).financialConfirmationStatus()).isEqualTo("FULLY_CONFIRMED");
        application.setStatus("APPROVED");
        assertThat(service.application(credential).administrativeApprovalStatus()).isEqualTo("APPROVED");
        application.setStatus("REJECTED");
        assertThat(service.application(credential).administrativeApprovalStatus()).isEqualTo("REJECTED");
        application.setStatus("SOMETHING_NEW"); invoice.setStatus("UNPAID");
        code(() -> service.application(credential), 503, "TRACKING_STATE_UNAVAILABLE");
        application.setStatus("SUBMITTED"); invoice.setStatus("REFUNDED");
        code(() -> service.invoice(credential), 503, "TRACKING_STATE_UNAVAILABLE");
        code(() -> service.instructions(credential), 503, "TRACKING_STATE_UNAVAILABLE");
    }
    @Test void currentBindingAndInvoiceOwnershipAreRequired() {
        when(bindings.bound(1, application.getPublicRef())).thenReturn(false);
        code(() -> at(issued).application(credential), 401, "APPLICATION_ACCESS_DENIED");
        when(bindings.bound(1, application.getPublicRef())).thenReturn(true);
        application.setPublicRef("SUB-" + "B".repeat(32));
        code(() -> at(issued).application(credential), 401, "APPLICATION_ACCESS_DENIED");
        application.setPublicRef(PlatformReceiptFoundationTest.REF); invoice.setApplicationId(2L);
        code(() -> at(issued).invoice(credential), 503, "TRACKING_UNAVAILABLE");
    }
    @Test void missingInvoiceAndDatabaseErrorsAreSanitized() {
        when(invoices.findByApplicationId(1L)).thenReturn(Optional.empty());
        code(() -> at(issued).invoice(credential), 503, "TRACKING_UNAVAILABLE");
        when(applications.findById(1L)).thenThrow(new IllegalStateException("private financial note"));
        code(() -> at(issued).application(credential), 503, "TRACKING_UNAVAILABLE");
    }
    @Test void operationsDeclareReadOnlyTransactions() throws Exception {
        for (String method : new String[]{"application", "invoice", "instructions"})
            assertThat(PlatformApplicationTrackingService.class.getMethod(method, PlatformApplicationAccess.class)
                    .getAnnotation(org.springframework.transaction.annotation.Transactional.class).readOnly()).isTrue();
    }
}
