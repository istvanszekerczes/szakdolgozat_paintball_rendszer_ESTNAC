/** Foglalások, ahogy a backend admin API-ja visszaadja őket (lásd AdminBookingResponse.java). */
export type BookingStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';

export interface AdminBooking {
  id: number;
  venueSlug: string;
  venueName: string;
  /** ISO dátum, pl. 2026-11-10 */
  date: string;
  /** Helyi idő, pl. 10:00:00 */
  startTime: string;
  endTime: string;
  headcount: number;
  note: string | null;
  status: BookingStatus;
  customer: { name: string; email: string; phone: string };
  createdAt: string;
  updatedAt: string;
  /** Beosztás: null / üres, amíg egy admin nem oszt be autót és dolgozókat. */
  car: { id: number; plate: string } | null;
  employees: { id: number; name: string }[];
}

export interface BookingFilter {
  venue?: string;
  from?: string;
  to?: string;
  status?: BookingStatus;
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: 'Függő',
  ACCEPTED: 'Elfogadva',
  REJECTED: 'Elutasítva',
  CANCELLED: 'Lemondva',
};

/** A backend BookingStatus.canChangeTo másolata. */
export const NEXT_STATUSES: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: ['CANCELLED'],
  REJECTED: [],
  CANCELLED: [],
};
