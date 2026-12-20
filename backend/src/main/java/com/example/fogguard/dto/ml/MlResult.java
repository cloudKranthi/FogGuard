package com.example.fogguard.dto.ml;

import java.util.Map;

public record MlResult(

        String modelVersion,

        Map<String, Double> probabilities

) {}