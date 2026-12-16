# Paintball Alföldön – foglalási és beosztási rendszer

A szakdolgozatom témája egy paintball időpontfoglaló rendszer, ami időpontokat kínál a
vásárlóknak az alapján úgy, hogy a cég autói és dolgozói minden lefoglalt játékra oda tudjanak
érni. Minden foglalásnál kiszámolja, hogyan oszthatók el a nap játékai az autók között (odaút,
kipakolás, játék, elpakolás, köztes út, hazaút, és a 15 perces szünet két játék között ugyanazon
a pályán), és csak olyan időpontot enged lefoglalni, amire még létezik ilyen elosztás. Így a nap
nem foglalható túl, és az adminnak sem kell kézzel autót választania: a rendszer azt a beosztást
választja, ami a legkevesebb autóval és a legrövidebb munkanapokkal megoldható.

A cég hét pályát üzemeltet az Alföldön. A rendszer három részből áll:

- **Weboldal** – a látogatók itt nézik meg a pályákat a térképen, és itt foglalnak időpontot.
- **Admin dashboard** – az admin és a dolgozók felülete: foglalások elfogadása, naptár,
  napi beosztás autókkal és dolgozókkal, pályák és lezárások, dolgozók, autók.
- **Backend** – Spring Boot REST API PostgreSQL adatbázissal. Minden foglalási szabályt újra
  ellenőriz, így a frontendek nem tudják megkerülni őket.

Technológiák: Angular 22, NgRx SignalStore, MapLibre GL,
Spring Boot 4 (Java 21), Spring Security JWT-vel, Flyway, PostgreSQL.

## Élő verziók

| Rész      | Cím                                          |
| --------- | -------------------------------------------- |
| Weboldal  | https://paintball-alfoldon.netlify.app       |
| Dashboard | https://paintball-alfoldon-admin.netlify.app |
| API       | https://paintball-alfoldon-api.onrender.com  |

Az API ingyenes csomagon fut, ezért ha 15 percig senki nem használja, az első betöltés
körülbelül egy percig tart.

## Ábrák

### Architektúra

![Architektúra](docs/diagrams/01-architecture.png)

### Funkciók szerepkörönként

Vásárló (weboldal, belépés nélkül):

![Vásárlói funkciók](docs/diagrams/02-customer-functions.png)

Dolgozó (dashboard):

![Dolgozói funkciók](docs/diagrams/03-employee-functions.png)

Admin (dashboard):

![Admin funkciók](docs/diagrams/04-admin-functions.png)

### Foglalás folyamata

![Foglalás folyamata](docs/diagrams/05-booking-flow.png)

![Foglalás állapotai](docs/diagrams/06-booking-states.png)

### Bejelentkezés és szerepkörök

![Bejelentkezés és szerepkörök](docs/diagrams/07-auth.png)

## Felépítés

```
paintball-alfoldon/                Angular workspace (egy package.json, két alkalmazás)
  apps/paintball-alfoldon/         nyilvános weboldal
  apps/paintball-alfoldon-dashboard/  admin dashboard
paintball-alfoldon-backend/        Spring Boot API
```

## Telepítés és futtatás helyi gépen

### Ami kell hozzá

- [Node.js](https://nodejs.org/) `^22.22.3`, `^24.15.0` vagy `>=26`
- [Java 21](https://adoptium.net/) (JDK)
- [PostgreSQL](https://www.postgresql.org/download/) 17

### 1. Adatbázis

Hozz létre egy `paintball` felhasználót és adatbázist (jelszó: `paintball`), például `psql`-ből:

```sql
CREATE USER paintball WITH PASSWORD 'paintball';
CREATE DATABASE paintball OWNER paintball;
```

A táblákat és a hét pályát a Flyway hozza létre a backend első indulásakor.

### 2. Backend

```bash
cd paintball-alfoldon-backend
./gradlew bootRun      # API a http://localhost:8080 címen (Windowson: gradlew.bat bootRun)
./gradlew test         # tesztek H2 memóriaadatbázissal, ehhez nem kell PostgreSQL
./gradlew check        # H2-es és PostgreSQL-es tesztek (Docker kell hozzá) + lefedettségi kapu
```

Helyi futtatáskor a `dev` profil (`application-dev.properties`) első induláskor létrehoz egy
`admin` / `admin` felhasználót a dashboardhoz.

### 3. Frontend

```bash
cd paintball-alfoldon
npm install
npm start                  # weboldal: http://localhost:4200
npm run start:dashboard    # dashboard: http://localhost:4300
```

Az architektúra ábrán látható 4000-es port a megépített weboldal SSR szervere (`npm run serve:ssr:site`),
fejlesztéskor a weboldal a 4200-as porton fut.

Mindkét alkalmazás a `http://localhost:8080`-on futó backendet hívja (a weboldal a
`proxy.conf.json`-on keresztül), ezért a backendnek futnia kell mellettük.

Tesztek: `npm test` (weboldal) és `npm run test:dashboard` (dashboard).
Lefedettséggel: `npm run test:ci` és `npm run test:dashboard:ci` (riport: `coverage/<app>/index.html`).

### Tesztek és CI

Minden pull requestre és a `main` ágra lefut a GitHub Actions workflow (`.github/workflows/ci.yml`):

- **Backend:** `./gradlew check` – a H2-es tesztek, a `postgresTest` feladat (PostgreSQL 17 Testcontainersszel,
  benne a párhuzamos foglalás tesztje), és a JaCoCo lefedettségi kapu (`build/reports/jacoco/test/html`).
- **Frontend:** a két alkalmazás tesztjei lefedettséggel és küszöbbel (`angular.json` → `coverageThresholds`),
  Prettier-ellenőrzés és éles build.

A PostgreSQL-es tesztekhez Docker kell; ha nincs, a tesztek kimaradnak, nem buknak el.

### Környezeti változók

Helyi futtatáshoz nem kell semmit beállítani. A választható frontend beállítások a
`paintball-alfoldon/.env.example` fájlban vannak, az éles backend beállítások a
`paintball-alfoldon-backend/README.md`-ben.
