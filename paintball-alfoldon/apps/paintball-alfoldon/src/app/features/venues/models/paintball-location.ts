/** Egy pálya extra programjai, a nevük a nyelvi fájlokban van (`activities.<key>`). */
export type ActivityKey =
  'airsoft' | 'laserTag' | 'archeryTag' | 'bubbleFootball' | 'waterFootball' | 'bouncyCastle';

/**
 * Egy paintball pálya, ahogy az oldal mutatja: route slug, az oldal szövegei (az aktuális
 * nyelven) és a helye a térképen.
 */
export interface PaintballLocation {
  /** Route slug, pl. `szeged-csarnok`. */
  id: string;
  /** A város, amihez a pálya tartozik, mindenhol ez a fő felirat. */
  city: string;
  /** Rövid pálya név, ami megkülönbözteti a több pályás városokat. */
  venue: string;
  /** Fedett (beltéri) vagy szabadtéri pálya. */
  indoor: boolean;
  title: string;
  metaDesc: string;
  address: string;
  terrainType: string;
  detailedDescription: string;
  minHeadcount: number;
  optHeadcount: string;
  maxHeadcount: number;
  /** Az extra programok nevei, az aktuális nyelven. */
  extraActivities: string[];
  lat: number;
  lng: number;
}
