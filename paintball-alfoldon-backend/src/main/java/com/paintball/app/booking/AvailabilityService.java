package com.paintball.app.booking;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.paintball.app.car.Car;
import com.paintball.app.common.NotFoundException;
import com.paintball.app.schedule.CrewCapacity;
import com.paintball.app.schedule.CrewPlanner;
import com.paintball.app.schedule.ScheduleRules;
import com.paintball.app.venue.Venue;
import com.paintball.app.venue.VenueBlock;
import com.paintball.app.venue.VenueBlockRepository;
import com.paintball.app.venue.VenueRepository;

/**
 * Egy pálya egy napján felkínált kezdési időpontok:
 * <ul>
 * <li>ha aznap még nincs játék: a fix idősávok, mind szabad;</li>
 * <li>ha aznap már dolgozik néhány autó: a fix idősávok foglalhatók, amíg marad szabad autó, és
 * ajánljuk azokat az időpontokat, amik beleférnek egy dolgozó autó napjába, plusz legfeljebb két módosított
 * (félórás) kezdést közvetlenül az autó játékai előtt vagy után;</li>
 * <li>ha minden autó dolgozik: csak olyan időpont foglalható, ami belefér valamelyik napjukba.</li>
 * </ul>
 * Egy pályán lévő játék mellett mindig felkínáljuk a legkorábbi kezdést utána (a vége plusz a 15 perc szünet) és
 * a legkésőbbit előtte, ha szabadok, mert ott a fix idősáv a szünet miatt elveszik. Egy 10:00-s játék előtt
 * ez 7:45, negyed órával nyitás előtt.
 */
@Service
public class AvailabilityService {

    /** A fix idősávok mellett felkínált módosított kezdési időpontok. */
    private static final int MAX_ADJUSTED_TIMES = 2;

    private final VenueRepository venueRepository;
    private final VenueBlockRepository venueBlockRepository;
    private final CrewCapacity crewCapacity;
    private final BookingRules rules;

    public AvailabilityService(VenueRepository venueRepository, VenueBlockRepository venueBlockRepository,
            CrewCapacity crewCapacity, BookingRules rules) {
        this.venueRepository = venueRepository;
        this.venueBlockRepository = venueBlockRepository;
        this.crewCapacity = crewCapacity;
        this.rules = rules;
    }

    @Transactional(readOnly = true)
    public AvailabilityResponse forDay(String venueSlug, LocalDate date) {
        Venue venue = venueRepository.findBySlug(venueSlug)
                .filter(Venue::isActive)
                .orElseThrow(() -> new NotFoundException("Nincs ilyen pálya: " + venueSlug));
        boolean bookable = rules.isBookableDate(date);
        CrewCapacity.Day day = crewCapacity.day(date);
        // A zárolások (pályazárolás) minden érintett kezdési időpontot foglalttá tesznek.
        List<VenueBlock> blocks = venueBlockRepository.findOverlapping(venue, date.atStartOfDay(),
                date.plusDays(1).atStartOfDay());
        Optional<CrewPlanner.Plan> today = day.plan();
        List<Car> working = today.map(p -> p.cars().stream()
                .filter(c -> !c.games().isEmpty())
                .map(CrewPlanner.CarPlan::car)
                .toList()).orElse(List.of());
        int workToday = today.map(CrewPlanner.Plan::workMinutes).orElse(0);

        Set<LocalTime> available = new HashSet<>();
        // Kezdési időpontok, amiket egy dolgozó autó elvállalhat, és hogy mennyi munkaidőt adnak a napjához.
        Map<LocalTime, Integer> joins = new HashMap<>();
        if (bookable) {
            for (LocalTime start : rules.startTimes()) {
                LocalTime end = rules.slotEnd(start);
                if (day.venueBusy(venue, start, end) || blocks.stream().anyMatch(b -> b.overlaps(date, start, end))) {
                    continue;
                }
                if (day.planWith(venue, date, start, end).isPresent()) {
                    available.add(start);
                }
                if (!working.isEmpty()) {
                    day.planWith(venue, date, start, end, working)
                            .ifPresent(p -> joins.put(start, p.workMinutes() - workToday));
                }
            }
        }

        // Módosított időpontok: közvetlenül egy dolgozó autó játékai előtt vagy után, vagyis azoknak a félóráknak
        // a két vége, amiket az autó elvállalhat. A fix idősávok így is a listában vannak.
        List<LocalTime> starts = rules.startTimes();
        List<LocalTime> adjusted = new ArrayList<>();
        for (int i = 0; i < starts.size(); i++) {
            LocalTime t = starts.get(i);
            boolean edge = (i == 0 || !joins.containsKey(starts.get(i - 1)))
                    || (i == starts.size() - 1 || !joins.containsKey(starts.get(i + 1)));
            if (joins.containsKey(t) && edge && !rules.slotStarts().contains(t)) {
                adjusted.add(t);
            }
        }
        Set<LocalTime> offeredAdjusted = new HashSet<>(adjusted.stream()
                .sorted(Comparator.comparing((LocalTime t) -> joins.get(t)).thenComparing(t -> t))
                .limit(MAX_ADJUSTED_TIMES)
                .toList());

        // Közvetlenül egy játék után vagy előtt ezen a pályán, a szünettel: 8–10 foglalt, akkor 10:15, egy 10:00
        // játéknál pedig 7:45 nyitás előtt, mert a 8:00 után nem maradna szünet.
        List<LocalTime> early = new ArrayList<>();
        for (Booking game : day.venueGames(venue)) {
            LocalTime after = game.getEndTime().plusMinutes(ScheduleRules.CHANGEOVER_MINUTES);
            LocalTime before = game.getStartTime().minusMinutes(ScheduleRules.CHANGEOVER_MINUTES)
                    .minus(rules.slotLength());
            if (available.contains(after)) {
                offeredAdjusted.add(after);
            }
            if (available.contains(before)) {
                offeredAdjusted.add(before);
            }
            if (bookable && rules.isEarlyStart(before)) {
                LocalTime end = rules.slotEnd(before);
                if (!day.venueBusy(venue, before, end) && blocks.stream().noneMatch(b -> b.overlaps(date, before, end))
                        && day.planWith(venue, date, before, end).isPresent()) {
                    available.add(before);
                    offeredAdjusted.add(before);
                    early.add(before);
                    if (!working.isEmpty()) {
                        day.planWith(venue, date, before, end, working)
                                .ifPresent(p -> joins.put(before, p.workMinutes() - workToday));
                    }
                }
            }
        }

        List<AvailabilityResponse.Slot> slots = new ArrayList<>();
        for (LocalTime start : early.stream().distinct().sorted().toList()) {
            slots.add(new AvailabilityResponse.Slot(start, rules.slotEnd(start), true, joins.containsKey(start)));
        }
        for (LocalTime start : starts) {
            // Ha egy fix idősáv csak a 15 perces szünet miatt esik ki, meg sem jelenik: helyette a játék melletti
            // javított időpont látszik (pl. 12:00 helyett 12:15).
            boolean lostToBreak = !available.contains(start) && day.venueBusy(venue, start, rules.slotEnd(start))
                    && !day.venueOverlaps(venue, start, rules.slotEnd(start));
            if (lostToBreak) {
                continue;
            }
            if (rules.slotStarts().contains(start) || offeredAdjusted.contains(start)) {
                slots.add(new AvailabilityResponse.Slot(start, rules.slotEnd(start), available.contains(start),
                        joins.containsKey(start)));
            }
        }
        return new AvailabilityResponse(venue.getSlug(), date, bookable, slots);
    }
}
