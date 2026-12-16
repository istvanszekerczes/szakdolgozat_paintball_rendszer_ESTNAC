import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { SKIPS_AUTH } from '../interceptors/skips-auth';
import { LoginResponse } from '../../features/auth/models/auth';
import { AdminBooking, BookingFilter, BookingStatus } from '../../features/bookings/models/booking';
import {
  Employee,
  EmployeeInput,
  Exclusion,
  NewLogin,
} from '../../features/employees/models/employee';
import { MyGame } from '../../features/me/models/my-game';
import { Car, CarInput } from '../../features/resources/models/car';
import {
  Alert,
  DayRuns,
  DaySchedule,
  ScheduleProposal,
} from '../../features/schedule/models/schedule';
import { AdminVenue, VenueBlock, VenueSettings } from '../../features/venues/models/venue';

/** A backend alap URL-je, buildeléskor az API_URL-ből (scripts/set-env.mjs). Helyben http://localhost:8080. */
const API_URL = environment.apiUrl;

/**
 * Az egyetlen osztály, ami ismeri a backend végpontjait. A storeok és a service-ek ettől kérnek adatot.
 */
@Service()
export class BackendCommunicator {
  private http = inject(HttpClient);
  private apiUrl = `${API_URL}/api/admin`;

  //       ---   Bejelentkezéssel kapcsolatos hívások   ---

