import { Component, computed, input, signal } from '@angular/core';

/**
 * Lenyitható sor (GYIK). A WAI-ARIA accordion mintát valósítja meg:
 * heading > button[aria-expanded][aria-controls] + region[aria-labelledby].
 */
@Component({
  selector: 'app-accordion',
  templateUrl: './accordion.html',
  styleUrl: './accordion.scss',
})
export class Accordion {
  readonly question = input.required<string>();
  readonly answer = input.required<string>();
  /** Stabil, egyedi utótag az ARIA id-khoz (a szülő a lista indexét adja át). */
  readonly index = input.required<number>();

  readonly isOpen = signal(false);
  readonly triggerId = computed(() => `faq-trigger-${this.index()}`);
  readonly panelId = computed(() => `faq-panel-${this.index()}`);

  toggle(): void {
    this.isOpen.update((open) => !open);
  }
}
