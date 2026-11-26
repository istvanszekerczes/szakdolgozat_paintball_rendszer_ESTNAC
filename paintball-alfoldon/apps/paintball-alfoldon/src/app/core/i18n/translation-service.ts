import { isPlatformBrowser } from '@angular/common';
import { DOCUMENT, PLATFORM_ID, Service, computed, effect, inject } from '@angular/core';
import { DEFAULT_LANGUAGE, LANGUAGES, Language, LanguageStore } from './language-store';
import { en } from './translations/en';
import { Translations, hu } from './translations/hu';

/** A nyelvi fájlok minden szövegének pontozott útvonala, pl. `header.home`. */
type PathsOf<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${PathsOf<T[K]>}`;
}[keyof T & string];

export type TranslationKey = PathsOf<Translations>;

/** Egy szöveg `{name}` helyőrzőinek értékei. */
export type TranslationParams = Record<string, string | number | null | undefined>;

const DICTIONARIES: Record<Language, Translations> = { hu, en };

/** Minden nyelv BCP 47 locale-ja, az `Intl` dátum és szám formázáshoz. */
const LOCALES: Record<Language, string> = { hu: 'hu-HU', en: 'en-GB' };

const STORAGE_KEY = 'pb-language';

/**
 * Az oldal futás közbeni fordítása. A nyelvet bármikor át lehet váltani újratöltés nélkül:
 * minden szöveg, amit a `translate`-tel (vagy a `translate` pipe-pal) olvasunk, követi a `language` signalt.
 */
@Service()
export class TranslationService {
  private store = inject(LanguageStore);
  private document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly languages = LANGUAGES;
  readonly language = computed(() => this.store.language());
  readonly locale = computed(() => LOCALES[this.language()]);
  private readonly dictionary = computed(() => DICTIONARIES[this.language()]);

  constructor() {
    // A <html lang> legyen mindig jó a képernyőolvasóknak és a keresőknek.
    effect(() => {
      this.document.documentElement.lang = this.language();
    });
  }

  /**
   * Átváltja az oldalt egy másik nyelvre.
   *
   * @param language Az új nyelv.
   */
  setLanguage(language: Language): void {
    this.store.setLanguage(language);
    // Megjegyezzük a látogató választását a következő látogatásra.
    if (this.isBrowser) {
      try {
        localStorage.setItem(STORAGE_KEY, language);
      } catch {
        // A storage lehet, hogy nem elérhető (privát mód), a váltás erre a látogatásra így is működik.
      }
    }
  }

  /**
   * Beállítja egy korábbi látogatáskor elmentett nyelvet. A hydration után hívjuk, így az előre renderelt
   * (magyar) markupot még azelőtt átveszi, hogy bármelyik szöveg megváltozna.
   */
  restoreSavedLanguage(): void {
    if (!this.isBrowser) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      return;
    }
    if (saved && (LANGUAGES as readonly string[]).includes(saved)) {
      this.setLanguage(saved as Language);
    }
  }

  /**
   * Megkeres egy szöveget az aktuális nyelven. Ha templateben, `computed`-ban vagy `effect`-ben olvassuk,
   * az a kód követi a nyelvváltást.
   *
   * @param key A szöveg pontozott útvonala, pl. `header.home`.
   * @param params A `{name}` helyőrzők értékei.
   * @returns A szöveg, ha az aktuális nyelven nincs meg, akkor a magyar, ha egyikben sincs, maga a kulcs
   *   (így a szervertől jövő üzenet változatlanul átmegy).
   */
  translate(key: TranslationKey | (string & {}), params?: TranslationParams): string {
    const text = lookup(this.dictionary(), key) ?? lookup(DICTIONARIES[DEFAULT_LANGUAGE], key);
    return text === undefined ? key : interpolate(text, params);
  }

  /**
   * Mint a `translate`, de ismeretlen kulcsnál a megadott szöveget adja vissza, azokhoz a nevekhez, amiket
   * a backend küld, és csak némelyiknek van fordítása.
   */
  translateOr(key: string, fallback: string, params?: TranslationParams): string {
    const text = lookup(this.dictionary(), key);
    return text === undefined ? fallback : interpolate(text, params);
  }
}

function lookup(dictionary: Translations, key: string): string | undefined {
  let node: unknown = dictionary;
  for (const part of key.split('.')) {
    if (node === null || typeof node !== 'object') return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : undefined;
}

function interpolate(text: string, params?: TranslationParams): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined || value === null ? match : String(value);
  });
}
