package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.annotation.Order;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import java.io.IOException;

@Order(-100)
@RestControllerAdvice(assignableTypes = {PlatformReceiptController.class, PlatformApplicationTrackingController.class})
public final class PlatformReceiptExceptionHandler {
    private final PlatformReceiptErrorWriter errors;
    public PlatformReceiptExceptionHandler(PlatformReceiptErrorWriter errors) { this.errors = errors; }
    @ExceptionHandler(PlatformReceiptException.class)
    public void receipt(PlatformReceiptException e, HttpServletRequest request, HttpServletResponse response) throws IOException {
        if (PlatformApplicationTrackingRoutes.reference(request) != null) errors.writeTracking(response, e);
        else errors.write(response, e);
    }
    @ExceptionHandler(Exception.class)
    public void other(Exception e, HttpServletRequest request, HttpServletResponse response) throws IOException {
        if (PlatformApplicationTrackingRoutes.reference(request) != null) errors.writeTracking(response, PlatformApplicationTrackingRoutes.unavailable());
        else errors.write(response, PlatformReceiptException.unavailable());
    }
}
