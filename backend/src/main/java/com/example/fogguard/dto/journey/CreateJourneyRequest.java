package com.example.fogguard.dto.journey;

import jakarta.validation.constraints.*;

import java.time.Instant;

public record CreateJourneyRequest(

        @NotBlank
        @Size(max = 150)
        String source,

        @NotBlank
        @Size(max = 150)
        String destination,

        @NotNull
        @Future
        Instant departureAt,

        boolean monitoringEnabled,

        boolean emailAlertsEnabled

) {}