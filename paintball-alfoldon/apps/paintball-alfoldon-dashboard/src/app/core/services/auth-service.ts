import { Service, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthStore } from '../store/auth-store';
import { Session } from '../../features/auth/models/auth';

/** Az admin és a dolgozó kezdőoldala. */
const ADMIN_HOME = '/';
const EMPLOYEE_HOME = '/beosztasaim';
export const FIRST_PASSWORD_PATH = '/jelszo-beallitasa';

@Service()
export class AuthService {
  private store = inject(AuthStore);
  private router = inject(Router);

  readonly username = computed(() => this.store.username());
  readonly displayName = computed(() => this.store.displayName());
  readonly role = computed(() => this.store.role());
  readonly isAdmin = computed(() => this.store.role() === 'ADMIN');
  readonly mustChangePassword = computed(() => this.store.mustChangePassword());

  /**
   * Visszaadja a tokent, vagy null-t, ha senki nincs bejelentkezve, vagy lejárt a token.
   *
   * @returns A JWT az Authorization fejléchez, vagy null.
   */
  token(): string | null {
    const session = this.store.session();
    if (!session) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      this.store.clearSession();
      return null;
    }
    return session.token;
  }

  /**
   * Megmondja, hogy be van-e jelentkezve valaki egy még nem lejárt tokennel.
   *
   * @returns Igaz, ha van használható session, akkor is, ha még jelszót kell cserélnie.
   */
  isLoggedIn(): boolean {
    return this.token() !== null;
  }

  /**
   * Az oldal, amin a bejelentkezett felhasználó kezd: az első jelszó oldal, az áttekintő vagy a saját naptár.
   *
   * @returns Az útvonal, ahova navigálni kell.
   */
  homePath(): string {
    if (this.mustChangePassword()) return FIRST_PASSWORD_PATH;
    return this.isAdmin() ? ADMIN_HOME : EMPLOYEE_HOME;
  }

  /**
   * Bejelentkeztet egy admint vagy egy dolgozót, és megjegyzi a sessiont a böngészőben.
   *
   * @param username A felhasználónév.
   * @param password A jelszó, vagy első belépéskor az egyszeri jelszó.
   * @returns Egy Observable az új sessionnel.
   */
  login(username: string, password: string): Observable<Session> {
    return this.store.login(username, password);
  }

  /**
   * Első belépéskor lecseréli az egyszeri jelszót, a válasz egy normál session.
   *
   * @param newPassword A felhasználó saját jelszava, legalább 8 karakter.
   * @returns Egy Observable az új sessionnel.
   */
  setInitialPassword(newPassword: string): Observable<Session> {
    return this.store.setInitialPassword(newPassword);
  }

  /**
   * Megváltoztatja a bejelentkezett felhasználó jelszavát.
   *
   * @param currentPassword A mostani jelszó.
   * @param newPassword Az új jelszó, legalább 8 karakter.
   * @returns Egy Observable, ami akkor fejeződik be, amikor a backend elfogadta a cserét.
   */
  changePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.store.changePassword(currentPassword, newPassword);
  }

  /**
   * Elfelejti a sessiont, és megnyitja a login oldalt.
   *
   * @returns void
   */
  logout() {
    this.store.clearSession();
    this.router.navigate(['/login']);
  }
}
