import { withDevtools } from '@angular-architects/ngrx-toolkit';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';

/** A nyelvek, amikre az oldal le van fordítva. Alapból magyar. */
export type Language = 'hu' | 'en';

export const LANGUAGES: readonly Language[] = ['hu', 'en'];
export const DEFAULT_LANGUAGE: Language = 'hu';

type LanguageState = {
  language: Language;
};

const initialState: LanguageState = {
  language: DEFAULT_LANGUAGE,
};

/** A nyelv, amin az oldal látszik. A komponensek a `TranslationService`-t használják, soha nem ezt a storet. */
export const LanguageStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withDevtools('language'),
  withMethods((store) => ({
    setLanguage(language: Language) {
      patchState(store, { language });
    },
  })),
);
