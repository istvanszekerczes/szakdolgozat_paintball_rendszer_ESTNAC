import { inject } from '@angular/core';
import { withDevtools } from '@angular-architects/ngrx-toolkit';
import { tapResponse } from '@ngrx/operators';
import { patchState, signalStore, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { Observable, pipe, switchMap, tap } from 'rxjs';
import { BackendCommunicator } from '../../../core/services/backend-communicator';
import { errorMessage } from '../../../shared/utils/error-message';
import { Exclusion } from '../../employees/models/employee';
import { MyGame } from '../models/my-game';

type MeState = {
  /** A képernyőn lévő hónap játékai. */
  games: MyGame[];
  gamesLoading: boolean;
  gamesError: string | null;
  /** Az összes következő játék, a Beosztásaimhoz. */
  upcoming: MyGame[];
  upcomingLoading: boolean;
  upcomingError: string | null;
  /** A dolgozó összes távolléte, a legújabb elöl. */
  exclusions: Exclusion[];
  exclusionsLoading: boolean;
  exclusionsError: string | null;
};

const initialState: MeState = {
  games: [],
  gamesLoading: false,
  gamesError: null,
  upcoming: [],
  upcomingLoading: false,
  upcomingError: null,
  exclusions: [],
  exclusionsLoading: false,
  exclusionsError: null,
};

const byStartDesc = (a: Exclusion, b: Exclusion) => b.dateFrom.localeCompare(a.dateFrom);

/** A bejelentkezett dolgozó saját játékai és távollétei. */
export const MeStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withDevtools('me'),
  withProps(() => ({
    backendCommunicator: inject(BackendCommunicator),
  })),
  //withMethods a store alap függvényeihez.
  withMethods(({ backendCommunicator, ...store }) => ({
    loadGames: rxMethod<{ from: string; to: string }>(
      pipe(
        tap(() => patchState(store, { gamesLoading: true })),
        switchMap(({ from, to }) =>
          backendCommunicator.loadMyGames(from, to).pipe(
            tapResponse({
              next: (games) => patchState(store, { games, gamesLoading: false, gamesError: null }),
              error: (err) =>
                patchState(store, { gamesLoading: false, gamesError: errorMessage(err) }),
            }),
          ),
        ),
      ),
    ),

    loadUpcoming: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { upcomingLoading: true })),
        switchMap(() =>
          backendCommunicator.loadMyUpcomingGames().pipe(
            tapResponse({
              next: (upcoming) =>
                patchState(store, { upcoming, upcomingLoading: false, upcomingError: null }),
              error: (err) =>
                patchState(store, { upcomingLoading: false, upcomingError: errorMessage(err) }),
            }),
          ),
        ),
      ),
    ),

    loadExclusions: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { exclusionsLoading: true })),
        switchMap(() =>
          backendCommunicator.loadMyExclusions().pipe(
            tapResponse({
              next: (exclusions) =>
                patchState(store, {
                  exclusions,
                  exclusionsLoading: false,
                  exclusionsError: null,
                }),
              error: (err) =>
                patchState(store, { exclusionsLoading: false, exclusionsError: errorMessage(err) }),
            }),
          ),
        ),
      ),
    ),

    addExclusion(input: Omit<Exclusion, 'id'>): Observable<Exclusion> {
      return backendCommunicator.addMyExclusion(input).pipe(
        tap((exclusion) =>
          patchState(store, (state) => ({
            exclusions: [exclusion, ...state.exclusions].sort(byStartDesc),
          })),
        ),
      );
    },

    deleteExclusion(exclusionId: number): Observable<void> {
      return backendCommunicator.deleteMyExclusion(exclusionId).pipe(
        tap(() =>
          patchState(store, (state) => ({
            exclusions: state.exclusions.filter((x) => x.id !== exclusionId),
          })),
        ),
      );
    },
  })),
);
