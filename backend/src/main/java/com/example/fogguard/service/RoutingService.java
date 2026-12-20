package com.example.fogguard.service;

import com.example.fogguard.dto.location.LocationDto;
import com.example.fogguard.dto.routing.*;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class RoutingService {

    private final RestClient routingClient;
    private final String apiKey;

    public RoutingService(
            @Qualifier("routingClient")
            RestClient routingClient,

            @Value("${app.routing.api-key}")
            String apiKey
    ) {
        this.routingClient = routingClient;
        this.apiKey = apiKey;
    }

    public RouteDto getRoute(
            LocationDto origin,
            LocationDto destination
    ) {

        if (Math.abs(origin.lat() - destination.lat()) < 0.00001
                && Math.abs(origin.lon() - destination.lon()) < 0.00001) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Source and destination must be different"
            );
        }

        if (apiKey == null || apiKey.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Routing API key is missing"
            );
        }

        OrsRequest request = new OrsRequest(

                List.of(
                        List.of(origin.lon(), origin.lat()),
                        List.of(destination.lon(), destination.lat())
                )
        );

        try {

            OrsResponse response = routingClient.post()

                    .uri("/openrouteservice/v2/directions/driving-car/geojson")

                    .header("Authorization", apiKey)

                    .contentType(MediaType.APPLICATION_JSON)

                    .body(request)

                    .retrieve()

                    .body(OrsResponse.class);

            if (response == null
                    || response.features() == null
                    || response.features().isEmpty()) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "No route found"
                );
            }

            OrsResponse.Feature feature =
                    response.features().get(0);

            if (feature == null
                    || feature.geometry() == null
                    || feature.geometry().coordinates() == null
                    || feature.geometry().coordinates().size() < 2
                    || feature.properties() == null
                    || feature.properties().summary() == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Invalid routing response"
                );
            }

            OrsResponse.Summary summary =
                    feature.properties().summary();

            if (!Double.isFinite(summary.distance())
                    || !Double.isFinite(summary.duration())
                    || summary.distance() <= 0
                    || summary.duration() <= 0) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Invalid route distance or duration"
                );
            }

            return new RouteDto(

                    summary.distance() / 1000.0,

                    summary.duration() / 60.0,

                    feature.geometry()
            );

        } catch (RestClientException exception) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Routing provider unavailable"
            );
        }
    }
}