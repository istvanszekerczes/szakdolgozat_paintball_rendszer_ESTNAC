import { Service, Signal, computed, inject } from '@angular/core';
import { TranslationKey, TranslationService } from '../../../core/i18n/translation-service';
import { ActivityKey, PaintballLocation } from '../models/paintball-location';

/** Egy pálya nyelvfüggetlen része, a szövegei a nyelvi fájlokban vannak (`venues.<id>`). */
type VenueData = Omit<
  PaintballLocation,
  | 'venue'
  | 'title'
  | 'metaDesc'
  | 'address'
  | 'terrainType'
  | 'detailedDescription'
  | 'extraActivities'
> & { extraActivities: ActivityKey[] };

/** A hét pálya. Statikus adat: az oldalnak buildeléskor kell a prerenderhez, backend nélkül. */
const VENUES: VenueData[] = [
  {
    id: 'szeged',
    city: 'Szeged',
    indoor: false,
    minHeadcount: 10,
    optHeadcount: '24–100',
    maxHeadcount: 150,
    extraActivities: ['airsoft', 'laserTag', 'archeryTag'],
    lat: 46.232385,
    lng: 20.143227,
  },
  {
    id: 'szeged-csarnok',
    city: 'Szeged',
    indoor: true,
    minHeadcount: 8,
    optHeadcount: '12–80',
    maxHeadcount: 100,
    extraActivities: ['airsoft', 'laserTag'],
    lat: 46.234412,
    lng: 20.138107,
  },
  {
    id: 'szentes',
    city: 'Szentes',
    indoor: false,
    minHeadcount: 10,
    optHeadcount: '10–50',
    maxHeadcount: 100,
    extraActivities: ['laserTag', 'bubbleFootball'],
    lat: 46.662945,
    lng: 20.280217,
  },
  {
    id: 'szolnok',
    city: 'Szolnok',
    indoor: true,
    minHeadcount: 10,
    optHeadcount: '20–150',
    maxHeadcount: 300,
    extraActivities: ['laserTag', 'archeryTag', 'waterFootball', 'bouncyCastle'],
    lat: 47.162229,
    lng: 20.186734,
  },
  {
    id: 'kecskemet',
    city: 'Kecskemét',
    indoor: true,
    minHeadcount: 10,
    optHeadcount: '20–100',
    maxHeadcount: 150,
    extraActivities: ['airsoft', 'laserTag', 'archeryTag'],
    lat: 46.887551,
    lng: 19.64628,
  },
  {
    id: 'bekescsaba',
    city: 'Békéscsaba',
    indoor: false,
    minHeadcount: 10,
    optHeadcount: '12–80',
    maxHeadcount: 120,
    extraActivities: ['laserTag', 'bubbleFootball', 'archeryTag'],
    lat: 46.684613,
    lng: 21.194293,
  },
  {
    id: 'oroshaza',
    city: 'Orosháza',
    indoor: false,
    minHeadcount: 10,
    optHeadcount: '12–120',
    maxHeadcount: 150, // Egy átlagos játék csoport technikai maximuma, rendezvényre 1000+ fő
    extraActivities: ['laserTag', 'archeryTag', 'bubbleFootball'],
    lat: 46.564047,
    lng: 20.64386,
  },
];

/** A pályák az oldalaik szövegeivel, az aktuális nyelven. */
@Service()
export class LocationService {
  private translationService = inject(TranslationService);

  /** Az összes pálya abban a sorrendben, ahogy az oldal listázza, követi a nyelvváltást. */
  readonly locations: Signal<PaintballLocation[]> = computed(() => {
    const t = (key: string) => this.translationService.translate(key);
    return VENUES.map((data) => ({
      ...data,
      venue: t(`venues.${data.id}.venue`),
      title: t(`venues.${data.id}.title`),
      metaDesc: t(`venues.${data.id}.metaDesc`),
      address: t(`venues.${data.id}.address`),
      terrainType: t(`venues.${data.id}.terrainType`),
      detailedDescription: t(`venues.${data.id}.description`),
      extraActivities: data.extraActivities.map((key) => t(`activities.${key}.tag`)),
    }));
  });

  /**
   * Visszaadja az összes pályát abban a sorrendben, ahogy az oldal listázza, az aktuális nyelven.
   * Ahol a szövegeknek követniük kell a nyelvváltást, ott a `locations`-t kell használni.
   *
   * @returns A pályák listája.
   */
  getLocations(): PaintballLocation[] {
    return this.locations();
  }

  /**
   * Visszaadja a legkisebb és a legnagyobb csoportot, amit bármelyik pálya fogad.
   *
   * @returns Az összesített minimum és maximum létszám.
   */
  getGroupRange(): { min: number; max: number } {
    return {
      min: Math.min(...VENUES.map((l) => l.minHeadcount)),
      max: Math.max(...VENUES.map((l) => l.maxHeadcount)),
    };
  }

  /**
   * Megkeres egy pályát a route slugja alapján. Reaktív: egy `computed`-ban hívva követi
   * a nyelvváltást.
   *
   * @param id A slug, pl. `szeged-csarnok`.
   * @returns A pálya, vagy undefined egy ismeretlen slugnál.
   */
  getLocationById(id: string): PaintballLocation | undefined {
    return this.locations().find((loc) => loc.id === id);
  }

  /**
   * Megnevezi a pálya fajtáját a feliratokhoz.
   *
   * @param loc A pálya.
   * @returns A `Fedett` fordítási kulcsa beltéri, a `Szabadtéri` kulcsa szabadtéri pályánál.
   */
  static fieldType(loc: { indoor: boolean }): TranslationKey {
    return loc.indoor ? 'common.indoor' : 'common.outdoor';
  }
}
