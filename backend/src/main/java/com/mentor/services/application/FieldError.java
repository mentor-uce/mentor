package com.mentor.services.application;

/** Field-level validation error matching the RFC 9457 ProblemDetail contract. */
public record FieldError(String field, String code, String message) { }
