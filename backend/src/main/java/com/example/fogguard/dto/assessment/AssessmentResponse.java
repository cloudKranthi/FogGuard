package com.example.fogguard.dto.assessment;

import com.example.fogguard.dto.location.LocationDto;
import com.example.fogguard.dto.routing.GeometryDto;
import com.example.fogguard.enums.*;

import java.time.Instant;
import java.util.List;

public record AssessmentResponse(

        LocationDto origin,

        LocationDto destination,

        Instant departureAt,

        Instant generatedAt,

        DataMode dataMode,

        AssessmentMode assessmentMode,

        GeometryDto geometry,

        double distanceKm,

        double durationMin,

        List<SegmentAssessmentDto> segments,

        AssessmentSummaryDto summary,

        List<DepartureOptionDto> comparisonOptions,

        boolean comparisonRankable,

        Instant recommendedDepartureAt

) {}