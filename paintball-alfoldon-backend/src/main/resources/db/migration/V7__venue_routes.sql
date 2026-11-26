-- Valódi autós útvonal két pálya között, mindkét irányban külön (az egyirányú utcák miatt nem mindig ugyanannyi).
-- A beosztás ebből számolja a köztes utat, amikor egy autó egyenesen megy egyik pályáról a másikra.
-- Forrás: OSRM (OpenStreetMap útvonaltervező), table szolgáltatás, autó profil, 2026-11-26:
-- https://router.project-osrm.org/table/v1/driving/{a V2 migráció koordinátái}?annotations=duration,distance
-- A perceket felfelé kerekítettük 5 percre. Új pályánál ide kell új sorokat felvenni (új migrációban).
create table venue_route (
    from_venue_id bigint       not null references venue (id) on delete cascade,
    to_venue_id   bigint       not null references venue (id) on delete cascade,
    distance_km   numeric(6, 1) not null,
    minutes       integer      not null,
    primary key (from_venue_id, to_venue_id)
);

insert into venue_route (from_venue_id, to_venue_id, distance_km, minutes)
select f.id, t.id, r.distance_km, r.minutes
from (values
    ('szeged', 'szeged-csarnok', 0.6, 5),
    ('szeged', 'szentes', 56.0, 60),
    ('szeged', 'szolnok', 149.4, 135),
    ('szeged', 'kecskemet', 93.0, 65),
    ('szeged', 'bekescsaba', 110.7, 110),
    ('szeged', 'oroshaza', 60.3, 60),
    ('szeged-csarnok', 'szeged', 0.6, 5),
    ('szeged-csarnok', 'szentes', 55.5, 55),
    ('szeged-csarnok', 'szolnok', 149.0, 130),
    ('szeged-csarnok', 'kecskemet', 92.6, 65),
    ('szeged-csarnok', 'bekescsaba', 110.1, 110),
    ('szeged-csarnok', 'oroshaza', 59.7, 60),
    ('szentes', 'szeged', 55.8, 60),
    ('szentes', 'szeged-csarnok', 55.2, 55),
    ('szentes', 'szolnok', 65.1, 80),
    ('szentes', 'kecskemet', 73.2, 65),
    ('szentes', 'bekescsaba', 87.6, 75),
    ('szentes', 'oroshaza', 37.4, 40),
    ('szolnok', 'szeged', 149.4, 130),
    ('szolnok', 'szeged-csarnok', 149.0, 130),
    ('szolnok', 'szentes', 65.0, 80),
    ('szolnok', 'kecskemet', 65.0, 80),
    ('szolnok', 'bekescsaba', 119.9, 115),
    ('szolnok', 'oroshaza', 103.4, 110),
    ('kecskemet', 'szeged', 93.0, 65),
    ('kecskemet', 'szeged-csarnok', 92.6, 65),
    ('kecskemet', 'szentes', 73.7, 70),
    ('kecskemet', 'szolnok', 65.8, 80),
    ('kecskemet', 'bekescsaba', 137.3, 110),
    ('kecskemet', 'oroshaza', 108.9, 100),
    ('bekescsaba', 'szeged', 110.7, 110),
    ('bekescsaba', 'szeged-csarnok', 110.1, 110),
    ('bekescsaba', 'szentes', 87.7, 75),
    ('bekescsaba', 'szolnok', 119.2, 115),
    ('bekescsaba', 'kecskemet', 136.9, 110),
    ('bekescsaba', 'oroshaza', 50.6, 50),
    ('oroshaza', 'szeged', 60.3, 60),
    ('oroshaza', 'szeged-csarnok', 59.7, 60),
    ('oroshaza', 'szentes', 37.5, 40),
    ('oroshaza', 'szolnok', 102.7, 110),
    ('oroshaza', 'kecskemet', 108.4, 100),
    ('oroshaza', 'bekescsaba', 50.6, 50)
) as r (from_slug, to_slug, distance_km, minutes)
join venue f on f.slug = r.from_slug
join venue t on t.slug = r.to_slug;
