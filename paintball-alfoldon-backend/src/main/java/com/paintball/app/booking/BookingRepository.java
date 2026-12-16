package com.paintball.app.booking;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import com.paintball.app.venue.Venue;

public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {

    boolean existsByVenueAndPlayDateAndStartTimeAndStatusIn(Venue venue, LocalDate playDate, LocalTime startTime,
            Collection<BookingStatus> statuses);

    List<Booking> findByVenueAndPlayDateAndStatusIn(Venue venue, LocalDate playDate,
            Collection<BookingStatus> statuses);

    /** Egy foglalás pályával, ügyféllel és beosztással, az admin nézetekhez. */
    @EntityGraph(attributePaths = { "venue", "customer", "car", "employees" })
    Optional<Booking> findWithDetailsById(Long id);

    /** Admin lista: a pályát, az ügyfelet és a beosztást ugyanabban a lekérdezésben tölti be. */
    @Override
    @EntityGraph(attributePaths = { "venue", "customer", "car", "employees" })
    List<Booking> findAll(Specification<Booking> spec, Sort sort);

    /** A {@code from} naptól kezdve azok a napok, amiken van {@code statuses} állapotú játék. */
    @Query("select distinct b.playDate from Booking b where b.playDate >= :from and b.status in :statuses")
    List<LocalDate> findPlayDatesFrom(LocalDate from, Collection<BookingStatus> statuses);

    /** Egy dolgozó játékai két nap között (mindkettő benne van), a saját naptárához. */
    @EntityGraph(attributePaths = { "venue", "car", "employees" })
    @Query("select b from Booking b where b.id in (select b2.id from Booking b2 join b2.employees e"
            + " where e.id = :employeeId) and b.playDate between :from and :to and b.status in :statuses"
            + " order by b.playDate, b.startTime")
    List<Booking> findAssignedTo(Long employeeId, LocalDate from, LocalDate to, Collection<BookingStatus> statuses);

    /** Egy dolgozó játékai egy naptól kezdve, bármilyen állapotban, hogy törléskor le lehessen venni róla őket. */
    @EntityGraph(attributePaths = "employees")
    List<Booking> findByEmployees_IdAndPlayDateGreaterThanEqual(Long employeeId, LocalDate from);

    /** Be volt-e osztva valaha a dolgozó játékra. */
    boolean existsByEmployees_Id(Long employeeId);

    /** Be van-e osztva a dolgozó játékra két nap között (mindkettő benne van). */
    @Query("select count(b) > 0 from Booking b join b.employees e where e.id = :employeeId"
            + " and b.playDate between :from and :to and b.status in :statuses")
    boolean isAssignedBetween(Long employeeId, LocalDate from, LocalDate to, Collection<BookingStatus> statuses);

    /** Egy nap játékai azzal, ami a beosztáshoz kell (pálya időpontok, autó, dolgozók). */
    @EntityGraph(attributePaths = { "venue", "customer", "car", "employees" })
    List<Booking> findByPlayDateAndStatusIn(LocalDate playDate, Collection<BookingStatus> statuses);
}
