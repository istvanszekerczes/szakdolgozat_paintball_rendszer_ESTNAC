import { Component, input } from '@angular/core';

export type Tone = 'ok' | 'warn' | 'danger' | 'info' | 'muted';

/** Kis címke az állapotokhoz: aktív/inaktív, főállású/beugrós, foglalás állapota... */
@Component({
  selector: 'app-status-badge',
  templateUrl: './status-badge.html',
})
export class StatusBadge {
  readonly label = input.required<string>();
  readonly tone = input<Tone>('muted');
}
