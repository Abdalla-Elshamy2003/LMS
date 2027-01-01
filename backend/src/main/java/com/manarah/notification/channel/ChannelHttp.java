package com.manarah.notification.channel;

import org.springframework.http.client.JdkClientHttpRequestFactory;

import java.net.http.HttpClient;
import java.time.Duration;

/** The HTTP client settings every message provider shares: a provider that hangs must not hold the sender. */
final class ChannelHttp {
    private ChannelHttp() {}

    static JdkClientHttpRequestFactory withTimeouts() {
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(15));
        return factory;
    }
}
