import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ScheduleService } from '../../services/schedule-service';
import { addDays, fullDate, today } from '../../../../shared/utils/format';
import { CarTimeline } from '../../components/car-timeline/car-timeline';
import { StaffToday } from '../../components/staff-today/staff-today';
import { ProposalPanel } from '../../components/proposal-panel/proposal-panel';
import { DayRunsList } from '../../components/day-runs/day-runs';

/**
 * Beosztás: a következő napok naponként és autónként csoportosítva, autónként és naponként egy dolgozóval, alattuk
 * a kiválasztott nap autó idővonala, a javasolt sofőrök és hogy ki dolgozik.
 */
@Component({
  selector: 'app-schedule',
  imports: [CarTimeline, StaffToday, ProposalPanel, DayRunsList],
  templateUrl: './schedule.html',
  styleUrl: './schedule.scss',
})
export class Schedule {
  private scheduleService = inject(ScheduleService);
  private router = inject(Router);

  readonly datum = input<string>();

  protected readonly todayIso = today();
  protected readonly date = computed(() =>
    /^\d{4}-\d{2}-\d{2}$/.test(this.datum() ?? '') ? this.datum()! : today(),
  );
  protected readonly title = computed(() => fullDate(this.date()));

  protected readonly schedule = this.scheduleService.daySchedule;
  protected readonly error = this.scheduleService.dayScheduleError;

  constructor() {
    effect(() => {
      const date = this.date();
      untracked(() => this.scheduleService.loadDaySchedule(date));
    });
  }

  protected go(days: number): void {
    this.setDate(addDays(this.date(), days));
  }

  protected pick(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value) this.setDate(input.value);
    // Ha kiürítik a mezőt, nincs kiválasztott nap, így megint az aktuálisat mutatja.
    else input.value = this.date();
  }

  protected setDate(date: string): void {
    this.router.navigate(['/beosztas'], { queryParams: { datum: date === today() ? null : date } });
  }
}
