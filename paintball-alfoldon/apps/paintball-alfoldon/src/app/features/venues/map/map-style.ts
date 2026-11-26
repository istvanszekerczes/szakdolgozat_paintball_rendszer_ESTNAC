import type { StyleSpecification } from 'maplibre-gl';
import { CARTO_ATTRIBUTION, CARTO_DARK_RASTER_TILES } from './map-config';

/**
 * Fekete alaptérkép téma.
 *
 * Egy 90 rétegű stílus kézi megírása helyett letöltjük a szolgáltató sötét stílusát,
 * és minden réteget kategória szerint átszínezünk, mielőtt a MapLibre megkapja.
 * Így megmarad a szolgáltató út hierarchiája, a zoom lépcsői és a feliratok elhelyezése,
 * de minden egy visszafogott, majdnem fekete palettába kerül: a szárazföld a háttér,
 * az utak és a határok halvány szerkezet, a víz mélykék, és az oldal jelölői
 * az egyetlen telített elemek.
 */
/**
 * Kamera kifejezés: `before` a `zoom` alatt, `after` a `zoom`-tól. Az út körvonala
 * az út egyetlen megjelenése, amíg a fill rétege be nem kapcsol, így alatta magának
 * az útnak kell látszania, felette pedig sötét körvonalnak.
 */
function stepAt(zoom: number, before: string, after: string): unknown[] {
  return ['step', ['zoom'], before, zoom, after];
}

export const MAP_THEME = {
  background: '#000000',
  land: '#0b0b0c',
  landuse: '#131316',
  // Semleges, nem zöld: utca zoomon az erdő/fű nagy területeket fed le, és ott bármilyen
  // árnyalat az egész képet beszínezi. A víz az egyetlen színes felület.
  park: '#101012',
  water: '#0d1826',
  waterLine: '#1e3856',
  building: '#1a1a1d',
  buildingOutline: '#0b0b0c',
  // Fill rétegek (attól a zoomtól, ahol a szolgáltató rajzolja őket) …
  roadMajor: '#4a4a50',
  roadPrimary: '#3c3c41',
  roadSecondary: '#333338',
  roadMinor: '#2a2a2e',
  // … és körvonalak: út színűek, amíg nincs fill (főút z10, másodrendű z13,
  // mellékút z15), utána sötét körvonal.
  roadMajorCase: stepAt(10, '#34343a', '#222226'),
  roadPrimaryCase: stepAt(10, '#2c2c30', '#1e1e22'),
  roadSecondaryCase: stepAt(13, '#2a2a2e', '#1a1a1d'),
  roadMinorCase: stepAt(15, '#222226', '#121214'),
  path: '#202024',
  rail: '#252528',
  railDash: '#121214',
  aeroway: '#1c1c1f',
  boundary: '#26262a',
  boundaryCountry: '#3a3a3e',
  text: '#8a8a90',
  textStrong: '#b4b4ba',
  textMuted: '#5c5c62',
  halo: '#000000',
  icon: '#5c5c62',
} as const;

/** Az erdő/fű/park/földhasználat fillek csak ettől a zoomtól jelennek meg, áttekintő zoomon csak zajt adnának. */
export const LANDCOVER_MIN_ZOOM = 10;

export interface BlackThemeOptions {
  /**
   * Helynevek, amiknek az alaptérképes feliratát elrejtjük: az oldal a pályák városainál
   * saját feliratozott jelölőt rajzol, és egy második felirat duplán lenne.
   */
  hideLabels?: readonly string[];
}

/** Egy stílus réteg laza típusa, a spec discriminated unionje túl nehézkes az általános átszínezéshez. */
interface LooseLayer {
  id: string;
  type: string;
  'source-layer'?: string;
  minzoom?: number;
  filter?: unknown;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
}

const TRANSPARENT_RE = /^(transparent|rgba\([^)]*,\s*0(\.0+)?\s*\))$/i;

function isTransparentColor(value: unknown): boolean {
  if (typeof value === 'string') {
    return TRANSPARENT_RE.test(value.trim());
  }
  // Legacy zoom függvény: { stops: [[zoom, color], ...] }
  if (value && typeof value === 'object' && Array.isArray((value as { stops?: unknown }).stops)) {
    const stops = (value as { stops: unknown[] }).stops;
    return stops.every((stop) => Array.isArray(stop) && isTransparentColor(stop[1]));
  }
  return false;
}

