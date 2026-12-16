import { Component, computed, inject, input } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslationService } from '../../../../core/i18n/translation-service';
import { MIN_DAYS_IN_ADVANCE } from '../../utils/booking-rules';

/**
 * Egy mező első hibája, miután a látogató hozzányúlt (vagy megpróbált továbblépni).
 *
 * A varázsló üzenetei fordítási kulcsok, a hiba saját property-jei (`min`, `max`,
 * `maxLength`, …) töltik ki a helyőrzőket. A szervertől jövő üzenet úgy látszik, ahogy jött.
 */
@Component({
  selector: 'app-field-errors',
  templateUrl: './field-errors.html',
})
export class FieldErrors {
  private translationService = inject(TranslationService);

  readonly field = input.required<FieldTree<unknown>>();
  readonly errorId = input.required<string>();

  protected readonly message = computed(() => {
    const state = this.field()();
    if (!state.touched() || !state.invalid()) return null;
    const error = state.errors()[0];
    const params = { days: MIN_DAYS_IN_ADVANCE, ...(error as object) };
    return this.translationService.translate(error?.message ?? 'booking.errors.invalid', params);
  });
}

/** Az `aria-describedby` / `aria-invalid` értéke egy `field`-hez kötött inputnak. */
export function showsError(field: FieldTree<unknown>): boolean {
  const state = field();
  return state.touched() && state.invalid();
}
