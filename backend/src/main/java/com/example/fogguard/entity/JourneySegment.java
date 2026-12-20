package com.example.fogguard.entity;

import com.example.fogguard.enums.RiskBand;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "journey_segments",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_journey_segment_key",
            columnNames = {"journey_id", "segment_key"}
        )
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JourneySegment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "journey_id", nullable = false)
    private Journey journey;

    @Column(name = "segment_key", nullable = false)
    private String segmentKey;

    @Column(nullable = false)
    private int segmentIndex;

    @Column(nullable = false)
    private double lengthKm;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String geometryJson;

    @Column(nullable = false)
    private Instant eta;

    private Double visibilityM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private RiskBand riskBand = RiskBand.UNKNOWN;

    @Enumerated(EnumType.STRING)
    private RiskBand lastKnownBand;

    private Instant forecastValidAt;

    private Instant retrievedAt;

    private String source;

    @Column(columnDefinition = "TEXT")
    private String reason;

    private Double modelProbability;

    private String modelVersion;

    @Column(nullable = false)
    @Builder.Default
    private long worseningEpisode = 0L;
    @Column(nullable = false)
private double lat;

@Column(nullable = false)
private double lon;
}