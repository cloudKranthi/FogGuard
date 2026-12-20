package com.example.fogguard.dto.journey;

import com.example.fogguard.enums.DataMode;
import com.example.fogguard.enums.JourneyStatus;
import com.example.fogguard.enums.RiskBand;

import java.time.Instant;
import java.util.UUID;

public record JourneyResponse(

        UUID journeyId,

        String source,

        String destination,

        Instant departureAt,

        Instant estimatedCompletionAt,

        JourneyStatus status,

        boolean monitoringEnabled,

        boolean emailAlertsEnabled,

        Instant lastCheckedAt,

        RiskBand worstBand,

        double coveragePct,

        DataMode dataMode

) {}