package com.example.fogguard.service;

import com.example.fogguard.dto.weather.*;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Instant;
import java.time.Duration;
import java.util.List;
import java.util.Optional;

@Service
public class WeatherService {

    private final RestClient weatherClient;

    public WeatherService(

            @Qualifier("weatherClient")
            RestClient weatherClient

    ) {

        this.weatherClient = weatherClient;
    }


    public Optional<OpenMeteoResponse> getForecast(

            double lat,

            double lon

    ) {

        try {

            OpenMeteoResponse response = weatherClient.get()

                    .uri(builder -> builder

                            .path("/v1/forecast")

                            .queryParam("latitude", lat)

                            .queryParam("longitude", lon)

                            .queryParam(
                                    "hourly",
                                    "visibility,temperature_2m,"
                                    + "dew_point_2m,"
                                    + "relative_humidity_2m,"
                                    + "wind_speed_10m"
                            )

                            .queryParam("timezone", "UTC")

                            .queryParam("timeformat", "unixtime")

                            .queryParam("wind_speed_unit", "kmh")

                            .queryParam("forecast_days", 7)

                            .build()
                    )

                    .retrieve()

                    .body(OpenMeteoResponse.class);

            return Optional.ofNullable(response);

        } catch (RestClientException exception) {

            return Optional.empty();
        }
    }


    public WeatherDto extractWeather(

            OpenMeteoResponse response,

            Instant eta,

            Instant retrievedAt

    ) {

        if (response == null
                || response.hourly() == null
                || response.hourly().time() == null
                || retrievedAt == null) {

            return unknownWeather();
        }

        if (Duration.between(
                retrievedAt,
                Instant.now()
        ).compareTo(Duration.ofHours(1)) > 0) {

            return unknownWeather();
        }

        OpenMeteoResponse.Hourly hourly =
                response.hourly();

        List<Long> times = hourly.time();

        int bestIndex = -1;

        long bestDifference = Long.MAX_VALUE;

        for (int i = 0; i < times.size(); i++) {

            if (times.get(i) == null) {
                continue;
            }

            long difference = Math.abs(

                    times.get(i) - eta.getEpochSecond()
            );

            if (difference < bestDifference) {

                bestDifference = difference;

                bestIndex = i;
            }
        }

        if (bestIndex == -1
                || bestDifference > 1800) {

            return unknownWeather();
        }

        return new WeatherDto(

                valueAt(hourly.visibility(), bestIndex),

                valueAt(hourly.temperature_2m(), bestIndex),

                valueAt(hourly.dew_point_2m(), bestIndex),

                valueAt(hourly.relative_humidity_2m(), bestIndex),

                valueAt(hourly.wind_speed_10m(), bestIndex),

                Instant.ofEpochSecond(times.get(bestIndex)),

                retrievedAt,

                "OPEN_METEO"
        );
    }


    private Double valueAt(

            List<Double> values,

            int index

    ) {

        if (values == null
                || index < 0
                || index >= values.size()) {

            return null;
        }

        Double value = values.get(index);

        return value != null && Double.isFinite(value)

                ? value

                : null;
    }


    public WeatherDto unknownWeather() {

        return new WeatherDto(

                null,

                null,

                null,

                null,

                null,

                null,

                null,

                "UNAVAILABLE"
        );
    }
}