package com.manarah.platformsubscription;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import static com.manarah.platformsubscription.PlatformApplicationDtos.*;

@RestController
@RequestMapping("/api/public/platform")
public class PlatformApplicationController {
    private final PlatformApplicationService service;

    public PlatformApplicationController(PlatformApplicationService service) {
        this.service = service;
    }

    @GetMapping("/plans")
    public List<PublicPlanView> plans() {
        return service.plans();
    }

    @PostMapping("/applications")
    public ResponseEntity<SubmitResponse> submit(@RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                  @RequestBody SubmitRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).cacheControl(CacheControl.noStore())
                .body(service.submit(key, request));
    }
}