/** A `color` egy CSS szín vagy egy MapLibre kamera kifejezés (lásd `stepAt`). */
function setColor(paint: Record<string, unknown>, key: string, color: unknown): void {
  // A szándékosan láthatatlan fillek maradjanak láthatatlanok (pl. az épületek z16 alatt).
  if (key in paint && isTransparentColor(paint[key])) return;
  paint[key] = color;
}

/**
 * Ugyanaz a besorolás, amit a MapLibre egy filterre alkalmaz. Egy `all`, ami a legacy és az
 * expression szintaxist keveri, érvénytelen, és az egész stílust elrontja, ezért a kettőt soha nem szabad keverni.
 */
function isExpressionFilter(filter: unknown): boolean {
  if (typeof filter === 'boolean') return true;
  if (!Array.isArray(filter) || filter.length === 0) return false;
  switch (filter[0]) {
    case 'has':
      return filter.length >= 2 && filter[1] !== '$id' && filter[1] !== '$type';
    case 'in':
      return filter.length >= 3 && (typeof filter[1] !== 'string' || Array.isArray(filter[2]));
    case '!in':
    case '!has':
    case 'none':
      return false;
    case '==':
    case '!=':
    case '>':
    case '>=':
    case '<':
    case '<=':
      return filter.length !== 3 || Array.isArray(filter[1]) || Array.isArray(filter[2]);
    case 'any':
    case 'all':
      return filter.slice(1).every(isExpressionFilter);
    default:
      return true;
  }
}

/** Kiszűri a megadott nevű elemeket, a réteg meglévő filterének szintaxisával. */
function excludeNames(layer: LooseLayer, names: readonly string[]): void {
  if (layer.filter && !isExpressionFilter(layer.filter)) {
    layer.filter = ['all', layer.filter, ['!in', 'name', ...names]];
    return;
  }
  const exclusion: unknown[] = ['!', ['in', ['get', 'name'], ['literal', [...names]]]];
  layer.filter = layer.filter ? ['all', layer.filter, exclusion] : exclusion;
}

function recolorLayer(layer: LooseLayer, options: BlackThemeOptions): void {
  const id = layer.id.toLowerCase();
  const has = (...needles: string[]) => needles.some((n) => id.includes(n));
  const paint = (layer.paint ??= {});
  const layout = (layer.layout ??= {});
  const T = MAP_THEME;

  switch (layer.type) {
    case 'background':
      paint['background-color'] = T.background;
      break;

    case 'fill': {
      let color: string = T.land;
      if (has('water')) color = T.water;
      else if (has('park', 'wood', 'forest', 'grass', 'nature', 'national', 'green', 'landcover')) {
        color = T.park;
        layer.minzoom = Math.max(layer.minzoom ?? 0, LANDCOVER_MIN_ZOOM);
      } else if (has('building')) color = T.building;
      else if (has('landuse', 'residential', 'industrial')) {
        color = T.landuse;
        layer.minzoom = Math.max(layer.minzoom ?? 0, LANDCOVER_MIN_ZOOM);
      }

      setColor(paint, 'fill-color', color);
      if ('fill-outline-color' in paint) {
        setColor(paint, 'fill-outline-color', has('building') ? T.buildingOutline : color);
      }
      break;
    }

    case 'line': {
      let color: unknown;
      if (has('water')) color = T.waterLine;
      else if (has('boundary', 'admin', 'border')) {
        // A széles, félig átlátszó határ "outline" egy ragyogó glória, nem illik ehhez a kinézethez.
        if (has('outline')) {
          layout['visibility'] = 'none';
          break;
        }
        color = has('country') ? T.boundaryCountry : T.boundary;
      } else if (has('rail', 'transit', 'ferry')) color = has('dash') ? T.railDash : T.rail;
      else if (has('aeroway', 'runway', 'taxiway')) color = T.aeroway;
      else if (has('path', 'footway', 'track', 'pedestrian', 'cycle')) color = T.path;
      else {
        const casing = has('case', 'casing', 'outline');
        if (has('mot', 'trunk', 'highway', 'major')) color = casing ? T.roadMajorCase : T.roadMajor;
        else if (has('pri')) color = casing ? T.roadPrimaryCase : T.roadPrimary;
        else if (has('sec', 'tertiary')) color = casing ? T.roadSecondaryCase : T.roadSecondary;
        else color = casing ? T.roadMinorCase : T.roadMinor;
      }

      setColor(paint, 'line-color', color);
      break;
    }

    case 'symbol': {
      // Az érdekes pontok és a házszámok csak zsúfolttá teszik a pálya térképet, elrejtjük őket.
      if (has('poi', 'housenumber', 'house_number')) {
        layout['visibility'] = 'none';
        break;
      }
      // A pályák városai a jelölőtől kapják a feliratukat, az alaptérkép példányát eldobjuk.
      if (options.hideLabels?.length && (layer['source-layer'] === 'place' || has('place'))) {
        excludeNames(layer, options.hideLabels);
      }
      let color: string = T.text;
      if (has('city', 'capital', 'town')) color = T.textStrong;
      else if (has('country', 'state', 'continent', 'roadname', 'road_label', 'ocean', 'sea'))
        color = T.textMuted;

      paint['text-color'] = color;
      paint['text-halo-color'] = T.halo;
      paint['text-halo-width'] = Math.max(Number(paint['text-halo-width']) || 0, 1.4);
      if ('icon-color' in paint) paint['icon-color'] = T.icon;
      break;
    }

    case 'raster':
      paint['raster-saturation'] = -1;
      paint['raster-brightness-max'] = 0.7;
      break;

    default:
      // fill-extrusion, hillshade, heatmap, circle: ezekhez nem nyúlunk.
      break;
  }
}

