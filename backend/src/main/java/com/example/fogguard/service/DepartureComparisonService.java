package com.example.fogguard.service;

import com.example.fogguard.dto.assessment.DepartureOptionDto;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

@Service
public class DepartureComparisonService {

    public boolean isRankable(
            List<DepartureOptionDto> options
    ) {

        return !options.isEmpty()

                && options.stream().allMatch(option ->

                        option.unknownKm() <= 0.000001

                        && option.coveragePct() >= 99.999999
                );
    }

    public Instant recommend(
            List<DepartureOptionDto> options
    ) {

        if (!isRankable(options)) {

            return null;
        }

        return options.stream()

                .min(

                        Comparator.comparingDouble(
                                DepartureOptionDto::
                                        estimatedHighExposureKm
                        )

                        .thenComparingDouble(
                                DepartureOptionDto::
                                        moderateExposureKm
                        )

                        .thenComparing(
                                DepartureOptionDto::
                                        departureAt
                        )
                )

                .map(DepartureOptionDto::departureAt)

                .orElse(null);
    }
}