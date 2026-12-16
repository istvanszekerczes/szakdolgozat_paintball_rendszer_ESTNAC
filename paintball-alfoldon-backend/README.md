# Paintball Alföldön – backend

Spring Boot 4 (Java 21) REST API PostgreSQL adatbázissal. Ezt hívja a nyilvános weboldal és az admin
dashboard. Élesben a Renderen fut: https://paintball-alfoldon-api.onrender.com

## Futtatás fejlesztéskor

Kell hozzá egy helyi PostgreSQL a localhost:5432-n, `paintball` adatbázissal és `paintball` / `paintball`
felhasználóval (lásd a gyökér `README.md`-t).

```bash
./gradlew bootRun         # API a localhost:8080-on, "dev" profillal
./gradlew test            # tesztek (H2 memóriaadatbázissal, PostgreSQL nem kell)
./gradlew postgresTest    # integrációs tesztek valódi PostgreSQL 17-en (Testcontainers, Docker kell)
./gradlew check           # mindkettő + JaCoCo lefedettségi kapu (riport: build/reports/jacoco/test/html)
```

A `dev` profil (`application-dev.properties`) első induláskor létrehoz egy `admin` / `admin` felhasználót.
Az adatbázis sémáját a Flyway hozza létre és tölti fel (`src/main/resources/db/migration`, V1–V9):
pályák, autók, a pályák közötti és a bázisról induló valódi menetidők.

## Felépítés

Funkciók szerinti csomagok a `com.paintball.app` alatt:

| Csomag     | Tartalom |
|------------|----------|
| `venue`    | Pályák (koordinátákkal a térképhez), pályazárolások, nyilvános lekérdezés és szabad időpontok |
| `booking`  | Foglalás entitás, foglalási szabályok (`BookingRules`), szabad időpontok (`AvailabilityService`), nyilvános és admin végpontok |
| `customer` | Foglaló ügyfelek (e-mail alapján azonosítva) |
| `car`      | Autók, amik a felszerelést és a dolgozót viszik a pályákra |
| `employee` | Dolgozók, távollétek, és a dolgozó saját oldalai (`MeController`) |
| `schedule` | Napi beosztás: autók elosztása (`CrewPlanner`, `CrewCapacity`), időszabályok (`ScheduleRules`), dolgozók beosztása, napi terv |
| `alert`    | "Figyelmet igényel" lista az áttekintőhöz |
| `auth`     | Belépések (admin és dolgozó), egyszeri jelszó, JWT kiadás |
| `config`   | Biztonság és CORS, beállítások (`AppProperties`), óra |
| `common`   | Hibakezelés: egységes (RFC 9457) hibaválaszok |

Rétegek: controller → service → repository (Spring Data JPA). A controllerek DTO-kat (recordokat)
adnak vissza, entitást soha.

## Szerepkörök

| Szerepkör   | Mit ér el |
|-------------|-----------|
| nincs belépés | `/api/**` nyilvános végpontok (pályák, szabad időpontok, foglalás leadása) |
| `ADMIN`     | minden `/api/admin/**` végpont |
| `EMPLOYEE`  | csak a saját oldalai: `/api/admin/me/**`, és a saját jelszócseréje |

A dolgozói belépést az admin hozza létre egy egyszeri jelszóval. Az első belépéskor a token csak
az új jelszó beállítására jó (`/api/admin/auth/initial-password`), utána kap a dolgozó normál tokent.

## Végpontok

Nyilvános (a weboldal hívja):

| Metódus | Útvonal | Leírás |
|---------|---------|--------|
| GET  | `/api/venues` | Aktív pályák listája koordinátákkal |
| GET  | `/api/venues/{slug}` | Egy pálya |
| GET  | `/api/venues/{slug}/availability?date=2026-11-10` | Az adott nap kezdési időpontjai, szabad-e, ajánlott-e |
| POST | `/api/bookings` | Foglalás leadása (függő állapotban jön létre) |

Bejelentkezés (`/api/admin/auth`):

| Metódus | Útvonal | Leírás |
|---------|---------|--------|
| POST | `/login` | Bejelentkezés, tokent ad vissza (admin és dolgozó is) |
| POST | `/initial-password` | Első belépés: az egyszeri jelszó cseréje |
| POST | `/password` | Jelszócsere |

