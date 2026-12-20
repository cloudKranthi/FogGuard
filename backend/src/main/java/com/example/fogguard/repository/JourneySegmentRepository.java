package com.example.fogguard.repository;

import com.example.fogguard.entity.JourneySegment;
import com.example.fogguard.enums.RiskBand;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JourneySegmentRepository
        extends JpaRepository<JourneySegment, UUID> {

    List<JourneySegment> findByJourney_IdOrderBySegmentIndexAsc(
            UUID journeyId
    );

    Optional<JourneySegment> findByJourney_IdAndSegmentKey(
            UUID journeyId,
            String segmentKey
    );

    List<JourneySegment> findByJourney_IdAndRiskBand(
            UUID journeyId,
            RiskBand riskBand
    );
}