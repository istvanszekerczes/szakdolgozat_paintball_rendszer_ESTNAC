import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';

/**
 * Guard, ami csak a saját jelszavával bejelentkezett felhasználót engedi be a dashboard oldalaira.
 */
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (!authService.isLoggedIn()) return router.createUrlTree(['/login']);
  return !authService.mustChangePassword() || router.parseUrl(authService.homePath());
};

/**
 * Guard az admin oldalakhoz: a dolgozókat a saját naptárukra küldi.
 */
export const adminGuard: CanActivateFn = () =>
  inject(AuthService).isAdmin() || inject(Router).parseUrl(inject(AuthService).homePath());

/**
 * Guard a dolgozó saját oldalaihoz: az adminokat az áttekintőre küldi.
 */
export const employeeGuard: CanActivateFn = () =>
  inject(AuthService).role() === 'EMPLOYEE' ||
  inject(Router).parseUrl(inject(AuthService).homePath());

/**
 * Guard az első jelszó oldalhoz: csak addig, amíg az egyszeri jelszó van használatban.
 */
export const firstPasswordGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  if (!authService.isLoggedIn()) return inject(Router).createUrlTree(['/login']);
  return authService.mustChangePassword() || inject(Router).parseUrl(authService.homePath());
};

/**
 * Guard, ami a bejelentkezett felhasználót a login oldalról a saját kezdőoldalára küldi.
 */
export const guestGuard: CanActivateFn = () =>
  !inject(AuthService).isLoggedIn() || inject(Router).parseUrl(inject(AuthService).homePath());
