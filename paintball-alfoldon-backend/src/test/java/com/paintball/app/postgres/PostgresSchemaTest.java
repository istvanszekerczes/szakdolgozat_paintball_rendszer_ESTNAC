package com.paintball.app.postgres;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * A Flyway migrációk valódi PostgreSQL-en is lefutnak, és a JPA entitások illeszkednek a sémához
 * (a {@code ddl-auto=validate} miatt a context el sem indulna, ha nem).
 */
@PostgresIntegrationTest
class PostgresSchemaTest {

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void allMigrationsRanSuccessfully() {
        Integer failed = jdbc.queryForObject(
                "select count(*) from flyway_schema_history where not success", Integer.class);
        Integer applied = jdbc.queryForObject(
                "select count(*) from flyway_schema_history where success and version is not null", Integer.class);

        assertThat(failed).isZero();
        assertThat(applied).isGreaterThanOrEqualTo(9);
    }

    @Test
    void seedsTheSevenVenues() {
        assertThat(jdbc.queryForObject("select count(*) from venue", Integer.class)).isEqualTo(7);
    }

    @Test
    void runsOnPostgres() {
        assertThat(jdbc.queryForObject("select version()", String.class)).startsWith("PostgreSQL 17");
    }
}
