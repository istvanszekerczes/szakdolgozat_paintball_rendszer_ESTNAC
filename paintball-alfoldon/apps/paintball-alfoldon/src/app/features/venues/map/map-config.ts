import { environment } from '../../../../environments/environment';

/**
 * A térkép szolgáltató beállításai.
 *
 * Titkos kulcs soha nincs a forráskódban: az `environment.ts`-t a `scripts/set-env.mjs` generálja
 * a `.env`-ből / process.env-ből (lásd `.env.example`).
 *
 * Sorrend:
 *  1. `MAP_STYLE_URL`     — bármilyen MapLibre style.json (teljes felülírás)
 *  2. `MAPTILER_API_KEY`  — MapTiler "dataviz-dark" stílus
 *  3. alapból             — CARTO Dark Matter vektor stílus (ingyenes, kulcs nélkül)
 *
 * Bármi a forrás, a stílust betöltéskor teljesen feketére színezzük
 * (lásd `map-style.ts`), így a térkép mindig illik az oldal témájához.
 */

export const CARTO_DARK_MATTER_STYLE_URL =
  'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

/** Raszteres tartalék, csak akkor használjuk, ha a vektor stílust nem lehet letölteni. */
export const CARTO_DARK_RASTER_TILES = ['a', 'b', 'c', 'd'].map(
  (s) => `https://${s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png`,
);

export const CARTO_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors ' +
  '&copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener">CARTO</a>';

export type MapProvider = 'carto' | 'maptiler' | 'custom';

export interface MapConfig {
  provider: MapProvider;
  styleUrl: string;
}

export function resolveMapConfig(): MapConfig {
  const customStyle = environment.mapStyleUrl.trim();
  if (customStyle) {
    return { provider: 'custom', styleUrl: customStyle };
  }

  const maptilerKey = environment.maptilerApiKey.trim();
  if (maptilerKey) {
    return {
      provider: 'maptiler',
      styleUrl: `https://api.maptiler.com/maps/dataviz-dark/style.json?key=${encodeURIComponent(maptilerKey)}`,
    };
  }

  return { provider: 'carto', styleUrl: CARTO_DARK_MATTER_STYLE_URL };
}
