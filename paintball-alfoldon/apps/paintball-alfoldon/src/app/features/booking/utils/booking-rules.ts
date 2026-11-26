/**
 * A backend foglalási szabályainak (`app.booking.*` az application.properties-ben) kliens oldali másolata, ezzel
 * korlátozzuk a dátumválasztót, és ezzel magyarázzuk el az elutasítást még a kérés elküldése előtt. A döntés
 * a backendé marad: minden szabályt újra ellenőriz.
 */
export const MIN_DAYS_IN_ADVANCE = 7;
export const MAX_DAYS_IN_ADVANCE = 365;
export const NOTE_MAX_LENGTH = 1000;
/** Ugyanaz a minta, mint a backend `CreateBookingRequest.phone` mezőjén: telefonszám karakterek, legalább 6 számjegy. */
export const PHONE_PATTERN = /^(?=(?:\D*\d){6})[+0-9 ()/-]{6,30}$/;

/** `today + days` `YYYY-MM-DD` formában, a látogató helyi időzónájában. */
export function isoDateFromToday(days: number, today = new Date()): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Hosszú dátum a megadott nyelven, pl. magyarul `2026. november 12., csütörtök`, angolul
 * `Thursday 12 November 2026`.
 */
export function formatDate(iso: string, locale = 'hu-HU'): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(new Date(y, m - 1, d));
}
