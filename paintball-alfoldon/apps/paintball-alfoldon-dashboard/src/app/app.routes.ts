import { Route } from '@angular/router';
import {
  adminGuard,
  authGuard,
  employeeGuard,
  firstPasswordGuard,
  guestGuard,
} from './core/guards/auth-guard';

export const appRoutes: Route[] = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Bejelentkezés · Paintball Alföldön admin',
    loadComponent: () => import('./features/auth/pages/login/login').then((m) => m.Login),
  },
  {
    path: 'jelszo-beallitasa',
    canActivate: [firstPasswordGuard],
    title: 'Saját jelszó · Paintball Alföldön',
    loadComponent: () =>
      import('./features/auth/pages/first-password/first-password').then((m) => m.FirstPassword),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./core/layout/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        canActivate: [adminGuard],
        title: 'Áttekintés · Paintball Alföldön admin',
        loadComponent: () =>
          import('./features/overview/pages/overview/overview').then((m) => m.Overview),
      },
      {
        path: 'foglalasok',
        canActivate: [adminGuard],
        title: 'Foglalások · Paintball Alföldön admin',
        loadComponent: () =>
          import('./features/bookings/pages/bookings/bookings').then((m) => m.Bookings),
      },
      {
        path: 'foglalasok/:id',
        canActivate: [adminGuard],
        title: 'Foglalás · Paintball Alföldön admin',
        loadComponent: () =>
          import('./features/bookings/pages/bookings/bookings').then((m) => m.Bookings),
      },
      {
        path: 'naptar',
        canActivate: [adminGuard],
        title: 'Naptár · Paintball Alföldön admin',
        loadComponent: () =>
          import('./features/bookings/pages/calendar/calendar').then((m) => m.Calendar),
      },
      {
        path: 'palyak',
        canActivate: [adminGuard],
        title: 'Pályák · Paintball Alföldön admin',
        loadComponent: () => import('./features/venues/pages/venues/venues').then((m) => m.Venues),
      },
      {
        path: 'beosztas',
        canActivate: [adminGuard],
        title: 'Beosztás · Paintball Alföldön admin',
        loadComponent: () =>
          import('./features/schedule/pages/schedule/schedule').then((m) => m.Schedule),
      },
      {
        path: 'alkalmazottak',
        canActivate: [adminGuard],
        title: 'Alkalmazottak · Paintball Alföldön admin',
        loadComponent: () =>
          import('./features/employees/pages/employees/employees').then((m) => m.Employees),
      },
      {
        path: 'eroforrasok',
        canActivate: [adminGuard],
        title: 'Erőforrások · Paintball Alföldön admin',
        loadComponent: () =>
          import('./features/resources/pages/resources/resources').then((m) => m.Resources),
      },
      {
        path: 'sajat-naptar',
        canActivate: [employeeGuard],
        title: 'Naptáram · Paintball Alföldön',
        loadComponent: () =>
          import('./features/me/pages/my-calendar/my-calendar').then((m) => m.MyCalendar),
      },
      {
        path: 'beosztasaim',
        canActivate: [employeeGuard],
        title: 'Beosztásaim · Paintball Alföldön',
        loadComponent: () =>
          import('./features/me/pages/my-assignments/my-assignments').then((m) => m.MyAssignments),
      },
      {
        path: 'tavolleteim',
        canActivate: [employeeGuard],
        title: 'Távolléteim · Paintball Alföldön',
        loadComponent: () =>
          import('./features/me/pages/my-absences/my-absences').then((m) => m.MyAbsences),
      },
      {
        path: 'beallitasok',
        title: 'Beállítások · Paintball Alföldön',
        loadComponent: () =>
          import('./features/auth/pages/settings/settings').then((m) => m.Settings),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
