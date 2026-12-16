import { Service, computed, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminVenue, VenueBlock, VenueSettings } from '../models/venue';
import { VenueStore } from '../store/venue-store';

/** Pályák: aktív kapcsoló, utazási / felállítási / elpakolási percek és zárolások. */
@Service()
export class VenueService {
  private store = inject(VenueStore);

  readonly venues = computed(() => this.store.venues());
  readonly venuesLoading = computed(() => this.store.venuesLoading());
  readonly venuesError = computed(() => this.store.venuesError());
  readonly blocks = computed(() => this.store.blocks());
  readonly blocksError = computed(() => this.store.blocksError());

  /**
   * Betölti az összes pályát a dashboard beállításaival.
   *
   * @returns void
   */
  loadVenues() {
    this.store.loadVenues();
  }

  /**
   * Elmenti egy pálya beállításait.
   *
   * @param id A pálya ID-ja.
   * @param settings Aktív jelző és az utazási, felállítási és elpakolási percek.
   * @returns Egy Observable a frissített pályával.
   */
  updateVenue(id: number, settings: VenueSettings): Observable<AdminVenue> {
    return this.store.updateVenue(id, settings);
  }

  /**
   * Betölti egy pálya zárolásait (lezárt időszakait).
   *
   * @param venueId A pálya ID-ja.
   * @returns void
   */
  loadBlocks(venueId: number) {
    this.store.loadBlocks(venueId);
  }

  /**
   * Felvesz egy zárolást: ebben az időszakban senki nem foglalhatja a pályát.
   *
   * @param venueId A pálya ID-ja.
   * @param block Kezdet, vég és egy opcionális indok.
   * @returns Egy Observable a mentett zárolással.
   */
  addBlock(venueId: number, block: Omit<VenueBlock, 'id'>): Observable<VenueBlock> {
    return this.store.addBlock(venueId, block);
  }

  /**
   * Töröl egy zárolást.
   *
   * @param venueId A pálya ID-ja.
   * @param blockId A zárolás ID-ja.
   * @returns Egy Observable, ami akkor fejeződik be, amikor a zárolás törlődött.
   */
  deleteBlock(venueId: number, blockId: number): Observable<void> {
    return this.store.deleteBlock(venueId, blockId);
  }
}
