package com.paintball.app.auth;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {

    @EntityGraph(attributePaths = "employee")
    Optional<User> findByUsername(String username);

    boolean existsByUsername(String username);

    Optional<User> findByEmployeeId(Long employeeId);

    /** A megadott dolgozók belépései, az Alkalmazottak listához. */
    List<User> findByEmployeeIdIn(Collection<Long> employeeIds);
}
