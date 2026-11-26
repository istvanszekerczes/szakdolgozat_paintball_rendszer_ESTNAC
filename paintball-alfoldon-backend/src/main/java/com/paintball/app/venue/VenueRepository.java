package com.paintball.app.venue;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface VenueRepository extends JpaRepository<Venue, Long> {

    Optional<Venue> findBySlug(String slug);

    List<Venue> findAllByActiveTrueOrderByCityAscNameAsc();

    /**
     * Sorzárral tölti be a pályát, hogy két ügyfél ne foglalhassa le ugyanazt az idősávot egyszerre:
     * a második foglalás megvárja, amíg az első tranzakció lefut, és utána már foglaltnak látja az idősávot.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select v from Venue v where v.slug = :slug")
    Optional<Venue> findBySlugForUpdate(String slug);
}
