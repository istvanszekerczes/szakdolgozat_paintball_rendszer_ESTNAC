/** Kihez tartozik egy dashboard belépés: az admin mindent lát, a dolgozó csak a saját naptárát. */
export type UserRole = 'ADMIN' | 'EMPLOYEE';

/** A dashboard login és az első jelszócsere válasza (lásd TokenService.java). */
export interface LoginResponse {
  token: string;
  expiresAt: string;
  role: UserRole;
  displayName: string;
  /** Még az egyszeri jelszó van használatban, a token csak új jelszó beállítására jó. */
  mustChangePassword: boolean;
}

/** A bejelentkezett felhasználó, ahogy a dashboard megjegyzi két oldalbetöltés között. */
export interface Session {
  token: string;
  expiresAt: string;
  username: string;
  role: UserRole;
  displayName: string;
  mustChangePassword: boolean;
}
