package com.example.fogguard.dto.ml;

import java.util.List;

public record MlResponse(

        String modelVersion,

        String mode,

        List<MlPrediction> predictions

) {}