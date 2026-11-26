import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  FieldTree,
  ValidationError,
  email,
  form,
  max,
  maxLength,
  min,
  pattern,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { BookingService } from '../../services/booking-service';
import { BookingDraft, EMPTY_DRAFT, toRequest } from '../../models/booking';
import {
  MAX_DAYS_IN_ADVANCE,
  MIN_DAYS_IN_ADVANCE,
  NOTE_MAX_LENGTH,
  PHONE_PATTERN,
  isoDateFromToday,
} from '../../utils/booking-rules';
import { PHONE_DISPLAY, PHONE_HREF } from '../../../../core/contact';
import { BookingDone } from '../booking-done/booking-done';
import { ContactStep } from '../contact-step/contact-step';
import { GroupStep } from '../group-step/group-step';
import { SlotStep } from '../slot-step/slot-step';
import { SummaryStep } from '../summary-step/summary-step';
import { VenueStep } from '../venue-step/venue-step';
import { TranslatePipe } from '../../../../core/i18n/translate-pipe';

/** A lépések sorrendben, a feliratuk és a címük a nyelvi fájlokban a `booking.steps.<step>` alatt van. */
export const STEPS = ['venue', 'slot', 'group', 'contact', 'summary'] as const;

/** A backend `CreateBookingRequest` mezői, hozzárendelve ahhoz a lépéshez, ami bekéri őket. */
const STEP_OF_FIELD: Record<string, number> = {
  venueSlug: 0,
  date: 1,
  startTime: 1,
  headcount: 2,
  note: 2,
  name: 3,
  email: 3,
  phone: 3,
};

/**
 * Online foglalás: pálya → dátum és idősáv → csoport → elérhetőség → összegzés.
 *
 * Egy Signal Form tárolja az egész foglalást, minden lépés csak a saját mezőit ellenőrzi, mielőtt
 * a látogató továbbléphet, és küldéskor a backend minden szabályt újra ellenőriz.
 */
@Component({
  selector: 'app-booking-wizard',
  imports: [VenueStep, SlotStep, GroupStep, ContactStep, SummaryStep, BookingDone, TranslatePipe],
  templateUrl: './booking-wizard.html',
  styleUrl: './booking-wizard.scss',
})
export class BookingWizard {
  private bookingService = inject(BookingService);
  private route = inject(ActivatedRoute);
  private injector = inject(Injector);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('stepHeading');
  private readonly doneHeading = viewChild<ElementRef<HTMLElement>>('doneHost');

  protected readonly steps = STEPS;
  protected readonly phone = PHONE_DISPLAY;
  protected readonly phoneHref = PHONE_HREF;
  protected readonly minDate = isoDateFromToday(MIN_DAYS_IN_ADVANCE);
  protected readonly maxDate = isoDateFromToday(MAX_DAYS_IN_ADVANCE);

  protected readonly step = signal(0);
  protected readonly sending = this.bookingService.sending;
  protected readonly done = this.bookingService.created;
  /**
   * Elutasítás egy foglalási szabály miatt (422), vagy közben lefoglalták az idősávot (409), a dátum lépésen látszik.
   * A backend saját szövege, vagy egy fordítási kulcs, ha nem küldött szöveget.
   */
  protected readonly ruleError = signal<string | null>(null);
  /** A kérés nem kapott választ (nincs net, a szerver nem fut). */
  protected readonly sendFailed = signal(false);

  private readonly model = signal<BookingDraft>({ ...EMPTY_DRAFT });

  protected readonly venues = this.bookingService.venues;
  protected readonly venuesLoading = this.bookingService.venuesLoading;
  protected readonly venuesError = this.bookingService.venuesError;
  /**
   * A model szűk nézetei. A szabad időpontok kérésnek ezektől kell függenie, nem az egész modeltől,
   * különben egy későbbi lépésben minden billentyűleütés újra lekérné az idősávokat.
   */
  private readonly venueSlug = computed(() => this.model().venueSlug);
  private readonly date = computed(() => this.model().date);
  private readonly startTime = computed(() => this.model().startTime);
  protected readonly venue = computed(() => this.venues().find((v) => v.slug === this.venueSlug()));

  /** A kiválasztott dátum, ha már a foglalható időszakon belül van, különben üres. */
  private readonly bookableDate = computed(() => {
    const date = this.date();
    return date && date >= this.minDate && date <= this.maxDate ? date : '';
  });

  protected readonly availability = this.bookingService.availability;
  protected readonly availabilityLoading = this.bookingService.availabilityLoading;
  protected readonly availabilityError = this.bookingService.availabilityError;

