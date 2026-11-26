package com.paintball.app.venue;

import java.util.HashMap;
import java.util.Map;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Egy paintball pálya. A slug megegyezik a weboldal útvonalával, pl. {@code szeged-csarnok}. */
@Entity
@Table(name = "venue")
@Getter
@Setter
@NoArgsConstructor
public class Venue {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String slug;

    @Column(nullable = false)
    private String city;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private boolean indoor;

    @Column(nullable = false)
    private String address;

    @Column(nullable = false)
    private double latitude;

    @Column(nullable = false)
    private double longitude;

    @Column(name = "min_headcount", nullable = false)
    private int minHeadcount;

    @Column(name = "max_headcount", nullable = false)
    private int maxHeadcount;

    /** Az inaktív pályák a régi foglalások miatt az adatbázisban maradnak, de nem lehet rájuk foglalni. */
    @Column(nullable = false)
    private boolean active = true;

    /** Menetidő a szegedi bázisról, egy irányba. */
    @Column(name = "travel_minutes", nullable = false)
    private int travelMinutes;

    /** A pálya felállítása a játék előtt (kipakolás). */
    @Column(name = "setup_minutes", nullable = false)
    private int setupMinutes = 45;

    /** Összepakolás a játék után (elpakolás). */
    @Column(name = "teardown_minutes", nullable = false)
    private int teardownMinutes = 30;

    /**
     * Valódi autós menetidő innen a többi pályára, percben, a másik pálya azonosítója szerint (V7 migráció,
     * OSRM útvonaltervezőből). Kevés pálya van, ezért mindig betöltjük.
     */
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "venue_route", joinColumns = @JoinColumn(name = "from_venue_id"))
    @MapKeyColumn(name = "to_venue_id")
    @Column(name = "minutes", nullable = false)
    private Map<Long, Integer> routeMinutes = new HashMap<>();
}
