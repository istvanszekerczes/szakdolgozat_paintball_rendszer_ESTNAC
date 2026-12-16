package com.paintball.app.auth;

import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.paintball.app.common.ConflictException;
import com.paintball.app.common.NotFoundException;
import com.paintball.app.employee.Employee;
import com.paintball.app.employee.EmployeeRepository;

/**
 * A dolgozók dashboard belépései (Alkalmazottak). Az admin csak a dolgozót adja meg, a felhasználónév a névből
 * készül, a jelszó pedig egy véletlen egyszeri jelszó, amit a dolgozó az első belépéskor lecserél. Utána
 * a jelszó csak a dolgozóé: az admin nem tudja visszaállítani (a belépés csak a dolgozóval együtt törlődik).
 */
@Service
public class EmployeeLoginService {

    private static final String PASSWORD_CHARS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int PASSWORD_LENGTH = 10;

    private final UserRepository userRepository;
    private final EmployeeRepository employeeRepository;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public EmployeeLoginService(UserRepository userRepository, EmployeeRepository employeeRepository,
            PasswordEncoder passwordEncoder, Clock clock) {
        this.userRepository = userRepository;
        this.employeeRepository = employeeRepository;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    /** A megadott dolgozók belépései dolgozó id szerint, akinek nincs belépése, az kimarad. */
    @Transactional(readOnly = true)
    public Map<Long, LoginInfo> loginsOf(Collection<Long> employeeIds) {
        return userRepository.findByEmployeeIdIn(employeeIds).stream()
                .collect(Collectors.toMap(user -> user.getEmployee().getId(), LoginInfo::from, (a, b) -> a));
    }

    /** A bejelentkezett dolgozóhoz tartozó aktív dolgozó, 401, ha közben törölték a belépést. */
    @Transactional(readOnly = true)
    public Long employeeIdOf(String username) {
        return userRepository.findByUsername(username)
                .filter(User::isEnabled)
                .map(User::getEmployee)
                .filter(Employee::isActive)
                .map(Employee::getId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    /** Belépést hoz létre egy dolgozónak, akinek még nincs. A jelszó csak ebben a válaszban jelenik meg. */
    @Transactional
    public NewPassword create(Long employeeId) {
        Employee employee = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new NotFoundException("Nincs ilyen alkalmazott: " + employeeId));
        if (userRepository.findByEmployeeId(employeeId).isPresent()) {
            throw new ConflictException(employee.getName() + " már rendelkezik belépéssel.");
        }
        User user = new User();
        user.setUsername(freeUsername(employee.getName()));
        user.setRole(UserRole.EMPLOYEE);
        user.setEmployee(employee);
        user.setCreatedAt(Instant.now(clock));
        String password = oneTimePassword(user);
        userRepository.save(user);
        return new NewPassword(user.getUsername(), password);
    }

    private String oneTimePassword(User user) {
        StringBuilder password = new StringBuilder(PASSWORD_LENGTH);
        for (int i = 0; i < PASSWORD_LENGTH; i++) {
            password.append(PASSWORD_CHARS.charAt(random.nextInt(PASSWORD_CHARS.length())));
        }
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setMustChangePassword(true);
        return password.toString();
    }

    /** "Kiss Péter" → kiss.peter, ha foglalt, akkor kiss.peter2, kiss.peter3… */
    private String freeUsername(String name) {
        String base = usernameFrom(name);
        String candidate = base;
        for (int i = 2; userRepository.existsByUsername(candidate); i++) {
            candidate = base + i;
        }
        return candidate;
    }

    static String usernameFrom(String name) {
        String ascii = Normalizer.normalize(name, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        String slug = ascii.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", ".").replaceAll("^\\.+|\\.+$", "");
        if (slug.isEmpty()) {
            slug = "alkalmazott";
        }
        return slug.length() > 80 ? slug.substring(0, 80) : slug;
    }

    /** @param pending az egyszeri jelszót még nem cserélte le */
    public record LoginInfo(String username, boolean pending) {

        static LoginInfo from(User user) {
            return new LoginInfo(user.getUsername(), user.isMustChangePassword());
        }
    }

    public record NewPassword(String username, String oneTimePassword) {
    }
}