  protected readonly form: FieldTree<BookingDraft> = form(this.model, (p) => {
    // Az üzenetek fordítási kulcsok, a FieldErrors fordítja le őket, a `{min}`, `{max}` stb. értékeket
    // magából a hibából tölti ki.
    required(p.venueSlug, { message: 'booking.errors.venueRequired' });

    required(p.date, { message: 'booking.errors.dateRequired' });
    validate(p.date, ({ value }) => {
      const date = value();
      if (!date) return null;
      if (date < this.minDate) {
        return {
          kind: 'tooSoon',
          message: 'booking.errors.tooSoon',
        };
      }
      if (date > this.maxDate) return { kind: 'tooLate', message: 'booking.errors.tooLate' };
      return null;
    });
    required(p.startTime, { message: 'booking.errors.timeRequired' });

    required(p.headcount, { message: 'booking.errors.headcountRequired' });
    validate(p.headcount, ({ value }) => {
      const count = value();
      return count !== null && !Number.isInteger(count)
        ? { kind: 'wholeNumber', message: 'booking.errors.wholeNumber' }
        : null;
    });
    min(p.headcount, () => this.venue()?.minHeadcount ?? 1, {
      message: 'booking.errors.headcountMin',
    });
    max(p.headcount, () => this.venue()?.maxHeadcount, {
      message: 'booking.errors.headcountMax',
    });
    maxLength(p.note, NOTE_MAX_LENGTH, {
      message: 'booking.errors.noteTooLong',
    });

    required(p.name, { message: 'booking.errors.nameRequired' });
    validate(p.name, ({ value }) =>
      value() && !value().trim() ? { kind: 'blank', message: 'booking.errors.nameRequired' } : null,
    );
    maxLength(p.name, 200, { message: 'booking.errors.nameTooLong' });
    required(p.email, { message: 'booking.errors.emailRequired' });
    email(p.email, { message: 'booking.errors.emailInvalid' });
    required(p.phone, { message: 'booking.errors.phoneRequired' });
    pattern(p.phone, PHONE_PATTERN, { message: 'booking.errors.phoneInvalid' });
  });

  /** A mezők, amiknek minden lépésnél helyesnek kell lenniük, mielőtt a látogató továbbmehet. */
  private readonly stepFields: readonly (() => FieldTree<unknown>[])[] = [
    () => [this.form.venueSlug],
    () => [this.form.date, this.form.startTime],
    () => [this.form.headcount, this.form.note],
    () => [this.form.name, this.form.email, this.form.phone],
    () => [],
  ];

  constructor() {
    this.bookingService.clearCreated();
    this.bookingService.loadVenues();
    this.bookingService.watchAvailability(
      computed(() => ({ venueSlug: this.venueSlug(), date: this.bookableDate() })),
    );

    // Új pálya vagy nap esetén a kiválasztott idősáv már nem érvényes.
    effect(() => {
      this.venueSlug();
      this.date();
      untracked(() => {
        this.ruleError.set(null);
        if (this.model().startTime) this.form.startTime().reset('');
      });
    });

    // Egy idősáv kiválasztása választ ad egy korábbi elutasításra, így az üzenete nem maradhat a képernyőn.
    effect(() => {
      if (this.startTime()) untracked(() => this.ruleError.set(null));
    });

    // `/foglalas?palya=szeged`: előre kiválasztjuk a pályát, amint megjött a lista.
    const wanted = this.route.snapshot.queryParamMap.get('palya');
    if (wanted) {
      const preselect = effect(() => {
        const list = this.venues();
        if (!list.length) return;
        untracked(() => {
          if (list.some((v) => v.slug === wanted)) this.pickVenue(wanted);
        });
        preselect.destroy();
      });
    }
  }

  protected pickVenue(slug: string): void {
    this.form.venueSlug().value.set(slug);
    this.goTo(1);
  }

  protected next(): void {
    const fields = this.stepFields[this.step()]();
    fields.forEach((field) => field().markAsTouched());
    if (fields.every((field) => field().valid())) this.goTo(this.step() + 1);
  }

  protected back(): void {
    this.goTo(this.step() - 1);
  }

  /** Csak a már elért lépésekre lehet ugrani a haladás sávról vagy az összegzésből. */
  protected goTo(index: number): void {
    if (index < 0 || index >= this.steps.length) return;
    this.step.set(index);
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }

  protected async send(): Promise<void> {
    this.sendFailed.set(false);
    this.ruleError.set(null);
    await submit(this.form, async (field) => {
      try {
        await firstValueFrom(this.bookingService.createBooking(toRequest(this.model())));
        afterNextRender(() => this.doneHeading()?.nativeElement.querySelector('h2')?.focus(), {
          injector: this.injector,
        });
        return null;
      } catch (error) {
        return this.handleSendError(error, field);
      }
    });
  }

  protected startOver(): void {
    this.model.set({ ...EMPTY_DRAFT });
    this.form().reset();
    this.bookingService.clearCreated();
    this.goTo(0);
  }

  protected reloadVenues(): void {
    this.bookingService.loadVenues();
  }

  protected retryAvailability(): void {
    this.bookingService.reloadAvailability();
  }

  /** A backend ProblemDetail válaszait a varázsló megfelelő helyére teszi. */
  private handleSendError(
    error: unknown,
    field: FieldTree<BookingDraft>,
  ): ValidationError.WithOptionalFieldTree[] | null {
    if (!(error instanceof HttpErrorResponse) || error.status === 0 || error.status >= 500) {
      this.sendFailed.set(true);
      return null;
    }

    const detail: string = error.error?.detail ?? 'booking.errors.sendFailed';

    if (error.status === 400) {
      const fieldErrors: Record<string, string> = error.error?.errors ?? {};
      const names = Object.keys(fieldErrors).filter((name) => name in STEP_OF_FIELD);
      if (!names.length) {
        this.sendFailed.set(true);
        return null;
      }
      this.goTo(Math.min(...names.map((name) => STEP_OF_FIELD[name])));
      return names.map((name) => ({
        kind: 'server',
        message: fieldErrors[name],
        fieldTree: field[name as keyof BookingDraft] as FieldTree<unknown>,
      }));
    }

    if (error.status === 409) {
      // Az idősávot a lista betöltése óta lefoglalták: friss idősávokat mutatunk, és újra választhat.
      this.form.startTime().reset('');
      this.bookingService.reloadAvailability();
    }
    this.ruleError.set(detail);
    this.goTo(1);
    return null;
  }
}
