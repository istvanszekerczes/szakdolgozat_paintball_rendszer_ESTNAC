package com.paintball.app.booking;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Egy pálya idősávjai egy napon. A {@code bookable} az egész napra false, ha túl korai
 * (egy héten belüli) vagy túl távoli a nap.
 */
public record AvailabilityResponse(String venueSlug, LocalDate date, boolean bookable, List<Slot> slots) {

    /**
     * @param available   szabad a pályán, és egy csapat még oda tud érni
     * @param recommended ez illik a legjobban a csapatok napjába (ez adja a legkevesebb munkaidőt), csak akkor
     *                    van beállítva, ha a napon már van játék
     */
    public record Slot(LocalTime start, LocalTime end, boolean available, boolean recommended) {
    }
}
