package com.example.fogguard.dto;

import java.time.Instant;
import java.util.Map;

public record ErrorResponse(

        int status,

        String code,

        String message,

        String requestId,

        Instant timestamp,

        String path,

        Map<String, String> errors

) {}