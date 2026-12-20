package com.example.fogguard.exception;

import com.example.fogguard.dto.ErrorResponse;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;

import lombok.extern.slf4j.Slf4j;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;

import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionHandler {


    // Request validation errors

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(

            MethodArgumentNotValidException exception,

            HttpServletRequest request

    ) {

        Map<String, String> errors = new HashMap<>();

        exception.getBindingResult()

                .getFieldErrors()

                .forEach(error -> errors.putIfAbsent(

                        error.getField(),

                        error.getDefaultMessage() == null

                                ? "Invalid value"

                                : error.getDefaultMessage()
                ));

        return buildResponse(

                400,

                "VALIDATION_FAILED",

                "Request validation failed",

                request,

                errors
        );
    }


    // Constraint violations

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErrorResponse> handleConstraintViolation(

            ConstraintViolationException exception,

            HttpServletRequest request

    ) {

        return buildResponse(

                400,

                "CONSTRAINT_VIOLATION",

                "Request contains invalid values",

                request,

                Map.of()
        );
    }


    // Exceptions explicitly raised by services

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ErrorResponse> handleResponseStatus(

            ResponseStatusException exception,

            HttpServletRequest request

    ) {

        int status = exception.getStatusCode().value();

        String message = exception.getReason() == null

                ? "Request failed"

                : exception.getReason();

        return buildResponse(

                status,

                getErrorCode(status),

                message,

                request,

                Map.of()
        );
    }


    // Incorrect JSON body

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErrorResponse> handleInvalidJson(

            HttpMessageNotReadableException exception,

            HttpServletRequest request

    ) {

        return buildResponse(

                400,

                "INVALID_JSON",

                "Malformed JSON or invalid field type",

                request,

                Map.of()
        );
    }


    // Incorrect URL parameters, such as invalid UUID

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErrorResponse> handleTypeMismatch(

            MethodArgumentTypeMismatchException exception,

            HttpServletRequest request

    ) {

        return buildResponse(

                400,

                "INVALID_PARAMETER",

                "Invalid parameter: " + exception.getName(),

                request,

                Map.of()
        );
    }


    // Login and authentication failures

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ErrorResponse> handleAuthentication(

            AuthenticationException exception,

            HttpServletRequest request

    ) {

        return buildResponse(

                401,

                "INVALID_CREDENTIALS",

                "Authentication failed",

                request,

                Map.of()
        );
    }


    // Insufficient permissions

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorResponse> handleAccessDenied(

            AccessDeniedException exception,

            HttpServletRequest request

    ) {

        return buildResponse(

                403,

                "ACCESS_DENIED",

                "You are not authorized to access this resource",

                request,

                Map.of()
        );
    }


    // Database constraint violations

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDatabaseConflict(

            DataIntegrityViolationException exception,

            HttpServletRequest request

    ) {

        return buildResponse(

                409,

                "DATA_CONFLICT",

                "The operation conflicts with existing data",

                request,

                Map.of()
        );
    }


    // Other Spring MVC HTTP exceptions

    @ExceptionHandler(ErrorResponseException.class)
    public ResponseEntity<ErrorResponse> handleFrameworkException(

            ErrorResponseException exception,

            HttpServletRequest request

    ) {

        int status = exception.getStatusCode().value();

        return buildResponse(

                status,

                getErrorCode(status),

                "Request could not be processed",

                request,

                Map.of()
        );
    }


    // Unexpected server errors

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpectedException(

            Exception exception,

            HttpServletRequest request

    ) {

        String requestId = UUID.randomUUID().toString();

        log.error(

                "Unexpected error. Request ID: {}",

                requestId,

                exception
        );

        ErrorResponse response = new ErrorResponse(

                500,

                "INTERNAL_SERVER_ERROR",

                "An unexpected server error occurred",

                requestId,

                Instant.now(),

                request.getRequestURI(),

                Map.of()
        );

        return ResponseEntity

                .status(HttpStatus.INTERNAL_SERVER_ERROR)

                .body(response);
    }


    private ResponseEntity<ErrorResponse> buildResponse(

            int status,

            String code,

            String message,

            HttpServletRequest request,

            Map<String, String> errors

    ) {

        ErrorResponse response = new ErrorResponse(

                status,

                code,

                message,

                UUID.randomUUID().toString(),

                Instant.now(),

                request.getRequestURI(),

                errors
        );

        return ResponseEntity

                .status(status)

                .body(response);
    }


    private String getErrorCode(int status) {

        return switch (status) {

            case 400 -> "BAD_REQUEST";

            case 401 -> "UNAUTHORIZED";

            case 403 -> "FORBIDDEN";

            case 404 -> "NOT_FOUND";

            case 405 -> "METHOD_NOT_ALLOWED";

            case 409 -> "CONFLICT";

            case 429 -> "RATE_LIMIT_EXCEEDED";

            case 502 -> "EXTERNAL_SERVICE_ERROR";

            case 503 -> "SERVICE_UNAVAILABLE";

            case 504 -> "GATEWAY_TIMEOUT";

            default -> "HTTP_" + status;
        };
    }
}