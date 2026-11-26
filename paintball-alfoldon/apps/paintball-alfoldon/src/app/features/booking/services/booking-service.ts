import { Service, Signal, computed, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateBookingRequest, BookingCreated } from '../models/booking';
import { AvailabilityQuery, BookingStore } from '../store/booking-store';

/**
 * A foglalás varázsló belépési pontja a foglalási állapothoz. A komponensek ezt a service-t használják, soha
 * nem közvetlenül a storet vagy a backendet.
 */
@Service()
export class BookingService {
  private store = inject(BookingStore);

  readonly venues = computed(() => this.store.venues());
  readonly venuesLoading = computed(() => this.store.venuesLoading());
  readonly venuesError = computed(() => this.store.venuesError());

  readonly availability = computed(() => this.store.availability());
  readonly availabilityLoading = computed(() => this.store.availabilityLoading());
  readonly availabilityError = computed(() => this.store.availabilityError());

  readonly sending = computed(() => this.store.sending());
  readonly created = computed(() => this.store.created());

  /**
   * Betölti a foglalható pályák listáját.
   *
   * @returns void
   */
  loadVenues() {
    this.store.loadVenues();
  }

  /**
   * Szinkronban tartja a szabad idősávokat a kiválasztott pályával és nappal. Amíg valamelyik
   * üres, nem kér le semmit. Injection contextben kell hívni (egy komponens konstruktorában),
   * így a feliratkozás a komponenssel együtt ér véget.
   *
   * @param query A pálya slugja és a `YYYY-MM-DD` dátum, amire az idősávokat be kell tölteni.
   * @returns void
   */
  watchAvailability(query: Signal<AvailabilityQuery>) {
    this.store.loadAvailability(query);
  }

  /**
   * Újra betölti a szabad idősávokat a már kiválasztott pályára és napra.
   *
   * @returns void
   */
  reloadAvailability() {
    this.store.loadAvailability({ ...this.store.availabilityQuery() });
  }

  /**
   * Elküld egy foglalást a backendnek, és megjegyzi a választ.
   *
   * @param request A foglalás, ahogy a backend `CreateBookingRequest`-je várja.
   * @returns Egy Observable a létrehozott (függő) foglalással.
   */
  createBooking(request: CreateBookingRequest): Observable<BookingCreated> {
    return this.store.createBooking(request);
  }

  /**
   * Elfelejti az utoljára létrehozott foglalást, hogy a varázslót elölről lehessen kezdeni.
   *
   * @returns void
   */
  clearCreated() {
    this.store.clearCreated();
  }
}
