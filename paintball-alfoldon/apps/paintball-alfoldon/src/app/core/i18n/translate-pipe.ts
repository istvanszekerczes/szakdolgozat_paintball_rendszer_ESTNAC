import { Pipe, PipeTransform, inject } from '@angular/core';
import { TranslationKey, TranslationParams, TranslationService } from './translation-service';

/**
 * `{{ 'header.home' | translate }}` vagy `{{ 'map.venueCount' | translate: { count: 7 } }}`.
 *
 * Szándékosan impure: egy pure pipe csak akkor fut újra, ha az argumentumai változnak, így nyelvváltás
 * után a cache-elt szöveget adná vissza. A keresés csak néhány property olvasás, és a nyelv signal,
 * amit olvas, frissítésre jelöli a nézetet, így ez olcsó marad.
 */
@Pipe({ name: 'translate', pure: false })
export class TranslatePipe implements PipeTransform {
  private translationService = inject(TranslationService);

  transform(key: TranslationKey | (string & {}), params?: TranslationParams): string {
    return this.translationService.translate(key, params);
  }
}
