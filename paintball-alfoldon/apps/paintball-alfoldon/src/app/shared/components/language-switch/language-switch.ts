import { Component, inject } from '@angular/core';
import { TranslatePipe } from '../../../core/i18n/translate-pipe';
import { TranslationService } from '../../../core/i18n/translation-service';

/** HU / EN kapcsoló az oldal fejlécében, újratöltés nélkül egyszerre átvált minden szöveget. */
@Component({
  selector: 'app-language-switch',
  imports: [TranslatePipe],
  templateUrl: './language-switch.html',
  styleUrl: './language-switch.scss',
})
export class LanguageSwitch {
  protected readonly translationService = inject(TranslationService);
}
