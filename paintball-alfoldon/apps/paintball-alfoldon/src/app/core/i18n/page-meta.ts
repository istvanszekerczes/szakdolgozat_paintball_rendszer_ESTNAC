import { effect, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

/**
 * Az aktuális nyelven tartja az oldal `<title>` és meta description elemét. Egy oldal komponens
 * konstruktorából kell hívni, mindkét callback olvashat signalt (pl. `TranslationService.translate`).
 *
 * @param title Visszaadja a dokumentum címét.
 * @param description Visszaadja a meta descriptiont, ha nincs megadva, a taget nem bántja.
 */
export function syncPageMeta(title: () => string, description?: () => string): void {
  const titleService = inject(Title);
  const meta = inject(Meta);
  effect(() => {
    titleService.setTitle(title());
    if (description) meta.updateTag({ name: 'description', content: description() });
  });
}
