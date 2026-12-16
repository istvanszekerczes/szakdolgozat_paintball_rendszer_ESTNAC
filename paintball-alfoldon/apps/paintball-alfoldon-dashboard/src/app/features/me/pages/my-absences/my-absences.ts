import { Component, computed, inject, signal } from '@angular/core';
import { MeService } from '../../services/me-service';
import { Exclusion } from '../../../employees/models/employee';
import { errorMessage } from '../../../../shared/utils/error-message';
import { longDay, today } from '../../../../shared/utils/format';

/**
 * Távolléteim: a dolgozó megadja azokat a napokat, amikor nem tud dolgozni (szabadság, vizsga, nem ér rá), és
 * visszavonhatja azokat, amik még nem jártak le. Az admin ugyanezeket a távolléteket látja az Alkalmazottaknál és a beosztásban.
 */
@Component({
  selector: 'app-my-absences',
  templateUrl: './my-absences.html',
  styleUrl: './my-absences.scss',
})
export class MyAbsences {
  private meService = inject(MeService);

  protected readonly longDay = longDay;
  protected readonly today = today();

  protected readonly loading = this.meService.exclusionsLoading;
  protected readonly upcoming = computed(() =>
    this.meService
      .exclusions()
      .filter((x) => x.dateTo >= this.today)
      .sort((a, b) => a.dateFrom.localeCompare(b.dateFrom)),
  );
  protected readonly past = computed(() =>
    this.meService.exclusions().filter((x) => x.dateTo < this.today),
  );

  protected readonly form = signal({ dateFrom: '', dateTo: '', reason: '' });
  protected readonly busy = signal(false);
  private readonly actionError = signal<string | null>(null);
  protected readonly error = computed(() => this.actionError() ?? this.meService.exclusionsError());
  protected readonly saved = signal(false);

  constructor() {
    this.meService.loadExclusions();
  }

  protected set(key: 'dateFrom' | 'dateTo' | 'reason', event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.saved.set(false);
    this.form.update((f) => ({
      ...f,
      [key]: value,
      // Az egynapos távollét a gyakori eset: a vége legyen ugyanaz, mint a kezdete.
      ...(key === 'dateFrom' && (!f.dateTo || f.dateTo < value) ? { dateTo: value } : {}),
    }));
  }

  protected add(event: Event): void {
    event.preventDefault();
    const f = this.form();
    if (!f.dateFrom || !f.dateTo) {
      this.actionError.set('Add meg az első és az utolsó napot.');
      return;
    }
    this.busy.set(true);
    this.actionError.set(null);
    this.meService
      .addExclusion({ dateFrom: f.dateFrom, dateTo: f.dateTo, reason: f.reason.trim() || null })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.saved.set(true);
          this.form.set({ dateFrom: '', dateTo: '', reason: '' });
        },
        error: (err) => {
          this.busy.set(false);
          this.actionError.set(errorMessage(err));
        },
      });
  }

  protected remove(x: Exclusion): void {
    this.actionError.set(null);
    this.meService.deleteExclusion(x.id).subscribe({
      error: (err) => this.actionError.set(errorMessage(err)),
    });
  }
}
