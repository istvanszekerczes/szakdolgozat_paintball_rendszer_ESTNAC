package com.paintball.app.common;

/** A kérés érvényes, de ütközik a jelenlegi állapottal, pl. az idősáv már foglalt. */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
