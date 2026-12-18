package com.mentor.users.domain;

import java.time.Instant;

public record StudentProfile(String keycloakId,String email,String fullName,String career,Instant createdAt) { }
