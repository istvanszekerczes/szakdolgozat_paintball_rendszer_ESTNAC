package com.paintball.app.car;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface CarRepository extends JpaRepository<Car, Long> {

    List<Car> findAllByOrderByActiveDescPlateAsc();

    Optional<Car> findByPlateIgnoreCase(String plate);

    List<Car> findByActiveTrueOrderByPlateAsc();

    /**
     * Az aktív autók sorzárral. Minden új foglalás először ezt a zárat veszi fel, így ha két ügyfél
     * ugyanazon a napon két pályára foglalja az utolsó szabad csapatot, nem kaphatják meg mindketten.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Car c where c.active = true order by c.plate")
    List<Car> findActiveForUpdate();
}
