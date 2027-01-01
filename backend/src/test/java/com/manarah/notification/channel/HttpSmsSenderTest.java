package com.manarah.notification.channel;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

/** A GET gateway must receive Arabic text, spaces and symbols intact (they used to make every send throw). */
class HttpSmsSenderTest {
    private HttpServer server;
    private final AtomicReference<String> rawQuery = new AtomicReference<>();
    private final AtomicReference<String> auth = new AtomicReference<>();

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/send", ex -> {
            rawQuery.set(ex.getRequestURI().getRawQuery());
            auth.set(ex.getRequestHeaders().getFirst("Authorization"));
            ex.sendResponseHeaders(200, -1);
            ex.close();
        });
        server.start();
    }

    @AfterEach
    void stop() { server.stop(0); }

    private HttpSmsSender sender(String extra) {
        return new HttpSmsSender(true, "http://127.0.0.1:" + server.getAddress().getPort() + "/send", "GET",
                "mobile", "message", "sender", "Droos", "Bearer t", extra, "20");
    }

    private Map<String, String> query() {
        Map<String, String> out = new LinkedHashMap<>();
        for (String pair : rawQuery.get().split("&")) {
            int i = pair.indexOf('=');
            out.put(URLDecoder.decode(pair.substring(0, i), StandardCharsets.UTF_8),
                    URLDecoder.decode(pair.substring(i + 1), StandardCharsets.UTF_8));
        }
        return out;
    }

    @Test
    void arabicMessageWithSymbolsReachesGatewayIntact() {
        boolean sent = sender("username:qa,password:p&ss+1").send("01000535944", "تنبيه غياب", "ابنك غاب النهارده & لازم + متابعة");

        assertThat(sent).isTrue();
        Map<String, String> q = query();
        assertThat(q.get("mobile")).isEqualTo("201000535944");
        assertThat(q.get("message")).isEqualTo("تنبيه غياب\nابنك غاب النهارده & لازم + متابعة");
        assertThat(q.get("sender")).isEqualTo("Droos");
        assertThat(q.get("password")).isEqualTo("p&ss+1");
        assertThat(auth.get()).isEqualTo("Bearer t");
    }

    @Test
    void noPhoneMeansNotSent() {
        assertThat(sender("").send("   ", "x", "y")).isFalse();
        assertThat(rawQuery.get()).isNull();
    }
}
