-- Foglalást csak addig fogadunk el, amíg egy autó (csapat) még oda tud érni a játékra, így autó nélkül semmit
-- nem lehetne foglalni. A cég két autójával indulunk, a rendszámokat a dashboardon lehet átírni.
insert into car (plate, seats, active)
select v.plate, 5, true
from (values ('AUTO-1'), ('AUTO-2')) as v (plate)
where not exists (select 1 from car);
