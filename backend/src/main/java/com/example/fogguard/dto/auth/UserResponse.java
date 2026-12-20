package com.example.fogguard.dto.auth;

import java.util.UUID;

public record UserResponse(

        UUID id,
        String name,
        String email,
        String role,
        boolean emailVerified

) {}