package com.paintball.app.schedule;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

import com.paintball.app.booking.Booking;
import com.paintball.app.car.Car;

/**
 * Egy nap játékait elosztja az autók között úgy, hogy egyik autónak se legyen két
 * olyan játéka, amit nem tud egymás után megcsinálni ({@link ScheduleRules#clash}). Az oldal csak akkor kínál
 * fel egy időpontot, ha még létezik ilyen elosztás, emiatt nem lehet túlfoglalni, és a játékok autói
 * automatikusan az elosztásból jönnek.
 * <p>
 * A lehetséges elosztások közül ebben a sorrendben választ: ami a legkevesebb autót használja (ha
 * egy autó meg tudja csinálni a nap összes játékát, akkor az csinálja, akkor is, ha a sofőr órákat vár két játék között),
 * utána ami a legrövidebb munkanapokat adja összesen (a bázisról indulástól a visszaérkezésig),
 * végül ami kevesebb játékot rak át másik autóra, hogy egy új foglalás ne keverje össze feleslegesen a
 * korábbiak autóit. Egy napon csak néhány játék van, így minden elosztás kipróbálása (azokat az ágakat
 * levágva, amik már rosszabbak a legjobbnál) elég gyors.
 */
public final class CrewPlanner {

    private static final Comparator<Booking> BY_START = Comparator.comparing(Booking::getStartTime);

    private CrewPlanner() {
    }

    /** Egy autó játékai a tervben. */
    public record CarPlan(Car car, List<Booking> games) {
    }

    /** A terv autói a megadott sorrendben, és a munkanapjaik teljes hossza percben. */
    public record Plan(List<CarPlan> cars, int workMinutes) {

        public Optional<Car> carOf(Booking game) {
            return cars.stream()
                    .filter(c -> c.games().contains(game))
                    .map(CarPlan::car)
                    .findFirst();
        }
    }

    /** A {@code games} (azonos nap) legjobb elosztása a {@code cars} autók között, vagy üres, ha nem tudják mindet megcsinálni. */
    public static Optional<Plan> plan(Collection<Booking> games, Collection<Car> cars) {
        List<Car> crews = List.copyOf(cars);
        Search search = new Search(games.stream().sorted(BY_START).toList(), crews);
        search.run(0, 0);
        if (search.best == null) {
            return Optional.empty();
        }
        List<CarPlan> out = new ArrayList<>();
        for (int c = 0; c < crews.size(); c++) {
            out.add(new CarPlan(crews.get(c), search.best.get(c)));
        }
        return Optional.of(new Plan(out, search.bestWork));
    }

    public static boolean fits(Collection<Booking> games, Collection<Car> cars) {
        return plan(games, cars).isPresent();
    }

    /** Percek a bázisról indulástól a visszaérkezésig egy autónak, ami ezeket a játékokat csinálja. */
    static int workMinutes(List<Booking> games) {
        if (games.isEmpty()) {
            return 0;
        }
        List<ScheduleRules.Segment> segments = ScheduleRules.segments(games);
        return minutes(segments.get(segments.size() - 1).end()) - minutes(segments.get(0).start());
    }

    static boolean sameCar(Car a, Car b) {
        return a == b || (a != null && b != null && a.getId() != null && Objects.equals(a.getId(), b.getId()));
    }

    private static int minutes(LocalTime time) {
        return time.getHour() * 60 + time.getMinute();
    }

    /** Mélységi keresés a játékokon kezdési sorrendben, a legolcsóbb teljes elosztást tartja meg. */
    private static final class Search {

        private final List<Booking> games;
        private final List<Car> crews;
        private final List<List<Booking>> current = new ArrayList<>();
        private List<List<Booking>> best;
        private int bestUsed = Integer.MAX_VALUE;
        private int bestWork = Integer.MAX_VALUE;
        private int bestMoved = Integer.MAX_VALUE;

        Search(List<Booking> games, List<Car> crews) {
            this.games = games;
            this.crews = crews;
            for (int c = 0; c < crews.size(); c++) {
                current.add(new ArrayList<>());
            }
        }

        /** {@code moved}: az eddigi játékok közül azok, amik más autóra kerülnek, mint amin most vannak. */
        void run(int index, int moved) {
            // Egy későbbi játék hozzáadása soha nem szabadít fel autót és nem rövidíti egy csapat napját, ezért a használt
            // autók és az eddigi munka alsó korlátja minden innen folytatódó elosztásnak.
            int used = used();
            int work = work();
            boolean worse = used > bestUsed
                    || (used == bestUsed && (work > bestWork || (work == bestWork && moved >= bestMoved)));
            if (worse) {
                return;
            }
            if (index == games.size()) {
                bestUsed = used;
                bestWork = work;
                bestMoved = moved;
                best = current.stream().map(c -> (List<Booking>) List.copyOf(c)).toList();
                return;
            }
            Booking game = games.get(index);
            boolean triedEmptyCrew = false;
            for (int c = 0; c < crews.size(); c++) {
                List<Booking> crewGames = current.get(c);
                boolean own = game.getCar() != null && sameCar(game.getCar(), crews.get(c));
                boolean moves = game.getCar() != null && !own;
                // A még játék nélküli autók egyformák, így elég egyet kipróbálni közülük (de a játék saját autóját mindig).
                if (crewGames.isEmpty() && !own) {
                    if (triedEmptyCrew) {
                        continue;
                    }
                    triedEmptyCrew = true;
                }
                if (ScheduleRules.firstClash(game, crewGames).isPresent()) {
                    continue;
                }
                crewGames.add(game);
                run(index + 1, moved + (moves ? 1 : 0));
                crewGames.remove(crewGames.size() - 1);
            }
        }

        private int used() {
            int total = 0;
            for (List<Booking> crewGames : current) {
                if (!crewGames.isEmpty()) {
                    total++;
                }
            }
            return total;
        }

        private int work() {
            int total = 0;
            for (List<Booking> crewGames : current) {
                total += workMinutes(crewGames);
            }
            return total;
        }
    }
}
