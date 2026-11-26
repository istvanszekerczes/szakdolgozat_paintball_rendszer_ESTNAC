package com.paintball.app.schedule;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.paintball.app.booking.Booking;
import com.paintball.app.booking.BookingRepository;
import com.paintball.app.booking.BookingStatus;
import com.paintball.app.common.BookingRuleException;
import com.paintball.app.common.ConflictException;
import com.paintball.app.common.NotFoundException;
import com.paintball.app.employee.Employee;
import com.paintball.app.employee.EmployeeExclusion;
import com.paintball.app.employee.EmployeeExclusionRepository;
import com.paintball.app.employee.EmployeeRepository;
import com.paintball.app.employee.EmploymentType;

/**
 * Napi beosztás: minden autó, ami aznap dolgozik, egy kör (a játékai, a bázisról indulástól a visszaérkezésig),
 * és az egész kört egy dolgozó viszi. Egy kör beosztása a dolgozót a kör összes játékára beosztja.
 */
@Service
public class DayRunService {

    /** Az oldal két hetet kér le, ez a kézzel összerakott kéréseket is kicsiben tartja. */
    private static final int MAX_RANGE_DAYS = 62;

    private final CrewCapacity crewCapacity;
    private final BookingRepository bookingRepository;
    private final EmployeeRepository employeeRepository;
    private final EmployeeExclusionRepository exclusionRepository;
    private final Clock clock;

    public DayRunService(CrewCapacity crewCapacity, BookingRepository bookingRepository,
            EmployeeRepository employeeRepository, EmployeeExclusionRepository exclusionRepository, Clock clock) {
        this.crewCapacity = crewCapacity;
        this.bookingRepository = bookingRepository;
        this.employeeRepository = employeeRepository;
        this.exclusionRepository = exclusionRepository;
        this.clock = clock;
    }

    /** Minden nap {@code from} és {@code to} között, amin van függő vagy elfogadott játék, a köreivel. */
    @Transactional(readOnly = true)
    public List<DayRuns> days(LocalDate from, LocalDate to) {
        if (to.isBefore(from) || from.plusDays(MAX_RANGE_DAYS).isBefore(to)) {
            throw new BookingRuleException("Érvénytelen időszak.");
        }
        List<Employee> active = employeeRepository.findAllByOrderByActiveDescNameAsc().stream()
                .filter(Employee::isActive)
                .sorted(Comparator.comparing((Employee e) -> e.getEmploymentType() != EmploymentType.FULL_TIME)
                        .thenComparing(Employee::getName))
                .toList();
        return bookingRepository.findPlayDatesFrom(from, BookingStatus.OCCUPYING).stream()
                .filter(date -> !date.isAfter(to))
                .sorted()
                .map(date -> day(date, active))
                .toList();
    }

    /**
     * Az {@code employeeId} dolgozót beosztja az autó aznapi körének minden játékára, vagy törli a kört, ha null.
     * A dolgozónak aktívnak kell lennie, aznap nem lehet távol, és nem dolgozhat másik autó körében.
     */
    @Transactional
    public void assign(LocalDate date, Long carId, Long employeeId) {
        if (date == null || carId == null) {
            throw new BookingRuleException("Hiányzó nap vagy autó.");
        }
        crewCapacity.assignCars(date);
        CrewPlanner.Plan plan = crewCapacity.day(date).plan()
                .orElseThrow(() -> new ConflictException(
                        "Ezen a napon több játék van, mint amennyit az autók el tudnak vállalni."));
        CrewPlanner.CarPlan run = plan.cars().stream()
                .filter(c -> Objects.equals(c.car().getId(), carId) && !c.games().isEmpty())
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Ennek az autónak nincs játéka ezen a napon."));

        Set<Employee> staff = new HashSet<>();
        if (employeeId != null) {
            Employee employee = employeeRepository.findById(employeeId)
                    .filter(Employee::isActive)
                    .orElseThrow(() -> new NotFoundException("Nincs ilyen alkalmazott: " + employeeId));
            if (!exclusionRepository.findCovering(List.of(employeeId), date).isEmpty()) {
                throw new ConflictException(employee.getName() + " ezen a napon nem ér rá.");
            }
            boolean elsewhere = plan.cars().stream()
                    .filter(c -> !Objects.equals(c.car().getId(), carId))
                    .flatMap(c -> c.games().stream())
                    .anyMatch(g -> g.getEmployees().stream().anyMatch(e -> e.getId().equals(employeeId)));
            if (elsewhere) {
                throw new ConflictException(employee.getName() + " ezen a napon már egy másik autóval dolgozik.");
            }
            staff.add(employee);
        }
        Instant now = Instant.now(clock);
        for (Booking game : run.games()) {
            game.setEmployees(new HashSet<>(staff));
            game.setUpdatedAt(now);
        }
    }

