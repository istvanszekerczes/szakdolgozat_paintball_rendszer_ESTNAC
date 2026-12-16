package com.paintball.app.common;

/** A foglalási kérés megszeg egy üzleti szabályt (túl korai, rossz idősáv, a létszám nem megfelelő...). */
public class BookingRuleException extends RuntimeException {

    public BookingRuleException(String message) {
        super(message);
    }
}
