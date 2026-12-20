package com.example.fogguard.dto.ml;

public record MlSample(

        String sampleId,

        double tempC,

        double dewPointC,

        double humidityPct,

        double windKmh,

        int hour,

        int month

) {}