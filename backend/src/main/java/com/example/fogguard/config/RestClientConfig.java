package com.example.fogguard.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class RestClientConfig {

    @Bean("routingClient")
    public RestClient routingClient(
            @Value("${app.routing.base-url}") String baseUrl
    ) {
        return createClient(baseUrl, 10000);
    }

    @Bean("weatherClient")
    public RestClient weatherClient(
            @Value("${app.weather.base-url}") String baseUrl
    ) {
        return createClient(baseUrl, 10000);
    }

    @Bean("mlClient")
    public RestClient mlClient(
            @Value("${app.ml.base-url}") String baseUrl
    ) {
        return createClient(baseUrl, 3000);
    }

    private RestClient createClient(
            String baseUrl,
            int timeout
    ) {

        SimpleClientHttpRequestFactory factory =
                new SimpleClientHttpRequestFactory();

        factory.setConnectTimeout(timeout);
        factory.setReadTimeout(timeout);

        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(factory)
                .build();
    }
}