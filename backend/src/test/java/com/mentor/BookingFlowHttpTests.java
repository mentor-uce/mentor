package com.mentor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * End-to-end booking flow (MEN-191) over real HTTP, real JWTs and a real PostgreSQL container:
 * double booking, idempotency replay, authorization, cancel rules and the confirm/reject flow.
 * Every test seeds its own tutor, service, slot and students, so tests do not depend on each other.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({PostgreSqlTestConfiguration.class, MongoDbTestConfiguration.class, RedisTestConfiguration.class, JwtTestConfiguration.class})
class BookingFlowHttpTests {

    @Autowired TestTokenIssuer tokens;
    @Autowired Environment environment;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient client = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();

    /** A tutor with one free 60-minute service and one future slot. */
    private record Fixture(String tutor, UUID serviceId, UUID slotId) { }

    // ---------------------------------------------------------------- create

    @Test void studentRequestsAFreePendingBooking() throws Exception {
        Fixture f = fixture();
        String student = student();

        var response = book(student, UUID.randomUUID(), f, "I need help with limits");

        assertEquals(201, response.statusCode());
        JsonNode body = json(response);
        assertEquals("PENDING", body.get("status").asString());
        assertEquals(0, body.get("agreedPriceCents").asInt());
        assertEquals(false, body.get("paymentRequired").asBoolean());
        assertEquals("CANCEL", body.get("allowedActions").get(0).asString());
        assertEquals(f.tutor(), body.get("tutorKeycloakId").asString());
        assertEquals(student, body.get("studentKeycloakId").asString());
        assertEquals(f.slotId().toString(), body.get("slotId").asString());
    }

    @Test void replayWithTheSameKeyAndPayloadReturnsTheSameBookingWithoutDuplicating() throws Exception {
        Fixture f = fixture();
        String student = student();
        UUID key = UUID.randomUUID();

        var first = book(student, key, f, "note");
        var replay = book(student, key, f, "note");

        assertEquals(201, first.statusCode());
        assertEquals(201, replay.statusCode());
        assertEquals(json(first).get("id").asString(), json(replay).get("id").asString());
        assertEquals(1, countBookings(f.slotId()));
    }

    @Test void sameKeyWithADifferentPayloadIsRejected() throws Exception {
        Fixture f = fixture();
        String student = student();
        UUID key = UUID.randomUUID();

        assertEquals(201, book(student, key, f, "first note").statusCode());
        var reused = book(student, key, f, "another note");

        assertError(reused, 409, "IDEMPOTENCY_KEY_REUSED");
        assertEquals(1, countBookings(f.slotId()));
    }

    @Test void theIdempotencyKeyHeaderIsMandatoryAndMustBeAUuid() throws Exception {
        Fixture f = fixture();
        String student = student();
        String payload = bookingJson(f, null);

        assertError(send("POST", "/api/v1/bookings", studentToken(student), null, payload), 400, "IDEMPOTENCY_KEY_REQUIRED");
        assertEquals(400, send("POST", "/api/v1/bookings", studentToken(student), "not-a-uuid", payload).statusCode());
        assertEquals(0, countBookings(f.slotId()));
    }

    @Test void theSameStudentCannotHoldTwoActiveBookingsForTheSameSlot() throws Exception {
        Fixture f = fixture();
        String student = student();

        assertEquals(201, book(student, UUID.randomUUID(), f, null).statusCode());
        assertError(book(student, UUID.randomUUID(), f, null), 409, "DUPLICATE_BOOKING");
        assertEquals(1, countBookings(f.slotId()));
    }

    @Test void concurrentRequestsOfTheSameStudentCreateExactlyOneBooking() throws Exception {
        Fixture f = fixture();
        String student = student();
        int attempts = 6;
        ExecutorService pool = Executors.newFixedThreadPool(attempts);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<HttpResponse<String>>> results = new ArrayList<>();
        for (int i = 0; i < attempts; i++) {
            results.add(pool.submit(() -> {
                start.await();
                return book(student, UUID.randomUUID(), f, null);
            }));
        }
        start.countDown();
        int created = 0;
        for (Future<HttpResponse<String>> result : results) {
            var response = result.get();
            if (response.statusCode() == 201) {
                created++;
            } else {
                assertError(response, 409, "DUPLICATE_BOOKING");
            }
        }
        pool.shutdown();

        assertEquals(1, created);
        assertEquals(1, countBookings(f.slotId()));
    }

    @Test void pendingRequestsOfOtherStudentsDoNotLockTheSlot() throws Exception {
        Fixture f = fixture();

        assertEquals(201, book(student(), UUID.randomUUID(), f, null).statusCode());
        assertEquals(201, book(student(), UUID.randomUUID(), f, null).statusCode());
        assertEquals(2, countBookings(f.slotId()));
    }

