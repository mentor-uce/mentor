package com.mentor.services.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

public class TutorService {

    private final UUID id;
    private final String tutorKeycloakId;
    private String title;
    private String subject;
    private String description;
    private ServiceModality modality;
    private String meetingPoint;
    private int hourlyPriceCents;
    private int durationMinutes;
    private boolean active;
    private final Instant createdAt;
    private Instant updatedAt;

    public TutorService(
            UUID id,
            String tutorKeycloakId,
            String title,
            String subject,
            String description,
            ServiceModality modality,
            String meetingPoint,
            int hourlyPriceCents,
            int durationMinutes,
            boolean active,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.tutorKeycloakId = requireNonBlank(tutorKeycloakId, "tutorKeycloakId must not be blank");
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt must not be null");
        updateDetails(title, subject, description, modality, meetingPoint, hourlyPriceCents, durationMinutes, active, updatedAt);
    }

    public static TutorService create(
            String tutorKeycloakId,
            String title,
            String subject,
            String description,
            ServiceModality modality,
            String meetingPoint,
            int hourlyPriceCents,
            int durationMinutes,
            Instant now
    ) {
        return new TutorService(
                UUID.randomUUID(),
                tutorKeycloakId,
                title,
                subject,
                description,
                modality,
                meetingPoint,
                hourlyPriceCents,
                durationMinutes,
                true,
                now,
                now
        );
    }

    public void updateDetails(
            String title,
            String subject,
            String description,
            ServiceModality modality,
            String meetingPoint,
            int hourlyPriceCents,
            int durationMinutes,
            boolean active,
            Instant now
    ) {
        String cleanTitle = requireNonBlank(title, "title must not be blank");
        if (cleanTitle.length() < 5 || cleanTitle.length() > 80) {
            throw new IllegalArgumentException("title must be between 5 and 80 characters");
        }
        String cleanSubject = requireNonBlank(subject, "subject must not be blank");
        if (cleanSubject.length() < 2 || cleanSubject.length() > 120) {
            throw new IllegalArgumentException("subject must be between 2 and 120 characters");
        }
        String cleanDescription = requireNonBlank(description, "description must not be blank");
        if (cleanDescription.length() < 20 || cleanDescription.length() > 1000) {
            throw new IllegalArgumentException("description must be between 20 and 1000 characters");
        }
        ServiceModality resolvedModality = Objects.requireNonNull(modality, "modality must not be null");

        String cleanMeetingPoint;
        if (resolvedModality == ServiceModality.VIRTUAL) {
            if (meetingPoint != null && !meetingPoint.isBlank()) {
                throw new IllegalArgumentException("meetingPoint must be empty for VIRTUAL modality");
            }
            cleanMeetingPoint = null;
        } else {
            cleanMeetingPoint = requireNonBlank(meetingPoint, "meetingPoint is required for IN_PERSON modality");
            if (cleanMeetingPoint.length() > 300) {
            throw new IllegalArgumentException("meetingPoint must be at most 300 characters");
        }
        }

        if (hourlyPriceCents < 0) {
            throw new IllegalArgumentException("hourlyPriceCents must be non-negative");
        }
        if (durationMinutes < 15 || durationMinutes > 180) {
            throw new IllegalArgumentException("durationMinutes must be between 15 and 180");
        }

        this.title = cleanTitle;
        this.subject = cleanSubject;
        this.description = cleanDescription;
        this.modality = resolvedModality;
        this.meetingPoint = cleanMeetingPoint;
        this.hourlyPriceCents = hourlyPriceCents;
        this.durationMinutes = durationMinutes;
        this.active = active;
        this.updatedAt = Objects.requireNonNull(now, "updatedAt must not be null");
    }

    public void changeStatus(ServiceStatus status, Instant now) {
        this.active = Objects.requireNonNull(status, "status must not be null") == ServiceStatus.ACTIVE;
        this.updatedAt = Objects.requireNonNull(now, "updatedAt must not be null");
    }

    public int calculateSessionPriceCents() {
        if (hourlyPriceCents <= 0) {
            return 0;
        }
        return (int) Math.round(((double) hourlyPriceCents * durationMinutes) / 60.0);
    }

    private static String requireNonBlank(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return value.trim();
    }

    public UUID id() { return id; }
    public String tutorKeycloakId() { return tutorKeycloakId; }
    public String title() { return title; }
    public String subject() { return subject; }
    public String description() { return description; }
    public ServiceModality modality() { return modality; }
    public String meetingPoint() { return meetingPoint; }
    public int hourlyPriceCents() { return hourlyPriceCents; }
    public int durationMinutes() { return durationMinutes; }
    public boolean active() { return active; }
    public ServiceStatus status() { return active ? ServiceStatus.ACTIVE : ServiceStatus.PAUSED; }
    public Instant createdAt() { return createdAt; }
    public Instant updatedAt() { return updatedAt; }
}