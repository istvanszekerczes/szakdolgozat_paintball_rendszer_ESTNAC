import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import {
  Availability,
  BookingCreated,
  CreateBookingRequest,
  Venue,
} from '../../features/booking/models/booking';

/**
 * Az egyetlen osztály, ami ismeri a backend végpontjait. Minden más fájl ettől kér adatot.
 */
@Service()
export class BackendCommunicator {
  private http = inject(HttpClient);
  /** Fejlesztéskor üres (a dev szerver továbbítja az `/api` hívásokat), és akkor is, ha az API ugyanazon az originen van, mint az oldal. */
  private apiUrl = environment.apiUrl.replace(/\/+$/, '') + '/api';

  //       ---   Pályákkal kapcsolatos hívások   ---

  public loadVenues() {
    return this.http.get<Venue[]>(`${this.apiUrl}/venues`);
  }

  public loadAvailability(venueSlug: string, date: string) {
    return this.http.get<Availability>(
      `${this.apiUrl}/venues/${encodeURIComponent(venueSlug)}/availability`,
      { params: { date } },
    );
  }

  //       ---   Foglalásokkal kapcsolatos hívások   ---

  public createBooking(request: CreateBookingRequest) {
    return this.http.post<BookingCreated>(`${this.apiUrl}/bookings`, request);
  }
}
