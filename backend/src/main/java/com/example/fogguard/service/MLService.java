package com.example.fogguard.service;

import com.example.fogguard.dto.ml.*;
import com.example.fogguard.dto.weather.WeatherDto;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.*;

@Service
public class MLService {

    private final RestClient mlClient;

    public MLService(
            @Qualifier("mlClient") RestClient mlClient
    ) {
        this.mlClient = mlClient;
    }


    // Convert weather information into ML input features

    public Optional<MlSample> createSample(
            String sampleId,
            WeatherDto weather,
            Instant eta
    ) {

        if (weather == null
                || !isValid(weather.tempC())
                || !isValid(weather.dewPointC())
                || !isValid(weather.humidityPct())
                || !isValid(weather.windKmh())
                || weather.humidityPct() < 0
                || weather.humidityPct() > 100
                || weather.windKmh() < 0) {

            return Optional.empty();
        }

        ZonedDateTime localTime = eta.atZone(
                ZoneId.of("Asia/Kolkata")
        );

        return Optional.of(

                new MlSample(

                        sampleId,

                        weather.tempC(),

                        weather.dewPointC(),

                        weather.humidityPct(),

                        weather.windKmh(),

                        localTime.getHour(),

                        localTime.getMonthValue()
                )
        );
    }


    // Send batch request to Python ML service

    public Optional<MlResult> predict(
            List<MlSample> samples
    ) {

        if (samples == null
                || samples.isEmpty()
                || samples.size() > 30) {

            return Optional.empty();
        }

        Set<String> expectedIds = new HashSet<>();

        for (MlSample sample : samples) {

            if (sample == null
                    || sample.sampleId() == null
                    || sample.sampleId().isBlank()
                    || !expectedIds.add(sample.sampleId())) {

                return Optional.empty();
            }
        }

        try {

            MlRequest request = new MlRequest(samples);

            MlResponse response = mlClient.post()

                    .uri("/predict")

                    .contentType(MediaType.APPLICATION_JSON)

                    .body(request)

                    .retrieve()

                    .body(MlResponse.class);

            if (response == null

                    || !"MODEL".equals(response.mode())

                    || response.modelVersion() == null

                    || response.modelVersion().isBlank()

                    || response.predictions() == null) {

                return Optional.empty();
            }

            Map<String, Double> probabilities =
                    new HashMap<>();

            for (MlPrediction prediction
                    : response.predictions()) {

                if (prediction == null) {

                    return Optional.empty();
                }

                String id = prediction.sampleId();

                Double probability =
                        prediction.lowVisibilityProbability();

                if (!expectedIds.contains(id)

                        || probabilities.containsKey(id)

                        || !isValid(probability)

                        || probability < 0

                        || probability > 1) {

                    return Optional.empty();
                }

                probabilities.put(id, probability);
            }

            if (!probabilities.keySet().equals(expectedIds)) {

                return Optional.empty();
            }

            return Optional.of(

                    new MlResult(

                            response.modelVersion(),

                            Map.copyOf(probabilities)
                    )
            );

        } catch (RestClientException exception) {

            // Fallback to weather-provider assessment

            return Optional.empty();
        }
    }


    // Check whether ML service is operational

    public Optional<MlHealthResponse> getHealth() {

        try {

            MlHealthResponse response = mlClient.get()

                    .uri("/health")

                    .retrieve()

                    .body(MlHealthResponse.class);

            return Optional.ofNullable(response);

        } catch (RestClientException exception) {

            return Optional.empty();
        }
    }


    private boolean isValid(Double value) {

        return value != null && Double.isFinite(value);
    }
}