import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MeService } from '../../services/me-service';
import { MyGame } from '../../models/my-game';
import { StatusBadge } from '../../../../shared/components/status-badge/status-badge';
import { addDays, fullDate, hm, today } from '../../../../shared/utils/format';

interface WorkDay {
  date: string;
  /** "Ma", "Holnap" vagy null. */
  tag: string | null;
  games: MyGame[];
}

/**
 * Beosztásaim: a dolgozó összes következő játéka listában, naponként, hogy mikor induljon, hova menjen
 * és mikor ér vissza. Ugyanez havi nézetben a Naptáram.
 */
@Component({
  selector: 'app-my-assignments',
  imports: [RouterLink, StatusBadge],
  templateUrl: './my-assignments.html',
  styleUrl: './my-assignments.scss',
})
export class MyAssignments {
  private meService = inject(MeService);

  protected readonly hm = hm;
  protected readonly fullDate = fullDate;

  protected readonly loading = this.meService.upcomingLoading;
  protected readonly error = this.meService.upcomingError;
  protected readonly games = this.meService.upcoming;

  protected readonly days = computed<WorkDay[]>(() => {
    const now = today();
    const tomorrow = addDays(now, 1);
    const days: WorkDay[] = [];
    for (const game of this.games()) {
      let day = days[days.length - 1];
      if (!day || day.date !== game.date) {
        day = {
          date: game.date,
          tag: game.date === now ? 'Ma' : game.date === tomorrow ? 'Holnap' : null,
          games: [],
        };
        days.push(day);
      }
      day.games.push(game);
    }
    return days;
  });

  constructor() {
    this.meService.loadUpcoming();
  }
}
