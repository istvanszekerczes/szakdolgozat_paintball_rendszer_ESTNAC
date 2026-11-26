import { inject } from '@angular/core';
import { withDevtools } from '@angular-architects/ngrx-toolkit';
import { tapResponse } from '@ngrx/operators';
import { patchState, signalStore, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { Observable, pipe, switchMap, tap } from 'rxjs';
import { BackendCommunicator } from '../../../core/services/backend-communicator';
import { errorMessage } from '../../../shared/utils/error-message';
import { Employee, EmployeeInput, Exclusion, NewLogin } from '../models/employee';

type EmployeeState = {
  employees: Employee[];
  employeesLoading: boolean;
  employeesError: string | null;
  /** Annak a dolgozónak a távollétei, akinek a dialógusa nyitva van, a legújabb elöl. */
  exclusions: Exclusion[];
  exclusionsError: string | null;
};

const initialState: EmployeeState = {
  employees: [],
  employeesLoading: false,
  employeesError: null,
  exclusions: [],
  exclusionsError: null,
};

export const EmployeeStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withDevtools('employees'),
  withProps(() => ({
    backendCommunicator: inject(BackendCommunicator),
  })),
  //withMethods a store alap függvényeihez.
  withMethods(({ backendCommunicator, ...store }) => ({
    loadEmployees: rxMethod<void>(
      pipe(
        tap(() => patchState(store, { employeesLoading: true })),
        switchMap(() =>
          backendCommunicator.loadEmployees().pipe(
            tapResponse({
              next: (employees) =>
                patchState(store, { employees, employeesLoading: false, employeesError: null }),
              error: (err) =>
                patchState(store, { employeesLoading: false, employeesError: errorMessage(err) }),
            }),
          ),
        ),
      ),
    ),

    loadExclusions: rxMethod<number>(
      pipe(
        tap(() => patchState(store, { exclusions: [], exclusionsError: null })),
        switchMap((employeeId) =>
          backendCommunicator.loadExclusions(employeeId).pipe(
            tapResponse({
              next: (exclusions) => patchState(store, { exclusions }),
              error: (err) => patchState(store, { exclusionsError: errorMessage(err) }),
            }),
          ),
        ),
      ),
    ),

    addExclusion(employeeId: number, input: Omit<Exclusion, 'id'>): Observable<Exclusion> {
      return backendCommunicator.addExclusion(employeeId, input).pipe(
        tap((exclusion) =>
          patchState(store, (state) => ({
            exclusions: [exclusion, ...state.exclusions].sort((a, b) =>
              b.dateFrom.localeCompare(a.dateFrom),
            ),
          })),
        ),
      );
    },

    deleteExclusion(employeeId: number, exclusionId: number): Observable<void> {
      return backendCommunicator.deleteExclusion(employeeId, exclusionId).pipe(
        tap(() =>
          patchState(store, (state) => ({
            exclusions: state.exclusions.filter((x) => x.id !== exclusionId),
          })),
        ),
      );
    },
  })),

  //withMethods azokhoz a függvényekhez, amik a store többi függvényét használják.
  withMethods(({ backendCommunicator, ...store }) => ({
    /** Létrehozza a dolgozót, ha az id null, különben frissíti, utána újratölti a listát. */
    saveEmployee(id: number | null, input: EmployeeInput): Observable<Employee> {
      const request =
        id === null
          ? backendCommunicator.createEmployee(input)
          : backendCommunicator.updateEmployee(id, input);
      return request.pipe(tap(() => store.loadEmployees()));
    },

    /** Törli a dolgozót (ha vannak régi játékai, csak elrejti), utána újratölti a listát. */
    deleteEmployee(employeeId: number): Observable<void> {
      return backendCommunicator.deleteEmployee(employeeId).pipe(tap(() => store.loadEmployees()));
    },

    /** Létrehozza a dolgozó belépését, utána újratölti a listát, hogy a sorban látszódjon. */
    createLogin(employeeId: number): Observable<NewLogin> {
      return backendCommunicator.createLogin(employeeId).pipe(tap(() => store.loadEmployees()));
    },
  })),
);
