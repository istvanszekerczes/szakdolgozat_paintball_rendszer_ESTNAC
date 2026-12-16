import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Accordion } from '../../../../shared/components/accordion/accordion';
import { syncPageMeta } from '../../../../core/i18n/page-meta';
import { TranslatePipe } from '../../../../core/i18n/translate-pipe';
import { TranslationService } from '../../../../core/i18n/translation-service';
import { EMAIL, EMAIL_HREF, PHONE_DISPLAY, PHONE_HREF } from '../../../../core/contact';

@Component({
  selector: 'app-faq-page',
  imports: [Accordion, RouterLink, TranslatePipe],
  templateUrl: './faq.html',
  styleUrl: './faq.scss',
})
export class Faq {
  readonly phone = PHONE_DISPLAY;
  readonly phoneHref = PHONE_HREF;
  readonly email = EMAIL;
  readonly emailHref = EMAIL_HREF;
  private translationService = inject(TranslationService);

  /** A kérdések a nyelvi fájlokban a `faq.items.<key>` alatt vannak. */
  readonly faqs = ['players', 'equipment', 'paint', 'environment', 'photos'];

  constructor() {
    const t = (key: string, params?: Record<string, string>) =>
      this.translationService.translate(key, params);
    syncPageMeta(
      () => t('common.titleSuffix', { title: t('faq.metaTitle') }),
      () => t('faq.metaDescription'),
    );
  }
}