    // ---------------------------------------------------------- authorization

    @Test void creatingABookingNeedsAStudentAndAValidToken() throws Exception {
        Fixture f = fixture();
        String payload = bookingJson(f, null);

        assertEquals(401, send("POST", "/api/v1/bookings", null, UUID.randomUUID().toString(), payload).statusCode());
        assertError(send("POST", "/api/v1/bookings", tutorToken("some-tutor"), UUID.randomUUID().toString(), payload),
                403, "FORBIDDEN");
        assertEquals(0, countBookings(f.slotId()));
    }

    @Test void aTutorCannotBookTheirOwnService() throws Exception {
        Fixture f = fixture();
        var response = send("POST", "/api/v1/bookings", studentToken(f.tutor()), UUID.randomUUID().toString(), bookingJson(f, null));
        assertError(response, 403, "CANNOT_BOOK_OWN_SERVICE");
    }

    @Test void onlyTheTutorOfTheBookingCanConfirmOrReject() throws Exception {
        Fixture f = fixture();
        String student = student();
        String bookingId = json(book(student, UUID.randomUUID(), f, null)).get("id").asString();

        assertError(post("/api/v1/bookings/" + bookingId + "/confirm", studentToken(student)), 403, "FORBIDDEN");
        assertError(post("/api/v1/bookings/" + bookingId + "/confirm", tutorToken("other-tutor-" + UUID.randomUUID())), 403, "FORBIDDEN");
        assertError(post("/api/v1/bookings/" + bookingId + "/reject", studentToken(student)), 403, "FORBIDDEN");
        assertError(post("/api/v1/bookings/" + UUID.randomUUID() + "/confirm", tutorToken(f.tutor())), 404, "NOT_FOUND");
        assertEquals("PENDING", statusOf(bookingId));
    }

    @Test void aStrangerCannotCancelAndAStudentSeesOnlyTheirOwnBookings() throws Exception {
        Fixture f = fixture();
        String student = student();
        String stranger = student();
        String bookingId = json(book(student, UUID.randomUUID(), f, null)).get("id").asString();

        assertError(post("/api/v1/bookings/" + bookingId + "/cancel", studentToken(stranger)), 403, "FORBIDDEN");
        assertEquals("PENDING", statusOf(bookingId));
        assertEquals(0, json(send("GET", "/api/v1/bookings/mine", studentToken(stranger), null, null)).get("totalElements").asInt());
        assertEquals(1, json(send("GET", "/api/v1/bookings/mine", studentToken(student), null, null)).get("totalElements").asInt());
        assertEquals(1, json(send("GET", "/api/v1/bookings/mine?role=TUTOR", tutorToken(f.tutor()), null, null)).get("totalElements").asInt());
        assertEquals(400, send("GET", "/api/v1/bookings/mine?size=101", studentToken(student), null, null).statusCode());
    }

    @Test void onlyTheParticipantsCanReadTheBookingDetail() throws Exception {
        Fixture f = fixture();
        String student = student();
        String bookingId = json(book(student, UUID.randomUUID(), f, null)).get("id").asString();
        String path = "/api/v1/bookings/" + bookingId;

        var asStudent = send("GET", path, studentToken(student), null, null);
        assertEquals(200, asStudent.statusCode());
        assertEquals(bookingId, json(asStudent).get("id").asString());
        assertEquals(200, send("GET", path, tutorToken(f.tutor()), null, null).statusCode());
        assertError(send("GET", path, studentToken(student()), null, null), 403, "FORBIDDEN");
        assertError(send("GET", "/api/v1/bookings/" + UUID.randomUUID(), studentToken(student), null, null), 404, "NOT_FOUND");
        assertEquals(401, send("GET", path, null, null, null).statusCode());
    }

    @Test void theVideoRoomIsPrivateAndOnlyOpensNearTheSession() throws Exception {
        Fixture f = fixture();
        String student = student();
        String farBooking = json(book(student, UUID.randomUUID(), f, null)).get("id").asString();
        assertEquals(200, post("/api/v1/bookings/" + farBooking + "/confirm", tutorToken(f.tutor())).statusCode());
        String farRoom = "/api/v1/bookings/" + farBooking + "/video-room";

        assertEquals(401, send("GET", farRoom, null, null, null).statusCode());
        assertError(send("GET", farRoom, studentToken(student()), null, null), 403, "FORBIDDEN");
        assertError(send("GET", farRoom, studentToken(student), null, null), 409, "ROOM_NOT_AVAILABLE");

        UUID openBooking = UUID.randomUUID();
        Instant now = Instant.now();
        jdbc.update("""
                INSERT INTO bookings (id, service_id, slot_id, student_keycloak_id, tutor_keycloak_id, starts_at, ends_at,
                                      status, agreed_price_cents, created_at, updated_at)
                VALUES (?, ?, NULL, ?, ?, ?, ?, 'CONFIRMED', 0, ?, ?)
                """, openBooking, f.serviceId(), student, f.tutor(), Timestamp.from(now.plus(5, ChronoUnit.MINUTES)),
                Timestamp.from(now.plus(65, ChronoUnit.MINUTES)), Timestamp.from(now), Timestamp.from(now));

        // Tests run with VIDEO_PROVIDER=DUMMY, whose rooms are never ready.
        assertError(send("GET", "/api/v1/bookings/" + openBooking + "/video-room", studentToken(student), null, null),
                503, "ROOM_PROVISIONING");
    }

