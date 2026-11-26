import { inject } from '@angular/core';
import { withDevtools } from '@angular-architects/ngrx-toolkit';
import { tapResponse } from '@ngrx/operators';
import { patchState, signalStore, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { Observable, pipe, switchMap, tap } from 'rxjs';
import { BackendCommunicator } from '../../../core/services/backend-communicator';
import { errorMessage } from '../../../shared/utils/error-message';
import { AdminBooking, BookingFilter, BookingStatus } from '../models/booking';

type BookingState = {
  /** A látható oldal foglalásai (lista szűrő, naptár tartomány vagy beosztás nap). */
  bookings: AdminBooking[];
  bookingsLoading: boolean;
  bookingsError: string | null;
  /** Az összes függő foglalás, az áttekintőhöz és az oldalsó menü jelvényéhez. */
  pendingBookings: AdminBooking[];
  pendingLoading: boolean;
  pendingError: string | null;
  pendingCount: number | null;
};

const initialState: BookingState = {
  bookings: [],
  bookingsLoading: false,
  bookingsError: null,
  pendingBookings: [],
  pendingLoading: false,
  pendingError: null,
  pendingCount: null,
};

const replaceIn = (list: AdminBooking[], updated: AdminBooking) =>
  list.map((b) => (b.id === updated.id ? updated : b));

export const BookingStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withDevtools('bookings'),
  withProps(() => ({
    backendCommunicator: inject(BackendCommunicator),
  })),
  //withMethods a store alap függvényeihez.
  withMethods(({ backendCommunicator, ...store }) => ({
    loadBookings: rxMethod<BookingFilter>(
      pipe(
        // Először kiürítjük: a listában még egy másik oldal foglalásai lehetnek (más szűrő vagy tartomány).
        tap(() => patchState(store, { bookings: [], bookingsLoading: true, bookingsError: null })),
        switchMap((filter) =>
          backendCommunicator.loadBookings(filter).pipe(
            tapResponse({
              next: (bookings) => patchState(store, { bookings, bookingsLoading: false }),
              error: (err) =>
                patchState(store, { bookingsLoading: false, bookingsError: errorMessage(err) }),
            }),
          ),
        ),
      ),
    ),

    loadPendingBookings: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { pendingLoading: true, pendingError: null })),
        switchMap(() =>
          backendCommunicator.loadBookings({ status: 'PENDING' }).pipe(
            tapResponse({
              next: (pendingBookings) =>
                patchState(store, {
                  pendingBookings,
                  pendingCount: pendingBookings.length,
                  pendingLoading: false,
                }),
              error: (err) =>
                patchState(store, {
                  pendingCount: null,
                  pendingLoading: false,
                  pendingError: errorMessage(err),
                }),
            }),
          ),
        ),
      ),
    ),

    /** Egy máshol (oldalpanel, beosztás) módosult foglalást betesz a listákba. */
    replaceBooking(updated: AdminBooking) {
      patchState(store, (state) => ({
        bookings: replaceIn(state.bookings, updated),
        pendingBookings: replaceIn(state.pendingBookings, updated),
      }));
    },

    loadBooking(id: number): Observable<AdminBooking> {
      return backendCommunicator.loadBooking(id);
    },
  })),

  //withMethods azokhoz a függvényekhez, amik a store többi függvényét használják.
  withMethods(({ backendCommunicator, ...store }) => ({
    changeStatus(id: number, status: BookingStatus): Observable<AdminBooking> {
      return backendCommunicator.changeBookingStatus(id, status).pipe(
        tap((updated) => {
          store.replaceBooking(updated);
          store.loadPendingBookings();
        }),
      );
    },
  })),
);
