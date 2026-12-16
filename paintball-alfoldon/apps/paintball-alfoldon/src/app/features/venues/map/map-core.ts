import { isDevMode } from '@angular/core';
import type {
  LngLatBoundsLike,
  LngLatLike,
  Map as MapLibreMap,
  MapOptions,
  Marker,
  Popup,
  PopupOptions,
} from 'maplibre-gl';
import { resolveMapConfig } from './map-config';
import { loadBlackStyle } from './map-style';

/**
 * Közös MapLibre alapok az oldal összes térképéhez.
 *
 * A MapLibre importáláskor hozzányúl a `window`-hoz, ezért lazy töltjük be, és csak
 * böngészőben. A komponenseknek `isPlatformBrowser`-rel kell ellenőrizniük, mielőtt bármit
 * hívnak innen. A fenti type-only importok fordításkor eltűnnek.
 */

export type MapLibre = typeof import('maplibre-gl');

/**
 * A MapLibre 6 (ESM) a csempéket egy web workerben dolgozza fel, amit alapból a saját
 * bundle URL-jéhez képest keres. Bundlerekkel ez nem működik: `ng serve`-nél a könyvtár
 * a Vite dependency cache-ből jön, élesben egy hash-elt chunkból, és egyik mappában sincs
 * ott a worker fájl. Ezért a workert és a shared chunkját statikus assetként tesszük az oldal
 * gyökerébe (lásd `angular.json`), és a MapLibre-nek közvetlenül megmondjuk, hol vannak. Működő
 * worker nélkül a stílus betöltődik, de vektor csempe soha nem jelenik meg.
 */
export const MAPLIBRE_WORKER_FILE = 'maplibre-gl-worker.mjs';

let libPromise: Promise<MapLibre> | undefined;

