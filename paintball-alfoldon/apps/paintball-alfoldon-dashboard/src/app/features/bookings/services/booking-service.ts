import { Service, computed, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AdminBooking, BookingFilter, BookingStatus } from '../models/booking';
import { BookingStore } from '../store/booking-store';

@Service()
export class BookingService {
  private store = inject(BookingStore);

  readonly bookings = computed(() => this.store.bookings());
  readonly bookingsLoading = computed(() => this.store.bookingsLoading());
  readonly bookingsError = computed(() => this.store.bookingsError());

  readonly pendingBookings = computed(() => this.store.pendingBookings());
  readonly pendingLoading = computed(() => this.store.pendingLoading());
  readonly pendingError = computed(() => this.store.pendingError());
  /** A függő foglalások száma, ez látszik jelvényként az oldalsó menüben. */
  readonly pendingCount = computed(() => this.store.pendingCount());

  /**
   * Betölti a szűrőnek megfelelő foglalásokat. Egy újabb hívás megszakítja a még futót.
   *
   * @param filter Pálya, dátum tartomány és állapot, az üres mezők kimaradnak.
   * @returns void
   */
  loadBookings(filter: BookingFilter) {
    this.store.loadBookings(filter);
  }

  /**
   * Betölti az összes függő foglalást, és frissíti a jelvényt az oldalsó menüben.
   *
   * @returns void
   */
  loadPendingBookings() {
    this.store.loadPendingBookings();
  }

  /**
   * Betölt egy foglalást, akkor is, ha nincs benne a látható listában.
   *
   * @param id A foglalás ID-ja.
   * @returns Egy Observable a foglalással.
   */
  loadBooking(id: number): Observable<AdminBooking> {
    return this.store.loadBooking(id);
  }

  /**
   * Elfogad, elutasít vagy lemond egy foglalást, utána frissíti a listákat és a jelvényt.
   *
   * @param id A foglalás ID-ja.
   * @param status Az új állapot, a backend csak a NEXT_STATUSES lépéseit engedi.
   * @returns Egy Observable a frissített foglalással.
   */
  changeStatus(id: number, status: BookingStatus): Observable<AdminBooking> {
    return this.store.changeStatus(id, status);
  }

  /**
   * Egy máshol módosult foglalást betesz a listákba.
   *
   * @param updated A foglalás, ahogy a backend visszaadta.
   * @returns void
   */
  replaceBooking(updated: AdminBooking) {
    this.store.replaceBooking(updated);
  }
}
