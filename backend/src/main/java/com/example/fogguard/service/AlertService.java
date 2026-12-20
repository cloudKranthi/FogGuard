package com.example.fogguard.service;

import com.example.fogguard.dto.alert.AlertResponse;

import com.example.fogguard.entity.*;
import com.example.fogguard.enums.*;
import com.example.fogguard.repository.*;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AlertService {

    private final AlertRepository alertRepository;

    private final JourneyService journeyService;

    private final UserService userService;

    private final RiskAssessmentService riskAssessmentService;


    // Get alerts belonging to a journey

    @Transactional(readOnly = true)
    public List<AlertResponse> getJourneyAlerts(

            String email,

            UUID journeyId

    ) {

        Journey journey =
                journeyService.findOwnedJourney(
                        email,
                        journeyId
                );

        return alertRepository

                .findByJourney_IdAndJourney_User_IdOrderByCreatedAtDesc(

                        journey.getId(),

                        journey.getUser().getId()
                )

                .stream()

                .map(this::toResponse)

                .toList();
    }


    // Acknowledge an alert

    @Transactional
    public AlertResponse acknowledgeAlert(

            String email,

            UUID alertId

    ) {

        User user =
                userService.getUserByEmail(email);

        Alert alert = alertRepository

                .findByIdAndJourney_User_Id(

                        alertId,

                        user.getId()
                )

                .orElseThrow(() ->

                        new ResponseStatusException(

                                HttpStatus.NOT_FOUND,

                                "Alert not found"
                        )
                );

        if (alert.getStatus() != AlertStatus.ACKNOWLEDGED) {

            alert.setStatus(
                    AlertStatus.ACKNOWLEDGED
            );

            alert.setAcknowledgedAt(
                    Instant.now()
            );
        }

        return toResponse(
                alertRepository.save(alert)
        );
    }


    // Generate alert only when known risk increases

    @Transactional
    public Optional<Alert> createWorseningAlert(

            Journey journey,

            JourneySegment segment,

            RiskBand previousBand,

            RiskBand newBand,

            String reason,

            String source,

            DataMode dataMode

    ) {

        if (!riskAssessmentService.isWorsening(

                previousBand,

                newBand

        )) {

            return Optional.empty();
        }

        long episode =
                segment.getWorseningEpisode() + 1;

        if (alertRepository

                .existsBySegment_IdAndWorseningEpisode(

                        segment.getId(),

                        episode

                )) {

            return Optional.empty();
        }

        segment.setWorseningEpisode(episode);

        Alert alert = Alert.builder()

                .journey(journey)

                .segment(segment)

                .previousBand(previousBand)

                .newBand(newBand)

                .reason(reason)

                .source(source)

                .dataMode(dataMode)

                .status(AlertStatus.UNREAD)

                .worseningEpisode(episode)

                .emailSent(false)

                .build();

        return Optional.of(

                alertRepository.saveAndFlush(alert)
        );
    }


    private AlertResponse toResponse(Alert alert) {

        return new AlertResponse(

                alert.getId(),

                alert.getJourney().getId(),

                alert.getSegment().getSegmentKey(),

                alert.getPreviousBand(),

                alert.getNewBand(),

                alert.getCreatedAt(),

                alert.getStatus(),

                alert.getReason(),

                alert.getSource(),

                alert.getDataMode()
        );
    }
}