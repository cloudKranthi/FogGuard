package com.example.fogguard.dto.weather;

import java.time.Instant;

public record WeatherDto(

        Double visibilityM,

        Double tempC,

        Double dewPointC,

        Double humidityPct,

        Double windKmh,

        Instant forecastValidAt,

        Instant retrievedAt,

        String source

) {}