Admin (`Authorization: Bearer <token>`, `ADMIN` szerepkör):

| Metódus | Útvonal | Leírás |
|---------|---------|--------|
| GET   | `/api/admin/bookings?venue=&from=&to=&status=` | Foglalások szűrve |
| GET   | `/api/admin/bookings/{id}` | Egy foglalás az ügyfél adataival |
| PATCH | `/api/admin/bookings/{id}/status` | Állapot módosítása: `{"status":"ACCEPTED"}` |
| PUT   | `/api/admin/bookings/{id}/assignment` | Egy játék dolgozói |
| GET   | `/api/admin/schedule?date=` | Egy nap terve: autók idővonala, ki dolgozik |
| GET / PUT | `/api/admin/schedule/runs` | Naponként és autónként egy dolgozó beosztása |
| GET   | `/api/admin/schedule/proposal?date=` | Javasolt sofőrök egy napra |
| POST  | `/api/admin/schedule/proposal/apply` | A javaslat alkalmazása |
| GET   | `/api/admin/alerts` | Figyelmeztetések |
| GET / POST / PUT / DELETE | `/api/admin/employees`, `/{id}`, `/{id}/login`, `/{id}/exclusions` | Dolgozók, belépésük, távollétek |
| GET / POST / PUT | `/api/admin/cars`, `/{id}` | Autók |
| GET / PUT | `/api/admin/venues`, `/{id}` | Pályák beállításai (aktív, utazási és felállítási idők) |
| GET / POST / DELETE | `/api/admin/venues/{id}/blocks`, `/{blockId}` | Pályazárolások |

Dolgozó (`EMPLOYEE` szerepkör):

| Metódus | Útvonal | Leírás |
|---------|---------|--------|
| GET    | `/api/admin/me/games?from=&to=` | Saját játékok egy időszakban (Naptáram) |
| GET    | `/api/admin/me/games/upcoming` | Összes következő játék (Beosztásaim) |
| GET / POST | `/api/admin/me/exclusions` | Saját távollétek |
| DELETE | `/api/admin/me/exclusions/{id}` | Távollét visszavonása |

Állapotok: `PENDING` → `ACCEPTED` vagy `REJECTED`; `ACCEPTED` → `CANCELLED`.

## Foglalási szabályok (alapértékek, `application.properties`-ben állíthatók)

- Fix 2 órás idősávok 8:00 és 20:00 között, mellettük negyedórás kezdések, ha jobban kitöltik egy autó napját.
- Két játék között ugyanazon a pályán 15 perc szünet kell.
- Csak olyan időpont foglalható, amire a nap összes játéka még elosztható az autók között
  (odaút, kipakolás, játék, elpakolás, köztes út, hazaút). Így a nap nem foglalható túl.
- Online legalább 7 nappal, legfeljebb 365 nappal előre lehet foglalni.
- A létszám a pálya minimuma és maximuma között lehet.
- Egyidejű foglalásnál a rendszer zárolja az autókat, így ugyanarra a kapacitásra csak egy foglalás jöhet létre.

## Biztonság

- CORS: a nyilvános végpontokat csak a weboldal, az `/api/admin/**` végpontokat csak a dashboard
  originje hívhatja böngészőből.
- A token az `Authorization` fejlécben megy, nem sütiben, ezért CSRF védelem nem kell.
- A jelszavakat BCrypt hash-ként tároljuk.

## Éles beállítások (környezeti változók)

| Változó | Leírás |
|---------|--------|
| `DB_URL` vagy `DB_HOST`, `DB_PORT`, `DB_NAME` | PostgreSQL elérés |
| `DB_USERNAME`, `DB_PASSWORD` | PostgreSQL felhasználó |
| `JWT_SECRET` | Legalább 32 karakteres titok a tokenek aláírásához |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Első admin felhasználó, ha még nincs egy sem |
| `CORS_PUBLIC_ORIGINS` | Alapértelmezés: `https://paintball-alfoldon.netlify.app` |
| `CORS_ADMIN_ORIGINS` | Alapértelmezés: `https://paintball-alfoldon-admin.netlify.app` |
| `PORT` | A port, amin az API figyel (alapból 8080) |
