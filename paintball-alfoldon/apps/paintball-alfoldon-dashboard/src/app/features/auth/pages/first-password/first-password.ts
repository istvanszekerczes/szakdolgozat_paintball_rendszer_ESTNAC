import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../../core/services/auth-service';
import { errorMessage } from '../../../../shared/utils/error-message';

/**
 * Első belépés az admintól kapott egyszeri jelszóval: a felhasználó itt állítja be a saját jelszavát, mielőtt
 * bármi más megnyílna.
 */
@Component({
  selector: 'app-first-password',
  templateUrl: './first-password.html',
  styleUrl: './first-password.scss',
})
export class FirstPassword {
  protected authService = inject(AuthService);
  private router = inject(Router);

  protected readonly next = signal('');
  protected readonly repeat = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (this.next().length < 8) {
      this.error.set('A jelszó legalább 8 karakter legyen.');
      return;
    }
    if (this.next() !== this.repeat()) {
      this.error.set('A két jelszó nem egyezik.');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.authService.setInitialPassword(this.next()).subscribe({
      next: () => {
        this.busy.set(false);
        this.router.navigateByUrl(this.authService.homePath());
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(errorMessage(err));
      },
    });
  }
}
