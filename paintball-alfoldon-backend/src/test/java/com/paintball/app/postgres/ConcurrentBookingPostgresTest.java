package com.paintball.app.postgres;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * A túlfoglalás elleni védelem (pesszimista zárak a pályán és az autókon) valódi PostgreSQL-en:
 * hat egyszerre küldött foglalásból ugyanarra az időpontra pontosan egy sikerül, a többi 409-et kap.
 */
@PostgresIntegrationTest
class ConcurrentBookingPostgresTest {

    private static final int PARALLEL_REQUESTS = 6;

    @LocalServerPort
    private int port;

    @Test
    void onlyOneOfSixParallelBookingsForTheSameSlotSucceeds() throws Exception {
        LocalDate day = LocalDate.now(ZoneId.of("Europe/Budapest")).plusDays(21);
        HttpClient http = HttpClient.newHttpClient();
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();

        try (ExecutorService pool = Executors.newFixedThreadPool(PARALLEL_REQUESTS)) {
            for (int i = 0; i < PARALLEL_REQUESTS; i++) {
                HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/bookings"))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(bookingJson(day, i)))
                        .build();
                results.add(pool.submit(() -> {
                    start.await();
                    return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
                }));
            }
            start.countDown();

            List<Integer> codes = new ArrayList<>();
            for (Future<Integer> result : results) {
                codes.add(result.get());
            }

            assertThat(codes).filteredOn(code -> code == 201).hasSize(1);
            assertThat(codes).filteredOn(code -> code == 409).hasSize(PARALLEL_REQUESTS - 1);
        }
    }

    private static String bookingJson(LocalDate day, int i) {
        return """
                {"venueSlug":"szeged","date":"%s","startTime":"10:00","headcount":20,
                 "name":"Vevő %d","email":"vevo%d@example.com","phone":"+36 30 123 456%d"}
                """.formatted(day, i, i, i);
    }
}
