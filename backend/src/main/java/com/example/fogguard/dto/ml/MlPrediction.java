package com.example.fogguard.dto.ml;

public record MlPrediction(

        String sampleId,

        Double lowVisibilityProbability

) {}