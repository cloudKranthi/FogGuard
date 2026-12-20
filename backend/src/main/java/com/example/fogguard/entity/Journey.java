package com.example.fogguard.entity;

import com.example.fogguard.enums.JourneyStatus;
import jakarta.persistence.*;
import lombok.*;

import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "journeys")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Journey {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // Source location

    @Column(nullable = false)
    private String source;

    @Column(nullable = false)
    private double sourceLat;

    @Column(nullable = false)
    private double sourceLon;

    // Destination location

    @Column(nullable = false)
    private String destination;

    @Column(nullable = false)
    private double destinationLat;

    @Column(nullable = false)
    private double destinationLon;

    // Route information

    @Column(nullable = false)
    private double distanceKm;

    @Column(nullable = false)
    private double durationMin;

    // Journey timings

    @Column(nullable = false)
    private Instant departureAt;

    @Column(nullable = false)
    private Instant estimatedCompletionAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private JourneyStatus status = JourneyStatus.PLANNED;

    @Column(nullable = false)
    @Builder.Default
    private boolean monitoringEnabled = true;

    @Column(nullable = false)
    @Builder.Default
    private boolean emailAlertsEnabled = false;

    private Instant lastCheckedAt;

    @Column(columnDefinition = "TEXT")
    private String assessmentJson;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    // Entity relationships

    @OneToMany(
        mappedBy = "journey",
        cascade = CascadeType.ALL,
        fetch = FetchType.LAZY
    )
    @Builder.Default
    private List<JourneySegment> segments = new ArrayList<>();

    @OneToMany(
        mappedBy = "journey",
        cascade = CascadeType.ALL,
        fetch = FetchType.LAZY
    )
    @Builder.Default
    private List<Alert> alerts = new ArrayList<>();


    public void addSegment(JourneySegment segment) {

        segments.add(segment);

        segment.setJourney(this);
    }


    public void addAlert(Alert alert) {

        alerts.add(alert);

        alert.setJourney(this);
    }
}