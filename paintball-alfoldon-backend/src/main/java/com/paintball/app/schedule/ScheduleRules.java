package com.paintball.app.schedule;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

import com.paintball.app.booking.Booking;
import com.paintball.app.venue.Venue;

/**
 * A napi beosztás időszabályai. Egy autó (és a benne lévő dolgozók) így csinál végig egy játékot:
 * odaút → kipakolás → játék → elpakolás → hazaút. Ha aznap több játéka van, egyenesen megy
 * egyik pályáról a másikra (köztes út), és nem megy haza közben. Ugyanazon a pályán
 * a felszerelés egyszerűen felállítva marad.
 * <p>
 * A nap első útja a bázisról indul (a pálya utazási ideje), az utolsó ott ér véget, két játék között
 * az autó egyenesen megy egyik pályáról a másikra ({@link #transfer}). Az időt a nap perceiben számoljuk, így a korai kezdés soha nem fordul át éjfélen.
 */
public final class ScheduleRules {

    private static final Comparator<Booking> BY_START = Comparator.comparing(Booking::getStartTime);
    /**
     * Szünet két játék között ugyanazon a pályán: takarítás és felkészülés a következő csapatra.
     * Egy 8:00-tól 10:00-ig tartó játék után a következő legkorábban 10:15-kor kezdődhet.
     */
    public static final int CHANGEOVER_MINUTES = 15;

    private ScheduleRules() {
    }

    public enum SegmentType {
        /** Odaút: a bázisról az első pályára. */
        TRAVEL_OUT,
        /** Kipakolás. */
        SETUP,
        /** Játék. */
        GAME,
        /** Elpakolás. */
        TEARDOWN,
        /** Köztes út: egyenesen egyik pályáról a másikra. */
        TRAVEL_BETWEEN,
        /** Átállás: a 15 perces szünet két játék között ugyanazon a pályán. */
        CHANGEOVER,
        /** Hazaút: vissza a bázisra. */
        TRAVEL_HOME
    }

    public record Segment(SegmentType type, LocalTime start, LocalTime end, Long bookingId, String venueName) {
    }

    /** Hány perc kell a {@code first} vége és a {@code next} kezdete között, ha mindkettőt ugyanaz a csapat csinálja. */
    static int requiredGap(Booking first, Booking next) {
        if (sameVenue(first, next)) {
            return CHANGEOVER_MINUTES;
        }
        return first.getVenue().getTeardownMinutes() + transfer(first.getVenue(), next.getVenue())
                + next.getVenue().getSetupMinutes();
    }

    /** Igaz, ha egy autó nem tudja megcsinálni ugyanazon a napon mindkét játékot. */
    public static boolean clash(Booking a, Booking b) {
        Booking first = BY_START.compare(a, b) <= 0 ? a : b;
        Booking next = first == a ? b : a;
        return minutes(next.getStartTime()) - minutes(first.getEndTime()) < requiredGap(first, next);
    }

    /** Az első a {@code others} közül (azonos nap), amit nem lehet a {@code candidate} játékkal együtt megcsinálni. */
    public static Optional<Booking> firstClash(Booking candidate, Collection<Booking> others) {
        return others.stream()
                .filter(other -> other != candidate
                        && (other.getId() == null || !other.getId().equals(candidate.getId())))
                .filter(other -> clash(candidate, other))
                .min(BY_START);
    }

    /** Egy autó vagy csapat munkanapja, ha ezeket a játékokat csinálja (mind ugyanazon a napon). */
    public static List<Segment> segments(Collection<Booking> games) {
        List<Booking> sorted = games.stream().sorted(BY_START).toList();
        List<Segment> out = new ArrayList<>();
        for (int i = 0; i < sorted.size(); i++) {
            Booking game = sorted.get(i);
            Venue venue = game.getVenue();
            int start = minutes(game.getStartTime());
            int end = minutes(game.getEndTime());
            if (i == 0) {
                add(out, SegmentType.TRAVEL_OUT, start - venue.getSetupMinutes() - venue.getTravelMinutes(),
                        start - venue.getSetupMinutes(), game);
                add(out, SegmentType.SETUP, start - venue.getSetupMinutes(), start, game);
            } else {
                Booking previous = sorted.get(i - 1);
                if (sameVenue(previous, game)) {
                    int prevEnd = minutes(previous.getEndTime());
                    add(out, SegmentType.CHANGEOVER, prevEnd, Math.min(start, prevEnd + CHANGEOVER_MINUTES), game);
                } else {
                    int packedUp = minutes(previous.getEndTime()) + previous.getVenue().getTeardownMinutes();
                    add(out, SegmentType.TEARDOWN, minutes(previous.getEndTime()), packedUp, previous);
                    add(out, SegmentType.TRAVEL_BETWEEN, packedUp,
                            packedUp + transfer(previous.getVenue(), venue), game);
                    add(out, SegmentType.SETUP, start - venue.getSetupMinutes(), start, game);
                }
            }
            add(out, SegmentType.GAME, start, end, game);
            if (i == sorted.size() - 1) {
                add(out, SegmentType.TEARDOWN, end, end + venue.getTeardownMinutes(), game);
                add(out, SegmentType.TRAVEL_HOME, end + venue.getTeardownMinutes(),
                        end + venue.getTeardownMinutes() + venue.getTravelMinutes(), game);
            }
        }
        return out;
    }

    /**
     * Menetidő egyenesen egyik pályáról a másikra, pl. Szentes → Kecskemét, a bázis érintése nélkül.
     * A valódi autós útvonalból jön.
     */
    static int transfer(Venue from, Venue to) {
        if (from == to || (from.getId() != null && from.getId().equals(to.getId()))) {
            return 0;
        }
        Integer minutes = from.getRouteMinutes().get(to.getId());
        if (minutes != null) {
            return minutes;
        }
        return from.getTravelMinutes() + to.getTravelMinutes();
    }

    private static boolean sameVenue(Booking a, Booking b) {
        return a.getVenue() == b.getVenue()
                || (a.getVenue().getId() != null && a.getVenue().getId().equals(b.getVenue().getId()));
    }

    private static void add(List<Segment> out, SegmentType type, int start, int end, Booking game) {
        if (end > start) {
            out.add(new Segment(type, time(start), time(end), game.getId(), game.getVenue().getName()));
        }
    }

    private static int minutes(LocalTime time) {
        return time.getHour() * 60 + time.getMinute();
    }

    /** A nap perceiből vissza időpontra. Egy napi terv soha nem lép ki a napból, de biztos, ami biztos, levágjuk. */
    private static LocalTime time(int minutes) {
        int clamped = Math.max(0, Math.min(minutes, 24 * 60 - 1));
        return LocalTime.of(clamped / 60, clamped % 60);
    }
}
