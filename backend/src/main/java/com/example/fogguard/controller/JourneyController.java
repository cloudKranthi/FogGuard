package com.example.fogguard.controller;

import com.example.fogguard.dto.journey.*;
import com.example.fogguard.service.JourneyService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/journeys")
@RequiredArgsConstructor
public class JourneyController {

    private final JourneyService journeyService;


    @PostMapping
    public ResponseEntity<JourneyDetailResponse> createJourney(

            Authentication authentication,

            @Valid @RequestBody CreateJourneyRequest request

    ) {

        return ResponseEntity

                .status(HttpStatus.CREATED)

                .body(

                        journeyService.createJourney(

                                authentication.getName(),

                                request
                        )
                );
    }


    @GetMapping
    public ResponseEntity<List<JourneyResponse>> getJourneys(

            Authentication authentication

    ) {

        return ResponseEntity.ok(

                journeyService.getJourneys(

                        authentication.getName()
                )
        );
    }


    @GetMapping("/{id}")
    public ResponseEntity<JourneyDetailResponse> getJourney(

            Authentication authentication,

            @PathVariable UUID id

    ) {

        return ResponseEntity.ok(

                journeyService.getJourney(

                        authentication.getName(),

                        id
                )
        );
    }


    @PatchMapping("/{id}")
    public ResponseEntity<JourneyDetailResponse> updateJourney(

            Authentication authentication,

            @PathVariable UUID id,

            @Valid @RequestBody UpdateJourneyRequest request

    ) {

        return ResponseEntity.ok(

                journeyService.updateJourney(

                        authentication.getName(),

                        id,

                        request
                )
        );
    }
}