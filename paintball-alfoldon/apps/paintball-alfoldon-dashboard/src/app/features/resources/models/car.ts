/** Az autók, amik a felszerelést és a rajtuk dolgozó egy dolgozót elviszik a pályákra (lásd CarController.java). */
export interface Car {
  id: number;
  plate: string;
  active: boolean;
}

export type CarInput = Omit<Car, 'id'>;
