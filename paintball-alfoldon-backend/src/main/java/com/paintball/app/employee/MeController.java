package com.paintball.app.employee;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.stream.Collectors;

import jakarta.validation.Valid;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.paintball.app.auth.EmployeeLoginService;
import com.paintball.app.booking.Booking;
import com.paintball.app.booking.BookingRepository;
import com.paintball.app.booking.BookingStatus;
import com.paintball.app.common.BookingRuleException;
import com.paintball.app.venue.Venue;

/**
 * A bejelentkezett dolgozó saját oldalai (Saját naptár, Távolléteim). Minden a tokenhez tartozó dolgozóra
 * szűkül, így egy dolgozó soha nem olvashatja vagy módosíthatja más adatait.
 */
@RestController
@RequestMapping("/api/admin/me")
public class MeController {

    /** A naptár egyszerre egy hónapot kér le, ez a kézzel összerakott kéréseket is kicsiben tartja. */
    private static final int MAX_RANGE_DAYS = 62;
    private static final int UPCOMING_DAYS = 365;

    private final EmployeeLoginService loginService;
    private final EmployeeService employeeService;
    private final BookingRepository bookingRepository;
    private final Clock clock;

    public MeController(EmployeeLoginService loginService, EmployeeService employeeService,
            BookingRepository bookingRepository, Clock clock) {
        this.loginService = loginService;
        this.employeeService = employeeService;
        this.bookingRepository = bookingRepository;
        this.clock = clock;
    }

    /**
     * GET /api/admin/me/games?from=2026-11-01&to=2026-11-30
     * A függő és elfogadott játékok, amikre a dolgozó be van osztva, indulási és visszaérkezési időkkel.
     */
    @GetMapping("/games")
    @Transactional(readOnly = true)
    public List<MyGame> games(@AuthenticationPrincipal Jwt jwt,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS) {
            throw new BookingRuleException("Érvénytelen időszak.");
        }
        Long me = loginService.employeeIdOf(jwt.getSubject());
        return withRoute(bookingRepository.findAssignedTo(me, from, to, BookingStatus.OCCUPYING), me);
    }

    /**
     * GET /api/admin/me/games/upcoming
     * Beosztásaim: a dolgozó összes függő és elfogadott játéka mától egy évig.
     */
    @GetMapping("/games/upcoming")
    @Transactional(readOnly = true)
    public List<MyGame> upcomingGames(@AuthenticationPrincipal Jwt jwt) {
        Long me = loginService.employeeIdOf(jwt.getSubject());
        LocalDate today = LocalDate.now(clock);
        return withRoute(bookingRepository.findAssignedTo(me, today, today.plusDays(UPCOMING_DAYS),
                BookingStatus.OCCUPYING), me);
    }

    /**
     * A dolgozó napja, ahogy a beosztás tervezi: az első játék előtt indul a bázisról, a játékok között
     * egyenesen megy egyik pályáról a másikra, az utolsó után pedig visszajön.
     */
    private static List<MyGame> withRoute(List<Booking> games, Long me) {
        Map<LocalDate, List<Booking>> byDay = games.stream()
                .collect(Collectors.groupingBy(Booking::getPlayDate, TreeMap::new, Collectors.toList()));
        List<MyGame> out = new ArrayList<>();
        byDay.values().forEach(day -> {
            List<Booking> sorted = day.stream().sorted(Comparator.comparing(Booking::getStartTime)).toList();
            for (int i = 0; i < sorted.size(); i++) {
                out.add(MyGame.from(sorted.get(i), i == 0 ? null : sorted.get(i - 1),
                        i == sorted.size() - 1 ? null : sorted.get(i + 1), me));
            }
        });
        return out;
    }

    /**
     * GET /api/admin/me/exclusions
     * A dolgozó távollétei, a legújabb elöl.
     */
    @GetMapping("/exclusions")
    public List<EmployeeController.ExclusionResponse> exclusions(@AuthenticationPrincipal Jwt jwt) {
        Long me = loginService.employeeIdOf(jwt.getSubject());
        return employeeService.exclusions(me).stream().map(EmployeeController.ExclusionResponse::from).toList();
    }

    /**
     * POST /api/admin/me/exclusions
     * Egy vagy több nap, amikor a dolgozó nem tud dolgozni. Múltbeli napra és olyan napra, amikor már be van osztva, nem lehet.
     */
    @PostMapping("/exclusions")
    @ResponseStatus(HttpStatus.CREATED)
    public EmployeeController.ExclusionResponse addExclusion(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ExclusionRequest request) {
        Long me = loginService.employeeIdOf(jwt.getSubject());
        return EmployeeController.ExclusionResponse.from(employeeService.addOwnExclusion(me, request));
    }

    /**
     * DELETE /api/admin/me/exclusions/{id}
     * Visszavon egy még le nem járt távollétet.
     */
    @DeleteMapping("/exclusions/{exclusionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteExclusion(@AuthenticationPrincipal Jwt jwt, @PathVariable Long exclusionId) {
        Long me = loginService.employeeIdOf(jwt.getSubject());
        employeeService.deleteOwnExclusion(me, exclusionId);
    }

    /**
     * A dolgozó egy játéka.
     *
     * @param departAt   indulás erre a játékra: a nap első játéka előtt a bázisról, egyébként az előző
     *                   pályáról (elpakolás után), null, ha az előző játék ugyanazon a pályán volt
     * @param departFrom az előző pálya neve, vagy null, ha a bázisról indul
     * @param backAt     visszaérkezés a bázisra a nap utolsó játéka után, null, ha még jön egy játék
     * @param coworkers  a játék többi dolgozója
     */
    public record MyGame(Long bookingId, LocalDate date, LocalTime startTime, LocalTime endTime, LocalTime departAt,
            String departFrom, LocalTime backAt, String venueName, String venueCity, String venueAddress,
            int headcount, BookingStatus status, String carPlate, List<String> coworkers) {

        static MyGame from(Booking b, Booking previous, Booking next, Long me) {
            Venue v = b.getVenue();
            LocalTime departAt;
            String departFrom = null;
            if (previous == null) {
                departAt = b.getStartTime().minusMinutes(v.getTravelMinutes() + v.getSetupMinutes());
            } else if (Objects.equals(previous.getVenue().getId(), v.getId())) {
                departAt = null;
                departFrom = v.getName();
            } else {
                departAt = previous.getEndTime().plusMinutes(previous.getVenue().getTeardownMinutes());
                departFrom = previous.getVenue().getName();
            }
            LocalTime backAt = next == null
                    ? b.getEndTime().plusMinutes(v.getTeardownMinutes() + v.getTravelMinutes())
                    : null;
            return new MyGame(b.getId(), b.getPlayDate(), b.getStartTime(), b.getEndTime(), departAt, departFrom,
                    backAt, v.getName(), v.getCity(), v.getAddress(), b.getHeadcount(), b.getStatus(),
                    b.getCar() != null ? b.getCar().getPlate() : null,
                    b.getEmployees().stream()
                            .filter(e -> !Objects.equals(e.getId(), me))
                            .map(Employee::getName)
                            .sorted(Comparator.naturalOrder())
                            .toList());
        }
    }
}