  public login(credentials: { username: string; password: string }) {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, credentials, {
      context: new HttpContext().set(SKIPS_AUTH, true),
    });
  }

  public changePassword(currentPassword: string, newPassword: string) {
    return this.http.post<void>(`${this.apiUrl}/auth/password`, { currentPassword, newPassword });
  }

  /** Első belépés: lecseréli az egyszeri jelszót, és normál sessiont ad vissza. */
  public setInitialPassword(newPassword: string) {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/initial-password`, { newPassword });
  }

  //       ---   Foglalásokkal kapcsolatos hívások   ---

  public loadBookings(filter: BookingFilter = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value) params = params.set(key, value);
    }
    return this.http.get<AdminBooking[]>(`${this.apiUrl}/bookings`, { params });
  }

  public loadBooking(id: number) {
    return this.http.get<AdminBooking>(`${this.apiUrl}/bookings/${id}`);
  }

  public changeBookingStatus(id: number, status: BookingStatus) {
    return this.http.patch<AdminBooking>(`${this.apiUrl}/bookings/${id}/status`, { status });
  }

  //       ---   Beosztással kapcsolatos hívások   ---

  public loadDaySchedule(date: string) {
    return this.http.get<DaySchedule>(`${this.apiUrl}/schedule`, { params: { date } });
  }

  /** A játékos napok két dátum között, mindegyik szétosztva az aznap dolgozó autók között. */
  public loadRuns(from: string, to: string) {
    return this.http.get<DayRuns[]>(`${this.apiUrl}/schedule/runs`, { params: { from, to } });
  }

  /** Egy dolgozó egy autó aznapi összes játékára, null-lal törli. 409, ha távol van, vagy másik autóban van. */
  public assignRun(date: string, carId: number, employeeId: number | null) {
    return this.http.put<void>(`${this.apiUrl}/schedule/runs`, { date, carId, employeeId });
  }

  public loadProposal(date: string) {
    return this.http.get<ScheduleProposal>(`${this.apiUrl}/schedule/proposal`, {
      params: { date },
    });
  }

  /** Elmenti a javaslat összes beosztását, vagy egyiket sem, ha valamelyiket elutasítja (409). */
  public applyProposal(items: { bookingId: number; employeeIds: number[] }[]) {
    return this.http.post<void>(`${this.apiUrl}/schedule/proposal/apply`, items);
  }

  public loadAlerts() {
    return this.http.get<Alert[]>(`${this.apiUrl}/alerts`);
  }

  //       ---   Dolgozókkal kapcsolatos hívások   ---

  public loadEmployees() {
    return this.http.get<Employee[]>(`${this.apiUrl}/employees`);
  }

  public createEmployee(input: EmployeeInput) {
    return this.http.post<Employee>(`${this.apiUrl}/employees`, input);
  }

  public updateEmployee(id: number, input: EmployeeInput) {
    return this.http.put<Employee>(`${this.apiUrl}/employees/${id}`, input);
  }

  /** Leveszi a dolgozót a következő játékokról és törli a belépését, ha vannak régi játékai, csak elrejti. */
  public deleteEmployee(employeeId: number) {
    return this.http.delete<void>(`${this.apiUrl}/employees/${employeeId}`);
  }

  /** Létrehozza a dolgozó belépését, az egyszeri jelszó csak ebben a válaszban van benne. */
  public createLogin(employeeId: number) {
    return this.http.post<NewLogin>(`${this.apiUrl}/employees/${employeeId}/login`, null);
  }

  public loadExclusions(employeeId: number) {
    return this.http.get<Exclusion[]>(`${this.apiUrl}/employees/${employeeId}/exclusions`);
  }

  public addExclusion(employeeId: number, input: Omit<Exclusion, 'id'>) {
    return this.http.post<Exclusion>(`${this.apiUrl}/employees/${employeeId}/exclusions`, input);
  }

  public deleteExclusion(employeeId: number, exclusionId: number) {
    return this.http.delete<void>(
      `${this.apiUrl}/employees/${employeeId}/exclusions/${exclusionId}`,
    );
  }

  //       ---   A bejelentkezett dolgozó saját oldalai   ---

  public loadMyGames(from: string, to: string) {
    return this.http.get<MyGame[]>(`${this.apiUrl}/me/games`, { params: { from, to } });
  }

  /** A dolgozó összes következő játéka (Beosztásaim). */
  public loadMyUpcomingGames() {
    return this.http.get<MyGame[]>(`${this.apiUrl}/me/games/upcoming`);
  }

  public loadMyExclusions() {
    return this.http.get<Exclusion[]>(`${this.apiUrl}/me/exclusions`);
  }

  /** 422 egy üzenettel múltbeli napokra, és olyan napokra, amikor a dolgozó már be van osztva. */
  public addMyExclusion(input: Omit<Exclusion, 'id'>) {
    return this.http.post<Exclusion>(`${this.apiUrl}/me/exclusions`, input);
  }

  public deleteMyExclusion(exclusionId: number) {
    return this.http.delete<void>(`${this.apiUrl}/me/exclusions/${exclusionId}`);
  }

  //       ---   Autókkal kapcsolatos hívások   ---

  public loadCars() {
    return this.http.get<Car[]>(`${this.apiUrl}/cars`);
  }

  public createCar(input: CarInput) {
    return this.http.post<Car>(`${this.apiUrl}/cars`, input);
  }

  public updateCar(id: number, input: CarInput) {
    return this.http.put<Car>(`${this.apiUrl}/cars/${id}`, input);
  }

  //       ---   Pályákkal kapcsolatos hívások   ---

  public loadVenues() {
    return this.http.get<AdminVenue[]>(`${this.apiUrl}/venues`);
  }

  public updateVenue(id: number, settings: VenueSettings) {
    return this.http.put<AdminVenue>(`${this.apiUrl}/venues/${id}`, settings);
  }

  public loadVenueBlocks(venueId: number) {
    return this.http.get<VenueBlock[]>(`${this.apiUrl}/venues/${venueId}/blocks`);
  }

  public addVenueBlock(venueId: number, block: Omit<VenueBlock, 'id'>) {
    return this.http.post<VenueBlock>(`${this.apiUrl}/venues/${venueId}/blocks`, block);
  }

  public deleteVenueBlock(venueId: number, blockId: number) {
    return this.http.delete<void>(`${this.apiUrl}/venues/${venueId}/blocks/${blockId}`);
  }
}
