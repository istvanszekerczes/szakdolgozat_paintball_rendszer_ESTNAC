import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';

/**
 * Modális űrlap a natív <dialog> elemre építve. A mezőket az oldal adja át,
 * az oldal dönti el, mit csinál a "mentés", és visszaadja a busy / error állapotot.
 */
@Component({
  selector: 'app-form-dialog',
  templateUrl: './form-dialog.html',
})
export class FormDialog {
  private static nextId = 0;

  readonly open = input(false);
  readonly title = input.required<string>();
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  /** Üres: a dialógus csak információt mutat, és egyetlen "Bezárás" gombja van. */
  readonly saveLabel = input('Mentés');
  readonly cancelLabel = input('Mégse');

  readonly save = output<void>();
  readonly closed = output<void>();

  protected readonly titleId = `form-dialog-${FormDialog.nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      if (this.open() && !el.open) el.showModal();
      if (!this.open() && el.open) el.close();
    });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (!this.busy()) this.save.emit();
  }
}
