package com.example.fogguard.repository;

import com.example.fogguard.entity.Journey;
import com.example.fogguard.enums.JourneyStatus;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface JourneyRepository
        extends JpaRepository<Journey, UUID> {

    List<Journey> findByUser_IdOrderByCreatedAtDesc(
            UUID userId
    );

    Optional<Journey> findByIdAndUser_Id(
            UUID journeyId,
            UUID userId
    );

    List<Journey> findByStatusAndMonitoringEnabledTrueAndEstimatedCompletionAtAfter(
            JourneyStatus status,
            Instant currentTime
    );

    List<Journey> findByStatusAndEstimatedCompletionAtLessThanEqual(
            JourneyStatus status,
            Instant currentTime
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT j FROM Journey j WHERE j.id = :id")
    Optional<Journey> findByIdForUpdate(
            @Param("id") UUID id
    );
}