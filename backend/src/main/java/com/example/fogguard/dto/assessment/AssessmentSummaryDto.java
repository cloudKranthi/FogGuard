package com.example.fogguard.dto.assessment;

import com.example.fogguard.enums.RiskBand;

public record AssessmentSummaryDto(

        double estimatedHighExposureKm,

        double moderateExposureKm,

        double unknownKm,

        double coveragePct,

        RiskBand worstBand

) {}