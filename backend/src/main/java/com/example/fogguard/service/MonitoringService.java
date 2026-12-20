package com.example.fogguard.service;

import com.example.fogguard.dto.assessment.*;
import com.example.fogguard.dto.routing.GeometryDto;
import com.example.fogguard.dto.weather.WeatherDto;
import com.example.fogguard.dto.ml.*;

import com.example.fogguard.entity.*;
import com.example.fogguard.enums.*;
import com.example.fogguard.repository.*;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import tools.jackson.databind.json.JsonMapper;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class MonitoringService {

    private final JourneyRepository journeyRepository;

    private final JourneySegmentRepository segmentRepository;

    private final WeatherService weatherService;

    private final RiskAssessmentService riskAssessmentService;

    private final AssessmentService assessmentService;

    private final MLService mlService;

    private final AlertService alertService;

    private final NotificationService notificationService;

    private final TransactionTemplate transactionTemplate;

    private final JsonMapper jsonMapper;


    // Main method called by scheduler

    public void monitorJourneys() {

        completeExpiredJourneys();

        List<UUID> journeyIds = transactionTemplate.execute(

                status -> journeyRepository

                        .findByStatusAndMonitoringEnabledTrueAndEstimatedCompletionAtAfter(

                                JourneyStatus.PLANNED,

                                Instant.now()
                        )

                        .stream()

                        .map(Journey::getId)

                        .toList()
        );

        if (journeyIds == null) {
            return;
        }

        for (UUID journeyId : journeyIds) {

            try {

                List<UUID> alertIds =
                        transactionTemplate.execute(

                                status -> monitorJourney(journeyId)
                        );

                // Publish only after successful DB commit

                if (alertIds != null) {

                    for (UUID alertId : alertIds) {

                        notificationService.sendAlert(alertId);
                    }
                }

            } catch (Exception exception) {

                log.error(

                        "Monitoring failed for journey {}",

                        journeyId,

                        exception
                );
            }
        }
    }


    private List<UUID> monitorJourney(UUID journeyId) {

        Journey journey = journeyRepository

                .findByIdForUpdate(journeyId)

                .orElse(null);

        if (journey == null

                || journey.getStatus() != JourneyStatus.PLANNED

                || !journey.isMonitoringEnabled()

                || !journey.getEstimatedCompletionAt()
                        .isAfter(Instant.now())) {

            return List.of();
        }

        List<JourneySegment> segments = segmentRepository

                .findByJourney_IdOrderBySegmentIndexAsc(
                        journeyId
                );

        List<UUID> alertIds = new ArrayList<>();

        List<MlSample> samples = new ArrayList<>();

        Map<String, WeatherDto> weatherMap =
                new HashMap<>();

        Instant now = Instant.now();

        boolean successfulForecast = false;


        // Fetch updated forecasts for future segments

        for (JourneySegment segment : segments) {

            if (segment.getEta().isBefore(now)) {

                continue;
            }

            WeatherDto weather = weatherService

                    .getForecast(
                            segment.getLat(),
                            segment.getLon()
                    )

                    .map(response ->

                            weatherService.extractWeather(

                                    response,

                                    segment.getEta(),

                                    Instant.now()
                            )
                    )

                    .orElseGet(
                            weatherService::unknownWeather
                    );

            weatherMap.put(
                    segment.getSegmentKey(),
                    weather
            );

            if (riskAssessmentService.classify(
                    weather.visibilityM()
            ) != RiskBand.UNKNOWN) {

                successfulForecast = true;
            }

            mlService.createSample(

                    segment.getSegmentKey(),

                    weather,

                    segment.getEta()

            ).ifPresent(samples::add);
        }


        // Obtain updated ML predictions

        Optional<MlResult> mlResult =
                mlService.predict(samples);


        // Update segments and generate alerts

        for (JourneySegment segment : segments) {

            WeatherDto weather = weatherMap.get(
                    segment.getSegmentKey()
            );

            if (weather == null) {

                continue;
            }

            RiskBand previousBand =
                    segment.getLastKnownBand();

            RiskBand currentBand =
                    riskAssessmentService.classify(
                            weather.visibilityM()
                    );

            String reason =
                    riskAssessmentService.getReason(
                            weather.visibilityM()
                    );

            segment.setVisibilityM(
                    weather.visibilityM()
            );

            segment.setRiskBand(currentBand);

            segment.setReason(reason);

            segment.setSource(weather.source());

            segment.setForecastValidAt(
                    weather.forecastValidAt()
            );

            segment.setRetrievedAt(
                    weather.retrievedAt()
            );

            Double probability = mlResult

                    .map(result ->

                            result.probabilities().get(
                                    segment.getSegmentKey()
                            )
                    )

                    .orElse(null);

            segment.setModelProbability(probability);

            segment.setModelVersion(

                    probability == null

                            ? null

                            : mlResult.map(
                                    MlResult::modelVersion
                            ).orElse(null)
            );


            // Compare against last known valid risk

            if (currentBand != RiskBand.UNKNOWN) {

                alertService.createWorseningAlert(

                        journey,

                        segment,

                        previousBand,

                        currentBand,

                        reason,

                        weather.source(),

                        DataMode.LIVE

                ).ifPresent(alert ->

                        alertIds.add(alert.getId())
                );

                segment.setLastKnownBand(currentBand);
            }
        }

        segmentRepository.saveAll(segments);

        if (successfulForecast) {

            journey.setLastCheckedAt(
                    Instant.now()
            );
        }

        refreshAssessmentJson(journey, segments);

        journeyRepository.save(journey);

        return alertIds;
    }


    // Synchronize stored assessment with updated segments

    private void refreshAssessmentJson(

            Journey journey,

            List<JourneySegment> segments

    ) {

        AssessmentResponse previous =
                jsonMapper.readValue(

                        journey.getAssessmentJson(),

                        AssessmentResponse.class
                );

        List<SegmentAssessmentDto> updatedSegments =
                segments.stream()

                        .map(segment ->

                                new SegmentAssessmentDto(

                                        segment.getSegmentKey(),

                                        segment.getSegmentIndex(),

                                        segment.getLengthKm(),

                                        jsonMapper.readValue(

                                                segment.getGeometryJson(),

                                                GeometryDto.class
                                        ),

                                        segment.getLat(),

                                        segment.getLon(),

                                        segment.getEta(),

                                        segment.getVisibilityM(),

                                        segment.getRiskBand(),

                                        segment.getReason(),

                                        segment.getSource(),

                                        segment.getForecastValidAt(),

                                        segment.getRetrievedAt(),

                                        segment.getModelProbability(),

                                        segment.getModelVersion()
                                )
                        )

                        .toList();

        AssessmentSummaryDto summary =
                assessmentService.summarize(
                        updatedSegments
                );

        boolean mlUsed = updatedSegments.stream()

                .anyMatch(segment ->

                        segment.modelProbability() != null
                );

        AssessmentResponse updated =
                new AssessmentResponse(

                        previous.origin(),

                        previous.destination(),

                        previous.departureAt(),

                        Instant.now(),

                        previous.dataMode(),

                        mlUsed

                                ? AssessmentMode.PROVIDER_PLUS_ML

                                : AssessmentMode.PROVIDER_ONLY,

                        previous.geometry(),

                        previous.distanceKm(),

                        previous.durationMin(),

                        updatedSegments,

                        summary,

                        List.of(),

                        false,

                        null
                );

        journey.setAssessmentJson(

                jsonMapper.writeValueAsString(updated)
        );
    }


    // Automatically complete expired journeys

    public void completeExpiredJourneys() {

        transactionTemplate.executeWithoutResult(status -> {

            List<Journey> expired = journeyRepository

                    .findByStatusAndEstimatedCompletionAtLessThanEqual(

                            JourneyStatus.PLANNED,

                            Instant.now()
                    );

            for (Journey candidate : expired) {

                journeyRepository.findByIdForUpdate(
                        candidate.getId()

                ).ifPresent(journey -> {

                    if (journey.getStatus()
                            == JourneyStatus.PLANNED

                            && !journey.getEstimatedCompletionAt()
                                    .isAfter(Instant.now())) {

                        journey.setStatus(
                                JourneyStatus.COMPLETED
                        );

                        journey.setMonitoringEnabled(false);
                    }
                });
            }
        });
    }
}