/** Egyszer betölti a MapLibre GL-t (ESM namespace, a v6-nak nincs default exportja), és beköti a workerét. */
export function loadMapLibre(): Promise<MapLibre> {
  libPromise ??= import('maplibre-gl').then((ml) => {
    // A <base href> figyelembevétele, hogy az app egy alútvonalon telepítve is működjön.
    ml.setWorkerUrl(new URL(MAPLIBRE_WORKER_FILE, document.baseURI).href);
    return ml;
  });
  return libPromise;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

/**
 * Akkor teljesül, amikor a konténernek már valódi mérete van (vagy kb. fél másodperc után). Egy
 * 0×0-s vagy félig kirajzolt dobozban létrehozott térkép rosszul illeszti a határait, és nem is javul meg.
 */
export function waitForSize(el: HTMLElement, maxFrames = 30): Promise<void> {
  return new Promise((resolve) => {
    let frames = 0;
    const check = () => {
      if ((el.clientWidth > 0 && el.clientHeight > 0) || frames++ >= maxFrames) resolve();
      else requestAnimationFrame(check);
    };
    check();
  });
}

/**
 * Meghívja a `reframe`-et, valahányszor a térkép konténere átméreteződik, mielőtt a felhasználó
 * hozzányúlt a térképhez (késői CSS/font layout, elforgatás). Amint a felhasználó mozgatja vagy
 * zoomolja (vagy a hívó jelzi a visszaadott `stop()`-pal), a nézetét békén hagyjuk.
 */
export function reframeUntilInteraction(
  map: MapLibreMap,
  reframe: () => void,
): { stop: () => void } {
  let touched = false;
  const stop = () => {
    touched = true;
  };
  map.on('movestart', (event) => {
    if ((event as { originalEvent?: unknown }).originalEvent) stop();
  });
  map.on('resize', () => {
    if (!touched) reframe();
  });
  return { stop };
}

/**
 * Csak fejlesztéskor: a térkép példányt kiteszi a konténerére (`container.__map`), hogy
 * a böngésző konzolból vagy automatikus ellenőrzésekből meg lehessen nézni. Az éles buildből
 * kimarad.
 */
export function exposeForDebugging(map: MapLibreMap, container: HTMLElement): void {
  if (isDevMode()) {
    Object.defineProperty(container, '__map', { value: map, configurable: true });
  }
}

/** Magyar feliratok a MapLibre beépített vezérlőihez és rétegeihez. */
export const HU_LOCALE: Record<string, string> = {
  'Map.Title': 'Térkép',
  'Marker.Title': 'Térképjelölő',
  'Popup.Close': 'Bezárás',
  'NavigationControl.ZoomIn': 'Nagyítás',
  'NavigationControl.ZoomOut': 'Kicsinyítés',
  'NavigationControl.ResetBearing': 'Északra forgatás',
  'AttributionControl.ToggleAttribution': 'Forrásmegjelölés megjelenítése',
  'CooperativeGesturesHandler.WindowsHelpText': 'A térkép nagyításához használd a Ctrl + görgetést',
  'CooperativeGesturesHandler.MacHelpText': 'A térkép nagyításához használd a ⌘ + görgetést',
  'CooperativeGesturesHandler.MobileHelpText': 'A térkép mozgatásához használj két ujjat',
};

/** Angol feliratok a MapLibre beépített vezérlőihez és rétegeihez. */
export const EN_LOCALE: Record<string, string> = {
  'Map.Title': 'Map',
  'Marker.Title': 'Map marker',
  'Popup.Close': 'Close',
  'NavigationControl.ZoomIn': 'Zoom in',
  'NavigationControl.ZoomOut': 'Zoom out',
  'NavigationControl.ResetBearing': 'Reset bearing to north',
  'AttributionControl.ToggleAttribution': 'Toggle attribution',
  'CooperativeGesturesHandler.WindowsHelpText': 'Use Ctrl + scroll to zoom the map',
  'CooperativeGesturesHandler.MacHelpText': 'Use ⌘ + scroll to zoom the map',
  'CooperativeGesturesHandler.MobileHelpText': 'Use two fingers to move the map',
};

/** A MapLibre feliratai az oldal egy nyelvéhez. */
export const MAP_LOCALES: Record<'hu' | 'en', Record<string, string>> = {
  hu: HU_LOCALE,
  en: EN_LOCALE,
};

export interface BlackMapOptions {
  container: HTMLElement;
  center?: LngLatLike;
  zoom?: number;
  bounds?: LngLatBoundsLike;
  fitBoundsOptions?: MapOptions['fitBoundsOptions'];
  minZoom?: number;
  maxZoom?: number;
  /** Ctrl/⌘ + görgő a zoomhoz, érintésnél két ujjas mozgatás, így a térkép soha nem veszi el az oldal görgetését. */
  cooperativeGestures?: boolean;
  /** Az alaptérkép helynév feliratai, amiket elrejtünk (azok a városok, amik helyette feliratozott jelölőt kapnak). */
  hideLabels?: readonly string[];
  /** A MapLibre saját vezérlőinek szövegei, ha nincs megadva, magyarul. */
  locale?: Record<string, string>;
}

/**
 * Létrehoz egy térképet a fekete témával, zoom gombokkal és kompakt forrásmegjelöléssel.
 * A forgatás és a döntés ki van kapcsolva: ez egy 2D-s pálya térkép.
 */
export async function createBlackMap(ml: MapLibre, opts: BlackMapOptions): Promise<MapLibreMap> {
  const style = await loadBlackStyle(resolveMapConfig().styleUrl, { hideLabels: opts.hideLabels });

  const options: MapOptions = {
    container: opts.container,
    style,
    attributionControl: false,
    cooperativeGestures: opts.cooperativeGestures ?? true,
    minZoom: opts.minZoom ?? 5,
    maxZoom: opts.maxZoom ?? 18,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    locale: opts.locale ?? HU_LOCALE,
    fadeDuration: prefersReducedMotion() ? 0 : 300,
  };
  // Csak a ténylegesen megadott kamera beállításokat adjuk tovább, a MapLibre a kifejezett
  // `undefined`-ot is az alapértékei felülírásának veszi.
  if (opts.center) options.center = opts.center;
  if (opts.zoom !== undefined) options.zoom = opts.zoom;
  if (opts.bounds) {
    options.bounds = opts.bounds;
    if (opts.fitBoundsOptions) options.fitBoundsOptions = opts.fitBoundsOptions;
  }

  const map = new ml.Map(options);
  map.touchZoomRotate.disableRotation();
  map.addControl(
    new ml.NavigationControl({ showCompass: false, visualizePitch: false }),
    'top-right',
  );
  map.addControl(new ml.AttributionControl({ compact: true }), 'bottom-right');
  exposeForDebugging(map, opts.container);
  return map;
}

/** Meddig tarthat, amíg egy térkép megmutatja a stílusát, mielőtt szólunk a felhasználónak, hogy nem fog betölteni. */
export const MAP_LOAD_TIMEOUT_MS = 15000;

/**
 * Jelzi, amikor egy térkép kész, vagy hibára futott. Egy soha be nem töltődő stílus nem küld saját
 * végzetes eseményt, ezért egy timeout zárja le a várakozást. Ha a stílus utána mégis megjön
 * (nagyon lassú kapcsolat), a `ready` lecseréli a hibát.
 */
export function trackMapLoad(
  map: MapLibreMap,
  setStatus: (status: 'ready' | 'error') => void,
): void {
  let ready = false;
  const timer = setTimeout(() => {
    console.error(`[map] The style did not load within ${MAP_LOAD_TIMEOUT_MS / 1000} seconds.`);
    setStatus('error');
  }, MAP_LOAD_TIMEOUT_MS);
  const onReady = () => {
    ready = true;
    clearTimeout(timer);
    setStatus('ready');
  };

  // A canvast megmutatjuk, amint a (fekete) stílus a képernyőn van, a `load` még meg is
  // várja az összes kezdő csempét, amit egyetlen lassú kérés is a végtelenségig késleltethet.
  map.once('style.load', onReady);
  map.once('load', onReady);
  map.once('remove', () => clearTimeout(timer));
  map.on('error', (event) => {
    const error = (event as { error?: { message?: string } }).error;
    // Csak a sikertelen GL context végzetes azonnal, a csempe 404-ek is itt jönnek fel.
    if (/webgl/i.test(String(error?.message ?? ''))) {
      if (!ready) {
        clearTimeout(timer);
        setStatus('error');
      }
    } else {
      console.error('[map]', error);
    }
  });
}

/* ---------------------------------------------------------------- jelölők */

export interface MarkerElementOptions {
  /** Akadálymentes név, egeres felhasználóknak ez a tooltip is. */
  label: string;
  /** A jelölő mellett látszó név címke (város / pálya). */
  caption?: string;
  /** Pötty helyett számozott cluster jelvényt rajzol. */
  count?: number;
  /** Az interaktív jelölők valódi `<button>`-ok (billentyűzettel elérhetők), a többiek díszítő képek. */
  interactive?: boolean;
}

/** A jelölő négyzetes kattintható területe, a név címke jobbra lóg ki belőle. */
export const MARKER_PIN_SIZE = 44;

/**
 * Felépíti egy témázott jelölő DOM-ját: `[pin][caption]`. A stílusok a
 * `styles.scss`-ben vannak (`.pb-marker`).
 */
export function createMarkerElement({
  label,
  caption,
  count,
  interactive = true,
}: MarkerElementOptions): HTMLElement {
  const el = document.createElement(interactive ? 'button' : 'div');
  if (el instanceof HTMLButtonElement) {
    el.type = 'button';
  } else {
    el.setAttribute('role', 'img');
  }
  el.className = count ? 'pb-marker pb-marker-cluster' : 'pb-marker';
  el.setAttribute('aria-label', label);
  el.title = label;

  const pin = document.createElement('span');
  pin.className = 'pb-marker-pin';
  pin.setAttribute('aria-hidden', 'true');

  const ring = document.createElement('span');
  ring.className = 'pb-marker-ring';

  const dot = document.createElement('span');
  dot.className = 'pb-marker-dot';
  if (count) dot.textContent = String(count);

  pin.append(ring, dot);
  el.append(pin);

  if (caption) {
    const chip = document.createElement('span');
    chip.className = 'pb-marker-label';
    chip.setAttribute('aria-hidden', 'true');
    chip.textContent = caption;
    el.append(chip);
  }
  return el;
}

export function setMarkerCaption(element: HTMLElement, caption: string): void {
  const chip = element.querySelector('.pb-marker-label');
  if (chip) chip.textContent = caption;
}

/** Úgy teszi le a jelölőt, hogy a pötty közepe (nem a pötty + címke közepe) legyen a koordinátán. */
export function createMarker(ml: MapLibre, element: HTMLElement, lngLat: LngLatLike): Marker {
  return new ml.Marker({ element, anchor: 'left', offset: [-MARKER_PIN_SIZE / 2, 0] }).setLngLat(
    lngLat,
  );
}

/* ----------------------------------------------------------------- popupok */

export interface PopupContent {
  eyebrow?: string;
  title: string;
  meta?: string;
}

export function createPopupContent({ eyebrow, title, meta }: PopupContent): HTMLElement {
  const body = document.createElement('div');
  body.className = 'pb-popup-body';

  if (eyebrow) {
    const e = document.createElement('span');
    e.className = 'pb-popup-eyebrow';
    e.textContent = eyebrow;
    body.append(e);
  }

  const t = document.createElement('strong');
  t.className = 'pb-popup-title';
  t.textContent = title;
  body.append(t);

  if (meta) {
    const m = document.createElement('span');
    m.className = 'pb-popup-meta';
    m.textContent = meta;
    body.append(m);
  }
  return body;
}

/** Hover/felirat popup: nincs bezárás gombja, soha nem veszi el a fókuszt, a `.pb-popup` témázza. */
export function createPopup(
  ml: MapLibre,
  options: Pick<PopupOptions, 'offset' | 'anchor'> = {},
): Popup {
  return new ml.Popup({
    closeButton: false,
    closeOnClick: false,
    closeOnMove: false,
    focusAfterOpen: false,
    className: 'pb-popup',
    maxWidth: '280px',
    offset: 22,
    ...options,
  });
}

/* ------------------------------------------------------------- geometria */

export interface GeoPoint {
  lat: number;
  lng: number;
}

export function toLngLat(p: GeoPoint): [number, number] {
  return [p.lng, p.lat];
}

export function boundsOf(points: readonly GeoPoint[]): LngLatBoundsLike {
  let minLng = Infinity,
    minLat = Infinity,
    maxLng = -Infinity,
    maxLat = -Infinity;
  for (const p of points) {
    minLng = Math.min(minLng, p.lng);
    maxLng = Math.max(maxLng, p.lng);
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function centroidOf(points: readonly GeoPoint[]): [number, number] {
  const n = points.length || 1;
  const sum = points.reduce((acc, p) => [acc[0] + p.lng, acc[1] + p.lat], [0, 0]);
  return [sum[0] / n, sum[1] / n];
}

/** Google Maps útvonalterv link (mobilon a felhasználó kedvenc térkép appját nyitja meg). */
export function directionsUrl(p: GeoPoint): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
}
