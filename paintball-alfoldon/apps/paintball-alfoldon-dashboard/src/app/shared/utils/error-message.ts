/** A backend HTTP hibájából (RFC 9457 problem vagy sima státusz) magyar üzenetet csinál. */
export function errorMessage(error: unknown): string {
  const e = error as {
    status?: number;
    error?: { detail?: string; message?: string; errors?: Record<string, string> };
  };
  // 400 a bean validationtől: a mezők üzenetei többet mondanak, mint a "Hibás adatok."
  const fieldErrors = Object.values(e?.error?.errors ?? {});
  if (fieldErrors.length) return fieldErrors.join(' ');
  if (e?.error?.detail) return e.error.detail;
  if (e?.status === 0) return 'A szerver nem érhető el. Próbáld újra egy perc múlva.';
  if (e?.status === 401) return 'Lejárt a bejelentkezés, jelentkezz be újra.';
  if (e?.status === 403) return 'Ehhez nincs jogosultságod.';
  return 'Váratlan hiba történt.';
}