    private DayRuns day(LocalDate date, List<Employee> active) {
        Optional<CrewPlanner.Plan> plan = crewCapacity.day(date).plan();
        if (plan.isEmpty()) {
            return new DayRuns(date, false, List.of());
        }
        Set<Long> away = active.isEmpty() ? Set.of()
                : exclusionRepository.findCovering(active.stream().map(Employee::getId).toList(), date).stream()
                        .map(EmployeeExclusion::getEmployee)
                        .map(Employee::getId)
                        .collect(Collectors.toSet());
        List<CrewPlanner.CarPlan> working = plan.get().cars().stream().filter(c -> !c.games().isEmpty()).toList();
        // Ki dolgozik már az egyes autókban.
        List<StaffRef> workers = working.stream()
                .map(c -> c.games().stream()
                        .flatMap(g -> g.getEmployees().stream())
                        .findFirst()
                        .map(StaffRef::of)
                        .orElse(null))
                .toList();

        List<Run> runs = new ArrayList<>();
        for (int i = 0; i < working.size(); i++) {
            CrewPlanner.CarPlan carPlan = working.get(i);
            StaffRef worker = workers.get(i);
            Set<Long> onOtherCars = new HashSet<>();
            for (int j = 0; j < workers.size(); j++) {
                if (j != i && workers.get(j) != null) {
                    onOtherCars.add(workers.get(j).id());
                }
            }
            List<StaffRef> candidates = active.stream()
                    .filter(e -> !away.contains(e.getId()) && !onOtherCars.contains(e.getId()))
                    .map(StaffRef::of)
                    .toList();
            List<Booking> games = carPlan.games().stream()
                    .sorted(Comparator.comparing(Booking::getStartTime))
                    .toList();
            List<ScheduleRules.Segment> segments = ScheduleRules.segments(games);
            runs.add(new Run(carPlan.car().getId(), carPlan.car().getPlate(), segments.get(0).start(),
                    segments.get(segments.size() - 1).end(), games.stream().map(RunGame::of).toList(), worker,
                    candidates, worker != null && away.contains(worker.id())));
        }
        runs.sort(Comparator.comparing(Run::from).thenComparing(Run::plate));
        return new DayRuns(date, true, runs);
    }

    /** @param fits false, ha az autók nem tudják megcsinálni a nap összes játékát (túlfoglalt), ilyenkor a {@code runs} üres */
    public record DayRuns(LocalDate date, boolean fits, List<Run> runs) {
    }

    /**
     * Egy autó napja.
     *
     * @param from       indulás a bázisról
     * @param to         visszaérkezés a bázisra
     * @param worker     a dolgozó, aki viszi, null, ha még nincs beosztva senki
     * @param candidates aktív dolgozók, akik aznap szabadok, és nem dolgoznak másik autóban
     * @param workerAway a beosztott dolgozónak aznap távolléte van
     */
    public record Run(Long carId, String plate, LocalTime from, LocalTime to, List<RunGame> games, StaffRef worker,
            List<StaffRef> candidates, boolean workerAway) {
    }

    public record RunGame(Long bookingId, String venueName, LocalTime startTime, LocalTime endTime,
            BookingStatus status, int headcount) {

        static RunGame of(Booking b) {
            return new RunGame(b.getId(), b.getVenue().getName(), b.getStartTime(), b.getEndTime(), b.getStatus(),
                    b.getHeadcount());
        }
    }

    public record StaffRef(Long id, String name) {

        static StaffRef of(Employee e) {
            return new StaffRef(e.getId(), e.getName());
        }
    }

    /** A PUT /api/admin/schedule/runs törzse, ha az {@code employeeId} null, törli a kört. */
    public record AssignRun(LocalDate date, Long carId, Long employeeId) {
    }
}
