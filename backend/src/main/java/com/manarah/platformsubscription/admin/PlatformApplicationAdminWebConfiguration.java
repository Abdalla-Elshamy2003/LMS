package com.manarah.platformsubscription.admin;

import jakarta.servlet.DispatcherType;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(PlatformAdminTenantProperties.class)
public class PlatformApplicationAdminWebConfiguration {
    @Bean
    public FilterRegistrationBean<PlatformApplicationAdminNoStoreFilter> platformApplicationAdminNoStore() {
        var registration = new FilterRegistrationBean<>(new PlatformApplicationAdminNoStoreFilter());
        registration.setName("platformApplicationAdminNoStore");
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE + 1);
        registration.setDispatcherTypes(DispatcherType.REQUEST, DispatcherType.ERROR);
        registration.addUrlPatterns("/*");
        return registration;
    }
}
