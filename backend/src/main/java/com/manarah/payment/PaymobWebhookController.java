package com.manarah.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.manarah.payment.gateway.PaymobGatewayService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Receives Paymob's "Transaction Processed Callback" (server-to-server, POST) once a course
 * payment settles. Public/unauthenticated on purpose (see SecurityConfig) — Paymob calls this
 * directly with no JWT; {@link PaymobGatewayService#verifyWebhookHmac} is the only trust check.
 *
 * <p>Like the WhatsApp webhook, this round trip cannot be exercised end-to-end from this
 * sandboxed environment (no public HTTPS URL registered with Paymob, and no live merchant
 * credentials) — the payload parsing and HMAC verification follow Paymob's documented shape
 * exactly and are testable with a simulated POST, but an actual Paymob-to-container call has not
 * been observed here.
 */
@RestController
@RequestMapping("/api/payments/paymob")
public class PaymobWebhookController {

    private static final Logger log = LoggerFactory.getLogger(PaymobWebhookController.class);

    private final PaymobGatewayService gateway;
    private final CourseCheckoutService checkout;

    public PaymobWebhookController(PaymobGatewayService gateway, CourseCheckoutService checkout) {
        this.gateway = gateway;
        this.checkout = checkout;
    }

    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(@RequestParam(required = false) String hmac, @RequestBody JsonNode payload) {
        JsonNode obj = payload.path("obj");
        String receivedHmac = (hmac != null && !hmac.isBlank()) ? hmac : payload.path("hmac").asText(null);
        if (!gateway.verifyWebhookHmac(obj, receivedHmac)) {
            log.warn("[PAYMOB WEBHOOK] HMAC verification failed or gateway not enabled — ignoring callback");
            return ResponseEntity.ok().build();
        }
        // Only fields the signature covers are used: merchant_order_id isn't one of them, order.id is.
        boolean settled = obj.path("success").asBoolean(false) && !obj.path("pending").asBoolean(false)
                && !obj.path("is_refunded").asBoolean(false) && !obj.path("is_voided").asBoolean(false);
        // Money given back closes what it bought. The original payment comes again with one of these two signed flags set.
        boolean returned = obj.path("is_refunded").asBoolean(false) || obj.path("is_voided").asBoolean(false);
        if (settled || returned) {
            try {
                if (returned) checkout.refunded(obj.path("order").path("id").asText(""), obj.path("id").asText(""),
                        obj.path("is_voided").asBoolean(false) ? -1 : obj.path("refunded_amount_cents").asLong(-1));
                else checkout.confirmPaid(obj.path("order").path("id").asText(""), obj.path("id").asText(""),
                        obj.path("amount_cents").asLong(-1), obj.path("currency").asText(""));
            } catch (RuntimeException e) {
                // Not recorded: answer with an error so the gateway sends it again, instead of losing a real payment.
                log.error("[PAYMOB WEBHOOK] failed to record payment or refund for gateway order {}", obj.path("order").path("id").asText(""), e);
                return ResponseEntity.internalServerError().build();
            }
        }
        return ResponseEntity.ok().build();
    }
}
