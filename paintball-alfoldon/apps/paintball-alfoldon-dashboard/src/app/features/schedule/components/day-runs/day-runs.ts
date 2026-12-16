import { Component, effect, inject, input, output, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ScheduleService } from '../../services/schedule-service';
import { DayRuns, Run } from '../../models/schedule';
import { errorMessage } from '../../../../shared/utils/error-message';
import { addDays, fullDate, hm } from '../../../../shared/utils/format';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';

/** Hány napot mutat a lista a kiválasztottól kezdve. */
const DAYS_SHOWN = 14;

/**
 * Napi beosztás: a játékos napok a {@link from} naptól, mindegyik szétosztva az aznap dolgozó autók között. Egy autó
 * egész napját egy dolgozó viszi, így autónként és naponként egy választás van, csak a szabad dolgozókkal.
 */
@Component({
  selector: 'app-day-runs',
  imports: [RouterLink, StatusBadge],
  templateUrl: './day-runs.html',
  styleUrl: './day-runs.scss',
})
export class DayRunsList {
  private scheduleService = inject(ScheduleService);

  /** A lista első napja. */
  readonly from = input.required<string>();
  /** Egy nap fejlécére kattintottak: annak a napnak az idővonala látszik fent. */
  readonly pickDay = output<string>();

  protected readonly hm = hm;
  protected readonly fullDate = fullDate;
  protected readonly daysShown = DAYS_SHOWN;

  protected readonly days = this.scheduleService.runs;
  protected readonly loading = this.scheduleService.runsLoading;
  protected readonly loadError = this.scheduleService.runsError;
  /** A kör, ami éppen mentődik, "date|carId" formában. */
  protected readonly saving = signal<string | null>(null);
  protected readonly saveError = signal<{ key: string; message: string } | null>(null);

  constructor() {
    effect(() => {
      const range = this.range();
      untracked(() => this.scheduleService.loadRuns(range.from, range.to));
    });
  }

  protected key(day: DayRuns, run: Run): string {
    return `${day.date}|${run.carId}`;
  }

  /** A beosztott dolgozó a szabadok között is benne van (false, ha kiderült, hogy távol van). */
  protected isCandidate(run: Run): boolean {
    return run.candidates.some((c) => c.id === run.worker?.id);
  }

  protected unassigned(day: DayRuns): number {
    return day.runs.filter((r) => !r.worker).length;
  }

  protected choose(day: DayRuns, run: Run, event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const employeeId = value ? Number(value) : null;
    const key = this.key(day, run);
    this.saving.set(key);
    this.saveError.set(null);
    this.scheduleService.assignRun(day.date, run.carId, employeeId, this.range()).subscribe({
      next: () => this.saving.set(null),
      error: (err) => {
        this.saving.set(null);
        this.saveError.set({ key, message: errorMessage(err) });
        // A selectet visszaállítjuk arra, ami el van mentve.
        (event.target as HTMLSelectElement).value = run.worker ? String(run.worker.id) : '';
      },
    });
  }

  private range(): { from: string; to: string } {
    return { from: this.from(), to: addDays(this.from(), DAYS_SHOWN - 1) };
  }
}
