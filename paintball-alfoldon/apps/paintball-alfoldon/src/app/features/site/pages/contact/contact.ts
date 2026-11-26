import { Component, inject } from '@angular/core';
import { syncPageMeta } from '../../../../core/i18n/page-meta';
import { TranslatePipe } from '../../../../core/i18n/translate-pipe';
import { TranslationService } from '../../../../core/i18n/translation-service';
import { EMAIL, EMAIL_HREF, PHONE_DISPLAY, PHONE_HREF } from '../../../../core/contact';

@Component({
  selector: 'app-contact',
  imports: [TranslatePipe],
  templateUrl: './contact.html',
  styleUrl: './contact.scss',
})
export class Contact {
  readonly phone = PHONE_DISPLAY;
  readonly phoneHref = PHONE_HREF;
  readonly email = EMAIL;
  readonly emailHref = EMAIL_HREF;
  private translationService = inject(TranslationService);

  constructor() {
    const t = (key: string, params?: Record<string, string>) =>
      this.translationService.translate(key, params);
    syncPageMeta(
      () => t('common.titleSuffix', { title: t('contact.metaTitle') }),
      () => t('contact.metaDescription'),
    );
  }
}
