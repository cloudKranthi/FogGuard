package com.example.fogguard.service;

import com.example.fogguard.dto.location.*;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class GeocodingService {

    private final RestClient routingClient;

    private final String apiKey;

    public GeocodingService(

            @Qualifier("routingClient")
            RestClient routingClient,

            @Value("${app.routing.api-key}")
            String apiKey

    ) {

        this.routingClient = routingClient;
        this.apiKey = apiKey;
    }

    public LocationDto getCoordinates(String location) {

        if (location == null || location.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Location is required"
            );
        }

        if (apiKey.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Geocoding service is not configured"
            );
        }

        try {

            GeocodingResponse response = routingClient.get()

                    .uri(builder -> builder

                            .path("/pelias/v1/search")

                            .queryParam("text", location.trim())

                            .queryParam("boundary.country", "IND")

                            .queryParam("layers", "locality,localadmin")

                            .queryParam("size", 1)

                            .build()
                    )

                    .header("Authorization", apiKey)

                    .retrieve()

                    .body(GeocodingResponse.class);

            if (response == null
                    || response.features() == null
                    || response.features().isEmpty()) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Location not found: " + location
                );
            }

            GeocodingResponse.Feature feature =
                    response.features().get(0);

            if (feature == null || feature.geometry() == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Invalid geocoding response"
                );
            }

            List<Double> coordinates =
                    feature.geometry().coordinates();

            if (coordinates == null
                    || coordinates.size() < 2
                    || coordinates.get(0) == null
                    || coordinates.get(1) == null
                    || !Double.isFinite(coordinates.get(0))
                    || !Double.isFinite(coordinates.get(1))
                    || Math.abs(coordinates.get(0)) > 180
                    || Math.abs(coordinates.get(1)) > 90) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Invalid location coordinates"
                );
            }

            String name = location.trim();

            if (feature.properties() != null
                    && feature.properties().label() != null) {

                name = feature.properties().label();
            }

            return new LocationDto(

                    name,

                    coordinates.get(1),

                    coordinates.get(0)
            );

        } catch (RestClientException exception) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Geocoding provider unavailable"
            );
        }
    }
}