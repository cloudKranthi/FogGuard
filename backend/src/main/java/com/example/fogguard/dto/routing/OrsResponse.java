package com.example.fogguard.dto.routing;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record OrsResponse(

        List<Feature> features

) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Feature(

            GeometryDto geometry,

            Properties properties

    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Properties(

            Summary summary

    ) {}

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Summary(

            double distance,

            double duration

    ) {}
}