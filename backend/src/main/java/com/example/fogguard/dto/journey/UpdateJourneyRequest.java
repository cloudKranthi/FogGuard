package com.example.fogguard.dto.journey;

import com.example.fogguard.enums.JourneyStatus;

public record UpdateJourneyRequest(

        Boolean monitoringEnabled,

        JourneyStatus status

) {}