    // -------------------------------------------------------- confirm / reject

    @Test void confirmingLocksTheSlotRejectsTheOtherRequestsAndBlocksNewOnes() throws Exception {
        Fixture f = fixture();
        String winner = student();
        String loser = student();
        String winnerBooking = json(book(winner, UUID.randomUUID(), f, null)).get("id").asString();
        String loserBooking = json(book(loser, UUID.randomUUID(), f, null)).get("id").asString();

        var confirmed = post("/api/v1/bookings/" + winnerBooking + "/confirm", tutorToken(f.tutor()));

        assertEquals(200, confirmed.statusCode());
        assertEquals("CONFIRMED", json(confirmed).get("status").asString());
        assertEquals("REJECTED", statusOf(loserBooking));
        assertEquals("SLOT_ASSIGNED_TO_ANOTHER_BOOKING", reasonCodeOf(loserBooking));
        assertError(book(student(), UUID.randomUUID(), f, null), 409, "SLOT_TAKEN");
        assertError(post("/api/v1/bookings/" + loserBooking + "/confirm", tutorToken(f.tutor())), 409, "INVALID_BOOKING_TRANSITION");
        assertError(post("/api/v1/bookings/" + winnerBooking + "/confirm", tutorToken(f.tutor())), 409, "INVALID_BOOKING_TRANSITION");
    }

    @Test void theTutorCanRejectOnlyOnceAndWithAShortReason() throws Exception {
        Fixture f = fixture();
        String bookingId = json(book(student(), UUID.randomUUID(), f, null)).get("id").asString();
        String tutor = tutorToken(f.tutor());

        assertError(send("POST", "/api/v1/bookings/" + bookingId + "/reject", tutor, null, "{\"reason\":\"" + "x".repeat(501) + "\"}"),
                400, "VALIDATION_ERROR");
        var rejected = send("POST", "/api/v1/bookings/" + bookingId + "/reject", tutor, null, "{\"reason\":\"Not available\"}");

        assertEquals(200, rejected.statusCode());
        assertEquals("REJECTED", json(rejected).get("status").asString());
        assertError(post("/api/v1/bookings/" + bookingId + "/reject", tutor), 409, "INVALID_BOOKING_TRANSITION");
        assertError(post("/api/v1/bookings/" + bookingId + "/confirm", tutor), 409, "INVALID_BOOKING_TRANSITION");
    }

    // ------------------------------------------------------------------ cancel

    @Test void cancellingAConfirmedBookingFreesTheSlot() throws Exception {
        Fixture f = fixture();
        String student = student();
        String bookingId = json(book(student, UUID.randomUUID(), f, null)).get("id").asString();
        assertEquals(200, post("/api/v1/bookings/" + bookingId + "/confirm", tutorToken(f.tutor())).statusCode());

        var cancelled = send("POST", "/api/v1/bookings/" + bookingId + "/cancel", studentToken(student), null, "{\"reason\":\"Cannot attend\"}");

        assertEquals(200, cancelled.statusCode());
        assertEquals("CANCELLED", json(cancelled).get("status").asString());
        assertEquals("STUDENT", json(cancelled).get("cancellationActor").asString());
        assertError(post("/api/v1/bookings/" + bookingId + "/cancel", studentToken(student)), 409, "INVALID_BOOKING_TRANSITION");
        assertEquals(201, book(student(), UUID.randomUUID(), f, null).statusCode());
    }

    @Test void theTutorCanCancelAPendingBooking() throws Exception {
        Fixture f = fixture();
        String bookingId = json(book(student(), UUID.randomUUID(), f, null)).get("id").asString();

        var cancelled = post("/api/v1/bookings/" + bookingId + "/cancel", tutorToken(f.tutor()));

        assertEquals(200, cancelled.statusCode());
        assertEquals("TUTOR", json(cancelled).get("cancellationActor").asString());
    }

