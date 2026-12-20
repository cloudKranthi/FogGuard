package com.example.fogguard.dto.weather;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

@JsonIgnoreProperties(ignoreUnknown = true)
public record OpenMeteoResponse(

        Hourly hourly

) {

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Hourly(

            List<Long> time,

            List<Double> visibility,

            List<Double> temperature_2m,

            List<Double> dew_point_2m,

            List<Double> relative_humidity_2m,

            List<Double> wind_speed_10m

    ) {}
}