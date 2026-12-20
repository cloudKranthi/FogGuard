package com.example.fogguard.dto.routing;

import java.util.List;

public record GeometryDto(
        String type,
        List<List<Double>> coordinates
) {}