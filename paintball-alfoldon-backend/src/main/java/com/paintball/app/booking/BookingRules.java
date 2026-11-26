package com.paintball.app.booking;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.stereotype.Component;

import com.paintball.app.common.BookingRuleException;
import com.paintball.app.config.AppProperties;
import com.paintball.app.schedule.ScheduleRules;
import com.paintball.app.venue.Venue;

/** A foglalási szabályok egy helyen, ezt használja a szabad időpontok nézete és maga a foglalás is. */
@Component
public class BookingRules {

    /** A kezdési időpontok negyedórásak, így egy játék kezdődhet rögtön a 15 perces szünet után. */
    private static final int START_STEP_MINUTES = 15;

    private final AppProperties.Booking settings;
    private final Clock clock;

    public BookingRules(AppProperties properties, Clock clock) {
        this.settings = properties.booking();
        this.clock = clock;
    }

    public List<LocalTime> slotStarts() {
        return settings.slotStarts();
    }

    /**
     * Minden lehetséges kezdési időpont: negyedóránként az első fix idősávtól az utolsóig. A fix
     * idősávok a szokásos ajánlat, a köztes időpontokat akkor kínáljuk, ha jobban kitöltik egy csapat napját.
     */
    public List<LocalTime> startTimes() {
        List<LocalTime> starts = settings.slotStarts();
        LocalTime last = starts.get(starts.size() - 1);
        List<LocalTime> out = new ArrayList<>();
        for (LocalTime t = starts.get(0); !t.isAfter(last); t = t.plusMinutes(START_STEP_MINUTES)) {
            out.add(t);
        }
        return out;
    }

    public Duration slotLength() {
        return settings.slotLength();
    }

    /**
     * Nyitás előtti kezdés, pl. 7:45, ha az első idősáv 8:00: csak közvetlenül egy ugyanazon a pályán lévő
     * játék előtt (ami 10:00-kor kezdődik), hogy a 15 perces szünet beférjen, és ne vesszen el a délelőtt.
     */
    public boolean isEarlyStart(LocalTime start) {
        LocalTime first = settings.slotStarts().get(0);
        return start.isBefore(first)
                && !start.isBefore(first.minusMinutes(ScheduleRules.CHANGEOVER_MINUTES))
                && start.getMinute() % START_STEP_MINUTES == 0;
    }

    public LocalTime slotEnd(LocalTime start) {
        return start.plus(settings.slotLength());
    }

    public LocalDate earliestBookableDate() {
        return LocalDate.now(clock).plusDays(settings.minDaysInAdvance());
    }

    public LocalDate latestBookableDate() {
        return LocalDate.now(clock).plusDays(settings.maxDaysInAdvance());
    }

    public boolean isBookableDate(LocalDate date) {
        return !date.isBefore(earliestBookableDate()) && !date.isAfter(latestBookableDate());
    }

    public void checkDate(LocalDate date) {
        if (date.isBefore(earliestBookableDate())) {
            throw new BookingRuleException("Online legalább " + settings.minDaysInAdvance()
                    + " nappal előre lehet foglalni. Rövidebb határidőre kérjük, hívj minket telefonon.");
        }
        if (date.isAfter(latestBookableDate())) {
            throw new BookingRuleException("Erre a dátumra még nem lehet foglalni.");
        }
    }

    public void checkSlot(LocalTime start) {
        if (!startTimes().contains(start) && !isEarlyStart(start)) {
            throw new BookingRuleException("Érvénytelen kezdési időpont: " + start);
        }
    }

    public void checkHeadcount(Venue venue, int headcount) {
        if (headcount < venue.getMinHeadcount() || headcount > venue.getMaxHeadcount()) {
            throw new BookingRuleException("Ezen a pályán " + venue.getMinHeadcount() + " és "
                    + venue.getMaxHeadcount() + " fő között lehet foglalni.");
        }
    }
}
