import { Component, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { Availability, BookingDraft, shortTime } from '../../models/booking';
import { PHONE_DISPLAY, PHONE_HREF } from '../../../../core/contact';
import { FieldErrors, showsError } from '../field-errors/field-errors';
import { TranslatePipe } from '../../../../core/i18n/translate-pipe';

@Component({
  selector: 'app-slot-step',
  imports: [FormField, FieldErrors, TranslatePipe],
  templateUrl: './slot-step.html',
  styleUrl: './slot-step.scss',
})
export class SlotStep {
  readonly form = input.required<FieldTree<BookingDraft>>();
  readonly minDate = input.required<string>();
  readonly maxDate = input.required<string>();
  /** Igaz, ha a kiválasztott dátum a foglalható időszakon belül van, vagyis van értelme idősávokat kérni. */
  readonly dateReady = input.required<boolean>();
  readonly availability = input<Availability | undefined>();
  readonly loading = input(false);
  readonly loadError = input(false);
  /** Elutasítás a szervertől (422), vagy közben lefoglalták az idősávot (409). */
  readonly ruleError = input<string | null>(null);
  readonly retry = output<void>();

  protected readonly phone = PHONE_DISPLAY;
  protected readonly phoneHref = PHONE_HREF;
  protected readonly showsError = showsError;
  protected readonly short = shortTime;

  protected hasRecommended(day: Availability): boolean {
    return day.slots.some((slot) => slot.recommended);
  }

  protected hasFreeSlot(day: Availability): boolean {
    return day.slots.some((slot) => slot.available);
  }

  protected pick(start: string): void {
    const field = this.form().startTime();
    field.value.set(start);
    field.markAsTouched();
  }
}
