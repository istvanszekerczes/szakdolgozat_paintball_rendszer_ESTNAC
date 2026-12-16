package com.paintball.app.config;

import java.time.Duration;
import java.time.LocalTime;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Az alkalmazás saját beállításai az {@code app.*} előtag alatt.
 * Az alapértékek az application.properties-ben vannak, élesben környezeti változók írják felül őket.
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(Booking booking, Cors cors, Security security) {

    /**
     * Foglalási szabályok.
     *
     * @param minDaysInAdvance legalább ennyi nappal a játék előtt kell foglalni
     * @param maxDaysInAdvance meddig van nyitva előre a naptár
     * @param slotStarts       a fix napi idősávok kezdete
     * @param slotLength       egy idősáv hossza
     * @param timeZone         ez alapján dől el, melyik nap a "ma"
     */
    public record Booking(int minDaysInAdvance, int maxDaysInAdvance, List<LocalTime> slotStarts,
            Duration slotLength, String timeZone) {
    }

    /**
     * Engedélyezett böngésző originek. A weboldal csak a nyilvános végpontokat hívhatja,
     * az admin dashboard csak az {@code /api/admin/**} végpontokat.
     */
    public record Cors(List<String> publicOrigins, List<String> adminOrigins) {
    }

    /**
     * @param jwtSecret         HMAC titok az admin tokenek aláírásához, legalább 32 bájt
     * @param tokenTtl          egy admin token élettartama
     * @param bootstrapUsername admin felhasználó, amit az első induláskor létrehozunk, ha még nincs admin (opcionális)
     * @param bootstrapPassword ennek az adminnak a jelszava (opcionális)
     */
    public record Security(String jwtSecret, Duration tokenTtl, String bootstrapUsername, String bootstrapPassword) {
    }
}
