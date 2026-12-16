import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DOCUMENT,
  HostListener,
  afterNextRender,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { TranslatePipe } from './core/i18n/translate-pipe';
import { TranslationService } from './core/i18n/translation-service';
import { LocationService } from './features/venues/services/location-service';
import { LanguageSwitch } from './shared/components/language-switch/language-switch';
import { EMAIL, EMAIL_HREF, PHONE_DISPLAY, PHONE_HREF } from './core/contact';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, LanguageSwitch],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    '[class.has-action-bar]': 'showActionBar()',
  },
})
export class App {
  readonly phone = PHONE_DISPLAY;
  readonly phoneHref = PHONE_HREF;
  readonly email = EMAIL;
  readonly emailHref = EMAIL_HREF;
  private router = inject(Router);
  private document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly locations = inject(LocationService).locations;
  readonly fieldType = LocationService.fieldType;

  /** Teljes képernyős navigáció kis képernyőn. */
  readonly menuOpen = signal(false);
  /** "Pályák" legördülő az asztali navigációban. */
  readonly venuesOpen = signal(false);
  private venuesOpenedByHover = false;

  /** Az aktuális oldal útvonala, query string és fragment nélkül. */
  private readonly path = signal(this.router.url.split(/[?#]/)[0]);

  /** A fix foglalás sáv telefonon, a foglalás oldalnak saját gombjai vannak. */
  readonly showActionBar = computed(() => !this.path().startsWith('/foglalas'));

  /** Egy pálya oldalán a sáv azt a pályát foglalja, mint az oldal saját gombja. */
  readonly bookingParams = computed(() => {
    const slug = this.path().slice(1);
    return this.locations().some((loc) => loc.id === slug) ? { palya: slug } : null;
  });

  constructor() {
    // Az előre renderelt oldal magyar, csak a hydration után váltunk át egy elmentett nyelvre.
    const translationService = inject(TranslationService);
    afterNextRender(() => translationService.restoreSavedLanguage());

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.path.set(event.urlAfterRedirects.split(/[?#]/)[0]);
        this.closeAll();
      });

    // Az oldal görgetését letiltjuk, amíg a mobil menü eltakarja a képernyőt.
    effect(() => {
      if (this.isBrowser) {
        this.document.body.classList.toggle('menu-open', this.menuOpen());
      }
    });
  }

  toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  toggleVenues(): void {
    // Az egér előbb hoverel, aztán kattint, ez a kattintás nem zárhatja be azt, amit a hover épp megnyitott.
    if (this.venuesOpenedByHover) {
      this.venuesOpenedByHover = false;
      return;
    }
    this.venuesOpen.update((open) => !open);
  }

  openVenues(): void {
    if (!this.venuesOpen()) this.venuesOpenedByHover = true;
    this.venuesOpen.set(true);
  }

  closeVenues(): void {
    this.venuesOpenedByHover = false;
    this.venuesOpen.set(false);
  }

  closeAll(): void {
    this.menuOpen.set(false);
    this.closeVenues();
  }

  /** Bezárja a legördülőt, amikor a billentyűzet fókusz teljesen elhagyja. */
  onVenuesFocusOut(event: FocusEvent): void {
    const host = event.currentTarget as HTMLElement | null;
    const next = event.relatedTarget as Node | null;
    if (!host || !next || !host.contains(next)) {
      this.closeVenues();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.closeAll();
  }

  @HostListener('window:resize')
  onResize(): void {
    if (this.isBrowser && this.menuOpen() && window.innerWidth > 992) {
      this.menuOpen.set(false);
    }
  }
}
