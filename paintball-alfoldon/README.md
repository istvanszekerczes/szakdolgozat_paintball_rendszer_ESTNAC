# Paintball Alföldön – frontend

Angular CLI workspace két alkalmazással, közös `package.json`-nal és `node_modules`-szal:

| Projekt                        | Mappa                               | Leírás                                                                                                                                  |
| ------------------------------ | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `paintball-alfoldon`           | `apps/paintball-alfoldon`           | Nyilvános weboldal: pályák térképen, pálya oldalak, GYIK, galéria, kapcsolat, online foglalás. SSR és prerender, magyar és angol nyelv. |
| `paintball-alfoldon-dashboard` | `apps/paintball-alfoldon-dashboard` | Admin dashboard: foglalások, naptár, beosztás, pályák, dolgozók, autók, és a dolgozók saját oldalai. Csak böngészőben renderelődik.     |

Angular 22 (standalone komponensek, signalok, zoneless), NgRx SignalStore, Signal Forms, MapLibre GL.
Node.js `^22.22.3`, `^24.15.0` vagy `>=26` kell hozzá.

## Parancsok

```bash
npm install                  # legenerálja az environment.ts fájlokat is (lásd "Beállítások")

npm start                    # weboldal: http://localhost:4200
npm run start:dashboard      # dashboard: http://localhost:4300

npm test                     # a weboldal unit tesztjei (Vitest)
npm run test:dashboard       # a dashboard unit tesztjei

npm run build                # weboldal production build + prerender → dist/apps/paintball-alfoldon
npm run serve:ssr:site       # a megépített weboldal SSR szervere a 4000-es porton
npm run build:dashboard:netlify  # dashboard build a Netlify-hoz → dist/apps/paintball-alfoldon-dashboard
```

Mindkét alkalmazásnak kell a backend a http://localhost:8080 címen (lásd `../paintball-alfoldon-backend`).
A weboldal fejlesztéskor a `proxy.conf.json`-on keresztül éri el, a dashboard közvetlenül.

## Beállítások (környezeti változók)

Helyi futtatáshoz nem kell semmit beállítani. A `scripts/set-env.mjs` a `.env`-ből és a környezeti
változókból generálja mindkét app `src/environments/environment.ts` fájlját, ami nincs verziókezelve.
Az `npm install`, `npm start`, `npm run build` és `npm test` automatikusan lefuttatja, kézzel az
`npm run env` paranccsal lehet.

| Változó            | Leírás                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------- |
| `API_URL`          | A backend címe. Fejlesztéskor üres, élesben a Render címe.                             |
| `MAPTILER_API_KEY` | Opcionális. A térkép a MapTiler `dataviz-dark` stílusát használja (feketére színezve). |
| `MAP_STYLE_URL`    | Opcionális. Bármilyen MapLibre `style.json` URL, mindkettőt felülírja.                 |

Kulcs nélkül a térkép a CARTO ingyenes Dark Matter stílusát használja. Kiindulásnak a `.env.example`-t
lehet `.env` néven lemásolni.

## Élesítés

Mindkét alkalmazás a Netlify-on fut statikus fájlokként:

- weboldal: https://paintball-alfoldon.netlify.app (`npm run build`, a `dist/apps/paintball-alfoldon/browser` mappa)
- dashboard: https://paintball-alfoldon-admin.netlify.app (`npm run build:dashboard:netlify`, a `dist/apps/paintball-alfoldon-dashboard/browser` mappa)

Mindkét build előtt az `API_URL`-t a backend címére kell állítani, és a backend `CORS_PUBLIC_ORIGINS` /
`CORS_ADMIN_ORIGINS` változójában szerepelnie kell a két Netlify címnek. A `public/_redirects` fájlok
gondoskodnak róla, hogy frissítéskor minden útvonal betöltődjön.

## Weboldal felépítése

Az útvonalak az `apps/paintball-alfoldon/src/app/` mappához képest értendők.

```
app.ts / app.html / app.scss   váz: fejléc, pályák legördülő, mobil menü, lábléc
app.routes.ts                  lazy route-ok, a pálya oldalak route data alapján
app.routes.server.ts           melyik oldal prerenderelt, a többi 404-et ad
core/
  contact.ts                   a cég elérhetőségei (telefon, e-mail)
  i18n/                        fordítás: TranslationService, translate pipe, hu.ts és en.ts
  services/                    BackendCommunicator: az egyetlen osztály, ami a backendet hívja
features/
  site/pages/                  főoldal, rólunk, GYIK, galéria, kapcsolat, 404
  venues/map/                  MapLibre: stílus betöltése és feketére színezése, jelölők
  venues/components/           hungary-map (főoldali térkép listával), venue-map (egy pálya)
  venues/services/             location-service.ts: a hét pálya statikus adatai
  venues/pages/location/       pálya oldal
  booking/                     foglalás varázsló: lépések, Signal Form, store, szabályok
shared/components/             accordion, gallery, language-switch
```

### Foglalás varázsló

A `/foglalas` oldal öt lépésből áll: pálya → dátum és időpont → csoport → elérhetőség → összegzés.
A pálya oldalak a `?palya=<slug>` paraméterrel linkelnek ide, ez előre kiválasztja a pályát. Egy Signal Form
tárolja az egész foglalást, minden lépés csak a saját mezőit ellenőrzi. A varázsló három nyilvános
végpontot használ: `GET /api/venues`, `GET /api/venues/{slug}/availability?date=` és `POST /api/bookings`.
A backend elutasításait (400, 409, 422) arra a lépésre viszi vissza, ahol javítani lehet őket.

### Térkép

A MapLibre-t dinamikus `import()`-tal, csak böngészőben töltjük be, így az SSR és a prerender nem
nyúl hozzá. A szolgáltató sötét stílusát betöltéskor rétegenként feketére színezzük
(`features/venues/map/map-style.ts`). A MapLibre web workerét az `angular.json` assetként a gyökérbe
másolja, mert bundlerrel a MapLibre magától nem találja meg.

## Dashboard felépítése

Az útvonalak az `apps/paintball-alfoldon-dashboard/src/app/` mappához képest értendők.

```
core/
  guards/        ki melyik oldalt láthatja (admin, dolgozó, első jelszó)
  interceptors/  a token hozzáadása a kérésekhez
  layout/        oldalsó menü, telefonos tab sáv
  services/      BackendCommunicator, AuthService
features/
  overview/      áttekintés: mai autók, figyelmeztetések, új foglalások
  bookings/      foglalások listája, naptár, foglalás részletei
  schedule/      beosztás: napok autókra bontva, javasolt sofőrök, idővonal
  venues/        pályák beállításai és zárolásai
  employees/     dolgozók, belépésük, távollétek
  resources/     autók
  me/            a dolgozó saját oldalai: Naptáram, Beosztásaim, Távolléteim
  auth/          belépés, első jelszó, beállítások
shared/          táblázat, űrlap dialógus, állapot címke, dátum és hiba segédfüggvények
```

Minden feature-nek saját service-e (homlokzat) és NgRx SignalStore-ja van, a komponensek csak
a service-t használják.
