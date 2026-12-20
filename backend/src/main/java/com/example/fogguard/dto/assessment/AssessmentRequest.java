package com.example.fogguard.dto.assessment;

import jakarta.validation.constraints.*;
import java.time.Instant;

public record AssessmentRequest(

        @NotBlank
        @Size(max = 150)
        String source,

        @NotBlank
        @Size(max = 150)
        String destination,

        @NotNull
        @Future
        Instant departureAt

) {}