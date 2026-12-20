package com.example.fogguard.repository;

import com.example.fogguard.entity.Alert;
import com.example.fogguard.enums.AlertStatus;
import com.example.fogguard.enums.DataMode;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AlertRepository
        extends JpaRepository<Alert, UUID> {

    List<Alert> findByJourney_IdAndJourney_User_IdOrderByCreatedAtDesc(
            UUID journeyId,
            UUID userId
    );

    Optional<Alert> findByIdAndJourney_User_Id(
            UUID alertId,
            UUID userId
    );

    List<Alert> findByJourney_User_IdAndStatusOrderByCreatedAtDesc(
            UUID userId,
            AlertStatus status
    );

    boolean existsBySegment_IdAndWorseningEpisode(
            UUID segmentId,
            long worseningEpisode
    );

    List<Alert> findByEmailSentFalseAndDataMode(
            DataMode dataMode
    );
}