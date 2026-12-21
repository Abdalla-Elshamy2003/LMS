package com.manarah.platformsubscription.receipt;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.autoconfigure.web.servlet.MultipartProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.multipart.MultipartResolver;
import org.springframework.web.multipart.MultipartHttpServletRequest;
import org.springframework.web.multipart.support.StandardServletMultipartResolver;

@Configuration
public class PlatformReceiptMultipartConfiguration {
    @Bean(name = "multipartResolver")
    public MultipartResolver multipartResolver(MultipartProperties properties) {
        var delegate = new StandardServletMultipartResolver();
        delegate.setResolveLazily(properties.isResolveLazily());
        delegate.setStrictServletCompliance(properties.isStrictServletCompliance());
        return new MultipartResolver() {
            @Override public boolean isMultipart(HttpServletRequest r) {
                return !PlatformReceiptRequestMatcher.INSTANCE.matches(r) && delegate.isMultipart(r);
            }
            @Override public MultipartHttpServletRequest resolveMultipart(HttpServletRequest r) {
                if (PlatformReceiptRequestMatcher.INSTANCE.matches(r)) throw PlatformReceiptException.invalid();
                return delegate.resolveMultipart(r);
            }
            @Override public void cleanupMultipart(MultipartHttpServletRequest r) { delegate.cleanupMultipart(r); }
        };
    }
    @Bean
    public FilterRegistrationBean<PlatformReceiptBodyGuardFilter> receiptBodyGuard(PlatformReceiptErrorWriter errors) {
        var registration = new FilterRegistrationBean<>(new PlatformReceiptBodyGuardFilter(errors));
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE);
        registration.setDispatcherTypes(jakarta.servlet.DispatcherType.REQUEST);
        return registration;
    }
}
