package com.example.fogguard.dto.auth;

import java.util.UUID;

public record AuthResponse(

        String token,
        String tokenType,
        UUID userId,
        String name,
        String email,
        boolean emailVerified

) {}