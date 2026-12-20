package com.example.fogguard.dto.assessment;

import com.example.fogguard.dto.routing.GeometryDto;
import com.example.fogguard.enums.RiskBand;

import java.time.Instant;

public record SegmentAssessmentDto(

        String id,

        int segmentIndex,

        double lengthKm,

        GeometryDto geometry,

        double lat,

        double lon,

        Instant eta,

        Double visibilityM,

        RiskBand riskBand,

        String reason,

        String source,

        Instant forecastValidAt,

        Instant retrievedAt,

        Double modelProbability,

        String modelVersion

) {}