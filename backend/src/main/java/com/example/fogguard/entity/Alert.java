package com.example.fogguard.entity;

import com.example.fogguard.enums.AlertStatus;
import com.example.fogguard.enums.DataMode;
import com.example.fogguard.enums.RiskBand;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "alerts",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_alert_segment_episode",
            columnNames = {
                "segment_id",
                "worsening_episode"
            }
        )
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Alert {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "journey_id", nullable = false)
    private Journey journey;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "segment_id", nullable = false)
    private JourneySegment segment;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RiskBand previousBand;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RiskBand newBand;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private AlertStatus status = AlertStatus.UNREAD;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String reason;

    @Column(nullable = false)
    private String source;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DataMode dataMode;

    @Column(name = "worsening_episode", nullable = false)
    private long worseningEpisode;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    private Instant acknowledgedAt;

    @Column(nullable = false)
    @Builder.Default
    private boolean emailSent = false;

    private Instant emailSentAt;

    @Column(columnDefinition = "TEXT")
    private String emailFailureReason;
}