package com.paintball.app.booking;

import java.util.EnumSet;
import java.util.Set;

public enum BookingStatus {
    /** Az ügyfél elküldte, adminra vár (függő). */
    PENDING,
    /** Egy admin elfogadta (elfogadva). */
    ACCEPTED,
    /** Egy admin elutasította (elutasítva). */
    REJECTED,
    /** Elfogadás után lemondták (lemondva). */
    CANCELLED;

    /** Azok az állapotok, amikben az idősáv foglaltnak számít. */
    public static final Set<BookingStatus> OCCUPYING = EnumSet.of(PENDING, ACCEPTED);

    public boolean canChangeTo(BookingStatus next) {
        return switch (this) {
            case PENDING -> next == ACCEPTED || next == REJECTED;
            case ACCEPTED -> next == CANCELLED;
            case REJECTED, CANCELLED -> false;
        };
    }
}
