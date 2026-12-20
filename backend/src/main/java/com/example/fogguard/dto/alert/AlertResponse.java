package com.example.fogguard.dto.alert;

import com.example.fogguard.enums.AlertStatus;
import com.example.fogguard.enums.DataMode;
import com.example.fogguard.enums.RiskBand;

import java.time.Instant;
import java.util.UUID;

public record AlertResponse(

        UUID id,

        UUID journeyId,

        String segmentId,

        RiskBand previousBand,

        RiskBand newBand,

        Instant createdAt,

        AlertStatus status,

        String reason,

        String source,

        DataMode dataMode

) {}