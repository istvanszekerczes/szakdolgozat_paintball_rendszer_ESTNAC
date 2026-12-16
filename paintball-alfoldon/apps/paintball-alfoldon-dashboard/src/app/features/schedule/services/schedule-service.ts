import { Service, computed, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { BookingService } from '../../bookings/services/booking-service';
import { ScheduleProposal } from '../models/schedule';
import { ScheduleStore } from '../store/schedule-store';

/** Beosztás: a beosztások, a kiszámolt napi terv és az erre épülő figyelmeztetések. */
@Service()
export class ScheduleService {
  private store = inject(ScheduleStore);
  private bookingService = inject(BookingService);

  readonly daySchedule = computed(() => this.store.daySchedule());
  readonly dayScheduleLoading = computed(() => this.store.dayScheduleLoading());
  readonly dayScheduleError = computed(() => this.store.dayScheduleError());

  readonly alerts = computed(() => this.store.alerts());
  readonly alertsLoading = computed(() => this.store.alertsLoading());
  readonly alertsError = computed(() => this.store.alertsError());

  /**
   * Betölti egy dátum napi tervét (autó idővonal és dolgozók).
   *
   * @param date A nap `YYYY-MM-DD` formában.
   * @returns void
   */
  loadDaySchedule(date: string) {
    this.store.loadDaySchedule(date);
  }

  readonly proposal = computed(() => this.store.proposal());
  readonly proposalLoading = computed(() => this.store.proposalLoading());
  readonly proposalError = computed(() => this.store.proposalError());

  /**
   * Betölti az app által javasolt autót és dolgozókat egy dátum minden játékához.
   *
   * @param date A nap `YYYY-MM-DD` formában.
   * @returns void
   */
  loadProposal(date: string) {
    this.store.loadProposal(date);
  }

  /**
   * Elmenti a javaslat megváltozott beosztásait (mindet vagy egyiket sem), utána újratölti a napot.
   *
   * @param proposal A javaslat, amit az admin elfogadott.
   * @returns Egy Observable, ami akkor fejeződik be, amikor a beosztások elmentődtek.
   */
  applyProposal(proposal: ScheduleProposal): Observable<void> {
    return this.store.applyProposal(proposal).pipe(
      tap(() => {
        this.bookingService.loadBookings({
          from: proposal.date,
          to: proposal.date,
          status: 'ACCEPTED',
        });
        this.store.refreshDaySchedule(proposal.date);
        this.store.loadProposal(proposal.date);
      }),
    );
  }

  /**
   * Betölti a figyelmeztetéseket, amiket a backend a következő napokra számolt.
   *
   * @returns void
   */
  loadAlerts() {
    this.store.loadAlerts();
  }

  readonly runs = computed(() => this.store.runs());
  readonly runsLoading = computed(() => this.store.runsLoading());
  readonly runsError = computed(() => this.store.runsError());

  /**
   * Betölti a játékos napokat két dátum között, mindegyiket szétosztva az aznap dolgozó autók között.
   *
   * @param from Az első nap `YYYY-MM-DD` formában.
   * @param to Az utolsó nap `YYYY-MM-DD` formában.
   * @returns void
   */
  loadRuns(from: string, to: string) {
    this.store.loadRuns({ from, to });
  }

  /**
   * Egy dolgozót beoszt egy autó aznapi összes játékára (vagy törli), utána újratölti, ahol ez látszik.
   *
   * @param date A nap `YYYY-MM-DD` formában.
   * @param carId Az autó, aminek a napját beosztjuk.
   * @param employeeId A dolgozó, vagy null a törléshez.
   * @param range A lista napjai, utána ezeket tölti újra.
   * @returns Egy Observable, ami akkor fejeződik be, amikor a beosztás elmentődött.
   */
  assignRun(
    date: string,
    carId: number,
    employeeId: number | null,
    range: { from: string; to: string },
  ): Observable<void> {
    return this.store.assignRun(date, carId, employeeId).pipe(
      tap(() => {
        this.store.loadRuns(range);
        if (this.store.daySchedule()?.date === date) this.store.refreshDaySchedule(date);
        if (this.store.proposal()?.date === date) this.store.loadProposal(date);
        this.store.loadAlerts();
      }),
    );
  }
}
