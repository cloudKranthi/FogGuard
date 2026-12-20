package com.example.fogguard.controller;

import com.example.fogguard.dto.assessment.*;
import com.example.fogguard.service.AssessmentService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/journeys")
@RequiredArgsConstructor
public class AssessmentController {

    private final AssessmentService assessmentService;

    @PostMapping("/assess")
    public AssessmentResponse assess(

            @Valid
            @RequestBody AssessmentRequest request

    ) {

        return assessmentService.assess(request);
    }
}