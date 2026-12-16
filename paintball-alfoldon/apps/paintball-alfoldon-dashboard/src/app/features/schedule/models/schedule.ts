import { EmploymentType } from '../../employees/models/employee';
import { BookingStatus } from '../../bookings/models/booking';

/** A kiszámolt napi terv és az erre épülő figyelmeztetések (lásd ScheduleController.java, AlertController.java). */
export type SegmentType =
  'TRAVEL_OUT' | 'SETUP' | 'GAME' | 'TEARDOWN' | 'TRAVEL_BETWEEN' | 'CHANGEOVER' | 'TRAVEL_HOME';

export const SEGMENT_LABELS: Record<SegmentType, string> = {
  TRAVEL_OUT: 'Odaút',
  SETUP: 'Kipakolás',
  GAME: 'Játék',
  TEARDOWN: 'Elpakolás',
  TRAVEL_BETWEEN: 'Köztes út',
  CHANGEOVER: 'Átállás (15 perc)',
  TRAVEL_HOME: 'Hazaút',
};

export interface Segment {
  type: SegmentType;
  start: string;
  end: string;
  bookingId: number;
  venueName: string;
}

export interface DaySchedule {
  date: string;
  cars: { carId: number; plate: string; segments: Segment[] }[];
  staff: {
    employeeId: number;
    name: string;
    phone: string | null;
    employmentType: EmploymentType;
    from: string;
    to: string;
    cars: string[];
    venues: string[];
    excluded: boolean;
  }[];
  unassigned: {
    bookingId: number;
    venueName: string;
    startTime: string;
    endTime: string;
    hasCar: boolean;
    hasStaff: boolean;
  }[];
}

export interface Alert {
  type: 'PENDING_SOON' | 'LONG_PENDING' | 'UNASSIGNED' | 'EMPLOYEE_AWAY' | 'VENUE_BLOCKED';
  severity: 'DANGER' | 'WARN';
  title: string;
  detail: string;
  bookingId: number;
  date: string;
}

/** Egy nap beosztása, ahogy az app javasolja (lásd ProposalService.java). Alkalmazásig semmi nem mentődik. */
export interface ScheduleProposal {
  date: string;
  /** False, ha az autók nem tudják megcsinálni a nap összes játékát (túlfoglalt), ilyenkor a `games` üres. */
  fits: boolean;
  games: ProposedGame[];
}

export interface ProposedGame {
  bookingId: number;
  venueName: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  carId: number;
  plate: string;
  staff: { id: number; name: string }[];
  /** A javaslat alkalmazása megváltoztatná ennek a játéknak a beosztását. */
  changed: boolean;
}

/** Egy dolgozó egy körben, vagy aki elvállalhatná. */
export interface StaffRef {
  id: number;
  name: string;
}

/** Egy autó munkanapja, az összes játékát egy dolgozó viszi (lásd DayRunService.java). */
export interface Run {
  carId: number;
  plate: string;
  /** Indulás a bázisról. */
  from: string;
  /** Visszaérkezés a bázisra. */
  to: string;
  games: {
    bookingId: number;
    venueName: string;
    startTime: string;
    endTime: string;
    status: BookingStatus;
    headcount: number;
  }[];
  /** Null, ha még senki nem dolgozik ebben az autóban. */
  worker: StaffRef | null;
  /** Aktív dolgozók, akik aznap szabadok, és nem dolgoznak másik autóban. */
  candidates: StaffRef[];
  /** A beosztott dolgozónak aznap távolléte van. */
  workerAway: boolean;
}

/** Egy játékos nap, szétosztva az aznap dolgozó autók között. */
export interface DayRuns {
  date: string;
  /** False, ha az autók nem tudják megcsinálni a nap összes játékát, ilyenkor a `runs` üres. */
  fits: boolean;
  runs: Run[];
}
