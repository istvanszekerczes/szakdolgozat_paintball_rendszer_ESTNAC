import { Location, isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import type { Map as MapLibreMap, Marker, PaddingOptions, Popup } from 'maplibre-gl';
import { TranslatePipe } from '../../../../core/i18n/translate-pipe';
import { TranslationService } from '../../../../core/i18n/translation-service';
import {
  MAP_LOCALES,
  MapLibre,
  boundsOf,
  centroidOf,
  createBlackMap,
  createMarker,
  createMarkerElement,
  createPopup,
  createPopupContent,
  loadMapLibre,
  prefersReducedMotion,
  reframeUntilInteraction,
  toLngLat,
  trackMapLoad,
  waitForSize,
} from '../../map/map-core';
import { PaintballLocation } from '../../models/paintball-location';
import { LocationService } from '../../services/location-service';

/** Ez alatt a zoom alatt az egy városban lévő pályák egy számozott jelölővé állnak össze. */
const CLUSTER_SPLIT_ZOOM = 13;

/**
 * A zoom, amikor a felhasználó kiválaszt egy helyet, a listából vagy egy cluster jelvényről.
 * Nagyobb, mint a `CLUSTER_SPLIT_ZOOM`, így egy közös város szétesik a saját jelölőire.
 */
const FOCUS_ZOOM = CLUSTER_SPLIT_ZOOM + 0.5;

/**
 * Lágy köbös ease-in-out. A MapLibre alap easingje a mozgás elején gyorsabb, mint a végén,
 * ami egy hat zoom szintes repülésnél rántásnak hat.
 */
const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** A konténer szélessége (px), ami felett a jelölők mellett név címke is van, a `.pb-marker-label`-lel együtt kell változtatni. */
const LABEL_BREAKPOINT = 700;

interface Cluster {
  city: string;
  venues: PaintballLocation[];
  center: [number, number];
  marker: Marker;
}

type MapStatus = 'loading' | 'ready' | 'error';

/**
 * Az összes pálya áttekintő térképe (főoldal). A jelölők, a városi cluster és az
 * oldalsó lista szinkronban vannak: ha az egyikre hoverelsz vagy fókuszálsz, a másik kiemelődik.
 *
 * A lista böngészésre való, egy sort kiválasztva a térkép arra a pályára áll, a
 * térkép pedig a továbblépés: egy jelölőre kattintva megnyílik a pálya oldala.
 */
@Component({
  selector: 'app-hungary-map',
  imports: [TranslatePipe],
  templateUrl: './hungary-map.html',
  styleUrl: './hungary-map.scss',
})
export class HungaryMap implements AfterViewInit {
  private readonly mapContainer = viewChild.required<ElementRef<HTMLDivElement>>('mapContainer');
  private router = inject(Router);
  private location = inject(Location);
  private platformId = inject(PLATFORM_ID);
  private destroyRef = inject(DestroyRef);
  private translationService = inject(TranslationService);

  /** Az aktuális nyelven, váltáskor a jelölők újraépülnek, mert a feliratuk sima DOM. */
  readonly venues = inject(LocationService).locations;
  readonly fieldType = LocationService.fieldType;
  readonly status = signal<MapStatus>('loading');

  /** A pálya, ami most a kurzor vagy a fókusz alatt van, átmeneti. */
  private readonly hovered = signal<PaintballLocation | null>(null);
  /** A pálya, amit a felhasználó a listából kiválasztott, a jelölője kiemelve marad, miután a kamera megállt. */
  private readonly selected = signal<PaintballLocation | null>(null);

  /** A listában kiemelendő sor: a hover erősebb, mint a kiválasztott pálya. */
  readonly activeId = computed(() => (this.hovered() ?? this.selected())?.id ?? null);

  private ml?: MapLibre;
  private map?: MapLibreMap;
  private popup?: Popup;
  private readonly markers = new Map<string, Marker>();
  private readonly clusters: Cluster[] = [];
  private readonly onMap = new Set<Marker>();
  private framing?: { stop: () => void };

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.popup?.remove();
      this.map?.remove();
    });

    effect(() => {
      this.venues();
      untracked(() => this.rebuildMarkers());
    });
  }

  ngAfterViewInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      void this.initMap();
    }
  }

  /* ------------------------------------------------------------ lista események */

  onLegendEnter(venue: PaintballLocation): void {
    this.hovered.set(venue);
    this.paint(venue);
  }

  onLegendLeave(): void {
    this.hovered.set(null);
    this.restore();
  }

  /**
   * A sor egy valódi `<a href>`: JavaScript nélkül is működik, a keresők miatt a főoldal így minden
   * pályára linkel, és a módosító billentyűs kattintás is új lapon nyitja meg az oldalt, mert ezeket
   * a böngészőre hagyjuk.
   *
   * Szándékosan nem `routerLink`: az a direktíva a saját click listeneréből navigál programból,
   * így a `preventDefault()` nem tudja leállítani. Ha mi kezeljük a href-et, egy sima kattintás azt
   * csinálja, amit itt kell: a térképet a pályára állítja, és a jelölője lesz a továbblépés az oldalra.
   */
  hrefFor(venue: PaintballLocation): string {
    return this.location.prepareExternalUrl(`/${venue.id}`);
  }

  onLegendClick(event: MouseEvent, venue: PaintballLocation): void {
    // Az új lapos / új ablakos kattintásokat a böngészőre hagyjuk.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;

    event.preventDefault();
    if (this.map && this.status() === 'ready') this.focus(venue);
    // Nincs térkép, amin bármit mutatni lehetne, ilyenkor azt csináljuk, amit a link mond.
    else void this.router.navigate(['/', venue.id]);
  }

  /* ------------------------------------------------------------------ beállítás */

  private async initMap(): Promise<void> {
    try {
      const container = this.mapContainer().nativeElement;
      const bounds = boundsOf(this.venues());
      const fit = () => this.fitOptions();

      const [ml] = await Promise.all([loadMapLibre(), waitForSize(container)]);
      this.ml = ml;
      const map = await createBlackMap(ml, {
        container,
        bounds,
        fitBoundsOptions: fit(),
        minZoom: 6,
        // A pályák városait a jelölőik feliratozzák, az alaptérkép ne írja ki őket még egyszer.
        hideLabels: [...new Set(this.venues().map((v) => v.city))],
        locale: MAP_LOCALES[this.translationService.language()],
      });
      this.map = map;
      this.popup = createPopup(ml);
      // Minden pálya maradjon a képen, ha a layout későn áll be, vagy az ablakot a címke töréspont
      // körül méretezik át, amíg a felhasználó át nem veszi az irányítást.
      this.framing = reframeUntilInteraction(map, () =>
        map.fitBounds(bounds, { ...fit(), duration: 0 }),
      );

      trackMapLoad(map, (status) => this.status.set(status));

      this.buildMarkers(map);
      // `zoom`, nem `zoomend`: ha egy cluster csak a repülés utolsó képkockáján esik szét,
      // az ugrásnak hat. Ha a zoomot követjük, akkor szétválik, amikor a küszöböt átlépi,
      // mozgás közben. A `setOnMap` kiszűri az ismétlést, így a legtöbb képkocka nem nyúl a DOM-hoz.
      map.on('zoom', () => this.syncClusters());
      // Egy kattintás az üres térképre azt jelenti, hogy "mégse", eldobjuk a kiválasztást, hogy a lista és
      // a popup ne mutasson egy pályára, amiről a felhasználó már továbblépett.
      map.on('click', () => {
        this.selected.set(null);
        this.restore();
      });
      this.syncClusters();
    } catch (err) {
      console.error('[map] Failed to initialise the overview map.', err);
      this.status.set('error');
    }
  }

  private buildMarkers(map: MapLibreMap): void {
    const ml = this.ml!;

    const byCity = new Map<string, PaintballLocation[]>();
    for (const venue of this.venues()) {
      byCity.set(venue.city, [...(byCity.get(venue.city) ?? []), venue]);
    }

    for (const venue of this.venues()) {
      // Az egy pályás városok a város nevét kapják, a clusterből kivált pályák a pálya nevét.
      const shared = (byCity.get(venue.city)?.length ?? 1) > 1;
      const el = createMarkerElement({
        label: `${venue.city} – ${venue.venue}`,
        caption: shared ? venue.venue : venue.city,
      });
      el.addEventListener('mouseenter', () => this.onLegendEnter(venue));
      el.addEventListener('focus', () => this.onLegendEnter(venue));
      el.addEventListener('mouseleave', () => this.onLegendLeave());
      el.addEventListener('blur', () => this.onLegendLeave());
      el.addEventListener('click', () => void this.router.navigate(['/', venue.id]));
      this.markers.set(venue.id, createMarker(ml, el, toLngLat(venue)));
    }

    for (const [city, venues] of byCity) {
      if (venues.length < 2) continue;
      const center = centroidOf(venues);
      const el = createMarkerElement({
        label: this.translationService.translate('map.clusterLabel', {
          city,
          count: venues.length,
        }),
        caption: city,
        count: venues.length,
      });
      const cluster: Cluster = { city, venues, center, marker: createMarker(ml, el, center) };

      const show = () => {
        this.clearPaint();
        el.classList.add('is-active');
        this.showPopup(center, {
          eyebrow: this.translationService.translate('map.placeCount', { count: venues.length }),
          title: city,
          meta: venues.map((v) => v.venue).join(' · '),
        });
      };
      el.addEventListener('mouseenter', show);
      el.addEventListener('focus', show);
      el.addEventListener('mouseleave', () => this.onLegendLeave());
      el.addEventListener('blur', () => this.onLegendLeave());
      el.addEventListener('click', () => {
        this.selected.set(null);
        this.hovered.set(null);
        this.clearPaint();
        this.framing?.stop(); // a felhasználó ezt a nézetet választotta, átméretezéskor ne ugorjunk vissza
        this.fly(center, FOCUS_ZOOM);
      });
      this.clusters.push(cluster);
    }
  }

  /**
   * Nyelvváltás után lecseréli az összes jelölőt: a feliratuk és a leírásuk sima DOM, a pálya szövegekből
   * építve. A kiválasztott pálya kiválasztva marad.
   */
  private rebuildMarkers(): void {
    const map = this.map;
    if (!map) return;

    this.clearPaint();
    for (const marker of this.onMap) marker.remove();
    this.onMap.clear();
    this.markers.clear();
    this.clusters.length = 0;

    // Váltás után a pálya objektumok újak, a kiválasztást id alapján tartjuk meg.
    const byId = (venue: PaintballLocation | null) =>
      venue ? (this.venues().find((v) => v.id === venue.id) ?? null) : null;
    this.hovered.set(byId(this.hovered()));
    this.selected.set(byId(this.selected()));

    this.buildMarkers(map);
    this.syncClusters();
    this.restore();
  }

  /** A zoomtól függően vagy a cluster jelvényt, vagy az egyes jelölőket mutatja. */
  private syncClusters(): void {
    const map = this.map;
    if (!map) return;

    const split = map.getZoom() >= CLUSTER_SPLIT_ZOOM;
    const hidden = new Set<string>();

    for (const cluster of this.clusters) {
      this.setOnMap(cluster.marker, !split);
      if (!split) cluster.venues.forEach((v) => hidden.add(v.id));
    }
    for (const [id, marker] of this.markers) {
      this.setOnMap(marker, !hidden.has(id));
    }
  }

  private setOnMap(marker: Marker, visible: boolean): void {
    const map = this.map;
    if (!map) return;
    if (visible && !this.onMap.has(marker)) {
      marker.addTo(map);
      this.onMap.add(marker);
    } else if (!visible && this.onMap.has(marker)) {
      marker.remove();
      this.onMap.delete(marker);
    }
  }

  /* -------------------------------------------------------------- kiemelés */

  /**
   * Egy pályához repül, és a jelölőjét kiemelve hagyja. A zoom szándékosan nagyobb, mint a
   * `CLUSTER_SPLIT_ZOOM`: egy több pályás városnál a jelvénynek szét kell esnie, különben
   * a jelölő, amire a felhasználónak legközelebb kattintania kellene, meg sem jelenne.
   */
  private focus(venue: PaintballLocation): void {
    const map = this.map;
    if (!map) return;

    this.framing?.stop(); // a felhasználó ezt a nézetet választotta, átméretezéskor ne ugorjunk vissza
    this.hovered.set(null);
    this.selected.set(venue);

    // A mozgás előtt regisztráljuk: csökkentett mozgásnál a `fly` ugrik, és az ugrás
    // szinkron módon elsüti a `moveend`-et, egy utána hozzáadott listener lemaradna róla.
    map.once('moveend', () => {
      if (!this.hovered() && this.selected() === venue) this.restore();
    });
    this.fly(toLngLat(venue), Math.max(map.getZoom(), FOCUS_ZOOM));
  }

  /**
   * Kamera mozgás a "mutasd ezt" esetre.
   *
   * A `flyTo` a MapLibre optimális útját követi (a zoom kifelé, majd vissza ível, miközben
   * a középpont halad) az `easeTo` egyenes interpolációja helyett, ami az országos nézetből utca
   * szintre ugrásnál ütésnek hat, nem egy folyamatos mozgásnak. Az időtartamot a MapLibre-re hagyjuk,
   * így a megtett távolsággal együtt nő: a szomszéd városig rövid, egy hosszú út megkapja
   * a kellő időt. A `speed` adja a tempót.
   *
   * Szándékosan nincs `maxDuration`: nem korlátozza a hosszú repülést, hanem megszakítja.
   * A MapLibre `duration = 0`-t állít be, ha a számolt idő nagyobb, így a térkép pont azoknál
   * a mozgásoknál ugrana, amiknek a legjobban kell az animáció.
   */
  private fly(center: [number, number], zoom: number): void {
    const map = this.map;
    if (!map) return;

    if (prefersReducedMotion()) {
      map.jumpTo({ center, zoom });
      return;
    }
    // a 2.2-es speed mellett egy országos mozgás kb. 1.4 mp, egy rövid ugrás kb. 1.2 mp:
    // egyértelműen mozgás, nem vágás, de nem is kell rá várni.
    map.flyTo({ center, zoom, curve: 1.42, speed: 2.2, easing: easeInOutCubic });
  }

  /** Újrarajzolja, aminek most kiemelve kell lennie, akkor használjuk, amikor egy átmeneti hover véget ér. */
  private restore(): void {
    const venue = this.hovered() ?? this.selected();
    if (venue) this.paint(venue);
    else this.clearPaint();
  }

  /**
   * Kiemeli egy pálya jelölőjét, és feliratot ad neki. Szándékosan nem mozgatja a kamerát: a térkép
   * csak akkor mozdul, ha a felhasználó kattintással kéri. Amikor hoverre is mozgott, egy pálya
   * kiválasztása után a listán végighúzva az egeret a térkép az ország egyik végéből a másikba rángatózott.
   */
  private paint(venue: PaintballLocation): void {
    const map = this.map;
    if (!map) return;

    this.clearPaint();
    const cluster = this.clusters.find((c) => c.venues.includes(venue));
    const collapsed = !!cluster && map.getZoom() < CLUSTER_SPLIT_ZOOM;
    const target = collapsed ? cluster.marker : this.markers.get(venue.id);
    const position: [number, number] = collapsed ? cluster.center : toLngLat(venue);

    target?.getElement().classList.add('is-active');
    this.showPopup(position, {
      eyebrow: venue.venue,
      title: venue.city,
      meta: `${this.translationService.translate(this.fieldType(venue))} · ${this.translationService.translate('common.people', { count: venue.optHeadcount })}`,
    });
  }

  private clearPaint(): void {
    this.popup?.remove();
    for (const marker of this.markers.values()) marker.getElement().classList.remove('is-active');
    for (const cluster of this.clusters) cluster.marker.getElement().classList.remove('is-active');
  }

  private showPopup(
    position: [number, number],
    content: Parameters<typeof createPopupContent>[0],
  ): void {
    if (!this.map || !this.popup) return;
    this.popup.setLngLat(position).setDOMContent(createPopupContent(content)).addTo(this.map);
  }

  /**
   * A paddingnak helyet kell hagynia annak, ami egy jelölő mellett van. Széles képernyőn
   * a jelölők jobb oldalán név címkék vannak, keskenyen ezek el vannak rejtve, így a keret
   * szoros lehet, és az ország kitölti a dobozt ahelyett, hogy a padding miatt összemenne.
   * Hogy melyik érvényes, azt a media query dönti el.
   */
  private fitOptions(): { padding: PaddingOptions; maxZoom: number } {
    const labelled = !window.matchMedia(`(max-width: ${LABEL_BREAKPOINT}px)`).matches;
    return {
      // Egy jelölő gyűrűje kb. 22px-re ér el a koordinátájától, és a forrásmegjelölés sáv
      // az alsó szélen van, így a szoros keret is elkerüli mindkettőt.
      padding: labelled
        ? { top: 56, right: 150, bottom: 56, left: 56 }
        : { top: 48, right: 48, bottom: 72, left: 48 },
      maxZoom: 9,
    };
  }
}
