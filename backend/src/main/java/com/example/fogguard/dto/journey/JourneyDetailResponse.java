package com.example.fogguard.dto.journey;

import com.example.fogguard.dto.assessment.AssessmentResponse;

public record JourneyDetailResponse(

        JourneyResponse journey,

        AssessmentResponse assessment

) {}