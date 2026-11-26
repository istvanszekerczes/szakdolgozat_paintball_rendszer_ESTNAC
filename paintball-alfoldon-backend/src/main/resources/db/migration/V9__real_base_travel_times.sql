-- Valódi autós menetidő a bázisról (Szeged központja, Széchenyi tér) a pályákra. A V3 migráció még becsült
-- értékeit cseréli le. Forrás: OSRM (OpenStreetMap útvonaltervező), table szolgáltatás, autó profil, 2026-11-26.
-- Oda és vissza közül a hosszabbat vesszük, felfelé kerekítve 5 percre.
-- Csak ott írjuk át, ahol még a becsült érték van, a dashboardon (Pályák) átírt időket nem bántjuk.
update venue set travel_minutes = 10 where slug = 'szeged' and travel_minutes = 15;
update venue set travel_minutes = 5 where slug = 'szeged-csarnok' and travel_minutes = 15;
update venue set travel_minutes = 55 where slug = 'szentes' and travel_minutes = 65;
update venue set travel_minutes = 130 where slug = 'szolnok' and travel_minutes = 135;
update venue set travel_minutes = 60 where slug = 'kecskemet' and travel_minutes = 105;
update venue set travel_minutes = 105 where slug = 'bekescsaba' and travel_minutes = 125;
update venue set travel_minutes = 55 where slug = 'oroshaza' and travel_minutes = 70;
