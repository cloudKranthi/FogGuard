package com.example.fogguard.service;

import com.example.fogguard.dto.assessment.*;
import com.example.fogguard.dto.journey.*;
import com.example.fogguard.entity.*;
import com.example.fogguard.enums.*;
import com.example.fogguard.repository.*;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class JourneyService {

    private final JourneyRepository journeyRepository;

    private final UserService userService;

    private final AssessmentService assessmentService;

    private final JsonMapper jsonMapper;

    @Value("${app.aws.sns.recipient-email:}")
    private String recipientEmail;


    // Create and save a journey

    @Transactional
    public JourneyDetailResponse createJourney(

            String email,

            CreateJourneyRequest request

    ) {

        User user = userService.getUserByEmail(email);

        if (request.emailAlertsEnabled()
                && !canReceiveEmail(user)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Email notifications are not enabled for this account"
            );
        }

        AssessmentResponse assessment =
                assessmentService.assess(

                        new AssessmentRequest(

                                request.source(),

                                request.destination(),

                                request.departureAt()
                        )
                );

        Journey journey = Journey.builder()

                .user(user)

                .source(assessment.origin().name())

                .sourceLat(assessment.origin().lat())

                .sourceLon(assessment.origin().lon())

                .destination(assessment.destination().name())

                .destinationLat(assessment.destination().lat())

                .destinationLon(assessment.destination().lon())

                .distanceKm(assessment.distanceKm())

                .durationMin(assessment.durationMin())

                .departureAt(assessment.departureAt())

                .estimatedCompletionAt(

                        assessment.departureAt()

                                .plusSeconds(

                                        Math.round(
                                                assessment.durationMin()
                                                        * 60
                                        )
                                )
                )

                .status(JourneyStatus.PLANNED)

                .monitoringEnabled(
                        request.monitoringEnabled()
                )

                .emailAlertsEnabled(
                        request.emailAlertsEnabled()
                )

                .lastCheckedAt(assessment.generatedAt())

                .assessmentJson(
                        jsonMapper.writeValueAsString(assessment)
                )

                .build();


        for (SegmentAssessmentDto dto
                : assessment.segments()) {

            JourneySegment segment =
                    JourneySegment.builder()

                            .segmentKey(dto.id())

                            .segmentIndex(dto.segmentIndex())

                            .lengthKm(dto.lengthKm())

                            .lat(dto.lat())

                            .lon(dto.lon())

                            .geometryJson(

                                    jsonMapper.writeValueAsString(
                                            dto.geometry()
                                    )
                            )

                            .eta(dto.eta())

                            .visibilityM(dto.visibilityM())

                            .riskBand(dto.riskBand())

                            .lastKnownBand(

                                    dto.riskBand() == RiskBand.UNKNOWN

                                            ? null

                                            : dto.riskBand()
                            )

                            .forecastValidAt(dto.forecastValidAt())

                            .retrievedAt(dto.retrievedAt())

                            .source(dto.source())

                            .reason(dto.reason())

                            .modelProbability(dto.modelProbability())

                            .modelVersion(dto.modelVersion())

                            .worseningEpisode(0L)

                            .build();

            journey.addSegment(segment);
        }

        Journey saved =
                journeyRepository.saveAndFlush(journey);

        return toDetailResponse(saved);
    }


    // Get all journeys belonging to logged-in user

    @Transactional(readOnly = true)
    public List<JourneyResponse> getJourneys(
            String email
    ) {

        User user = userService.getUserByEmail(email);

        return journeyRepository

                .findByUser_IdOrderByCreatedAtDesc(
                        user.getId()
                )

                .stream()

                .map(this::toResponse)

                .toList();
    }


    // Get one journey

    @Transactional(readOnly = true)
    public JourneyDetailResponse getJourney(

            String email,

            UUID journeyId

    ) {

        Journey journey =
                findOwnedJourney(email, journeyId);

        return toDetailResponse(journey);
    }


    // Update monitoring or cancel journey

    @Transactional
    public JourneyDetailResponse updateJourney(

            String email,

            UUID journeyId,

            UpdateJourneyRequest request

    ) {

        User user = userService.getUserByEmail(email);

        Journey journey = journeyRepository

                .findByIdForUpdate(journeyId)

                .filter(j -> j.getUser().getId()
                        .equals(user.getId()))

                .orElseThrow(() ->

                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Journey not found"
                        )
                );

        if (journey.getStatus() != JourneyStatus.PLANNED) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Completed or cancelled journeys cannot be updated"
            );
        }

        if (request.status() != null

                && request.status() != JourneyStatus.CANCELLED) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only cancellation is allowed"
            );
        }

        if (request.monitoringEnabled() == null

                && request.status() == null) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "No update fields provided"
            );
        }

        if (request.monitoringEnabled() != null) {

            journey.setMonitoringEnabled(
                    request.monitoringEnabled()
            );
        }

        if (request.status() == JourneyStatus.CANCELLED) {

            journey.setStatus(JourneyStatus.CANCELLED);

            journey.setMonitoringEnabled(false);
        }

        return toDetailResponse(
                journeyRepository.save(journey)
        );
    }


    // Verify journey ownership

    @Transactional(readOnly = true)
    public Journey findOwnedJourney(

            String email,

            UUID journeyId

    ) {

        User user = userService.getUserByEmail(email);

        return journeyRepository

                .findByIdAndUser_Id(
                        journeyId,
                        user.getId()
                )

                .orElseThrow(() ->

                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Journey not found"
                        )
                );
    }


    // Convert entity into summary DTO

    private JourneyResponse toResponse(
            Journey journey
    ) {

        AssessmentResponse assessment =
                readAssessment(journey);

        return new JourneyResponse(

                journey.getId(),

                journey.getSource(),

                journey.getDestination(),

                journey.getDepartureAt(),

                journey.getEstimatedCompletionAt(),

                journey.getStatus(),

                journey.isMonitoringEnabled(),

                journey.isEmailAlertsEnabled(),

                journey.getLastCheckedAt(),

                assessment.summary().worstBand(),

                assessment.summary().coveragePct(),

                assessment.dataMode()
        );
    }


    private JourneyDetailResponse toDetailResponse(
            Journey journey
    ) {

        return new JourneyDetailResponse(

                toResponse(journey),

                readAssessment(journey)
        );
    }


    private AssessmentResponse readAssessment(
            Journey journey
    ) {

        return jsonMapper.readValue(

                journey.getAssessmentJson(),

                AssessmentResponse.class
        );
    }


    private boolean canReceiveEmail(User user) {

        return recipientEmail != null

                && !recipientEmail.isBlank()

                && recipientEmail.equalsIgnoreCase(
                        user.getEmail()
                );
    }
}