package com.manarah.notification.channel;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Placeholder external senders for channels without a live integration yet.
 * Each logs what it WOULD send and returns false (not dispatched), so the delivery
 * is recorded as skipped rather than falsely sent.
 * WhatsApp, email and SMS have real adapters: {@link WhatsAppCloudApiSender},
 * {@link SmtpEmailSender}, {@link HttpSmsSender} — only PUSH is still a stub.
 */
public class StubSenders {

    private StubSenders() {
    }

    private static void log(Logger log, String channel, String title) {
        log.info("[{} STUB] outbound message skipped :: {}", channel, title);
    }

    @Component
    public static class PushSender implements ExternalMessageSender {
        private static final Logger log = LoggerFactory.getLogger(PushSender.class);
        public String channel() { return "PUSH"; }
        public boolean isDeliverable() { return false; }
        public boolean send(String recipient, String title, String body) {
            log(log, "PUSH", title);
            return false;
        }
    }
}
