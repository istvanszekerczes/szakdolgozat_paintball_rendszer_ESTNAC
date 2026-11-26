package com.paintball.app.venue;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface VenueBlockRepository extends JpaRepository<VenueBlock, Long> {

    /** Egy pálya zárolásai, amik átfedik a [from, to) időszakot. */
    @Query("select b from VenueBlock b where b.venue = :venue and b.startsAt < :to and b.endsAt > :from")
    List<VenueBlock> findOverlapping(Venue venue, LocalDateTime from, LocalDateTime to);

    List<VenueBlock> findByVenueIdAndEndsAtAfterOrderByStartsAt(Long venueId, LocalDateTime after);

    /** A még le nem járt zárolások, a figyelmeztetésekhez. */
    @EntityGraph(attributePaths = "venue")
    List<VenueBlock> findByEndsAtAfter(LocalDateTime after);
}
