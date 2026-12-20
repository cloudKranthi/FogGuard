package com.example.fogguard.dto.assessment;

import java.time.Instant;

public record DepartureOptionDto(

        Instant departureAt,

        double estimatedHighExposureKm,

        double moderateExposureKm,

        double unknownKm,

        double coveragePct,

        double durationMin

) {}