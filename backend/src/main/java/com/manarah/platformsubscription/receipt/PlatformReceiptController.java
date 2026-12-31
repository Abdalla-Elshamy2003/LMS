package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.io.IOException;
import java.util.Collections;

@RestController
public final class PlatformReceiptController {
    private final PlatformReceiptMultipartReader reader;
    private final PlatformReceiptService service;
    public PlatformReceiptController(PlatformReceiptMultipartReader reader, PlatformReceiptService service) { this.reader = reader; this.service = service; }
    @PostMapping(value = "/api/public/platform/applications/{publicRef}/payment-receipts", consumes = "multipart/form-data", produces = "application/json")
    public ResponseEntity<String> submit(HttpServletRequest r) throws IOException {
        if (!(r.getAttribute(PlatformApplicationAccess.ATTRIBUTE) instanceof PlatformApplicationAccess a)) throw PlatformReceiptException.unauthorized();
        var keys = Collections.list(r.getHeaders("Idempotency-Key"));
        if (keys.size() != 1 || !keys.get(0).matches("[A-Za-z0-9._:-]{16,128}")) throw PlatformReceiptException.invalid();
        return ResponseEntity.status(201).header("Cache-Control", "no-store")
                .body(service.submit(a, keys.get(0), reader.read(r)));
    }
}
