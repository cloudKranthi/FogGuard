package com.example.fogguard.service;

import com.example.fogguard.dto.assessment.*;
import com.example.fogguard.dto.location.LocationDto;
import com.example.fogguard.dto.routing.*;
import com.example.fogguard.dto.weather.*;
import com.example.fogguard.dto.ml.*;
import com.example.fogguard.enums.*;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AssessmentService {

    private final GeocodingService geocodingService;

    private final RoutingService routingService;

    private final RouteSegmentationService
            routeSegmentationService;

    private final WeatherService weatherService;

    private final MLService mlService;

    private final RiskAssessmentService
            riskAssessmentService;

    private final DepartureComparisonService
            departureComparisonService;

    public AssessmentResponse assess(
            AssessmentRequest request
    ) {

        Instant now = Instant.now();

        if (!request.departureAt().isAfter(now)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Departure must be in the future"
            );
        }

        LocationDto origin =
                geocodingService.getCoordinates(
                        request.source()
                );

        LocationDto destination =
                geocodingService.getCoordinates(
                        request.destination()
                );

        RouteDto route =
                routingService.getRoute(origin, destination);

        validateForecastHorizon(
                request.departureAt(),
                route.durationMin()
        );

        List<RouteSegmentDto> baseSegments =
                routeSegmentationService.segmentRoute(
                        route,
                        request.departureAt()
                );

        Map<String, ForecastSnapshot> forecasts =
                loadForecasts(baseSegments);

        List<SegmentAssessmentDto> originalSegments =
                assessSegments(
                        baseSegments,
                        forecasts,
                        0
                );

        AssessmentSummaryDto summary =
                summarize(originalSegments);

        List<DepartureOptionDto> options =
                new ArrayList<>();

        options.add(
                createOption(
                        request.departureAt(),
                        route.durationMin(),
                        summary
                )
        );

        for (int hour = 1; hour <= 2; hour++) {

            List<SegmentAssessmentDto> alternative =
                    assessSegments(
                            baseSegments,
                            forecasts,
                            hour
                    );

            options.add(

                    createOption(

                            request.departureAt()
                                    .plus(hour, ChronoUnit.HOURS),

                            route.durationMin(),

                            summarize(alternative)
                    )
            );
        }

        boolean mlUsed = originalSegments.stream()
                .anyMatch(segment ->
                        segment.modelProbability() != null
                );

        return new AssessmentResponse(

                origin,

                destination,

                request.departureAt(),

                Instant.now(),

                DataMode.LIVE,

                mlUsed
                        ? AssessmentMode.PROVIDER_PLUS_ML
                        : AssessmentMode.PROVIDER_ONLY,

                route.geometry(),

                route.distanceKm(),

                route.durationMin(),

                originalSegments,

                summary,

                List.copyOf(options),

                departureComparisonService.isRankable(options),

                departureComparisonService.recommend(options)
        );
    }

    private Map<String, ForecastSnapshot> loadForecasts(
            List<RouteSegmentDto> segments
    ) {

        Map<String, ForecastSnapshot> forecasts =
                new HashMap<>();

        for (RouteSegmentDto segment : segments) {

            weatherService.getForecast(
                    segment.lat(),
                    segment.lon()
            ).ifPresent(response ->

                    forecasts.put(

                            segment.segmentId(),

                            new ForecastSnapshot(
                                    response,
                                    Instant.now()
                            )
                    )
            );
        }

        return forecasts;
    }

    private List<SegmentAssessmentDto> assessSegments(

            List<RouteSegmentDto> segments,

            Map<String, ForecastSnapshot> forecasts,

            int departureOffsetHours

    ) {

        Map<String, WeatherDto> weatherBySegment =
                new HashMap<>();

        List<MlSample> samples = new ArrayList<>();

        for (RouteSegmentDto segment : segments) {

            Instant eta = segment.eta()
                    .plus(
                            departureOffsetHours,
                            ChronoUnit.HOURS
                    );

            ForecastSnapshot forecast =
                    forecasts.get(segment.segmentId());

            WeatherDto weather = forecast == null

                    ? weatherService.unknownWeather()

                    : weatherService.extractWeather(
                            forecast.response(),
                            eta,
                            forecast.retrievedAt()
                    );

            weatherBySegment.put(
                    segment.segmentId(),
                    weather
            );

            mlService.createSample(
                    segment.segmentId(),
                    weather,
                    eta
            ).ifPresent(samples::add);
        }

        // Alternative departure ranking uses provider
        // visibility only, so ML is called once.
        Optional<MlResult> mlResult =
                departureOffsetHours == 0

                        ? mlService.predict(samples)

                        : Optional.empty();

        List<SegmentAssessmentDto> result =
                new ArrayList<>();

        for (RouteSegmentDto segment : segments) {

            WeatherDto weather =
                    weatherBySegment.get(
                            segment.segmentId()
                    );

            RiskBand riskBand =
                    riskAssessmentService.classify(
                            weather.visibilityM()
                    );

            Double probability = mlResult

                    .map(model -> model.probabilities()
                            .get(segment.segmentId()))

                    .orElse(null);

            String modelVersion = probability == null

                    ? null

                    : mlResult.map(MlResult::modelVersion)
                            .orElse(null);

            result.add(

                    new SegmentAssessmentDto(

                            segment.segmentId(),

                            segment.segmentIndex(),

                            segment.lengthKm(),

                            segment.geometry(),

                            segment.lat(),

                            segment.lon(),

                            segment.eta().plus(
                                    departureOffsetHours,
                                    ChronoUnit.HOURS
                            ),

                            weather.visibilityM(),

                            riskBand,

                            riskAssessmentService.getReason(
                                    weather.visibilityM()
                            ),

                            weather.source(),

                            weather.forecastValidAt(),

                            weather.retrievedAt(),

                            probability,

                            modelVersion
                    )
            );
        }

        return List.copyOf(result);
    }

    public AssessmentSummaryDto summarize(
            List<SegmentAssessmentDto> segments
    ) {

        double high = 0;

        double moderate = 0;

        double unknown = 0;

        double total = 0;

        RiskBand worst = RiskBand.UNKNOWN;

        for (SegmentAssessmentDto segment : segments) {

            total += segment.lengthKm();

            switch (segment.riskBand()) {

                case HIGH ->
                        high += segment.lengthKm();

                case MODERATE ->
                        moderate += segment.lengthKm();

                case UNKNOWN ->
                        unknown += segment.lengthKm();

                case LOWER -> {}
            }

            if (riskAssessmentService.severity(
                    segment.riskBand()
            ) > riskAssessmentService.severity(worst)) {

                worst = segment.riskBand();
            }
        }

        double coverage = total == 0

                ? 0

                : 100.0 * (total - unknown) / total;

        coverage = Math.max(
                0,
                Math.min(100, coverage)
        );

        return new AssessmentSummaryDto(

                high,

                moderate,

                unknown,

                coverage,

                worst
        );
    }

    private DepartureOptionDto createOption(

            Instant departureAt,

            double durationMin,

            AssessmentSummaryDto summary

    ) {

        return new DepartureOptionDto(

                departureAt,

                summary.estimatedHighExposureKm(),

                summary.moderateExposureKm(),

                summary.unknownKm(),

                summary.coveragePct(),

                durationMin
        );
    }

    private void validateForecastHorizon(

            Instant departureAt,

            double durationMin

    ) {

        Instant latestEta = departureAt

                .plus(2, ChronoUnit.HOURS)

                .plusSeconds(
                        Math.round(durationMin * 60)
                );

        Instant horizon = LocalDate.now(ZoneOffset.UTC)

                .plusDays(7)

                .atStartOfDay(ZoneOffset.UTC)

                .toInstant()

                .minus(1, ChronoUnit.HOURS);

        if (latestEta.isAfter(horizon)) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Journey exceeds available forecast horizon"
            );
        }
    }

    private record ForecastSnapshot(

            OpenMeteoResponse response,

            Instant retrievedAt

    ) {}
}