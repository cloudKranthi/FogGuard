package com.example.fogguard.service;

import com.example.fogguard.dto.routing.*;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Service
public class RouteSegmentationService {

    private static final double TARGET_SEGMENT_KM = 10.0;

    private static final int MAX_SEGMENTS = 30;

    public List<RouteSegmentDto> segmentRoute(
            RouteDto route,
            Instant departureAt
    ) {

        List<List<Double>> points =
                route.geometry().coordinates();

        if (points.size() < 2 || route.distanceKm() <= 0) {

            throw new IllegalArgumentException(
                    "Invalid route geometry"
            );
        }

        double[] cumulative = new double[points.size()];

        for (int i = 1; i < points.size(); i++) {

            cumulative[i] = cumulative[i - 1]
                    + distanceKm(
                            points.get(i - 1),
                            points.get(i)
                    );
        }

        double totalKm =
                cumulative[cumulative.length - 1];

        if (!Double.isFinite(totalKm) || totalKm <= 0) {

            throw new IllegalArgumentException(
                    "Invalid geometry distance"
            );
        }

        int segmentCount = Math.min(

                MAX_SEGMENTS,

                Math.max(
                        1,
                        (int) Math.ceil(
                                route.distanceKm()
                                        / TARGET_SEGMENT_KM
                        )
                )
        );

        double segmentGeometryKm =
                totalKm / segmentCount;

        List<RouteSegmentDto> segments =
                new ArrayList<>();

        for (int i = 0; i < segmentCount; i++) {

            double startKm =
                    i * segmentGeometryKm;

            double endKm =
                    i == segmentCount - 1

                            ? totalKm

                            : (i + 1) * segmentGeometryKm;

            double midpointKm =
                    (startKm + endKm) / 2.0;

            List<Double> start =
                    pointAt(points, cumulative, startKm);

            List<Double> end =
                    pointAt(points, cumulative, endKm);

            List<Double> midpoint =
                    pointAt(points, cumulative, midpointKm);

            List<List<Double>> segmentPoints =
                    new ArrayList<>();

            segmentPoints.add(start);

            for (int j = 1; j < points.size() - 1; j++) {

                if (cumulative[j] > startKm
                        && cumulative[j] < endKm) {

                    segmentPoints.add(points.get(j));
                }
            }

            segmentPoints.add(end);

            double lengthKm = route.distanceKm()
                    * (endKm - startKm)
                    / totalKm;

            long seconds = Math.round(

                    route.durationMin() * 60

                            * midpointKm / totalKm
            );

            Instant eta =
                    departureAt.plusSeconds(seconds);

            segments.add(

                    new RouteSegmentDto(

                            "S" + (i + 1),

                            i,

                            lengthKm,

                            new GeometryDto(
                                    "LineString",
                                    List.copyOf(segmentPoints)
                            ),

                            midpoint.get(1),

                            midpoint.get(0),

                            eta
                    )
            );
        }

        return List.copyOf(segments);
    }


    private List<Double> pointAt(

            List<List<Double>> points,

            double[] cumulative,

            double target

    ) {

        if (target <= 0) {

            return points.get(0);
        }

        if (target >= cumulative[cumulative.length - 1]) {

            return points.get(points.size() - 1);
        }

        for (int i = 1; i < points.size(); i++) {

            if (cumulative[i] >= target) {

                double edge =
                        cumulative[i] - cumulative[i - 1];

                if (edge <= 0) {
                    continue;
                }

                double ratio =
                        (target - cumulative[i - 1]) / edge;

                List<Double> a = points.get(i - 1);

                List<Double> b = points.get(i);

                return List.of(

                        a.get(0)
                                + ratio * (b.get(0) - a.get(0)),

                        a.get(1)
                                + ratio * (b.get(1) - a.get(1))
                );
            }
        }

        return points.get(points.size() - 1);
    }


    private double distanceKm(

            List<Double> a,

            List<Double> b

    ) {

        double lat1 = Math.toRadians(a.get(1));

        double lat2 = Math.toRadians(b.get(1));

        double dLat = lat2 - lat1;

        double dLon = Math.toRadians(
                b.get(0) - a.get(0)
        );

        double h =

                Math.pow(Math.sin(dLat / 2), 2)

                + Math.cos(lat1)
                * Math.cos(lat2)
                * Math.pow(Math.sin(dLon / 2), 2);

        return 6371.0 * 2

                * Math.asin(
                        Math.sqrt(
                                Math.min(1.0, Math.max(0.0, h))
                        )
                );
    }
}