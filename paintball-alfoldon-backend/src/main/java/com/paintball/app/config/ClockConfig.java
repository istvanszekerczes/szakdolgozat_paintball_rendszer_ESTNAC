package com.paintball.app.config;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ClockConfig {

    /** Egyetlen óra bean, hogy a foglalási szabályokat fix dátummal lehessen tesztelni. */
    @Bean
    public Clock clock(AppProperties properties) {
        return Clock.system(ZoneId.of(properties.booking().timeZone()));
    }
}
