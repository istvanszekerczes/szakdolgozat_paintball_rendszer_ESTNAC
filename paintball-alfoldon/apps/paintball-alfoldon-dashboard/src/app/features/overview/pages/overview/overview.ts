import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BookingService } from '../../../bookings/services/booking-service';
import { ScheduleService } from '../../../schedule/services/schedule-service';
import { AdminBooking, BookingStatus } from '../../../bookings/models/booking';
import { errorMessage } from '../../../../shared/utils/error-message';
import { fullDate, hm, longDay, relative, today } from '../../../../shared/utils/format';
import { CarTimeline } from '../../../schedule/components/car-timeline/car-timeline';

/** Áttekintés: a mai autók, ami figyelmet igényel, és a beérkezett foglalások, amikről dönteni kell. */
@Component({
  selector: 'app-overview',
  imports: [RouterLink, CarTimeline],
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class Overview implements OnInit {
  private bookingService = inject(BookingService);
  private scheduleService = inject(ScheduleService);

  protected readonly today = today();
  protected readonly todayLabel = fullDate(this.today);
  protected readonly hm = hm;
  protected readonly longDay = longDay;
  protected readonly relative = relative;

  protected readonly loading = computed(
    () =>
      this.bookingService.pendingLoading() ||
      this.scheduleService.alertsLoading() ||
      this.scheduleService.dayScheduleLoading(),
  );
  /** Egy sikertelen döntés, vagy ha az nincs, az első sikertelen betöltés. */
  private readonly decideError = signal<string | null>(null);
  protected readonly error = computed(
    () =>
      this.decideError() ??
      this.bookingService.pendingError() ??
      this.scheduleService.alertsError() ??
      this.scheduleService.dayScheduleError(),
  );
  protected readonly busyId = signal<number | null>(null);

  /** A backend számolja (/api/admin/alerts), a legsúlyosabb elöl. */
  protected readonly alerts = this.scheduleService.alerts;
  /** A mai terv: az autók idővonala. */
  protected readonly schedule = this.scheduleService.daySchedule;

  /** Az összes függő foglalás, a legrégebbi kérés elöl. */
  protected readonly incoming = computed(() =>
    [...this.bookingService.pendingBookings()].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    ),
  );

  ngOnInit(): void {
    this.load();
  }

  /** Betölt mindent, ami az áttekintőn látszik, az "Újra" gomb is ezt használja. */
  protected load(): void {
    this.bookingService.loadPendingBookings();
    this.scheduleService.loadAlerts();
    this.scheduleService.loadDaySchedule(this.today);
  }

  protected decide(booking: AdminBooking, status: BookingStatus): void {
    this.busyId.set(booking.id);
    this.decideError.set(null);
    this.bookingService.changeStatus(booking.id, status).subscribe({
      next: () => {
        this.busyId.set(null);
        this.load();
      },
      error: (err) => {
        this.busyId.set(null);
        this.decideError.set(errorMessage(err));
      },
    });
  }
}
