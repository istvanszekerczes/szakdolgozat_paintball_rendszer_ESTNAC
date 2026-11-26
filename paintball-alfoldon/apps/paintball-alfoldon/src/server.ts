import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Itt lehet Express REST API végpontokat megadni.
 * Ha kell, vedd ki a kommentből, és add meg a végpontokat.
 *
 * Példa:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // API kérés kezelése
 * });
 * ```
 */

/**
 * Statikus fájlok kiszolgálása a /browser mappából
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
    setHeaders: (res, filePath) => {
      // A MapLibre worker és shared chunk hash nélküli névvel van bemásolva (lásd angular.json
      // assets), ezért újra kell validálni őket, nem maradhatnak egy évig a cache-ben.
      if (/maplibre-gl-(worker|shared)\.mjs$/.test(filePath)) {
        res.setHeader('Cache-Control', 'public, no-cache');
      }
    },
  }),
);

/**
 * Ami fájlnak néz ki (van kiterjesztése), de fent nem találtuk meg, az valódi
 * 404, soha nem adjuk át az Angular renderelőnek.
 */
app.use((req, res, next) => {
  if (/\.[a-z0-9]{1,8}$/i.test(req.path)) {
    res.status(404).type('text/plain').send('Not found');
    return;
  }
  next();
});

/**
 * Minden más kérést az Angular alkalmazás renderelésével kezel.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

/**
 * Elindítja a szervert, ha ez a modul a fő belépési pont, vagy PM2-vel futtatják.
 * A szerver a `PORT` környezeti változóban megadott porton figyel, alapból a 4000-en.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Az Angular CLI (dev szerver és build közben) vagy a Firebase Cloud Functions által használt kéréskezelő.
 */
export const reqHandler = createNodeRequestHandler(app);
