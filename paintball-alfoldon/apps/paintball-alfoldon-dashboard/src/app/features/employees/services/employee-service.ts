import { Service, computed, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Employee, EmployeeInput, Exclusion, NewLogin } from '../models/employee';
import { EmployeeStore } from '../store/employee-store';

/** A dolgozók (Alkalmazottak) és a dashboard belépéseik. */
@Service()
export class EmployeeService {
  private store = inject(EmployeeStore);

  readonly employees = computed(() => this.store.employees());
  readonly employeesLoading = computed(() => this.store.employeesLoading());
  readonly employeesError = computed(() => this.store.employeesError());
  readonly exclusions = computed(() => this.store.exclusions());
  readonly exclusionsError = computed(() => this.store.exclusionsError());

  /**
   * Betölti az összes dolgozót, az inaktívakat is.
   *
   * @returns void
   */
  loadEmployees() {
    this.store.loadEmployees();
  }

  /**
   * Létrehoz egy új dolgozót vagy frissít egy meglévőt, utána újratölti a listát.
   *
   * @param id A frissítendő dolgozó ID-ja, vagy null egy új dolgozónál.
   * @param input Név, telefonszám, foglalkoztatás típusa és az aktív jelző.
   * @returns Egy Observable a mentett dolgozóval.
   */
  saveEmployee(id: number | null, input: EmployeeInput): Observable<Employee> {
    return this.store.saveEmployee(id, input);
  }

  /**
   * Töröl egy dolgozót. Lekerül minden mai és későbbi játékról, és elveszti a belépését. Ha dolgozott már
   * korábbi játékon, csak elrejtjük, így a régi játéknál a neve még látszik.
   *
   * @param employeeId A dolgozó ID-ja.
   * @returns Egy Observable, ami akkor fejeződik be, amikor a dolgozó törlődött.
   */
  deleteEmployee(employeeId: number): Observable<void> {
    return this.store.deleteEmployee(employeeId);
  }

  /**
   * Létrehozza egy dolgozó dashboard belépését egy egyszeri jelszóval.
   *
   * @param employeeId A dolgozó ID-ja.
   * @returns Egy Observable a felhasználónévvel és az egyszeri jelszóval, ami csak egyszer látszik.
   */
  createLogin(employeeId: number): Observable<NewLogin> {
    return this.store.createLogin(employeeId);
  }

  /**
   * Betölti egy dolgozó távolléteit.
   *
   * @param employeeId A dolgozó ID-ja.
   * @returns void
   */
  loadExclusions(employeeId: number) {
    this.store.loadExclusions(employeeId);
  }

  /**
   * Felvesz egy távollétet: ezeken a napokon a dolgozót nem lehet játékra beosztani.
   *
   * @param employeeId A dolgozó ID-ja.
   * @param input Első és utolsó nap, és egy opcionális indok.
   * @returns Egy Observable a mentett távolléttel.
   */
  addExclusion(employeeId: number, input: Omit<Exclusion, 'id'>): Observable<Exclusion> {
    return this.store.addExclusion(employeeId, input);
  }

  /**
   * Töröl egy távollétet.
   *
   * @param employeeId A dolgozó ID-ja.
   * @param exclusionId A távollét ID-ja.
   * @returns Egy Observable, ami akkor fejeződik be, amikor a távollét törlődött.
   */
  deleteExclusion(employeeId: number, exclusionId: number): Observable<void> {
    return this.store.deleteExclusion(employeeId, exclusionId);
  }
}
