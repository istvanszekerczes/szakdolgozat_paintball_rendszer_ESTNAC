import {
  Component,
  DOCUMENT,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { BookingService } from '../../../features/bookings/services/booking-service';
import { NavIcon } from '../nav-icon/nav-icon';

const THEME_KEY = 'pa-admin-theme';

interface NavItem {
  path: string;
  label: string;
  /** Felirat a telefonos tab sávban, ahova a teljes nem fér ki. */
  short?: string;
  icon: string;
  exact?: boolean;
}

/** A bejelentkezett admin vagy dolgozó oldalsó menüje és oldal területe, a menü a szerepkörtől függ. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NavIcon, NgTemplateOutlet],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell implements OnInit {
  protected authService = inject(AuthService);
  private bookingService = inject(BookingService);
  private document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly menuOpen = signal(false);
  protected readonly dark = signal(this.readTheme());
  protected readonly pending = this.bookingService.pendingCount;
  protected readonly initials = computed(() =>
    (this.authService.displayName() ?? '?')
      .split(/s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
  );

  private readonly adminNav: NavItem[] = [
    { path: '/', label: 'Áttekintés', exact: true, icon: 'overview' },
    { path: '/foglalasok', label: 'Foglalások', icon: 'bookings' },
    { path: '/naptar', label: 'Naptár', icon: 'calendar' },
    { path: '/palyak', label: 'Pályák', icon: 'venues' },
    { path: '/beosztas', label: 'Beosztás és kiírások', icon: 'schedule' },
    { path: '/alkalmazottak', label: 'Alkalmazottak', icon: 'staff' },
    { path: '/eroforrasok', label: 'Erőforrások', icon: 'resources' },
    { path: '/beallitasok', label: 'Beállítások', icon: 'settings' },
  ];

  /** Egy dolgozónak csak saját naptára, távollétei és beállításai vannak. */
  private readonly employeeNav: NavItem[] = [
    { path: '/beosztasaim', label: 'Beosztások', icon: 'schedule' },
    { path: '/sajat-naptar', label: 'Naptáram', icon: 'calendar' },
    { path: '/tavolleteim', label: 'Távolléteim', icon: 'staff' },
    { path: '/beallitasok', label: 'Beállítások', icon: 'settings' },
  ];

  protected readonly nav = computed(() =>
    this.authService.isAdmin() ? this.adminNav : this.employeeNav,
  );

  /** Az oldalak a telefonos tab sávban, a többi a "Több" alatt van. */
  private readonly adminTabs: NavItem[] = [
    { path: '/', label: 'Áttekintés', exact: true, icon: 'overview' },
    { path: '/foglalasok', label: 'Foglalások', icon: 'bookings' },
    { path: '/naptar', label: 'Naptár', icon: 'calendar' },
    { path: '/beosztas', label: 'Beosztás és kiírások', short: 'Beosztás', icon: 'schedule' },
  ];

  protected readonly tabs = computed(() =>
    this.authService.isAdmin() ? this.adminTabs : this.employeeNav,
  );

  constructor() {
    effect(() => {
      const dark = this.dark();
      const root = this.document.documentElement;
      root.classList.toggle('theme-light', !dark);
      root.classList.toggle('theme-dark', dark);
      if (this.browser) {
        try {
          localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
        } catch {
        }
      }
    });
  }

  ngOnInit(): void {
    if (this.authService.isAdmin()) this.bookingService.loadPendingBookings();
  }

  private readTheme(): boolean {
    if (!this.browser) return true;
    try {
      return localStorage.getItem(THEME_KEY) !== 'light';
    } catch {
      return true;
    }
  }
}
