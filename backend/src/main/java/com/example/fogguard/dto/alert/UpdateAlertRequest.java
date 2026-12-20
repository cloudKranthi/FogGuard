package com.example.fogguard.dto.alert;

import com.example.fogguard.enums.AlertStatus;

import jakarta.validation.constraints.NotNull;

public record UpdateAlertRequest(

        @NotNull
        AlertStatus status

) {}