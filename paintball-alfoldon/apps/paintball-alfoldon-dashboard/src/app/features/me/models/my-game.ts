import { BookingStatus } from '../../bookings/models/booking';

/** Egy játék, amire a bejelentkezett dolgozó be van osztva (lásd MeController.java). Az idők "HH:mm:ss" formátumúak. */
export interface MyGame {
  bookingId: number;
  date: string;
  startTime: string;
  endTime: string;
  /**
   * Indulás erre a játékra: a nap első játéka előtt a bázisról, egyébként az előző pályáról.
   * Null, ha az előző játék ugyanazon a pályán volt.
   */
  departAt: string | null;
  /** Az előző pálya neve, vagy null, ha a bázisról indul. */
  departFrom: string | null;
  /** Visszaérkezés a bázisra a nap utolsó játéka után, null, ha még jön egy játék. */
  backAt: string | null;
  venueName: string;
  venueCity: string;
  venueAddress: string;
  headcount: number;
  status: BookingStatus;
  carPlate: string | null;
  /** A játék többi dolgozója. */
  coworkers: string[];
}
