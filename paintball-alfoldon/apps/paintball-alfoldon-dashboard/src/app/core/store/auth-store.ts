import { PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { withDevtools } from '@angular-architects/ngrx-toolkit';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { Observable, map, tap } from 'rxjs';
import { computed } from '@angular/core';
import { BackendCommunicator } from '../services/backend-communicator';
import { LoginResponse, Session } from '../../features/auth/models/auth';

const STORAGE_KEY = 'pa-admin-session';

type AuthState = {
  session: Session | null;
};

const initialState: AuthState = {
  session: null,
};

/** A dashboard JWT-t tárolja. Az Authorization fejlécben megy, soha nem sütiben. */
export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withDevtools('auth'),
  withComputed((store) => ({
    username: computed(() => store.session()?.username ?? null),
    displayName: computed(() => store.session()?.displayName ?? store.session()?.username ?? null),
    role: computed(() => store.session()?.role ?? null),
    mustChangePassword: computed(() => store.session()?.mustChangePassword ?? false),
  })),
  withProps(() => ({
    backendCommunicator: inject(BackendCommunicator),
    browser: isPlatformBrowser(inject(PLATFORM_ID)),
  })),
  withMethods(({ browser, ...store }) => ({
    saveSession(session: Session) {
      patchState(store, { session });
      if (browser) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    },

    clearSession() {
      patchState(store, { session: null });
      if (browser) localStorage.removeItem(STORAGE_KEY);
    },

    restoreSession() {
      if (!browser) return;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const saved = raw ? (JSON.parse(raw) as Partial<Session>) : null;
        patchState(store, {
          session: saved?.token
            ? ({
                role: 'ADMIN',
                displayName: saved.username,
                mustChangePassword: false,
                ...saved,
              } as Session)
            : null,
        });
      } catch {
        patchState(store, { session: null });
      }
    },
  })),

  withMethods(({ backendCommunicator, ...store }) => ({
    login(username: string, password: string): Observable<Session> {
      return backendCommunicator.login({ username, password }).pipe(
        map((res) => toSession(res, username)),
        tap((session) => store.saveSession(session)),
      );
    },

    setInitialPassword(newPassword: string): Observable<Session> {
      const username = store.username() ?? '';
      return backendCommunicator.setInitialPassword(newPassword).pipe(
        map((res) => toSession(res, username)),
        tap((session) => store.saveSession(session)),
      );
    },

    changePassword(currentPassword: string, newPassword: string): Observable<void> {
      return backendCommunicator.changePassword(currentPassword, newPassword);
    },
  })),
  withHooks({
    onInit(store) {
      store.restoreSession();
    },
  }),
);

function toSession(res: LoginResponse, username: string): Session {
  return {
    token: res.token,
    expiresAt: res.expiresAt,
    username,
    role: res.role,
    displayName: res.displayName,
    mustChangePassword: res.mustChangePassword,
  };
}
