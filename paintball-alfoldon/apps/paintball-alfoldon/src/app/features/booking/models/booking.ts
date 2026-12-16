/** A nyilvános foglalási API típusai (`paintball-alfoldon-backend`, `venue` és `booking` csomag). */

export interface Venue {
  slug: string;
  city: string;
  name: string;
  indoor: boolean;
  address: string;
  latitude: number;
  longitude: number;
  minHeadcount: number;
  maxHeadcount: number;
}

export interface AvailabilitySlot {
  /** Helyi idő, ahogy az API küldi, pl. `08:00:00`. Foglaláskor változatlanul küldjük vissza. */
  start: string;
  end: string;
  available: boolean;
  /** Ez illik a legjobban a csapat napjába, lehet egy félórás időpont is a szokásos idősávok között. */
  recommended: boolean;
}

export interface Availability {
  venueSlug: string;
  date: string;
  /** Az egész napra false, ha az egy hetes szabályon belül van, vagy túl messze van. */
  bookable: boolean;
  slots: AvailabilitySlot[];
}

/** Minden, amit a varázsló összegyűjt, ez a Signal Form modelje. */
export interface BookingDraft {
  venueSlug: string;
  /** `YYYY-MM-DD`, ahogy a natív dátum input adja. */
  date: string;
  startTime: string;
  headcount: number | null;
  note: string;
  name: string;
  email: string;
  phone: string;
}

export interface CreateBookingRequest {
  venueSlug: string;
  date: string;
  startTime: string;
  headcount: number;
  name: string;
  email: string;
  phone: string;
  note: string | null;
}

export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';

export interface BookingCreated {
  id: number;
  venueSlug: string;
  venueName: string;
  date: string;
  startTime: string;
  endTime: string;
  headcount: number;
  status: BookingStatus;
}

export const EMPTY_DRAFT: BookingDraft = {
  venueSlug: '',
  date: '',
  startTime: '',
  headcount: null,
  note: '',
  name: '',
  email: '',
  phone: '',
};

/** `08:00:00` → `08:00`. */
export function shortTime(time: string): string {
  return time.slice(0, 5);
}

export function toRequest(draft: BookingDraft): CreateBookingRequest {
  return {
    venueSlug: draft.venueSlug,
    date: draft.date,
    startTime: draft.startTime,
    headcount: draft.headcount ?? 0,
    name: draft.name.trim(),
    email: draft.email.trim(),
    phone: draft.phone.trim(),
    note: draft.note.trim() || null,
  };
}