/** Visszaad egy mélymásolt stílust, amiben minden réteg a fekete témára van színezve. */
export function applyBlackTheme(
  style: StyleSpecification,
  options: BlackThemeOptions = {},
): StyleSpecification {
  const themed = structuredClone(style);
  for (const layer of themed.layers as unknown as LooseLayer[]) {
    recolorLayer(layer, options);
  }
  themed.name = `${style.name ?? 'Basemap'} — Black`;
  return themed;
}

/** Minimális raszteres stílus arra az esetre, ha a vektor stílust nem lehet letölteni (offline, blokkolva, 5xx). */
export function fallbackBlackStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'Fallback — Black (raster)',
    sources: {
      carto: {
        type: 'raster',
        tiles: CARTO_DARK_RASTER_TILES,
        tileSize: 256,
        maxzoom: 20,
        attribution: CARTO_ATTRIBUTION,
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': MAP_THEME.background } },
      {
        id: 'carto-dark',
        type: 'raster',
        source: 'carto',
        paint: { 'raster-saturation': -1, 'raster-brightness-max': 0.7, 'raster-contrast': 0.15 },
      },
    ],
  };
}

const styleCache = new Map<string, Promise<StyleSpecification>>();

/**
 * URL-enként és beállításonként egyszer tölti le és témázza a stílust (a főoldali térkép és
 * a pálya oldalak közösen használják). Soha nem dob hibát: bármilyen hibánál a raszteres stílusra vált.
 */
export function loadBlackStyle(
  styleUrl: string,
  options: BlackThemeOptions = {},
): Promise<StyleSpecification> {
  const key = `${styleUrl}|${[...(options.hideLabels ?? [])].sort().join(',')}`;
  let pending = styleCache.get(key);
  if (!pending) {
    pending = fetchStyle(styleUrl)
      .then((style) => applyBlackTheme(style, options))
      .catch((err: unknown) => {
        console.warn('[map] Could not load vector style, using raster fallback.', err);
        styleCache.delete(key); // a következő térkép példány újra próbálkozhat
        return fallbackBlackStyle();
      });
    styleCache.set(key, pending);
  }
  return pending;
}

async function fetchStyle(url: string): Promise<StyleSpecification> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { signal: controller.signal, mode: 'cors' });
    if (!res.ok) throw new Error(`Style request failed with HTTP ${res.status}`);
    return (await res.json()) as StyleSpecification;
  } finally {
    clearTimeout(timeout);
  }
}
