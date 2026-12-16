import { Service, computed, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Car, CarInput } from '../models/car';
import { CarStore } from '../store/car-store';

/** Erőforrások: az autók, amik a felszerelést és a dolgozókat elviszik a pályákra. */
@Service()
export class CarService {
  private store = inject(CarStore);

  readonly cars = computed(() => this.store.cars());
  readonly carsLoading = computed(() => this.store.carsLoading());
  readonly carsError = computed(() => this.store.carsError());

  /**
   * Betölti az összes autót, az inaktívakat is.
   *
   * @returns void
   */
  loadCars() {
    this.store.loadCars();
  }

  /**
   * Létrehoz egy új autót vagy frissít egy meglévőt, utána újratölti a listát.
   *
   * @param id A frissítendő autó ID-ja, vagy null egy új autónál.
   * @param input Rendszám és az aktív jelző.
   * @returns Egy Observable a mentett autóval.
   */
  saveCar(id: number | null, input: CarInput): Observable<Car> {
    return this.store.saveCar(id, input);
  }
}
