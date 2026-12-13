package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.annotation.Order;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import java.io.IOException;

@Order(-100)
@RestControllerAdvice(assignableTypes = PlatformReceiptController.class)
public final class PlatformReceiptExceptionHandler {
    private final PlatformReceiptErrorWriter errors;
    public PlatformReceiptExceptionHandler(PlatformReceiptErrorWriter errors) { this.errors = errors; }
    @ExceptionHandler(PlatformReceiptException.class)
    public void receipt(PlatformReceiptException e, HttpServletResponse response) throws IOException { errors.write(response, e); }
    @ExceptionHandler(Exception.class)
    public void other(Exception e, HttpServletResponse response) throws IOException { errors.write(response, PlatformReceiptException.unavailable()); }
}
