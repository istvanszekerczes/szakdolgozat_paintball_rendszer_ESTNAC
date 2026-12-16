package com.paintball.app.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import com.paintball.app.config.AppProperties;

/**
 * Aláírt dashboard tokeneket ad ki, a SecurityConfig minden /api/admin kérésnél ellenőrzi őket.
 * Amíg egy belépésnek egyszeri jelszava van, csak egy rövid {@value #PASSWORD_CHANGE_ROLE} tokent kap,
 * ami csak az első jelszócserét engedi.
 */
@Service
public class TokenService {

    static final String ISSUER = "paintball-alfoldon";
    static final String ROLES_CLAIM = "roles";
    static final String PASSWORD_CHANGE_ROLE = "PASSWORD_CHANGE";
    private static final Duration PASSWORD_CHANGE_TTL = Duration.ofMinutes(15);

    private final JwtEncoder encoder;
    private final AppProperties.Security settings;
    private final Clock clock;

    public TokenService(JwtEncoder encoder, AppProperties properties, Clock clock) {
        this.encoder = encoder;
        this.settings = properties.security();
        this.clock = clock;
    }

    public LoginResponse issue(User user) {
        Instant now = Instant.now(clock);
        boolean mustChange = user.isMustChangePassword();
        Instant expiresAt = now.plus(mustChange ? PASSWORD_CHANGE_TTL : settings.tokenTtl());
        String role = mustChange ? PASSWORD_CHANGE_ROLE : user.getRole().name();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(ISSUER)
                .subject(user.getUsername())
                .issuedAt(now)
                .expiresAt(expiresAt)
                .claim(ROLES_CLAIM, List.of(role))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        String displayName = user.getEmployee() != null ? user.getEmployee().getName() : user.getUsername();
        return new LoginResponse(token, expiresAt, user.getRole(), displayName, mustChange);
    }

    /**
     * @param role               ADMIN vagy EMPLOYEE, ettől függ, milyen oldalakat lát a dashboardon
     * @param displayName        a dolgozó neve, vagy az admin felhasználóneve
     * @param mustChangePassword a token csak a POST /api/admin/auth/initial-password hívást engedi
     */
    public record LoginResponse(String token, Instant expiresAt, UserRole role, String displayName,
            boolean mustChangePassword) {
    }
}
