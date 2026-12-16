package com.paintball.app.postgres;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.junit.jupiter.api.Tag;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.testcontainers.junit.jupiter.Testcontainers;

/**
 * Integrációs teszt valódi PostgreSQL 17-en (Testcontainers), a H2-es tesztek mellett.
 * Csak a {@code postgresTest} Gradle feladat futtatja; Docker nélkül a teszt kimarad, nem bukik el.
 * Az összes ilyen teszt ugyanazt a Spring contextet és így ugyanazt a konténert használja.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Tag("postgres")
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(PostgresContainerConfig.class)
public @interface PostgresIntegrationTest {
}
