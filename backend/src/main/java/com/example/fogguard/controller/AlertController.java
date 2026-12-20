package com.example.fogguard.controller;

import com.example.fogguard.dto.alert.*;
import com.example.fogguard.enums.AlertStatus;
import com.example.fogguard.service.AlertService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AlertController {

    private final AlertService alertService;


    @GetMapping("/journeys/{id}/alerts")
    public ResponseEntity<List<AlertResponse>> getJourneyAlerts(

            Authentication authentication,

            @PathVariable UUID id

    ) {

        return ResponseEntity.ok(

                alertService.getJourneyAlerts(

                        authentication.getName(),

                        id
                )
        );
    }


    @PatchMapping("/alerts/{id}")
    public ResponseEntity<AlertResponse> updateAlert(

            Authentication authentication,

            @PathVariable UUID id,

            @Valid @RequestBody UpdateAlertRequest request

    ) {

        if (request.status() != AlertStatus.ACKNOWLEDGED) {

            throw new ResponseStatusException(

                    HttpStatus.BAD_REQUEST,

                    "Only alert acknowledgement is supported"
            );
        }

        return ResponseEntity.ok(

                alertService.acknowledgeAlert(

                        authentication.getName(),

                        id
                )
        );
    }
}