/** A dolgozók és a távolléteik (lásd EmployeeController.java). */
export type EmploymentType = 'FULL_TIME' | 'ON_CALL';

export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  FULL_TIME: 'Főállású',
  ON_CALL: 'Beugrós',
};

/** Egy dolgozó dashboard belépése. */
export interface EmployeeLogin {
  username: string;
  /** Az egyszeri jelszót még nem cserélte le. */
  pending: boolean;
}

export interface Employee {
  id: number;
  name: string;
  phone: string | null;
  employmentType: EmploymentType;
  active: boolean;
  /** Null, ha a dolgozó nem tud belépni. */
  login: EmployeeLogin | null;
}

export type EmployeeInput = Omit<Employee, 'id' | 'login'>;

/** Egy új vagy visszaállított belépés: csak ilyenkor látszik az egyszeri jelszó. */
export interface NewLogin {
  username: string;
  oneTimePassword: string;
}

export interface Exclusion {
  id: number;
  dateFrom: string;
  dateTo: string;
  reason: string | null;
}
