package com.example.fogguard.controller;

import com.example.fogguard.service.MLService;

import lombok.RequiredArgsConstructor;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.time.Instant;
import com.example.fogguard.service.WeatherService;

@RestController
@RequiredArgsConstructor
public class HealthController {

    private final MLService mlService;

    private final JdbcTemplate jdbcTemplate;
    private final WeatherService weatherService;
    private Instant nextWeatherProbe = Instant.EPOCH;
    private boolean weatherReady;

    // Probe a fixed Delhi location every five minutes (retry after one minute on failure), even under load.
    private synchronized boolean checkWeather() {
        Instant now = Instant.now();
        if (now.isBefore(nextWeatherProbe)) {
            return weatherReady;
        }
        try {
            weatherReady = weatherService.getForecast(28.61, 77.21)
                    .map(forecast -> weatherService.extractWeather(forecast, now, now))
                    .map(weather -> weather.visibilityM())
                    .filter(value -> Double.isFinite(value) && value >= 0)
                    .isPresent();
        } catch (RuntimeException unavailable) {
            weatherReady = false;
        }
        nextWeatherProbe = now.plusSeconds(weatherReady ? 300 : 60);
        return weatherReady;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {

        String databaseStatus;

        try {

            jdbcTemplate.queryForObject(
                    "SELECT 1",
                    Integer.class
            );

            databaseStatus = "UP";

        } catch (Exception exception) {

            databaseStatus = "DOWN";
        }

        boolean modelReady = mlService.getHealth()

                .map(response ->

                        response.modelReady()

                        && "MODEL".equals(response.mode())

                        && "UP".equals(response.status())
                )

                .orElse(false);

        boolean weatherAvailable = checkWeather();

        return Map.of(

                "status",

                "UP".equals(databaseStatus) && modelReady && weatherAvailable
                        ? "UP"
                        : "DEGRADED",

                "version", "1.0",

                "database", databaseStatus,

                "ml", modelReady ? "UP" : "DEGRADED",

                "weather", weatherAvailable ? "UP" : "DEGRADED"
        );
    }
}