package com.paintball.app.schedule;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.paintball.app.booking.Booking;
import com.paintball.app.booking.BookingStatus;
import com.paintball.app.car.Car;
import com.paintball.app.employee.Employee;
import com.paintball.app.employee.EmployeeExclusion;
import com.paintball.app.employee.EmployeeExclusionRepository;
import com.paintball.app.employee.EmployeeRepository;
import com.paintball.app.employee.EmploymentType;

/**
 * Javaslatot ad egy nap dolgozóira: ki vezesse az egyes autókat (autónként egy dolgozó). Magukat az autókat
 * automatikusan osztjuk be ({@link CrewCapacity#assignCars}), a dolgozókat csak akkor, ha az admin alkalmazza ezt.
 * Az admin által már beosztott dolgozók maradnak.
 */
@Service
public class ProposalService {

    private final CrewCapacity crewCapacity;
    private final EmployeeRepository employeeRepository;
    private final EmployeeExclusionRepository exclusionRepository;
    private final AssignmentService assignmentService;

    public ProposalService(CrewCapacity crewCapacity, EmployeeRepository employeeRepository,
            EmployeeExclusionRepository exclusionRepository, AssignmentService assignmentService) {
        this.crewCapacity = crewCapacity;
        this.employeeRepository = employeeRepository;
        this.exclusionRepository = exclusionRepository;
        this.assignmentService = assignmentService;
    }

    @Transactional(readOnly = true)
    public Proposal propose(LocalDate date) {
        CrewCapacity.Day day = crewCapacity.day(date);
        if (day.games().isEmpty()) {
            return new Proposal(date, true, List.of());
        }
        Optional<CrewPlanner.Plan> plan = day.plan();
        if (plan.isEmpty()) {
            return new Proposal(date, false, List.of());
        }

        Map<Long, Employee> driverOfCar = chooseDrivers(plan.get(), date);
        List<ProposedGame> games = new ArrayList<>();
        for (CrewPlanner.CarPlan carPlan : plan.get().cars()) {
            Car car = carPlan.car();
            Employee driver = driverOfCar.get(car.getId());
            for (Booking game : carPlan.games()) {
                List<StaffRef> staff = game.getEmployees().isEmpty()
                        ? (driver == null ? List.of() : List.of(StaffRef.of(driver)))
                        : game.getEmployees().stream().map(StaffRef::of)
                                .sorted(Comparator.comparing(StaffRef::name)).toList();
                boolean staffChanged = game.getEmployees().isEmpty() && !staff.isEmpty();
                games.add(new ProposedGame(game.getId(), game.getVenue().getName(), game.getStartTime(),
                        game.getEndTime(), game.getStatus(), car.getId(), car.getPlate(), staff,
                        staffChanged));
            }
        }
        games.sort(Comparator.comparing(ProposedGame::startTime).thenComparing(ProposedGame::plate));
        return new Proposal(date, true, games);
    }

    /** A megadott beosztásokat együtt menti: vagy mindet, vagy az első elutasításnál egyiket sem. */
    @Transactional
    public void apply(List<ApplyItem> items) {
        for (ApplyItem item : items) {
            assignmentService.assign(item.bookingId(), item.employeeIds());
        }
    }

    /**
     * Egy sofőr minden autóhoz, aminek van játéka. Egy autó megtartja azt a dolgozót, aki már be van osztva valamelyik
     * játékára, a többiek kapnak valakit, aki aznap szabad és nincs másik autóban, először a főállásúakat.
     */
    private Map<Long, Employee> chooseDrivers(CrewPlanner.Plan plan, LocalDate date) {
        Map<Long, Employee> drivers = new HashMap<>();
        Set<Long> taken = new HashSet<>();
        for (CrewPlanner.CarPlan carPlan : plan.cars()) {
            for (Booking game : carPlan.games()) {
                game.getEmployees().forEach(e -> taken.add(e.getId()));
                if (!drivers.containsKey(carPlan.car().getId()) && !game.getEmployees().isEmpty()) {
                    drivers.put(carPlan.car().getId(), game.getEmployees().iterator().next());
                }
            }
        }

        List<Employee> active = employeeRepository.findAllByOrderByActiveDescNameAsc().stream()
                .filter(Employee::isActive)
                .toList();
        Set<Long> away = active.isEmpty() ? Set.of()
                : exclusionRepository.findCovering(active.stream().map(Employee::getId).toList(), date).stream()
                        .map(EmployeeExclusion::getEmployee)
                        .map(Employee::getId)
                        .collect(Collectors.toSet());
        List<Employee> free = active.stream()
                .filter(e -> !away.contains(e.getId()) && !taken.contains(e.getId()))
                .sorted(Comparator.comparing((Employee e) -> e.getEmploymentType() != EmploymentType.FULL_TIME)
                        .thenComparing(Employee::getName))
                .collect(Collectors.toCollection(ArrayList::new));

        for (CrewPlanner.CarPlan carPlan : plan.cars()) {
            if (!carPlan.games().isEmpty() && !drivers.containsKey(carPlan.car().getId()) && !free.isEmpty()) {
                drivers.put(carPlan.car().getId(), free.remove(0));
            }
        }
        return drivers;
    }

    /**
     * @param fits  false, ha a nap játékait nem lehet mind megcsinálni az autókkal (túlfoglalt),
     *              ilyenkor a {@code games} üres
     * @param games a nap minden függő és elfogadott játéka a javasolt autóval és dolgozókkal
     */
    public record Proposal(LocalDate date, boolean fits, List<ProposedGame> games) {
    }

    /** A {@code changed} igaz, ha a javaslat alkalmazása megváltoztatná ennek a játéknak a beosztását. */
    public record ProposedGame(Long bookingId, String venueName, LocalTime startTime, LocalTime endTime,
            BookingStatus status, Long carId, String plate, List<StaffRef> staff, boolean changed) {
    }

    public record StaffRef(Long id, String name) {

        static StaffRef of(Employee e) {
            return new StaffRef(e.getId(), e.getName());
        }
    }

    public record ApplyItem(Long bookingId, List<Long> employeeIds) {
    }
}
