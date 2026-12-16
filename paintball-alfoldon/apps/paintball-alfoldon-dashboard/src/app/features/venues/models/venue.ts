/** Pályák és pályazárolások a dashboardon (lásd AdminVenueController.java). */
export interface AdminVenue {
  id: number;
  slug: string;
  city: string;
  name: string;
  indoor: boolean;
  address: string;
  minHeadcount: number;
  maxHeadcount: number;
  active: boolean;
  travelMinutes: number;
  setupMinutes: number;
  teardownMinutes: number;
}

export interface VenueBlock {
  id: number;
  /** Helyi dátum és idő, pl. 2026-11-10T09:00:00 */
  startsAt: string;
  endsAt: string;
  reason: string | null;
}

/** Egy pálya azon része, amit a dashboardon lehet módosítani. */
export type VenueSettings = Pick<
  AdminVenue,
  'active' | 'travelMinutes' | 'setupMinutes' | 'teardownMinutes'
>;
