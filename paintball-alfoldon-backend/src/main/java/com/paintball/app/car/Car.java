package com.paintball.app.car;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Egy autó, ami elviszi a felszerelést és a dolgozókat a játékra. Törlés helyett inaktiváljuk. */
@Entity
@Table(name = "car")
@Getter
@Setter
@NoArgsConstructor
public class Car {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Rendszám, nagybetűvel tárolva, pl. {@code ABC-123}. */
    @Column(nullable = false, unique = true)
    private String plate;

    /** Ülések száma a sofőrrel együtt, legfeljebb ennyi dolgozó mehet az autóval. */
    @Column(nullable = false)
    private int seats;

    @Column(nullable = false)
    private boolean active = true;
}
