package com.example.fogguard.controller;

import com.example.fogguard.service.MLService;

import lombok.RequiredArgsConstructor;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequiredArgsConstructor
public class HealthController {

    private final MLService mlService;

    private final JdbcTemplate jdbcTemplate;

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

        return Map.of(

                "status",

                "UP".equals(databaseStatus) && modelReady
                        ? "UP"
                        : "DEGRADED",

                "version", "1.0",

                "database", databaseStatus,

                "ml", modelReady ? "UP" : "DEGRADED",

                "weather", "UNKNOWN"
        );
    }
}