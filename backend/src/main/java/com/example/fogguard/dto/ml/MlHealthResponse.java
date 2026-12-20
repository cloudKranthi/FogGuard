package com.example.fogguard.dto.ml;

public record MlHealthResponse(

        String status,

        String version,

        boolean modelReady,

        String modelVersion,

        String mode

) {}