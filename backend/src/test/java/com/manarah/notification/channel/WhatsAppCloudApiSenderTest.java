package com.manarah.notification.channel;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/** The request our WhatsApp sender builds, checked against a local stand-in for Meta's Cloud API. */
class WhatsAppCloudApiSenderTest {
    private HttpServer server;
    private final AtomicReference<String> path = new AtomicReference<>();
    private final AtomicReference<String> auth = new AtomicReference<>();
    private final AtomicReference<String> body = new AtomicReference<>();
    private volatile int status = 200;
    private volatile String reply = "{\"messaging_product\":\"whatsapp\",\"contacts\":[{\"wa_id\":\"201000535944\"}],\"messages\":[{\"id\":\"wamid.QA\"}]}";

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            path.set(ex.getRequestMethod() + " " + ex.getRequestURI().getPath());
            auth.set(ex.getRequestHeaders().getFirst("Authorization"));
            body.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] out = reply.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(status, out.length);
            ex.getResponseBody().write(out);
            ex.close();
        });
        server.start();
    }

    @AfterEach
    void stop() { server.stop(0); }

    private WhatsAppCloudApiSender sender() {
        return new WhatsAppCloudApiSender(true, "qa-token", "1234567890", "v20.0", "20",
                "http://127.0.0.1:" + server.getAddress().getPort());
    }

    @Test
    void sendsMetaShapedTextMessage() throws Exception {
        boolean sent = sender().send("010 0053 5944", "تنبيه غياب", "أحمد غاب النهارده — كلّم المستر");

        assertThat(sent).isTrue();
        assertThat(path.get()).isEqualTo("POST /v20.0/1234567890/messages");
        assertThat(auth.get()).isEqualTo("Bearer qa-token");
        JsonNode json = new ObjectMapper().readTree(body.get());
        assertThat(json.path("messaging_product").asText()).isEqualTo("whatsapp");
        assertThat(json.path("to").asText()).isEqualTo("201000535944");
        assertThat(json.path("type").asText()).isEqualTo("text");
        assertThat(json.path("text").path("body").asText()).isEqualTo("تنبيه غياب\nأحمد غاب النهارده — كلّم المستر");
        assertThat(json.path("text").path("preview_url").asBoolean()).isFalse();
    }

    @Test
    void metaRefusalIsNotCountedAsSent() {
        // Meta refuses free-form text outside the 24-hour customer-service window (error 131047).
        status = 400;
        reply = "{\"error\":{\"message\":\"Re-engagement message\",\"code\":131047}}";
        assertThat(sender().send("01000535944", "x", "y")).isFalse();
    }

    @Test
    void replyWithoutMessageIdIsNotCountedAsSent() {
        reply = "{\"messaging_product\":\"whatsapp\"}";
        assertThat(sender().send("01000535944", "x", "y")).isFalse();
    }

    @Test
    void notConfiguredOrNoPhoneSendsNothing() {
        var off = new WhatsAppCloudApiSender(false, "t", "1", "v20.0", "20", "http://127.0.0.1:" + server.getAddress().getPort());
        assertThat(off.send("01000535944", "x", "y")).isFalse();
        assertThat(sender().send("  ", "x", "y")).isFalse();
        assertThat(path.get()).isNull();
    }
}
