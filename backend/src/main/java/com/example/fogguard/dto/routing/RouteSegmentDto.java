package com.example.fogguard.dto.routing;

import java.time.Instant;

public record RouteSegmentDto(

        String segmentId,

        int segmentIndex,

        double lengthKm,

        GeometryDto geometry,

        double lat,

        double lon,

        Instant eta

) {}