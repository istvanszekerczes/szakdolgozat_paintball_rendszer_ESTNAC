import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { MeService } from '../../services/me-service';
import { MyGame } from '../../models/my-game';
import { Exclusion } from '../../../employees/models/employee';
import { errorMessage } from '../../../../shared/utils/error-message';
import {
  addDays,
  fullDate,
  hm,
  isoDate,
  longDay,
  parseDate,
  today,
} from '../../../../shared/utils/format';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { AuthService } from '../../../../core/services/auth-service';

interface DayCell {
  date: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  games: MyGame[];
  absence: Exclusion | null;
}

const WEEKDAYS = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];

/**
 * Naptáram: a dolgozó hónapja a játékaival és a távolléteivel. Egy napot kiválasztva látszanak a játékai részletesen,
 * egy mai vagy későbbi szabad napot a dolgozó megjelölhet "nem érek rá"-ként (vagy visszavonhatja). A hónap
 * az URL-ben van (?honap=2026-11).
 */
@Component({
  selector: 'app-my-calendar',
  imports: [StatusBadge],
  templateUrl: './my-calendar.html',
  styleUrl: './my-calendar.scss',
})
export class MyCalendar {
  private meService = inject(MeService);
  private router = inject(Router);
  protected authService = inject(AuthService);

  readonly honap = input<string>();

  protected readonly hm = hm;
  protected readonly fullDate = fullDate;
  protected readonly longDay = longDay;
  protected readonly weekdays = WEEKDAYS;

  protected readonly games = this.meService.games;
  protected readonly loading = this.meService.gamesLoading;
  private readonly actionError = signal<string | null>(null);
  protected readonly error = computed(
    () => this.actionError() ?? this.meService.gamesError() ?? this.meService.exclusionsError(),
  );

  /** A képernyőn lévő hónap első napja. */
  protected readonly month = computed(() =>
    /^\d{4}-\d{2}$/.test(this.honap() ?? '') ? `${this.honap()}-01` : today().slice(0, 8) + '01',
  );
  protected readonly title = computed(() =>
    new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'long' }).format(
      parseDate(this.month()),
    ),
  );

  protected readonly selected = signal(today());
  protected readonly reason = signal('');
  protected readonly busy = signal(false);

  /** Hétfővel kezdődő hetek, amik lefedik a hónapot, a szomszéd hónapok napjai szürkén. */
  protected readonly cells = computed<DayCell[]>(() => {
    const first = this.month();
    const start = addDays(first, -((parseDate(first).getDay() + 6) % 7));
    const lastOfMonth = isoDate(
      new Date(parseDate(first).getFullYear(), parseDate(first).getMonth() + 1, 0),
    );
    const end = addDays(lastOfMonth, (7 - parseDate(lastOfMonth).getDay()) % 7);
    const now = today();
    const cells: DayCell[] = [];
    for (let date = start; date <= end; date = addDays(date, 1)) {
      cells.push({
        date,
        day: Number(date.slice(8)),
        inMonth: date.slice(0, 7) === first.slice(0, 7),
        isToday: date === now,
        isPast: date < now,
        games: this.games().filter((g) => g.date === date),
        absence: this.absenceOn(date),
      });
    }
    return cells;
  });

  protected readonly day = computed(
    () => this.cells().find((c) => c.date === this.selected()) ?? this.cellFor(this.selected()),
  );

  protected readonly monthGames = computed(() =>
    this.games().filter((g) => g.date.slice(0, 7) === this.month().slice(0, 7)),
  );

  constructor() {
    this.meService.loadExclusions();
    effect(() => {
      const first = this.month();
      untracked(() => {
        const cells = this.cells();
        this.meService.loadGames(cells[0].date, cells[cells.length - 1].date);
        if (this.selected().slice(0, 7) !== first.slice(0, 7)) {
          this.selected.set(first.slice(0, 7) === today().slice(0, 7) ? today() : first);
        }
      });
    });
  }

  protected go(step: number): void {
    const d = parseDate(this.month());
    const next = isoDate(new Date(d.getFullYear(), d.getMonth() + step, 1)).slice(0, 7);
    this.router.navigate(['/sajat-naptar'], {
      queryParams: { honap: next === today().slice(0, 7) ? null : next },
    });
  }

  protected goToday(): void {
    this.router.navigate(['/sajat-naptar']);
    this.selected.set(today());
  }

  protected select(cell: DayCell): void {
    this.actionError.set(null);
    this.reason.set('');
    if (!cell.inMonth) {
      this.router.navigate(['/sajat-naptar'], {
        queryParams: {
          honap: cell.date.slice(0, 7) === today().slice(0, 7) ? null : cell.date.slice(0, 7),
        },
      });
    }
    this.selected.set(cell.date);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  /** "Nem érek rá": egynapos távollét a kiválasztott napon. */
  protected markAway(): void {
    const date = this.selected();
    this.busy.set(true);
    this.actionError.set(null);
    this.meService
      .addExclusion({ dateFrom: date, dateTo: date, reason: this.reason().trim() || null })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.reason.set('');
        },
        error: (err) => {
          this.busy.set(false);
          this.actionError.set(errorMessage(err));
        },
      });
  }

  /** Visszavonja az egész távollétet, amihez a kiválasztott nap tartozik. */
  protected withdraw(absence: Exclusion): void {
    if (
      absence.dateFrom !== absence.dateTo &&
      !confirm(
        `Ez a távollét ${longDay(absence.dateFrom)} – ${longDay(absence.dateTo)} tart, az egész törlődik. Folytatod?`,
      )
    )
      return;
    this.busy.set(true);
    this.actionError.set(null);
    this.meService.deleteExclusion(absence.id).subscribe({
      next: () => this.busy.set(false),
      error: (err) => {
        this.busy.set(false);
        this.actionError.set(errorMessage(err));
      },
    });
  }

  private absenceOn(date: string): Exclusion | null {
    return this.meService.exclusions().find((x) => x.dateFrom <= date && x.dateTo >= date) ?? null;
  }

  private cellFor(date: string): DayCell {
    return {
      date,
      day: Number(date.slice(8)),
      inMonth: true,
      isToday: date === today(),
      isPast: date < today(),
      games: this.games().filter((g) => g.date === date),
      absence: this.absenceOn(date),
    };
  }
}
