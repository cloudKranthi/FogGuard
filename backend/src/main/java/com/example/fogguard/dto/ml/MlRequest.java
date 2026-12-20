package com.example.fogguard.dto.ml;

import java.util.List;

public record MlRequest(
        List<MlSample> samples
) {}