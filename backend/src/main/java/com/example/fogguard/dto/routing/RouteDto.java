package com.example.fogguard.dto.routing;

public record RouteDto(

        double distanceKm,

        double durationMin,

        GeometryDto geometry

) {}