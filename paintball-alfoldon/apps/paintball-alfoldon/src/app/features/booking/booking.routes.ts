import { Routes } from '@angular/router';

/** `/foglalas`, a `?palya=<slug>` előre kiválaszt egy pályát a varázslóban. */
export const BOOKING_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/booking-page/booking-page').then((m) => m.BookingPage),
  },
];
