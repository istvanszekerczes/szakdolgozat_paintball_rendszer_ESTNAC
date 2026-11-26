package com.paintball.app.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.paintball.app.common.BookingRuleException;

/** Dashboard bejelentkezés. Az /api/admin alatt van, így böngészőből csak a dashboard hívhatja. */
@RestController
@RequestMapping("/api/admin/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;

    public AuthController(UserRepository userRepository, PasswordEncoder passwordEncoder,
            TokenService tokenService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenService = tokenService;
    }

    /**
     * POST /api/admin/auth/login
     * Adminoknak és dolgozóknak is. Inaktív dolgozó nem tud belépni. Egyszeri jelszóval a válaszban
     * mustChangePassword=true van, és a token csak az első jelszócserére jó.
     */
    @PostMapping("/login")
    @Transactional(readOnly = true)
    public TokenService.LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return userRepository.findByUsername(request.username().trim())
                .filter(User::isEnabled)
                .filter(user -> user.getEmployee() == null || user.getEmployee().isActive())
                .filter(user -> passwordEncoder.matches(request.password(), user.getPasswordHash()))
                .map(tokenService::issue)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                        "Hibás felhasználónév vagy jelszó."));
    }

    /**
     * POST /api/admin/auth/initial-password
     * Első belépés: lecseréli az egyszeri jelszót, és normál tokent ad vissza.
     */
    @PostMapping("/initial-password")
    @Transactional
    public TokenService.LoginResponse initialPassword(@AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody InitialPassword request) {
        User user = signedIn(jwt);
        if (!user.isMustChangePassword()) {
            throw new BookingRuleException("A jelszavad már be van állítva.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPasswordHash())) {
            throw new BookingRuleException("Az új jelszó nem lehet az egyszer használatos jelszó.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setMustChangePassword(false);
        return tokenService.issue(user);
    }

    /**
     * POST /api/admin/auth/password
     * A bejelentkezett admin vagy dolgozó jelszócseréje (Beállítások). A jelenlegi jelszó is kell hozzá.
     */
    @PostMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PasswordChange request) {
        User user = signedIn(jwt);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new BookingRuleException("A jelenlegi jelszó nem megfelelő.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
    }

    private User signedIn(Jwt jwt) {
        return userRepository.findByUsername(jwt.getSubject())
                .filter(User::isEnabled)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {
    }

    public record InitialPassword(
            @NotBlank @Size(min = 8, max = 100, message = "Az új jelszó legalább 8 karakter legyen.") String newPassword) {
    }

    public record PasswordChange(
            @NotBlank(message = "Add meg a jelenlegi jelszót.") String currentPassword,
            @NotBlank @Size(min = 8, max = 100, message = "Az új jelszó legalább 8 karakter legyen.") String newPassword) {
    }
}
