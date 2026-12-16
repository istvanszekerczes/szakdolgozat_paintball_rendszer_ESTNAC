import { Service, computed, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Exclusion } from '../../employees/models/employee';
import { MeStore } from '../store/me-store';

/** A bejelentkezett dolgozó saját oldalai: Naptáram, Beosztásaim és Távolléteim. */
@Service()
export class MeService {
  private store = inject(MeStore);

  readonly games = computed(() => this.store.games());
  readonly gamesLoading = computed(() => this.store.gamesLoading());
  readonly gamesError = computed(() => this.store.gamesError());
  readonly upcoming = computed(() => this.store.upcoming());
  readonly upcomingLoading = computed(() => this.store.upcomingLoading());
  readonly upcomingError = computed(() => this.store.upcomingError());
  readonly exclusions = computed(() => this.store.exclusions());
  readonly exclusionsLoading = computed(() => this.store.exclusionsLoading());
  readonly exclusionsError = computed(() => this.store.exclusionsError());

  /**
   * Betölti a játékokat, amikre a dolgozó két nap között be van osztva.
   *
   * @param from Az első nap, ISO dátumként.
   * @param to Az utolsó nap, ISO dátumként.
   * @returns void
   */
  loadGames(from: string, to: string) {
    this.store.loadGames({ from, to });
  }

  /**
   * Betölti a dolgozó összes következő játékát, mától.
   *
   * @returns void
   */
  loadUpcoming() {
    this.store.loadUpcoming();
  }

  /**
   * Betölti a dolgozó összes távollétét.
   *
   * @returns void
   */
  loadExclusions() {
    this.store.loadExclusions();
  }

  /**
   * Felveszi azokat a napokat, amikor a dolgozó nem tud dolgozni. A múltbeli napokat és azokat, amikor játéka van, elutasítja.
   *
   * @param input Első és utolsó nap, és egy opcionális indok.
   * @returns Egy Observable a mentett távolléttel.
   */
  addExclusion(input: Omit<Exclusion, 'id'>): Observable<Exclusion> {
    return this.store.addExclusion(input);
  }

  /**
   * Visszavon egy még le nem járt távollétet.
   *
   * @param exclusionId A távollét ID-ja.
   * @returns Egy Observable, ami akkor fejeződik be, amikor a távollét törlődött.
   */
  deleteExclusion(exclusionId: number): Observable<void> {
    return this.store.deleteExclusion(exclusionId);
  }
}
