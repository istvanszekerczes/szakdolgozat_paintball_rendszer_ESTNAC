package com.paintball.app.schedule;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.paintball.app.booking.Booking;
import com.paintball.app.booking.BookingRepository;
import com.paintball.app.booking.BookingStatus;
import com.paintball.app.car.Car;
import com.paintball.app.car.CarRepository;
import com.paintball.app.venue.Venue;

/**
 * Egy nap autói. Annyi csapat van, ahány aktív autó (minden autót egy dolgozó vezet), a függő
 * és az elfogadott foglalás is számít, és minden játék automatikusan kap autót a legjobb elosztásból
 * ({@link CrewPlanner}): kézzel senki nem választ autót.
 */
@Service
public class CrewCapacity {

    private final BookingRepository bookingRepository;
    private final CarRepository carRepository;
    private final Clock clock;

    public CrewCapacity(BookingRepository bookingRepository, CarRepository carRepository, Clock clock) {
        this.bookingRepository = bookingRepository;
        this.carRepository = carRepository;
        this.clock = clock;
    }

    /** A nap játékai és autói, egyszer betöltve, hogy több kezdési időpontot is ellenőrizni lehessen. */
    public Day day(LocalDate date) {
        return new Day(bookingRepository.findByPlayDateAndStatusIn(date, BookingStatus.OCCUPYING),
                carRepository.findByActiveTrueOrderByPlateAsc());
    }

    /** Ugyanaz, mint a {@link #day}, de a tranzakció végéig zárolja az autókat, foglalás mentésekor ezt kell használni. */
    public Day dayForUpdate(LocalDate date) {
        List<Car> cars = carRepository.findActiveForUpdate();
        return new Day(bookingRepository.findByPlayDateAndStatusIn(date, BookingStatus.OCCUPYING), cars);
    }

    /**
     * A nap minden függő és elfogadott játékának autót ad a legjobb elosztásból. Akkor hívjuk, amikor
     * egy nap játékai változnak. Ha a napot nem lehet elosztani (pl. inaktiváltak egy autót), nem változik semmi,
     * és a dashboard túlfoglaltnak mutatja a napot.
     */
    @Transactional
    public void assignCars(LocalDate date) {
        Day day = dayForUpdate(date);
        day.plan().ifPresent(plan -> {
            Instant now = Instant.now(clock);
            for (CrewPlanner.CarPlan carPlan : plan.cars()) {
                for (Booking game : carPlan.games()) {
                    if (!CrewPlanner.sameCar(game.getCar(), carPlan.car())) {
                        game.setCar(carPlan.car());
                        game.setUpdatedAt(now);
                    }
                }
            }
        });
    }

    /** {@link #assignCars} a mai és minden későbbi napra, amin van játék, pl. ha az autók változtak. */
    @Transactional
    public void assignCarsFromToday() {
        for (LocalDate date : bookingRepository.findPlayDatesFrom(LocalDate.now(clock), BookingStatus.OCCUPYING)) {
            assignCars(date);
        }
    }

    public record Day(List<Booking> games, List<Car> cars) {

        /**
         * Igaz, ha a nap egy másik játéka használja a {@code venue} pályát a [start, end) időben, beleszámolva
         * a {@link ScheduleRules#CHANGEOVER_MINUTES} szünetet, ami minden játék előtt és után kell a pályán.
         */
        public boolean venueBusy(Venue venue, LocalTime start, LocalTime end) {
            int gap = ScheduleRules.CHANGEOVER_MINUTES;
            return venueGames(venue).stream()
                    .anyMatch(g -> g.getStartTime().isBefore(end.plusMinutes(gap))
                            && g.getEndTime().plusMinutes(gap).isAfter(start));
        }

        /** Igaz, ha a nap egy játéka a {@code venue} pályán van valamikor a [start, end) időben, szünet nélkül számolva. */
        public boolean venueOverlaps(Venue venue, LocalTime start, LocalTime end) {
            return venueGames(venue).stream()
                    .anyMatch(g -> g.getStartTime().isBefore(end) && g.getEndTime().isAfter(start));
        }

        /** A nap játékai a {@code venue} pályán. */
        public List<Booking> venueGames(Venue venue) {
            return games.stream()
                    .filter(g -> g.getVenue() == venue
                            || (venue.getId() != null && venue.getId().equals(g.getVenue().getId())))
                    .toList();
        }

        /** A nap legjobb terve a mostani állapotban, vagy üres, ha már túlfoglalt. */
        public Optional<CrewPlanner.Plan> plan() {
            return CrewPlanner.plan(games, cars);
        }

        /** A legjobb terv még egy játékkal a {@code venue} pályán {@code start} és {@code end} között. */
        public Optional<CrewPlanner.Plan> planWith(Venue venue, LocalDate date, LocalTime start, LocalTime end) {
            return planWith(venue, date, start, end, cars);
        }

        /** Mint a {@link #planWith(Venue, LocalDate, LocalTime, LocalTime)}, de csak az {@code onlyCars} autókkal. */
        public Optional<CrewPlanner.Plan> planWith(Venue venue, LocalDate date, LocalTime start, LocalTime end,
                List<Car> onlyCars) {
            Booking candidate = new Booking();
            candidate.setVenue(venue);
            candidate.setPlayDate(date);
            candidate.setStartTime(start);
            candidate.setEndTime(end);
            candidate.setStatus(BookingStatus.PENDING);
            List<Booking> all = new ArrayList<>(games);
            all.add(candidate);
            return CrewPlanner.plan(all, onlyCars);
        }
    }
}