    @Test void aSessionThatAlreadyStartedCannotBeCancelledConfirmedOrRejected() throws Exception {
        Fixture f = fixture();
        String student = student();
        UUID bookingId = UUID.randomUUID();
        Instant started = Instant.now().minus(1, ChronoUnit.HOURS);
        jdbc.update("""
                INSERT INTO bookings (id, service_id, slot_id, student_keycloak_id, tutor_keycloak_id, starts_at, ends_at,
                                      status, agreed_price_cents, created_at, updated_at)
                VALUES (?, ?, NULL, ?, ?, ?, ?, 'PENDING', 0, ?, ?)
                """, bookingId, f.serviceId(), student, f.tutor(), Timestamp.from(started),
                Timestamp.from(started.plus(1, ChronoUnit.HOURS)), Timestamp.from(started), Timestamp.from(started));

        assertError(post("/api/v1/bookings/" + bookingId + "/cancel", studentToken(student)), 409, "INVALID_BOOKING_TRANSITION");
        assertError(post("/api/v1/bookings/" + bookingId + "/confirm", tutorToken(f.tutor())), 409, "INVALID_BOOKING_TRANSITION");
        assertError(post("/api/v1/bookings/" + bookingId + "/reject", tutorToken(f.tutor())), 409, "INVALID_BOOKING_TRANSITION");
        assertEquals("PENDING", statusOf(bookingId.toString()));
    }

    // ----------------------------------------------------------------- helpers

    private Fixture fixture() {
        String tutor = "tutor-" + UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        UUID slotId = UUID.randomUUID();
        Instant now = Instant.now();
        Instant start = now.plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MINUTES);
        jdbc.update("""
                INSERT INTO mentor_services (id, tutor_keycloak_id, title, subject, description, modality, meeting_point,
                                             hourly_price_cents, duration_minutes, active, created_at, updated_at)
                VALUES (?, ?, 'Calculus tutoring', 'Calculus', 'Practice session for students.', 'VIRTUAL', NULL, 0, 60, TRUE, ?, ?)
                """, serviceId, tutor, Timestamp.from(now), Timestamp.from(now));
        jdbc.update("""
                INSERT INTO tutor_schedules (id, tutor_keycloak_id, service_id, start_at, end_at, active, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, TRUE, ?, ?)
                """, slotId, tutor, serviceId, Timestamp.from(start), Timestamp.from(start.plus(1, ChronoUnit.HOURS)),
                Timestamp.from(now), Timestamp.from(now));
        return new Fixture(tutor, serviceId, slotId);
    }

    private static String student() {
        return "student-" + UUID.randomUUID();
    }

    private String studentToken(String subject) throws Exception {
        return tokens.token(Map.of("sub", subject, "realm_access", Map.of("roles", List.of("STUDENT"))));
    }

    private String tutorToken(String subject) throws Exception {
        return tokens.token(Map.of("sub", subject, "realm_access", Map.of("roles", List.of("TUTOR"))));
    }

    private static String bookingJson(Fixture f, String note) {
        return "{\"serviceId\":\"" + f.serviceId() + "\",\"slotId\":\"" + f.slotId() + "\""
                + (note == null ? "" : ",\"note\":\"" + note + "\"") + "}";
    }

    private HttpResponse<String> book(String student, UUID key, Fixture f, String note) throws Exception {
        return send("POST", "/api/v1/bookings", studentToken(student), key.toString(), bookingJson(f, note));
    }

    private HttpResponse<String> post(String path, String token) throws Exception {
        return send("POST", path, token, null, null);
    }

    private HttpResponse<String> send(String method, String path, String token, String idempotencyKey, String body) throws Exception {
        URI uri = URI.create("http://127.0.0.1:" + environment.getRequiredProperty("local.server.port") + path);
        var request = HttpRequest.newBuilder(uri);
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (idempotencyKey != null) request.header("Idempotency-Key", idempotencyKey);
        if (body != null) request.header("Content-Type", "application/json");
        request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private JsonNode json(HttpResponse<String> response) throws Exception {
        return mapper.readTree(response.body());
    }

    private void assertError(HttpResponse<String> response, int status, String code) throws Exception {
        assertEquals(status, response.statusCode(), response.body());
        JsonNode body = json(response);
        assertTrue(body.has("code"), response.body());
        assertEquals(code, body.get("code").asString(), response.body());
    }

    private int countBookings(UUID slotId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM bookings WHERE slot_id = ?", Integer.class, slotId);
    }

    private String statusOf(String bookingId) {
        return jdbc.queryForObject("SELECT status FROM bookings WHERE id = ?", String.class, UUID.fromString(bookingId));
    }

    private String reasonCodeOf(String bookingId) {
        return jdbc.queryForObject("SELECT reason_code FROM bookings WHERE id = ?", String.class, UUID.fromString(bookingId));
    }
}
