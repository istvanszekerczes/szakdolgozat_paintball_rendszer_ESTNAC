package com.paintball.app.employee;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.paintball.app.auth.UserRepository;
import com.paintball.app.booking.Booking;
import com.paintball.app.booking.BookingRepository;
import com.paintball.app.booking.BookingStatus;
import com.paintball.app.common.BookingRuleException;
import com.paintball.app.common.ConflictException;
import com.paintball.app.common.NotFoundException;

@Service
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final EmployeeExclusionRepository exclusionRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public EmployeeService(EmployeeRepository employeeRepository, EmployeeExclusionRepository exclusionRepository,
            BookingRepository bookingRepository, UserRepository userRepository, Clock clock) {
        this.employeeRepository = employeeRepository;
        this.exclusionRepository = exclusionRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Employee> list() {
        return employeeRepository.findAllByOrderByActiveDescNameAsc();
    }

    @Transactional
    public Employee create(EmployeeRequest request) {
        Employee employee = new Employee();
        apply(employee, request);
        return employeeRepository.save(employee);
    }

    @Transactional
    public Employee update(Long id, EmployeeRequest request) {
        Employee employee = get(id);
        apply(employee, request);
        return employee;
    }

    /**
     * Töröl egy dolgozót: lekerül minden mai és későbbi játékról, és elveszti a belépését. Aki dolgozott már
     * korábbi játékon, azt csak elrejtjük (active=false), így a régi játékoknál látszik, ki volt ott, mindenki mást
     * a távolléteivel együtt végleg törlünk.
     *
     * @return true, ha végleg töröltük, false, ha csak elrejtettük
     */
    @Transactional
    public boolean delete(Long id) {
        Employee employee = get(id);
        for (Booking booking : bookingRepository.findByEmployees_IdAndPlayDateGreaterThanEqual(id,
                LocalDate.now(clock))) {
            booking.getEmployees().removeIf(e -> e.getId().equals(id));
            booking.setUpdatedAt(Instant.now(clock));
        }
        bookingRepository.flush();
        userRepository.findByEmployeeId(id).ifPresent(userRepository::delete);
        if (bookingRepository.existsByEmployees_Id(id)) {
            employee.setActive(false);
            return false;
        }
        employeeRepository.delete(employee);
        return true;
    }

    @Transactional(readOnly = true)
    public List<EmployeeExclusion> exclusions(Long employeeId) {
        get(employeeId);
        return exclusionRepository.findByEmployeeIdOrderByDateFromDesc(employeeId);
    }

    @Transactional
    public EmployeeExclusion addExclusion(Long employeeId, ExclusionRequest request) {
        if (request.dateTo().isBefore(request.dateFrom())) {
            throw new BookingRuleException("A távollét vége nem lehet a kezdete előtt.");
        }
        EmployeeExclusion exclusion = new EmployeeExclusion();
        exclusion.setEmployee(get(employeeId));
        exclusion.setDateFrom(request.dateFrom());
        exclusion.setDateTo(request.dateTo());
        exclusion.setReason(blankToNull(request.reason()));
        return exclusionRepository.save(exclusion);
    }

    /**
     * Távollét, amit a dolgozó saját magának ad meg: csak mától, és nem olyan napra, amikor már be van osztva
     * játékra (azt az adminnak kell intéznie, aki tud mást keresni helyette).
     */
    @Transactional
    public EmployeeExclusion addOwnExclusion(Long employeeId, ExclusionRequest request) {
        if (request.dateFrom().isBefore(LocalDate.now(clock))) {
            throw new BookingRuleException("Múltbeli napra nem rögzíthetsz távollétet.");
        }
        if (bookingRepository.isAssignedBetween(employeeId, request.dateFrom(), request.dateTo(),
                BookingStatus.OCCUPYING)) {
            throw new BookingRuleException(
                    "Ezen a napon már be vagy osztva egy játékra. Szólj az adminnak, hogy keressen helyetted mást.");
        }
        return addExclusion(employeeId, request);
    }

    /** A dolgozó csak a saját, még le nem járt távolléteit törölheti. */
    @Transactional
    public void deleteOwnExclusion(Long employeeId, Long exclusionId) {
        EmployeeExclusion exclusion = exclusionRepository.findById(exclusionId)
                .filter(x -> x.getEmployee().getId().equals(employeeId))
                .orElseThrow(() -> new NotFoundException("Nincs ilyen távollét: " + exclusionId));
        if (exclusion.getDateTo().isBefore(LocalDate.now(clock))) {
            throw new BookingRuleException("Lezárult távollétet nem lehet törölni.");
        }
        exclusionRepository.delete(exclusion);
    }

    /** Az admin távollét felvétele, csak addig, amíg a dolgozónak nincs saját belépése. */
    @Transactional
    public EmployeeExclusion addExclusionByAdmin(Long employeeId, ExclusionRequest request) {
        requireNoLogin(employeeId);
        return addExclusion(employeeId, request);
    }

    /** Az admin távollét törlése, csak addig, amíg a dolgozónak nincs saját belépése. */
    @Transactional
    public void deleteExclusionByAdmin(Long employeeId, Long exclusionId) {
        requireNoLogin(employeeId);
        EmployeeExclusion exclusion = exclusionRepository.findById(exclusionId)
                .filter(x -> x.getEmployee().getId().equals(employeeId))
                .orElseThrow(() -> new NotFoundException("Nincs ilyen távollét: " + exclusionId));
        exclusionRepository.delete(exclusion);
    }

    private void requireNoLogin(Long employeeId) {
        if (userRepository.findByEmployeeId(employeeId).isPresent()) {
            throw new ConflictException("A távolléteit az alkalmazott maga kezeli a saját belépésével.");
        }
    }

    private Employee get(Long id) {
        return employeeRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Nincs ilyen alkalmazott: " + id));
    }

    private static void apply(Employee employee, EmployeeRequest request) {
        employee.setName(request.name().trim());
        employee.setPhone(blankToNull(request.phone()));
        employee.setEmploymentType(request.employmentType());
        employee.setActive(request.active() == null || request.active());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
