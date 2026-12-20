package com.example.fogguard.dto.location;

import java.util.List;

public record GeocodingResponse(

        List<Feature> features

) {

    public record Feature(

            Geometry geometry,

            Properties properties

    ) {}

    public record Geometry(

            List<Double> coordinates

    ) {}

    public record Properties(

            String name,

            String label

    ) {}
}