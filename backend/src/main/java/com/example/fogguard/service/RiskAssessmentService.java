package com.example.fogguard.service;

import com.example.fogguard.enums.RiskBand;

import org.springframework.stereotype.Service;

@Service
public class RiskAssessmentService {

    public RiskBand classify(Double visibilityM) {

        if (visibilityM == null

                || !Double.isFinite(visibilityM)

                || visibilityM < 0) {

            return RiskBand.UNKNOWN;
        }

        if (visibilityM < 200) {

            return RiskBand.HIGH;
        }

        if (visibilityM < 1000) {

            return RiskBand.MODERATE;
        }

        return RiskBand.LOWER;
    }


    public String getReason(Double visibilityM) {

        return switch (classify(visibilityM)) {

            case HIGH ->
                    "Forecast visibility below 200 metres";

            case MODERATE ->
                    "Forecast visibility from 200 to below 1000 metres";

            case LOWER ->
                    "Forecast visibility at least 1000 metres";

            case UNKNOWN ->
                    "Valid visibility forecast unavailable";
        };
    }


    public boolean isWorsening(

            RiskBand previous,

            RiskBand current

    ) {

        if (previous == null
                || current == null
                || previous == RiskBand.UNKNOWN
                || current == RiskBand.UNKNOWN) {

            return false;
        }

        return severity(current) > severity(previous);
    }


    public int severity(RiskBand band) {

        return switch (band) {

            case UNKNOWN -> 0;

            case LOWER -> 1;

            case MODERATE -> 2;

            case HIGH -> 3;
        };
    }
}