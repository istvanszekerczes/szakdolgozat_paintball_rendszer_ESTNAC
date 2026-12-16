#!/usr/bin/env node
/**
 * Mindkét app git-ignored `environment.ts` fájlját a `.env`-ből és a `process.env`-ből generálja:
 * `apps/paintball-alfoldon/src/environments/environment.ts` (weboldal) és
 * `apps/paintball-alfoldon-dashboard/src/environments/environment.ts` (dashboard).
 *
 * A generált fájl git-ignored, így az API kulcsok soha nem kerülnek verziókezelésbe.
 * Automatikusan lefut a `postinstall`, `prestart`, `prebuild`, `prewatch` és `pretest`
 * npm hookokkal, kézzel az `npm run env` paranccsal lehet újragenerálni.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = resolve(root, '.env');
const target = resolve(root, 'apps/paintball-alfoldon/src/environments/environment.ts');
const dashboardTarget = resolve(
  root,
  'apps/paintball-alfoldon-dashboard/src/environments/environment.ts',
);

/** Minimális .env olvasó: KEY=value, `#` kommentek, opcionális szimpla/dupla idézőjelek. */
function parseDotEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    const quoted =
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"));
    if (quoted) value = value.slice(1, -1);
    out[key] = value;
  }
  return out;
}

const fileVars = existsSync(envFile) ? parseDotEnv(readFileSync(envFile, 'utf8')) : {};
const read = (key) => (process.env[key] ?? fileVars[key] ?? '').trim();

const env = {
  maptilerApiKey: read('MAPTILER_API_KEY'),
  mapStyleUrl: read('MAP_STYLE_URL'),
  apiUrl: read('API_URL'),
};

const banner = [
  '// A scripts/set-env.mjs GENERÁLJA, ne szerkeszd és ne commitold.',
  '// Az értékek a `.env`-ből / process.env-ből jönnek, a változók listája a `.env.example`-ben van.',
  '',
].join('\n');

const body =
  'export interface AppEnvironment {\n' +
  '  /** MapTiler API kulcs. Üres → CARTO Dark Matter (nem kell hozzá kulcs). */\n' +
  '  maptilerApiKey: string;\n' +
  '  /** Megadott MapLibre style.json URL. Üres → a szolgáltató alapértéke. */\n' +
  '  mapStyleUrl: string;\n' +
  '  /** A backend alap URL-je, pl. https://api.example.hu. Üres → ugyanaz az origin (`/api`, az `ng serve` továbbítja). */\n' +
  '  apiUrl: string;\n' +
  '}\n\n' +
  `export const environment: AppEnvironment = ${JSON.stringify(env, null, 2)};\n`;

mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, banner + body, 'utf8');

// A dashboardnak nincs dev proxyja, így az üres API_URL a helyi backendet jelenti.
const dashboardBody =
  'export interface DashboardEnvironment {\n' +
  '  /** A backend alap URL-je perjel nélkül a végén, pl. https://api.example.hu. */\n' +
  '  apiUrl: string;\n' +
  '}\n\n' +
  `export const environment: DashboardEnvironment = ${JSON.stringify(
    { apiUrl: env.apiUrl || 'http://localhost:8080' },
    null,
    2,
  )};\n`;
mkdirSync(dirname(dashboardTarget), { recursive: true });
writeFileSync(dashboardTarget, banner + dashboardBody, 'utf8');

const source = env.mapStyleUrl
  ? 'custom MAP_STYLE_URL'
  : env.maptilerApiKey
    ? 'MapTiler (key present)'
    : 'CARTO Dark Matter (no key needed)';
console.log(
  `[set-env] wrote apps/paintball-alfoldon/src/environments/environment.ts → map provider: ${source}`,
);
