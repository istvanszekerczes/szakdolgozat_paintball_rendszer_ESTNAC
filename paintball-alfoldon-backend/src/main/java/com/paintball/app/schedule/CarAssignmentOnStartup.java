package com.paintball.app.schedule;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Induláskor autót ad a következő játékoknak, így azok a foglalások is naprakészek lesznek, amik még az
 * automatikus autóbeosztás előtt (vagy más szabályokkal futó alkalmazással) készültek.
 */
@Component
public class CarAssignmentOnStartup implements ApplicationRunner {

    private final CrewCapacity crewCapacity;

    public CarAssignmentOnStartup(CrewCapacity crewCapacity) {
        this.crewCapacity = crewCapacity;
    }

    @Override
    public void run(ApplicationArguments args) {
        crewCapacity.assignCarsFromToday();
    }
}
